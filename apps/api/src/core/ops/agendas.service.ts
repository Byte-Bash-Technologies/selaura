import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseService } from '../../supabase/supabase.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { CAPABILITIES } from '../../common/capabilities';
import { displayName } from '../../common/utils/display-name';
import { v4 as uuidv4 } from 'uuid';
import {
  DocContentMap,
  MeetingDocType,
  reconcileDocs,
} from './agenda-doc-links';

@Injectable()
export class OpsAgendasService {
  private readonly logger = new Logger(OpsAgendasService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
    private readonly supabase: SupabaseService,
    private readonly config: ConfigService,
  ) {}

  private get maxPdfSizeBytes(): number {
    return Number(this.config.get<number>('MAX_PDF_SIZE_MB') || 20) * 1024 * 1024;
  }

  private isPrincipalLike(user: AuthUser): boolean {
    return (
      user.designationCode === 'PRINCIPAL' ||
      user.designationName === 'PRINCIPAL' ||
      user.roleName === 'PRINCIPAL'
    );
  }

  private normalizeTargetType(raw: string): string {
    return raw === 'ROLE' ? 'DESIGNATION' : raw;
  }

  // ─── Committee event-id series (ported from SMCE AgendasService) ─────────
  // <series>/<meeting_count:02d>/<year>, e.g. SMCE/OEADTN/DAAC/01/2026.
  // Department-scoped committees (PAB): <base>-<DEPTCODE>/<NN>/<YYYY> with a
  // per-(committee, department) sequence. The SMCE hardcode is replaced by
  // the institution's settings.documentPrefix.

  private async committeePrefixOf(row: any, institutionId: string) {
    if (row?.event_series?.trim()) return row.event_series.trim();
    if (row?.code?.trim()) {
      const inst = await this.db.maybeOne<any>(
        `SELECT settings FROM core.institutions WHERE id = $1::uuid`,
        [institutionId],
      );
      const prefix = inst?.settings?.documentPrefix?.trim();
      return prefix ? `${prefix}/${row.code.trim()}` : row.code.trim();
    }
    return null;
  }

  private departmentScopedBaseOf(eventSeries: string): string {
    const base = (eventSeries || '').trim().replace(/\/+$/, '');
    const m = base.match(/^(.+)-[A-Za-z]+$/);
    if (m && /AC-PAB/i.test(base)) return m[1];
    return base;
  }

  private buildCommitteeEventId(prefix: string, seq: number, agendaDate: string) {
    const year = new Date(agendaDate).getFullYear();
    return `${prefix}/${String(seq).padStart(2, '0')}/${year}`;
  }

  private async reserveMeetingNumber(committeeId: string): Promise<number> {
    const row = await this.db.one<any>(
      `UPDATE core.committees SET meeting_count = meeting_count + 1, updated_at = NOW()
        WHERE id = $1::uuid RETURNING meeting_count`,
      [committeeId],
    );
    return parseInt(row?.meeting_count || '1', 10);
  }

  private async reserveDepartmentMeetingNumber(
    committeeId: string,
    departmentId: string,
  ): Promise<number> {
    const row = await this.db.one<any>(
      `INSERT INTO core.committee_department_counters (committee_id, department_id, meeting_count)
       VALUES ($1::uuid, $2::uuid, 1)
       ON CONFLICT (committee_id, department_id)
       DO UPDATE SET meeting_count = core.committee_department_counters.meeting_count + 1,
                     updated_at = NOW()
       RETURNING meeting_count`,
      [committeeId, departmentId],
    );
    return parseInt(row?.meeting_count || '1', 10);
  }

  private async getDepartmentMeetingCount(
    committeeId: string,
    departmentId: string,
  ): Promise<number> {
    const row = await this.db.maybeOne<any>(
      `SELECT meeting_count FROM core.committee_department_counters
        WHERE committee_id = $1::uuid AND department_id = $2::uuid LIMIT 1`,
      [committeeId, departmentId],
    );
    return parseInt(row?.meeting_count || '0', 10);
  }

