import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseService } from '../../supabase/supabase.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { AttendanceMethod } from '../../common/enums/attendance-method.enum';
import { CAPABILITIES } from '../../common/capabilities';
import { displayName } from '../../common/utils/display-name';

export enum ScanResult {
  SUCCESS = 'SUCCESS',
  DUPLICATE = 'DUPLICATE',
  INVALID_ID = 'INVALID_ID',
  NOT_ELIGIBLE = 'NOT_ELIGIBLE',
  AGENDA_CLOSED = 'AGENDA_CLOSED',
  UNAUTHORIZED = 'UNAUTHORIZED',
}

export interface ScanAttendanceInput {
  barcodeValue: string;
  deviceId?: string;
}

export interface ManualAttendanceInput {
  /** Account id of the member (a membership id is also accepted). */
  userId: string;
  notes?: string;
}

/**
 * Event attendance ported from att-app-smce (`AttendanceService`), adapted to
 * the Selaura schema: members are `core.institution_memberships` joined to
 * `core.accounts`, records live in `ops.attendance_records` under an
 * `ops.attendance_sessions` EVENT row (auto-created per agenda).
 *
 * Scanning authority is per-event (creator / PRINCIPAL / authorised scanner
 * via `ops.agenda_scanner_grants`) — a global scan capability alone does not
 * authorise anyone, exactly as in SMCE.
 */
@Injectable()
export class OpsAttendanceService {
  private readonly logger = new Logger(OpsAttendanceService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
    private readonly supabase: SupabaseService,
  ) {}

  // ─── Helpers ─────────────────────────────────────────────────────────────

  private isPrincipalLike(user: AuthUser): boolean {
    return (
      user.designationCode === 'PRINCIPAL' ||
      user.designationName === 'PRINCIPAL' ||
      user.roleName === 'PRINCIPAL'
    );
  }

  private hasCapability(user: AuthUser, capability: string): boolean {
    if (user.isPlatformAdmin) return true;
    return (user.capabilities ?? []).includes(capability);
  }

  /** Short-lived signed URL for a member signature (signatures bucket). */
  private async signatureUrlFor(key: string | null): Promise<string | null> {
    if (!key) return null;
    try {
      return await this.supabase.createSignedDownload(
        this.supabase.signaturesBucket(),
        key,
        900,
      );
    } catch (error) {
      this.logger.warn(
        `signature URL failed for ${key}: ${(error as Error).message}`,
      );
      return null;
    }
  }

  private async loadAgenda(agendaId: string, institutionId: string) {
    const agenda = await this.db.maybeOne<any>(
      `SELECT * FROM ops.agendas WHERE id = $1::uuid AND institution_id = $2::uuid`,
      [agendaId, institutionId],
    );
    if (!agenda) {
      throw new NotFoundException('Agenda not found');
    }
    return agenda;
  }

  /** Resolve (or create) the unique EVENT attendance session for an agenda. */
  private async ensureEventSession(agenda: any, createdBy: string | null) {
    const existing = await this.db.maybeOne<any>(
      `SELECT * FROM ops.attendance_sessions WHERE agenda_id = $1::uuid`,
      [agenda.id],
    );
    if (existing) return existing;
    const rows = await this.db.query<any>(
      `INSERT INTO ops.attendance_sessions
         (id, institution_id, session_type, agenda_id, session_date, start_time, end_time, status, created_by)
       VALUES ($1::uuid, $2::uuid, 'EVENT', $3::uuid, $4::date, $5::time, $6::time, 'OPEN', $7::uuid)
       ON CONFLICT (agenda_id) WHERE agenda_id IS NOT NULL DO NOTHING
       RETURNING *`,
      [
        uuidv4(),
        agenda.institution_id,
        agenda.id,
        agenda.agenda_date,
        agenda.start_time,
        agenda.end_time,
        createdBy,
      ],
    );
    if (rows.rows[0]) return rows.rows[0];
    return this.db.maybeOne<any>(
      `SELECT * FROM ops.attendance_sessions WHERE agenda_id = $1::uuid`,
      [agenda.id],
    );
  }

  // ─── Per-event scanning authority ────────────────────────────────────────

  private async hasScannerGrant(
    agendaId: string,
    accountId: string,
    institutionId: string,
  ): Promise<boolean> {
    const row = await this.db.maybeOne(
      `SELECT 1 AS ok FROM ops.agenda_scanner_grants
        WHERE agenda_id = $1::uuid AND account_id = $2::uuid AND institution_id = $3::uuid
          AND is_active = true AND revoked_at IS NULL
        LIMIT 1`,
      [agendaId, accountId, institutionId],
    );
    return !!row;
  }