  /** Next committee event id without reserving a number (PAB dept picker). */
  async previewCommitteeEventId(
    institutionId: string,
    committeeId: string,
    agendaDate: string,
    departmentId?: string | null,
  ) {
    const row = await this.db.maybeOne<any>(
      `SELECT id, event_series, code, requires_department, meeting_count FROM core.committees
        WHERE id = $1::uuid AND institution_id = $2::uuid AND is_active = true LIMIT 1`,
      [committeeId, institutionId],
    );
    if (!row) {
      throw new BadRequestException(
        'Committee does not belong to this organisation',
      );
    }
    const requiresDept = !!row.requires_department;
    let prefix = await this.committeePrefixOf(row, institutionId);
    let next = parseInt(row.meeting_count || '0', 10) + 1;
    let deptCode: string | null = null;
    if (requiresDept) {
      if (!departmentId) {
        throw new BadRequestException(
          'Please choose a department for Program Advisory Board',
        );
      }
      const dept = await this.db.maybeOne<any>(
        `SELECT id, code FROM core.departments
          WHERE id = $1::uuid AND institution_id = $2::uuid AND is_active = true LIMIT 1`,
        [departmentId, institutionId],
      );
      if (!dept) {
        throw new BadRequestException(
          'Department does not belong to this organisation',
        );
      }
      deptCode = (dept.code || '').trim();
      if (!deptCode) {
        throw new BadRequestException('Selected department has no event code');
      }
      prefix = `${this.departmentScopedBaseOf(row.event_series || '')}-${deptCode}`;
      next = (await this.getDepartmentMeetingCount(committeeId, departmentId)) + 1;
    }
    if (!prefix) {
      return {
        series: null,
        nextNumber: null,
        previewEventId: null,
        requiresDepartment: requiresDept,
      };
    }
    return {
      series: prefix,
      nextNumber: next,
      previewEventId: this.buildCommitteeEventId(prefix, next, agendaDate),
      requiresDepartment: requiresDept,
      departmentCode: deptCode,
    };
  }

  async create(dto: {
    institutionId: string;
    title: string;
    description?: string | null;
    agendaDate: string;
    startTime: string;
    endTime: string;
    venue?: string | null;
    agendaType: string;
    departmentId?: string | null;
    committeeId?: string | null;
    committeeEventId?: string | null;
    createdBy?: string | null;
    targets?: { targetType: string; targetId?: string | null; yearOfStudy?: number | null }[];
  }) {
    // validate targets
    if (dto.targets && dto.targets.length > 0) {
      for (const t of dto.targets) {
        const targetType = this.normalizeTargetType(t.targetType);
        if (targetType === 'DEPARTMENT' && !t.targetId) {
          throw new BadRequestException('Department target needs targetId');
        }
        if (targetType === 'INDIVIDUAL' && !t.targetId) {
          throw new BadRequestException('Individual target needs targetId');
        }
      }
    }

    // Conducting committee (optional): reserve the next committee event id
    // unless the client supplied one explicitly. Department-scoped
    // committees (PAB) sequence per department and invite only that
    // department when no explicit targets are given.
    const agendaId = uuidv4();
    let committeeEventId = dto.committeeEventId || null;
    let effectiveTargets = dto.targets ? [...dto.targets] : undefined;
    if (dto.committeeId && !committeeEventId) {
      const committee = await this.db.maybeOne<any>(
        `SELECT id, event_series, code, requires_department FROM core.committees
          WHERE id = $1::uuid AND institution_id = $2::uuid AND is_active = true LIMIT 1`,
        [dto.committeeId, dto.institutionId],
      );
      if (!committee) {
        throw new BadRequestException(
          'Committee does not belong to this organisation',
        );
      }
      let prefix: string | null;
      let seq: number;
      if (committee.requires_department) {
        if (!dto.departmentId) {
          throw new BadRequestException(
            'Please choose a department for Program Advisory Board',
          );
        }
        const dept = await this.db.maybeOne<any>(
          `SELECT id, code FROM core.departments
            WHERE id = $1::uuid AND institution_id = $2::uuid AND is_active = true LIMIT 1`,
          [dto.departmentId, dto.institutionId],
        );
        if (!dept) {
          throw new BadRequestException(
            'Department does not belong to this organisation',
          );
        }
        const deptCode = (dept.code || '').trim();
        if (!deptCode) {
          throw new BadRequestException('Selected department has no event code');
        }
        prefix = `${this.departmentScopedBaseOf(committee.event_series || '')}-${deptCode}`;
        seq = await this.reserveDepartmentMeetingNumber(
          dto.committeeId,
          dto.departmentId,
        );
        if (!effectiveTargets || effectiveTargets.length === 0) {
          effectiveTargets = [
            { targetType: 'DEPARTMENT', targetId: dto.departmentId },
          ];
        }
      } else {
        prefix = await this.committeePrefixOf(committee, dto.institutionId);
        seq = prefix
          ? await this.reserveMeetingNumber(dto.committeeId)
          : 0;
      }
      committeeEventId = prefix
        ? this.buildCommitteeEventId(prefix, seq, dto.agendaDate)
        : null;
    }

    const agenda = await this.db.one<any>(
      `INSERT INTO ops.agendas
         (id, institution_id, title, description, agenda_date,
          start_time, end_time, venue, agenda_type, department_id,
          committee_id, committee_event_id, created_by)
       VALUES ($1::uuid, $2::uuid, $3, $4::text, $5::date,
          $6::time, $7::time, $8::text, $9::text, $10::uuid,
          $11::uuid, $12::text, $13::uuid)
       RETURNING *`,
      [
        agendaId,
        dto.institutionId,
        dto.title,
        dto.description,
        dto.agendaDate,
        dto.startTime,
        dto.endTime,
        dto.venue,
        dto.agendaType,
        dto.departmentId || null,
        dto.committeeId || null,
        committeeEventId,
        dto.createdBy || null,
      ],
    );

    // Persist targets (audience resolution for attendance/reads depends on them).
    if (effectiveTargets && effectiveTargets.length > 0) {
      for (const t of effectiveTargets) {
        await this.db.query(
          `INSERT INTO ops.agenda_targets
             (id, agenda_id, target_type, target_id, institution_id, year_of_study)
           VALUES ($1::uuid, $2::uuid, $3::text, $4::uuid, $5::uuid, $6::integer)`,
          [
            uuidv4(),
            agendaId,
            this.normalizeTargetType(t.targetType),
            t.targetId || null,
            dto.institutionId,
            t.yearOfStudy ?? null,
          ],
        );
      }
    }

    await this.audit.record({
      institutionId: dto.institutionId,
      actorAccountId: dto.createdBy || null,
      action: 'AGENDA_CREATED',
      entityType: 'agenda',
      entityId: agendaId,
      metadata: { title: dto.title },
    });

    return agenda;
  }

  async findAll(query: {
    institutionId: string;
    status?: string;
    agendaType?: string;
    period?: 'today' | 'upcoming' | 'past';
    page?: number;
    limit?: number;
  }) {
    const { institutionId } = query;
    const where: string[] = [`a.institution_id = ${institutionId}`];
    const values: unknown[] = [];

    const ref = (val: unknown) => {
      values.push(val);
      return `$${values.length}`;
    };

    const statusFilter = query.status
      ? `AND a.status = ${ref(query.status)}`
      : `AND a.status IN ('DRAFT','PUBLISHED','CANCELLED','ARCHIVED')`;
    const typeFilter = query.agendaType
      ? `AND a.agenda_type = ${ref(query.agendaType)}`
      : '';

    let dateFilter = '';
    if (query.period === 'today') {
      const today = new Date().toISOString().split('T')[0];
      dateFilter = `AND a.agenda_date = ${ref(today)}`;
    } else if (query.period === 'upcoming') {
      dateFilter = `AND a.agenda_date > ${ref(new Date().toISOString().split('T')[0])}`;
    } else if (query.period === 'past') {
      dateFilter = `AND a.agenda_date < ${ref(new Date().toISOString().split('T')[0])}`;
    }

    const listSql = `
      SELECT a.*, d.name as department_name
      FROM ops.agendas a
      LEFT JOIN core.departments d ON d.id = a.department_id
      WHERE ${where.join(' ')} ${statusFilter} ${typeFilter} ${dateFilter}
      ORDER BY a.agenda_date DESC, a.start_time DESC
      LIMIT $${values.length + 1} OFFSET $${values.length + 2}
    `;
    values.push(query.limit ?? 20, (query.page ?? 1) - 1);

    const rows = await this.db.query<{
      id: string;
      title: string;
      description?: string | null;
      agenda_date: string;
      start_time: string;
      end_time: string;
      venue?: string | null;
      agenda_type: string;
      department_id?: string | null;
      committee_id?: string | null;
      committee_event_id?: string | null;
      created_at: string;
      updated_at?: string | null;
      department_name?: string | null;
    }>(listSql);

    const countSql = `
      SELECT COUNT(*)::int as total
      FROM ops.agendas a
      WHERE ${where.join(' ')} ${statusFilter} ${typeFilter} ${dateFilter}
    `;
    const countResult = await this.db.one<{ total: string }>(countSql);
    const total = parseInt(countResult.total, 10);

    return { data: rows, meta: { total, page: query.page ?? 1, limit: query.limit ?? 20 } };
  }