  async canScanEvent(agendaId: string, user: AuthUser) {
    const agenda = await this.loadAgenda(agendaId, user.institutionId!);
    const isCreator = agenda.created_by === user.id;
    if (isCreator || this.isPrincipalLike(user)) {
      return { allowed: true, isCreator, agenda };
    }
    const granted = await this.hasScannerGrant(
      agendaId,
      user.id,
      user.institutionId!,
    );
    return { allowed: granted, isCreator, agenda };
  }

  private async requireCanScan(agenda: any, user: AuthUser): Promise<void> {
    if (agenda.created_by === user.id || this.isPrincipalLike(user)) {
      return;
    }
    const granted = await this.hasScannerGrant(
      agenda.id,
      user.id,
      user.institutionId!,
    );
    if (!granted) {
      throw new ForbiddenException(
        'Only the event creator (or members they authorised for this event) can mark attendance',
      );
    }
  }

  private ensureCanManageScanGrants(agenda: any, user: AuthUser): void {
    if (agenda.created_by !== user.id && !this.isPrincipalLike(user)) {
      throw new ForbiddenException(
        'Only the event creator can manage scanning access for this event',
      );
    }
  }

  /** Resolve a member by account id (membership id accepted as fallback). */
  private async loadMember(userId: string, institutionId: string) {
    return this.db.maybeOne<any>(
      `SELECT m.id AS membership_id, m.account_id, m.institution_id, m.status AS membership_status,
              m.barcode_value, m.designation_id, m.department_id, m.cohort_id, m.year_of_study,
              a.full_name, a.email, a.status AS account_status, m.prefix
       FROM core.institution_memberships m
       JOIN core.accounts a ON a.id = m.account_id
       WHERE m.institution_id = $2::uuid AND (m.account_id = $1::uuid OR m.id = $1::uuid)
       LIMIT 1`,
      [userId, institutionId],
    );
  }

  private memberPublic(member: any) {
    return {
      id: member.account_id,
      membershipId: member.membership_id,
      name: displayName(member),
      email: member.email,
      barcodeValue: member.barcode_value,
    };
  }

  // ─── Eligibility ─────────────────────────────────────────────────────────
  // Audience rules live in ops.agenda_targets and are identical for every
  // channel: no targets (or ALL) means the whole institution, otherwise a
  // member qualifies by department, designation, committee, class/cohort or
  // direct invitation. The event creator is never a participant.

  private static readonly ELIGIBLE_SQL = `
    SELECT m.account_id, m.id AS membership_id, m.prefix, a.full_name, a.email,
           m.barcode_value, m.designation_id, m.department_id, m.cohort_id, m.year_of_study,
           des.code AS designation_code, des.name AS designation_name,
           d.name AS department_name, hr.signature_s3_key,
           (ar.id IS NOT NULL) AS already_present, ar.method AS present_method,
           hcu.sort_order AS hierarchy_order,
           COALESCE((
             SELECT json_agg(json_build_object(
               'id', dg2.id, 'name', dg2.name,
               'display_name', dg2.name,
               'designation_id', dg2.id,
               'hierarchy_level', dg2.level_hierarchy,
               'is_primary', false,
               'role', du.role
             ) ORDER BY dg2.level_hierarchy, dg2.name)
             FROM core.designation_users du
             JOIN core.designations dg2 ON dg2.id = du.designation_id
             WHERE du.account_id = m.account_id
           ), '[]') AS designations,
           EXISTS(SELECT 1 FROM core.departments dh WHERE dh.hod_account_id = m.account_id) AS is_department_head
    FROM core.institution_memberships m
    JOIN core.accounts a ON a.id = m.account_id
    LEFT JOIN core.designations des ON des.id = m.designation_id
    LEFT JOIN core.departments d ON d.id = m.department_id
    LEFT JOIN core.staff_hr_profiles hr
           ON hr.account_id = m.account_id AND hr.institution_id = m.institution_id
    LEFT JOIN ops.attendance_sessions s ON s.agenda_id = $1::uuid
    LEFT JOIN ops.attendance_records ar
           ON ar.session_id = s.id AND ar.account_id = m.account_id
    LEFT JOIN core.committee_users hcu
           ON hcu.committee_id = $3::uuid AND hcu.account_id = m.account_id
    WHERE m.status = 'active' AND a.status = 'active'
      AND m.institution_id = $2::uuid
      AND m.account_id <> (SELECT ag.created_by FROM ops.agendas ag WHERE ag.id = $1::uuid)
      AND (
        NOT EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = $1::uuid)
        OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = $1::uuid AND at.target_type = 'ALL')
        OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = $1::uuid AND at.target_type = 'DEPARTMENT' AND at.target_id = m.department_id)
        OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = $1::uuid AND at.target_type IN ('DESIGNATION', 'ROLE') AND at.target_id = m.designation_id)
        OR EXISTS (SELECT 1 FROM ops.agenda_targets at
                   JOIN core.committee_users cu ON cu.committee_id = at.target_id AND cu.account_id = m.account_id
                   WHERE at.agenda_id = $1::uuid AND at.target_type = 'COMMITTEE')
        OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = $1::uuid AND at.target_type = 'INDIVIDUAL' AND at.target_id = m.account_id)
        OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = $1::uuid AND at.target_type = 'CLASS'
                   AND (at.target_id = m.cohort_id
                        OR (at.target_id IS NULL AND at.year_of_study IS NOT NULL AND at.year_of_study = m.year_of_study)))
      )
    ORDER BY hcu.sort_order NULLS LAST, a.full_name`;