  async findOne(id: string, institutionId: string) {
    const result = await this.db.maybeOne<{
      id: string;
      title: string;
      description?: string | null;
      agenda_date: string;
      start_time: string;
      end_time: string;
      venue?: string | null;
      agenda_type: string;
      department_id?: string | null;
      committee_id?: string | null;
      committee_event_id?: string | null;
      created_at: string;
      updated_at?: string | null;
    }>(`
      SELECT a.*, d.name as department_name
      FROM ops.agendas a
      LEFT JOIN core.departments d ON d.id = a.department_id
      WHERE a.id = $1::uuid AND a.institution_id = $2::uuid
    `, [id, institutionId]);

    if (!result) throw new NotFoundException('Agenda not found');
    return result;
  }

  async update(id: string, dto: {
    title?: string;
    description?: string | null;
    agendaDate?: string;
    startTime?: string;
    endTime?: string;
    venue?: string | null;
    agendaType?: string | null;
    departmentId?: string | null;
    committeeId?: string | null;
    committeeEventId?: string | null;
    targets?: { targetType: string; targetId?: string | null; yearOfStudy?: number | null }[];
  }, institutionId: string) {
    const existing = await this.findOne(id, institutionId);

    const fields: string[] = [];
    const values: unknown[] = [];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      fields.push(sql.replace('?', `$${values.length}`));
    };

    if (dto.title !== undefined) push('title = ?', dto.title);
    if (dto.description !== undefined) push('description = ?', dto.description);
    if (dto.agendaDate !== undefined) push('agenda_date = ?', dto.agendaDate);
    if (dto.startTime !== undefined) push('start_time = ?', dto.startTime);
    if (dto.endTime !== undefined) push('end_time = ?', dto.endTime);
    if (dto.venue !== undefined) push('venue = ?', dto.venue);
    if (dto.agendaType !== undefined) push('agenda_type = ?', dto.agendaType);
    if (dto.departmentId !== undefined) push('department_id = ?', dto.departmentId);
    if (dto.committeeId !== undefined) push('committee_id = ?', dto.committeeId);
    if (dto.committeeEventId !== undefined) push('committee_event_id = ?', dto.committeeEventId);

    if (fields.length === 0) throw new BadRequestException('No fields to update');

    const result = await this.db.one<{
      id: string;
      institution_id: string;
      title: string;
      description?: string | null;
      agenda_date: string;
      start_time: string;
      end_time: string;
      venue?: string | null;
      agenda_type: string;
      department_id?: string | null;
      committee_id?: string | null;
      committee_event_id?: string | null;
      created_at: string;
      updated_at?: string | null;
    }>(`
      UPDATE ops.agendas SET ${fields.join(', ')}
        WHERE id = $${values.length + 1} AND institution_id = $${values.length + 2}
        RETURNING *
    `, [...values, id, institutionId]);

    // Replace audience targets when supplied (SMCE update semantics).
    if (dto.targets !== undefined) {
      await this.db.query(
        `DELETE FROM ops.agenda_targets WHERE agenda_id = $1::uuid AND institution_id = $2::uuid`,
        [id, institutionId],
      );
      for (const t of dto.targets) {
        await this.db.query(
          `INSERT INTO ops.agenda_targets
             (id, agenda_id, target_type, target_id, institution_id, year_of_study)
           VALUES ($1::uuid, $2::uuid, $3::text, $4::uuid, $5::uuid, $6::integer)`,
          [
            uuidv4(),
            id,
            this.normalizeTargetType(t.targetType),
            t.targetId || null,
            institutionId,
            t.yearOfStudy ?? null,
          ],
        );
      }
    }

    return result;
  }

  async remove(id: string, institutionId: string) {
    await this.findOne(id, institutionId);
    await this.db.query(
      `DELETE FROM ops.agendas WHERE id = $1::uuid AND institution_id = $2::uuid`,
      [id, institutionId],
    );
    return { message: 'Agenda deleted' };
  }

  async publish(id: string, institutionId: string) {
    await this.findOne(id, institutionId);
    const result = await this.db.one(`
      UPDATE ops.agendas SET status = 'PUBLISHED', published_at = NOW(), updated_at = NOW()
        WHERE id = $1::uuid AND institution_id = $2::uuid RETURNING *
    `, [id, institutionId]);
    return result;
  }

  async listTargets(id: string, institutionId: string) {
    const rows = await this.db.query<{
      id: string;
      agenda_id: string;
      target_type: string;
      target_id?: string | null;
      year_of_study?: number | null;
    }>(`
      SELECT at.id, at.agenda_id, at.target_type, at.target_id, at.year_of_study
      FROM ops.agenda_targets at
      WHERE at.agenda_id = $1::uuid AND at.institution_id = $2::uuid
      ORDER BY at.target_type, at.target_id
    `, [id, institutionId]);
    return { data: rows };
  }

  async upsertTarget(id: string, dto: {
    targetType: string;
    targetId?: string | null;
    yearOfStudy?: number | null;
  }, institutionId: string) {
    await this.findOne(id, institutionId);

    const existing = await this.db.maybeOne<{ id: string }>(`
      SELECT id FROM ops.agenda_targets
        WHERE agenda_id = $1::uuid AND target_type = $3::text
          AND institution_id = $4::uuid
        ORDER BY created_at DESC LIMIT 1
    `, [id, institutionId, dto.targetType]);

    if (existing) {
      await this.db.one(`
        UPDATE ops.agenda_targets
           SET target_id = $1::uuid, year_of_study = $2::integer
         WHERE id = $3::uuid
        RETURNING *
      `, [dto.targetId || null, dto.yearOfStudy, existing.id]);
    } else {
      await this.db.one(`
        INSERT INTO ops.agenda_targets (id, agenda_id, target_type, target_id, institution_id, year_of_study)
        VALUES ($1::uuid, $2::uuid, $3::text, $4::uuid, $5::uuid, $6::integer)
      `, [uuidv4(), id, dto.targetType, dto.targetId || null, institutionId, dto.yearOfStudy ?? null]);
    }
    return { message: 'Target updated' };
  }

  async removeTarget(id: string, targetType: string, targetId: string, institutionId: string) {
    await this.findOne(id, institutionId);
    await this.db.query(`
      DELETE FROM ops.agenda_targets
        WHERE agenda_id = $1::uuid
          AND target_type = $2::text
          AND target_id = $3::uuid
          AND institution_id = $4::uuid
    `, [id, targetType, targetId, institutionId]);
    return { message: 'Target removed' };
  }

  // ─── Meeting documents (notice / agenda / minutes JSON) ──────────────────
  // Shared topic list is reconciled server-side (see agenda-doc-links.ts),
  // ported from SMCE so older clients cannot silently overwrite real topics.

  private normalizeDocType(raw: string): MeetingDocType {
    const docType = String(raw || '').trim().toUpperCase();
    if (docType !== 'NOTICE' && docType !== 'MINUTES' && docType !== 'AGENDA') {
      throw new BadRequestException('docType must be NOTICE, MINUTES or AGENDA');
    }
    return docType;
  }

  private canEditDocument(agenda: any, user: AuthUser): boolean {
    if (agenda.created_by === user.id) return true;
    if (this.isPrincipalLike(user)) return true;
    return (
      (user.permissions ?? []).includes('AGENDA_EDIT') ||
      (user.capabilities ?? []).includes(CAPABILITIES.EVENTS_EDIT) ||
      (user.capabilities ?? []).includes(CAPABILITIES.EVENTS_DOCS_MANAGE)
    );
  }

  private async requireAgendaAccess(agendaId: string, user: AuthUser) {
    return (await this.findOne(agendaId, user.institutionId!)) as any;
  }

  private async loadDocContents(agendaId: string, institutionId: string) {
    const rows = await this.db.query<any>(
      `SELECT id, agenda_id, doc_type, content, created_by, created_at, updated_at
       FROM ops.agenda_documents
       WHERE agenda_id = $1::uuid AND institution_id = $2::uuid`,
      [agendaId, institutionId],
    );
    const byType: DocContentMap = {};
    for (const row of rows.rows) {
      (byType as any)[row.doc_type] = row.content;
    }
    return { rows: rows.rows, byType };
  }

  private async upsertDocument(
    agendaId: string,
    docType: MeetingDocType,
    content: any,
    user: AuthUser,
  ) {
    return this.db.one<any>(
      `INSERT INTO ops.agenda_documents (agenda_id, institution_id, doc_type, content, created_by)
       VALUES ($1::uuid, $2::uuid, $3, $4::jsonb, $5::uuid)
       ON CONFLICT (agenda_id, doc_type)
       DO UPDATE SET content = EXCLUDED.content, updated_at = NOW()
       RETURNING id, agenda_id, doc_type, content, created_by, created_at, updated_at`,
      [agendaId, user.institutionId, docType, JSON.stringify(content), user.id],
    );
  }

  async saveDocument(
    agendaId: string,
    rawDocType: string,
    content: unknown,
    user: AuthUser,
  ) {
    const docType = this.normalizeDocType(rawDocType);
    if (!content || typeof content !== 'object' || Array.isArray(content)) {
      throw new BadRequestException('Document content must be a JSON object');
    }
    const agenda = await this.requireAgendaAccess(agendaId, user);
    if (!this.canEditDocument(agenda, user)) {
      throw new ForbiddenException(
        'Only the event creator, the Principal, or members with agenda-edit access can save this document',
      );
    }

    const { byType } = await this.loadDocContents(
      agendaId,
      user.institutionId!,
    );
    byType[docType] = content as any;
    const reconciled = reconcileDocs(byType, docType);

    let saved: any = null;
    for (const type of ['NOTICE', 'AGENDA', 'MINUTES'] as MeetingDocType[]) {
      const next = reconciled[type];
      if (!next) continue;
      const changed = JSON.stringify(next) !== JSON.stringify(byType[type]);
      if (type === docType || changed) {
        const row = await this.upsertDocument(agendaId, type, next, user);
        if (type === docType) saved = row;
      }
    }

    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.id,
      action: 'AGENDA_UPDATED',
      entityType: 'agenda',
      entityId: agendaId,
      metadata: { document: docType },
    });

    return saved;
  }

  async getDocument(agendaId: string, rawDocType: string, user: AuthUser) {
    const docType = this.normalizeDocType(rawDocType);
    await this.requireAgendaAccess(agendaId, user);
    const { rows, byType } = await this.loadDocContents(
      agendaId,
      user.institutionId!,
    );
    const row = rows.find((r: any) => r.doc_type === docType);
    if (!row) return null;
    const reconciled = reconcileDocs(byType);
    return { ...row, content: reconciled[docType] ?? row.content };
  }

  async listDocuments(agendaId: string, user: AuthUser) {
    await this.requireAgendaAccess(agendaId, user);
    const { rows, byType } = await this.loadDocContents(
      agendaId,
      user.institutionId!,
    );
    const reconciled = reconcileDocs(byType);
    return rows.map((row: any) => ({
      ...row,
      content: reconciled[row.doc_type as MeetingDocType] ?? row.content,
    }));
  }

  // ─── Read receipts ───────────────────────────────────────────────────────

  private async isAudienceMember(agendaId: string, user: AuthUser): Promise<boolean> {
    const row = await this.db.maybeOne(
      `SELECT 1 AS ok FROM ops.agendas ag
        WHERE ag.id = $1::uuid AND ag.institution_id = $2::uuid
          AND (
            NOT EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = ag.id)
            OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = ag.id AND at.target_type = 'ALL')
            OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = ag.id AND at.target_type = 'DEPARTMENT' AND at.target_id = $3::uuid)
            OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = ag.id AND at.target_type IN ('DESIGNATION', 'ROLE') AND at.target_id = $4::uuid)
            OR EXISTS (SELECT 1 FROM ops.agenda_targets at
                       JOIN core.committee_users cu ON cu.committee_id = at.target_id AND cu.account_id = $5::uuid
                       WHERE at.agenda_id = ag.id AND at.target_type = 'COMMITTEE')
            OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = ag.id AND at.target_type = 'INDIVIDUAL' AND at.target_id = $5::uuid)
            OR EXISTS (SELECT 1 FROM ops.agenda_targets at WHERE at.agenda_id = ag.id AND at.target_type = 'CLASS'
                       AND (at.target_id = $6::uuid
                            OR (at.target_id IS NULL AND at.year_of_study IS NOT NULL AND at.year_of_study = $7)))
          )`,
      [
        agendaId,
        user.institutionId,
        user.departmentId ?? null,
        user.designationId ?? null,
        user.id,
        user.cohortId ?? null,
        user.memberships?.find((m) => m.institutionId === user.institutionId)
          ?.yearOfStudy ?? null,
      ],
    );
    return !!row;
  }

  private ensureCanManageReads(agenda: any, user: AuthUser): void {
    if (agenda.created_by !== user.id && !this.isPrincipalLike(user)) {
      throw new ForbiddenException(
        'Only the event creator or the Principal can view readers of this event',
      );
    }
  }

  private async signatureUrlFor(key: string | null): Promise<string | null> {
    if (!key) return null;
    try {
      return await this.supabase.createSignedDownload(
        this.supabase.signaturesBucket(),
        key,
        900,
      );
    } catch {
      return null;
    }
  }

  async markRead(agendaId: string, user: AuthUser) {
    const agenda = await this.requireAgendaAccess(agendaId, user);
    if (agenda.created_by === user.id) {
      throw new BadRequestException(
        'Event creators are not counted as readers of their own event',
      );
    }
    if (!(await this.isAudienceMember(agendaId, user))) {
      throw new ForbiddenException(
        'Only invited members can mark this event as read',
      );
    }
    await this.db.query(
      `INSERT INTO ops.agenda_reads (id, agenda_id, institution_id, account_id)
       VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid)
       ON CONFLICT (agenda_id, account_id) DO NOTHING`,
      [uuidv4(), agendaId, user.institutionId, user.id],
    );

    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.id,
      action: 'AGENDA_READ',
      entityType: 'agenda',
      entityId: agendaId,
      metadata: {},
    });

    return this.getOwnRead(agendaId, user);
  }

  async getOwnRead(agendaId: string, user: AuthUser) {
    await this.requireAgendaAccess(agendaId, user);
    const row = await this.db.maybeOne<any>(
      `SELECT id, agenda_id, account_id, read_at
       FROM ops.agenda_reads
       WHERE agenda_id = $1::uuid AND account_id = $2::uuid AND institution_id = $3::uuid LIMIT 1`,
      [agendaId, user.id, user.institutionId],
    );
    return { read: !!row, readAt: row?.read_at || null };
  }

  async listReads(agendaId: string, user: AuthUser) {
    const agenda = await this.requireAgendaAccess(agendaId, user);
    this.ensureCanManageReads(agenda, user);

    let orderCommitteeId: string | null = agenda.committee_id || null;
    if (!orderCommitteeId) {
      const target = await this.db.maybeOne<any>(
        `SELECT target_id FROM ops.agenda_targets
          WHERE agenda_id = $1::uuid AND target_type = 'COMMITTEE' AND target_id IS NOT NULL LIMIT 1`,
        [agendaId],
      );
      orderCommitteeId = target?.target_id || null;
    }

    const result = await this.db.query<any>(
      `SELECT r.id, r.agenda_id, r.account_id, r.read_at,
              a.full_name, a.email, m.barcode_value, m.prefix, hr.signature_s3_key,
              des.name AS designation_name, d.name AS department_name
       FROM ops.agenda_reads r
       JOIN core.accounts a ON a.id = r.account_id
       LEFT JOIN core.institution_memberships m
              ON m.account_id = r.account_id AND m.institution_id = r.institution_id
       LEFT JOIN core.designations des ON des.id = m.designation_id
       LEFT JOIN core.departments d ON d.id = m.department_id
       LEFT JOIN core.staff_hr_profiles hr
              ON hr.account_id = r.account_id AND hr.institution_id = r.institution_id
       LEFT JOIN core.committee_users hcu
              ON hcu.committee_id = $4::uuid AND hcu.account_id = r.account_id
       WHERE r.agenda_id = $1::uuid AND r.institution_id = $2::uuid
         AND r.account_id <> $3::uuid
       ORDER BY hcu.sort_order NULLS LAST, r.read_at`,
      [agendaId, user.institutionId, agenda.created_by, orderCommitteeId],
    );

    const readers = await Promise.all(
      result.rows.map(async (row: any) => ({
        userId: row.account_id,
        name: displayName(row),
        email: row.email,
        barcodeValue: row.barcode_value,
        roleDisplayName: row.designation_name,
        departmentName: row.department_name,
        readAt: row.read_at,
        signatureUrl: await this.signatureUrlFor(row.signature_s3_key),
      })),
    );
    return { agendaId, title: agenda.title, total: readers.length, readers };
  }

  // ─── PDF flow (Supabase Storage, tenant-prefixed keys) ───────────────────

  private pdfPath(institutionId: string, agendaId: string): string {
    return `${institutionId}/agendas/${agendaId}/agenda.pdf`;
  }

  async generatePdfUploadUrl(agendaId: string, user: AuthUser) {
    await this.requireAgendaAccess(agendaId, user);
    const objectKey = this.pdfPath(user.institutionId!, agendaId);
    const upload = await this.supabase.createSignedUpload(
      this.supabase.agendasBucket(),
      objectKey,
      true,
    );
    return {
      uploadUrl: upload.signedUrl,
      token: upload.token,
      objectKey,
      expiresIn: 900,
      message: 'Upload PDF directly to this URL using HTTP PUT',
    };
  }

  async confirmPdfUpload(
    agendaId: string,
    dto: {
      pdfObjectKey: string;
      pdfOriginalName: string;
      pdfSize: number;
      pdfMimeType?: string;
    },
    user: AuthUser,
  ) {
    await this.requireAgendaAccess(agendaId, user);

    if (dto.pdfSize > this.maxPdfSizeBytes) {
      throw new BadRequestException(
        `PDF exceeds maximum size of ${this.config.get('MAX_PDF_SIZE_MB') || 20}MB`,
      );
    }
    const expectedKey = this.pdfPath(user.institutionId!, agendaId);
    if (dto.pdfObjectKey !== expectedKey) {
      throw new BadRequestException('Invalid PDF object key');
    }
    const exists = await this.supabase.objectExists(
      this.supabase.agendasBucket(),
      dto.pdfObjectKey,
    );
    if (!exists) {
      throw new BadRequestException(
        'Uploaded PDF not found in storage — upload it first, then confirm',
      );
    }

    const agenda = await this.db.one<any>(
      `UPDATE ops.agendas
        SET pdf_object_key = $1, pdf_original_name = $2, pdf_size = $3,
            pdf_mime_type = $4, pdf_version = COALESCE(pdf_version, 0) + 1,
            updated_at = NOW()
        WHERE id = $5::uuid AND institution_id = $6::uuid
        RETURNING *`,
      [
        dto.pdfObjectKey,
        dto.pdfOriginalName,
        dto.pdfSize,
        dto.pdfMimeType || 'application/pdf',
        agendaId,
        user.institutionId,
      ],
    );

    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.id,
      action: 'AGENDA_PDF_UPLOADED',
      entityType: 'agenda',
      entityId: agendaId,
      metadata: { fileName: dto.pdfOriginalName, size: dto.pdfSize },
    });

    return agenda;
  }

  async getPdfSignedUrl(agendaId: string, user: AuthUser) {
    const agenda = await this.requireAgendaAccess(agendaId, user);
    if (!agenda.pdf_object_key) {
      throw new NotFoundException('No PDF uploaded for this agenda');
    }
    const signedUrl = await this.supabase.createSignedDownload(
      this.supabase.agendasBucket(),
      agenda.pdf_object_key,
      900,
    );

    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.id,
      action: 'AGENDA_PDF_VIEWED',
      entityType: 'agenda',
      entityId: agendaId,
      metadata: {},
    });

    return {
      signedUrl,
      expiresIn: 900,
      fileName: agenda.pdf_original_name,
    };
  }
}