  private async findEligibleMembers(
    agendaId: string,
    institutionId: string,
    orderCommitteeId: string | null = null,
  ) {
    const result = await this.db.query<any>(OpsAttendanceService.ELIGIBLE_SQL, [
      agendaId,
      institutionId,
      orderCommitteeId,
    ]);
    return result.rows;
  }

  /** Single-member eligibility probe over the same audience rules. */
  async isEligibleMember(agendaId: string, member: any): Promise<boolean> {
    const row = await this.db.maybeOne(
      `SELECT 1 AS ok FROM ops.agendas ag
        WHERE ag.id = $1::uuid
          AND $5::uuid <> ag.created_by
          AND (
            NOT EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = ag.id)
            OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = ag.id AND at.target_type = 'ALL')
            OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = ag.id AND at.target_type = 'DEPARTMENT' AND at.target_id = $2::uuid)
            OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = ag.id AND at.target_type IN ('DESIGNATION', 'ROLE') AND at.target_id = $3::uuid)
            OR EXISTS (SELECT 1 FROM ops.agenda_targets at
                       JOIN core.committee_users cu ON cu.committee_id = at.target_id AND cu.account_id = $5::uuid
                       WHERE at.agenda_id = ag.id AND at.target_type = 'COMMITTEE')
            OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = ag.id AND at.target_type = 'INDIVIDUAL' AND at.target_id = $5::uuid)
            OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = ag.id AND at.target_type = 'CLASS'
                       AND (at.target_id = $6::uuid
                            OR (at.target_id IS NULL AND at.year_of_study IS NOT NULL AND at.year_of_study = $4)))
          )`,
      [
        agendaId,
        member.department_id ?? null,
        member.designation_id ?? null,
        member.year_of_study ?? null,
        member.account_id,
        member.cohort_id ?? null,
      ],
    );
    return !!row;
  }

  private async primaryCommitteeId(
    agendaId: string,
    institutionId: string,
    conductingCommitteeId: string | null,
  ): Promise<string | null> {
    if (conductingCommitteeId) return conductingCommitteeId;
    const target = await this.db.maybeOne<any>(
      `SELECT at.target_id FROM ops.agenda_targets at
       JOIN ops.agendas a ON a.id = at.agenda_id
       WHERE at.agenda_id = $1::uuid AND a.institution_id = $2::uuid
         AND at.target_type = 'COMMITTEE' AND at.target_id IS NOT NULL
       LIMIT 1`,
      [agendaId, institutionId],
    );
    return target?.target_id || null;
  }

  // ─── Participant-list visibility ─────────────────────────────────────────
  // Principal; the creator; authorised scanners; users holding a global
  // scan/manual capability; department heads / dept-event grantees linked to
  // the agenda; committee heads / committee-event grantees.

  private async canViewParticipants(agendaId: string, user: AuthUser) {
    const agenda = await this.loadAgenda(agendaId, user.institutionId!);

    if (agenda.created_by === user.id || this.isPrincipalLike(user)) {
      return { allowed: true, agenda };
    }
    if (
      await this.hasScannerGrant(agendaId, user.id, user.institutionId!)
    ) {
      return { allowed: true, agenda };
    }
    if (
      this.hasCapability(user, CAPABILITIES.ATTENDANCE_EVENT_SCAN_GLOBAL) ||
      this.hasCapability(user, CAPABILITIES.ATTENDANCE_EVENT_MANUAL) ||
      (user.permissions ?? []).includes('ATTENDANCE_SCAN') ||
      (user.permissions ?? []).includes('ATTENDANCE_MANUAL')
    ) {
      return { allowed: true, agenda };
    }

    const targets = await this.db.query<any>(
      `SELECT target_type, target_id FROM ops.agenda_targets WHERE agenda_id = $1::uuid`,
      [agendaId],
    );
    const deptIds = new Set<string>(
      [
        agenda.department_id,
        ...targets.rows
          .filter((t: any) => t.target_type === 'DEPARTMENT')
          .map((t: any) => t.target_id),
      ].filter(Boolean),
    );
    for (const deptId of deptIds) {
      const head = await this.db.maybeOne(
        `SELECT 1 AS ok FROM core.departments WHERE id = $1::uuid AND hod_account_id = $2::uuid LIMIT 1`,
        [deptId, user.id],
      );
      if (head) return { allowed: true, agenda };
      const grant = await this.db.maybeOne(
        `SELECT 1 AS ok FROM core.creator_permissions
          WHERE account_id = $1::uuid AND institution_id = $2::uuid AND department_id = $3::uuid
            AND can_view_department_events = true
            AND is_active = true AND revoked_at IS NULL
            AND (valid_until IS NULL OR valid_until > NOW()) LIMIT 1`,
        [user.id, user.institutionId, deptId],
      );
      if (grant) return { allowed: true, agenda };
    }

    const committeeIds = [
      ...(agenda.committee_id ? [agenda.committee_id] : []),
      ...targets.rows
        .filter((t: any) => t.target_type === 'COMMITTEE')
        .map((t: any) => t.target_id)
        .filter(Boolean),
    ];
    for (const committeeId of committeeIds) {
      const head = await this.db.maybeOne(
        `SELECT 1 AS ok FROM core.committees WHERE id = $1::uuid AND head_account_id = $2::uuid LIMIT 1`,
        [committeeId, user.id],
      );
      if (head) return { allowed: true, agenda };
      const grant = await this.db.maybeOne(
        `SELECT 1 AS ok FROM core.creator_permissions
          WHERE account_id = $1::uuid AND institution_id = $2::uuid AND committee_id = $3::uuid
            AND can_view_committee_events = true
            AND is_active = true AND revoked_at IS NULL
            AND (valid_until IS NULL OR valid_until > NOW()) LIMIT 1`,
        [user.id, user.institutionId, committeeId],
      );
      if (grant) return { allowed: true, agenda };
    }

    return { allowed: false, agenda };
  }

  private ensureCanViewParticipants(allowed: boolean) {
    if (!allowed) {
      throw new ForbiddenException('You cannot view participants of this event');
    }
  }

  // ─── Scan / manual marking ───────────────────────────────────────────────

  async scanAttendance(
    agendaId: string,
    input: ScanAttendanceInput,
    scanner: AuthUser,
  ) {
    const agenda = await this.db.maybeOne<any>(
      `SELECT * FROM ops.agendas WHERE id = $1::uuid AND institution_id = $2::uuid`,
      [agendaId, scanner.institutionId],
    );
    if (!agenda) {
      return {
        status: ScanResult.UNAUTHORIZED,
        message: 'Agenda not found or access denied',
      };
    }

    await this.requireCanScan(agenda, scanner);

    if (agenda.status !== 'PUBLISHED') {
      return {
        status: ScanResult.AGENDA_CLOSED,
        message: 'Agenda is not published',
      };
    }

    // Attendance window (1hr before start, 2hr grace after end) — same as SMCE.
    const now = new Date();
    const agendaDate = new Date(agenda.agenda_date);
    const [startH, startM] = String(agenda.start_time).split(':').map(Number);
    const [endH, endM] = String(agenda.end_time).split(':').map(Number);
    const windowStart = new Date(agendaDate);
    windowStart.setHours(startH - 1, startM, 0);
    const windowEnd = new Date(agendaDate);
    windowEnd.setHours(endH + 2, endM, 0);
    if (now < windowStart || now > windowEnd) {
      return {
        status: ScanResult.AGENDA_CLOSED,
        message: 'Attendance window is not active',
      };
    }

    const member = await this.db.maybeOne<any>(
      `SELECT m.id AS membership_id, m.account_id, m.institution_id, m.status AS membership_status,
              m.barcode_value, m.designation_id, m.department_id, m.cohort_id, m.year_of_study,
              a.full_name, a.email, a.status AS account_status, m.prefix
       FROM core.institution_memberships m
       JOIN core.accounts a ON a.id = m.account_id
       WHERE m.barcode_value = $1 LIMIT 1`,
      [input.barcodeValue],
    );
    if (!member) {
      return { status: ScanResult.INVALID_ID, message: 'Barcode not found in system' };
    }
    if (member.membership_status !== 'active' || member.account_status !== 'active') {
      return { status: ScanResult.INVALID_ID, message: 'Member account is inactive' };
    }
    if (member.institution_id !== scanner.institutionId) {
      return {
        status: ScanResult.UNAUTHORIZED,
        message: 'Member belongs to a different institution',
      };
    }

    if (!(await this.isEligibleMember(agendaId, member))) {
      return {
        status: ScanResult.NOT_ELIGIBLE,
        message: 'Member is not in the target audience for this agenda',
        user: this.memberPublic(member),
      };
    }

    const session = await this.ensureEventSession(agenda, scanner.id);
    if (session?.status === 'CANCELLED' || session?.status === 'CLOSED') {
      return {
        status: ScanResult.AGENDA_CLOSED,
        message: 'Attendance session is closed',
      };
    }

    const duplicate = await this.db.maybeOne(
      `SELECT id FROM ops.attendance_records WHERE session_id = $1::uuid AND account_id = $2::uuid`,
      [session.id, member.account_id],
    );
    if (duplicate) {
      return {
        status: ScanResult.DUPLICATE,
        message: 'Attendance already marked for this member',
        user: this.memberPublic(member),
      };
    }

    try {
      await this.db.query(
        `INSERT INTO ops.attendance_records
           (id, institution_id, session_id, account_id, marked_by, method, barcode_value, device_id)
         VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,$6,$7,$8)`,
        [
          uuidv4(),
          scanner.institutionId,
          session.id,
          member.account_id,
          scanner.id,
          AttendanceMethod.BARCODE,
          input.barcodeValue,
          input.deviceId || null,
        ],
      );
    } catch (error: any) {
      if (error?.code === '23505') {
        return {
          status: ScanResult.DUPLICATE,
          message: 'Attendance already marked (concurrent scan)',
        };
      }
      throw error;
    }

    await this.audit.record({
      institutionId: scanner.institutionId,
      actorAccountId: scanner.id,
      action: 'ATTENDANCE_MARKED',
      entityType: 'attendance_record',
      entityId: agendaId,
      metadata: {
        memberId: member.account_id,
        barcodeValue: input.barcodeValue,
        method: AttendanceMethod.BARCODE,
      },
    });

    return {
      status: ScanResult.SUCCESS,
      message: 'Attendance marked successfully',
      user: this.memberPublic(member),
      markedAt: new Date().toISOString(),
    };
  }

  async manualAttendance(
    agendaId: string,
    input: ManualAttendanceInput,
    scanner: AuthUser,
  ) {
    const agenda = await this.db.maybeOne<any>(
      `SELECT * FROM ops.agendas WHERE id = $1::uuid AND institution_id = $2::uuid AND status = 'PUBLISHED'`,
      [agendaId, scanner.institutionId],
    );
    if (!agenda) {
      throw new NotFoundException('Agenda not found or not published');
    }
    await this.requireCanScan(agenda, scanner);

    const member = await this.loadMember(input.userId, scanner.institutionId!);
    if (
      !member ||
      member.membership_status !== 'active' ||
      member.account_status !== 'active'
    ) {
      throw new NotFoundException('Member not found');
    }

    if (!(await this.isEligibleMember(agendaId, member))) {
      return {
        status: ScanResult.NOT_ELIGIBLE,
        message: 'Member is not in the target audience for this agenda',
        user: this.memberPublic(member),
      };
    }

    const session = await this.ensureEventSession(agenda, scanner.id);
    if (session?.status === 'CANCELLED' || session?.status === 'CLOSED') {
      return {
        status: ScanResult.AGENDA_CLOSED,
        message: 'Attendance session is closed',
      };
    }

    const duplicate = await this.db.maybeOne(
      `SELECT id FROM ops.attendance_records WHERE session_id = $1::uuid AND account_id = $2::uuid`,
      [session.id, member.account_id],
    );
    if (duplicate) {
      return {
        status: ScanResult.DUPLICATE,
        message: 'Attendance already marked for this member',
        user: this.memberPublic(member),
      };
    }

    try {
      await this.db.query(
        `INSERT INTO ops.attendance_records
           (id, institution_id, session_id, account_id, marked_by, method, barcode_value, notes)
         VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,$6,$7,$8)`,
        [
          uuidv4(),
          scanner.institutionId,
          session.id,
          member.account_id,
          scanner.id,
          AttendanceMethod.MANUAL,
          member.barcode_value,
          input.notes || null,
        ],
      );
    } catch (error: any) {
      if (error?.code === '23505') {
        return {
          status: ScanResult.DUPLICATE,
          message: 'Attendance already marked (concurrent entry)',
        };
      }
      throw error;
    }

    await this.audit.record({
      institutionId: scanner.institutionId,
      actorAccountId: scanner.id,
      action: 'ATTENDANCE_MARKED',
      entityType: 'attendance_record',
      entityId: agendaId,
      metadata: { memberId: member.account_id, method: AttendanceMethod.MANUAL },
    });

    return {
      status: ScanResult.SUCCESS,
      message: 'Manual attendance marked',
      user: this.memberPublic(member),
      markedAt: new Date().toISOString(),
    };
  }

  async removeManualAttendance(
    agendaId: string,
    userId: string,
    scanner: AuthUser,
  ) {
    const agenda = await this.db.maybeOne<any>(
      `SELECT * FROM ops.agendas WHERE id = $1::uuid AND institution_id = $2::uuid AND status = 'PUBLISHED'`,
      [agendaId, scanner.institutionId],
    );
    if (!agenda) {
      throw new NotFoundException('Agenda not found or not published');
    }
    await this.requireCanScan(agenda, scanner);

    const member = await this.loadMember(userId, scanner.institutionId!);
    if (!member || member.membership_status !== 'active') {
      throw new NotFoundException('Member not found');
    }

    const session = await this.ensureEventSession(agenda, scanner.id);
    const deleted = await this.db.query(
      `DELETE FROM ops.attendance_records
        WHERE session_id = $1::uuid AND account_id = $2::uuid RETURNING id`,
      [session.id, member.account_id],
    );

    if ((deleted.rowCount ?? 0) > 0) {
      await this.audit.record({
        institutionId: scanner.institutionId,
        actorAccountId: scanner.id,
        action: 'ATTENDANCE_MODIFIED',
        entityType: 'attendance_record',
        entityId: agendaId,
        metadata: {
          memberId: member.account_id,
          method: AttendanceMethod.MANUAL,
          unmarked: true,
        },
      });
    }

    return {
      status: ScanResult.SUCCESS,
      message:
        (deleted.rowCount ?? 0) > 0
          ? 'Attendance removed — member marked Absent'
          : 'Attendance was already Absent',
      user: this.memberPublic(member),
    };
  }

  // ─── Lists / summary ───────────────────────────────────────────────────

  async getEligibleParticipants(agendaId: string, currentUser: AuthUser) {
    const { allowed, agenda } = await this.canViewParticipants(
      agendaId,
      currentUser,
    );
    this.ensureCanViewParticipants(allowed);

    const orderCommitteeId = await this.primaryCommitteeId(
      agendaId,
      currentUser.institutionId!,
      agenda.committee_id || null,
    );
    const members = await this.findEligibleMembers(
      agendaId,
      currentUser.institutionId!,
      orderCommitteeId,
    );

    return {
      agendaId,
      title: agenda.title,
      status: agenda.status,
      total: members.length,
      presentCount: members.filter((m) => m.already_present).length,
      participants: await Promise.all(
        members.map(async (m) => ({
          userId: m.account_id,
          membershipId: m.membership_id,
          name: displayName(m),
          email: m.email,
          barcodeValue: m.barcode_value,
          roleName: m.designation_code,
          roleDisplayName: m.designation_name,
          departmentName: m.department_name,
          designations: m.designations || [],
          isDepartmentHead: !!m.is_department_head,
          alreadyPresent: !!m.already_present,
          presentMethod: m.present_method,
          hierarchyOrder:
            m.hierarchy_order === null || m.hierarchy_order === undefined
              ? null
              : Number(m.hierarchy_order),
          signatureUrl: await this.signatureUrlFor(m.signature_s3_key),
        })),
      ),
    };
  }

  async getAttendance(agendaId: string, currentUser: AuthUser) {
    const { allowed, agenda } = await this.canViewParticipants(
      agendaId,
      currentUser,
    );
    this.ensureCanViewParticipants(allowed);

    const orderCommitteeId = await this.primaryCommitteeId(
      agendaId,
      currentUser.institutionId!,
      agenda.committee_id || null,
    );
    const result = await this.db.query<any>(
      `SELECT ar.*, a.full_name, a.email, m.barcode_value, hr.signature_s3_key,
              ma.full_name AS marked_by_name
       FROM ops.attendance_records ar
       JOIN ops.attendance_sessions s ON s.id = ar.session_id AND s.agenda_id = $1::uuid
       JOIN core.accounts a ON a.id = ar.account_id
       LEFT JOIN core.institution_memberships m
              ON m.account_id = ar.account_id AND m.institution_id = ar.institution_id
       LEFT JOIN core.staff_hr_profiles hr
              ON hr.account_id = ar.account_id AND hr.institution_id = ar.institution_id
       LEFT JOIN core.accounts ma ON ma.id = ar.marked_by
       LEFT JOIN core.committee_users hcu
              ON hcu.committee_id = $3::uuid AND hcu.account_id = ar.account_id
       WHERE ar.institution_id = $2::uuid
       ORDER BY hcu.sort_order NULLS LAST, ar.marked_at DESC`,
      [agendaId, currentUser.institutionId, orderCommitteeId],
    );
    return Promise.all(
      result.rows.map(async (row: any) => ({
        ...row,
        userId: row.account_id,
        name: displayName(row),
        signatureUrl: await this.signatureUrlFor(row.signature_s3_key),
      })),
    );
  }

  async getAttendanceSummary(agendaId: string, currentUser: AuthUser) {
    const { allowed } = await this.canViewParticipants(agendaId, currentUser);
    this.ensureCanViewParticipants(allowed);

    const agenda = await this.loadAgenda(agendaId, currentUser.institutionId!);
    const presentRow = await this.db.maybeOne<{ present_count: string }>(
      `SELECT COUNT(ar.id)::text AS present_count
       FROM ops.attendance_sessions s
       LEFT JOIN ops.attendance_records ar ON ar.session_id = s.id
       WHERE s.agenda_id = $1::uuid`,
      [agendaId],
    );
    const eligible = await this.findEligibleMembers(
      agendaId,
      currentUser.institutionId!,
    );
    const present = parseInt(presentRow?.present_count ?? '0', 10);
    const expected = eligible.length;

    const breakdownRows = await this.db.query<any>(
      `SELECT ar.method, COUNT(*)::int AS count
       FROM ops.attendance_records ar
       JOIN ops.attendance_sessions s ON s.id = ar.session_id
       WHERE s.agenda_id = $1::uuid GROUP BY ar.method`,
      [agendaId],
    );
    const methodBreakdown: Record<string, number> = {};
    for (const row of breakdownRows.rows) {
      methodBreakdown[row.method] = Number(row.count);
    }

    return {
      agendaId,
      title: agenda.title,
      expected,
      present,
      absent: Math.max(0, expected - present),
      methodBreakdown,
    };
  }

  // ─── Per-event scan grants ───────────────────────────────────────────────

  async listScannerGrants(agendaId: string, requester: AuthUser) {
    const { agenda } = await this.canScanEvent(agendaId, requester);
    this.ensureCanManageScanGrants(agenda, requester);

    const creator = await this.db.maybeOne<any>(
      `SELECT a.id, a.full_name, a.email, m.barcode_value, m.prefix,
              des.name AS designation_name, d.name AS department_name
       FROM core.accounts a
       LEFT JOIN core.institution_memberships m
              ON m.account_id = a.id AND m.institution_id = $2::uuid
       LEFT JOIN core.designations des ON des.id = m.designation_id
       LEFT JOIN core.departments d ON d.id = m.department_id
       WHERE a.id = $1::uuid`,
      [agenda.created_by, requester.institutionId],
    );

    const grants = await this.db.query<any>(
      `SELECT g.id AS grant_id, g.is_active, g.created_at, g.granted_by,
              a.id AS account_id, a.full_name, a.email, m.barcode_value, m.prefix,
              des.name AS designation_name, d.name AS department_name,
              gb.full_name AS granted_by_name
       FROM ops.agenda_scanner_grants g
       JOIN core.accounts a ON a.id = g.account_id
       LEFT JOIN core.institution_memberships m
              ON m.account_id = g.account_id AND m.institution_id = g.institution_id
       LEFT JOIN core.designations des ON des.id = m.designation_id
       LEFT JOIN core.departments d ON d.id = m.department_id
       LEFT JOIN core.accounts gb ON gb.id = g.granted_by
       WHERE g.agenda_id = $1::uuid AND g.institution_id = $2::uuid
         AND g.is_active = true AND g.revoked_at IS NULL
       ORDER BY g.created_at`,
      [agendaId, requester.institutionId],
    );

    return {
      agendaId,
      createdBy: creator
        ? {
            id: creator.id,
            name: displayName(creator),
            email: creator.email,
            barcodeValue: creator.barcode_value,
            roleDisplayName: creator.designation_name,
            departmentName: creator.department_name,
          }
        : null,
      scanners: grants.rows.map((r: any) => ({
        grantId: r.grant_id,
        userId: r.account_id,
        name: displayName(r),
        email: r.email,
        barcodeValue: r.barcode_value,
        roleDisplayName: r.designation_name,
        departmentName: r.department_name,
        grantedBy: r.granted_by_name || null,
        grantedAt: r.created_at,
      })),
    };
  }

  async grantScanner(agendaId: string, targetUserId: string, granter: AuthUser) {
    const agenda = await this.loadAgenda(agendaId, granter.institutionId!);
    this.ensureCanManageScanGrants(agenda, granter);

    const target = await this.loadMember(targetUserId, granter.institutionId!);
    if (!target || target.membership_status !== 'active') {
      throw new NotFoundException('Member not found in your institution');
    }
    if (target.account_id === agenda.created_by) {
      throw new BadRequestException(
        'The event creator already has scanning access',
      );
    }
    const targetDes = await this.db.maybeOne<any>(
      `SELECT code FROM core.designations WHERE id = $1::uuid`,
      [target.designation_id],
    );
    if (targetDes?.code === 'PRINCIPAL') {
      throw new BadRequestException(
        'The Principal already has scanning access to every event',
      );
    }

    const saved = await this.db.one<any>(
      `INSERT INTO ops.agenda_scanner_grants
         (id, institution_id, agenda_id, account_id, granted_by, is_active)
       VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,true)
       ON CONFLICT (agenda_id, account_id) DO UPDATE
         SET is_active = true, revoked_at = NULL, revoked_by = NULL,
             granted_by = EXCLUDED.granted_by
       RETURNING *`,
      [
        uuidv4(),
        granter.institutionId,
        agendaId,
        target.account_id,
        granter.id,
      ],
    );

    await this.audit.record({
      institutionId: granter.institutionId,
      actorAccountId: granter.id,
      action: 'SCAN_ACCESS_GRANTED',
      entityType: 'agenda_scanner_grant',
      entityId: agendaId,
      metadata: { memberId: target.account_id, title: agenda.title },
    });

    return saved;
  }

  async revokeScanner(
    agendaId: string,
    targetUserId: string,
    requester: AuthUser,
  ) {
    const agenda = await this.loadAgenda(agendaId, requester.institutionId!);
    this.ensureCanManageScanGrants(agenda, requester);

    if (targetUserId === agenda.created_by) {
      throw new BadRequestException(
        'The event creator always keeps scanning access',
      );
    }
    const target = await this.loadMember(targetUserId, requester.institutionId!);
    const accountId = target?.account_id ?? targetUserId;

    const result = await this.db.query(
      `UPDATE ops.agenda_scanner_grants
        SET is_active = false, revoked_at = NOW(), revoked_by = $1::uuid
        WHERE agenda_id = $2::uuid AND account_id = $3::uuid AND institution_id = $4::uuid
          AND is_active = true AND revoked_at IS NULL`,
      [requester.id, agendaId, accountId, requester.institutionId],
    );
    if ((result.rowCount ?? 0) === 0) {
      throw new NotFoundException(
        'This member does not hold scanning access for the event',
      );
    }

    await this.audit.record({
      institutionId: requester.institutionId,
      actorAccountId: requester.id,
      action: 'SCAN_ACCESS_REVOKED',
      entityType: 'agenda_scanner_grant',
      entityId: agendaId,
      metadata: { memberId: accountId, title: agenda.title },
    });

    return { message: 'Scanning access revoked' };
  }
}
