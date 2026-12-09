import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import {
  CAPABILITIES,
  expandPermissionNames,
} from '../../common/capabilities';
import {
  CreateCreatorPermissionDto,
  UpdateCreatorPermissionDto,
} from './dto/org.dto';

const CANONICAL = new Set<string>(Object.values(CAPABILITIES));

/**
 * Salary / staff-profile permissions an Accounts Manager may delegate
 * (legacy SMCE rule preserved from permission-grants.service.ts).
 */
const SALARY_GRANTABLE = new Set<string>([
  CAPABILITIES.PAYROLL_SLIP_VIEW_OWN,
  CAPABILITIES.PAYROLL_SLIP_APPROVE_OWN,
  CAPABILITIES.PAYROLL_CYCLE_MANAGE,
  CAPABILITIES.PAYROLL_ENTRY_EDIT,
  CAPABILITIES.PAYROLL_EXPORT,
  CAPABILITIES.STAFF_PII_EDIT,
]);

@Injectable()
export class GrantsService {
  private readonly logger = new Logger(GrantsService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  // ─── Permission catalogue ────────────────────────────────────────────────

  catalog() {
    const groups: Record<string, string[]> = {
      lms: [],
      prep: [],
      events: [],
      attendance: [],
      exam: [],
      payroll: [],
      organization: [],
      copilot: [],
      platform: [],
    };
    for (const capability of CANONICAL) {
      if (capability.startsWith('lms.')) groups.lms.push(capability);
      else if (capability.startsWith('prep.')) groups.prep.push(capability);
      else if (capability.startsWith('events.')) groups.events.push(capability);
      else if (capability.startsWith('attendance.')) groups.attendance.push(capability);
      else if (capability.startsWith('exam_ops.')) groups.exam.push(capability);
      else if (capability.startsWith('payroll.') || capability === CAPABILITIES.STAFF_PII_EDIT)
        groups.payroll.push(capability);
      else if (capability.startsWith('org.')) groups.organization.push(capability);
      else if (capability.startsWith('copilot.')) groups.copilot.push(capability);
      else groups.platform.push(capability);
    }
    return { data: Object.values(groups).flat(), groups };
  }

  async myPermissions(user: AuthUser) {
    return {
      capabilities: user.capabilities,
      permissions: user.permissions,
    };
  }

  // ─── Creator permissions (agenda / attendance scopes) ────────────────────

  async listCreatorPermissions(user: AuthUser) {
    const rows = await this.db
      .query(
        `select cp.id, cp.account_id, cp.department_id, cp.committee_id,
                cp.can_create_agenda, cp.can_edit_agenda,
                cp.can_scan_attendance, cp.can_view_department_staff,
                cp.can_view_department_events, cp.can_view_committee_events,
                cp.valid_from, cp.valid_until, cp.is_active,
                cp.revoked_at, cp.created_at,
                a.full_name, a.email, a.avatar_no,
                d.code as designation_code, d.name as designation_name,
                m.department_id as home_department_id,
                home_dep.name as home_department_name,
                scope_dep.name as scope_department_name,
                com.name as scope_committee_name,
                granter.full_name as granted_by_name
           from core.creator_permissions cp
           join core.accounts a on a.id = cp.account_id
           left join core.institution_memberships m
             on m.account_id = cp.account_id
            and m.institution_id = cp.institution_id
           left join core.designations d on d.id = m.designation_id
           left join core.departments home_dep on home_dep.id = m.department_id
           left join core.departments scope_dep on scope_dep.id = cp.department_id
           left join core.committees com on com.id = cp.committee_id
           left join core.accounts granter on granter.id = cp.granted_by
          where cp.institution_id = $1
          order by cp.created_at desc`,
        [user.institutionId],
      )
      .then((result) => result.rows);
    return { data: rows };
  }

  async upsertCreatorPermission(
    user: AuthUser,
    dto: CreateCreatorPermissionDto,
  ) {
    this.assertCanGrantCreator(user);
    await this.assertGrantableAccount(user.institutionId!, dto.accountId, {
      forbidSelf: true,
      actorAccountId: user.accountId,
    });
    if (dto.departmentId && dto.committeeId) {
      throw new BadRequestException(
        'A grant can target a department or a committee, not both',
      );
    }
    if (dto.departmentId) {
      await this.assertDepartment(user.institutionId!, dto.departmentId);
    }
    if (dto.committeeId) {
      await this.assertCommittee(user.institutionId!, dto.committeeId);
    }

    const existing = await this.db.maybeOne<{ id: string }>(
      `select id from core.creator_permissions
        where institution_id = $1
          and account_id = $2
          and department_id is not distinct from $3::uuid
          and committee_id is not distinct from $4::uuid
        order by created_at desc
        limit 1`,
      [
        user.institutionId,
        dto.accountId,
        dto.departmentId ?? null,
        dto.committeeId ?? null,
      ],
    );

    const flags = {
      canCreateAgenda: dto.canCreateAgenda ?? false,
      canEditAgenda: dto.canEditAgenda ?? false,
      canScanAttendance: dto.canScanAttendance ?? false,
      canViewDepartmentStaff: dto.canViewDepartmentStaff ?? false,
      canViewDepartmentEvents: dto.canViewDepartmentEvents ?? false,
      canViewCommitteeEvents: dto.canViewCommitteeEvents ?? false,
    };

    const values = [
      flags.canCreateAgenda,
      flags.canEditAgenda,
      flags.canScanAttendance,
      flags.canViewDepartmentStaff,
      flags.canViewDepartmentEvents,
      flags.canViewCommitteeEvents,
      dto.validFrom ? new Date(dto.validFrom) : new Date(),
      dto.validUntil ? new Date(dto.validUntil) : null,
      user.accountId,
    ];

    const row = existing
      ? await this.db.one(
          `update core.creator_permissions
              set can_create_agenda = $1,
                  can_edit_agenda = $2,
                  can_scan_attendance = $3,
                  can_view_department_staff = $4,
                  can_view_department_events = $5,
                  can_view_committee_events = $6,
                  valid_from = $7,
                  valid_until = $8,
                  granted_by = $9,
                  is_active = true,
                  revoked_at = null,
                  revoked_by = null
            where id = $10 and institution_id = $11
            returning *`,
          [...values, existing.id, user.institutionId],
        )
      : await this.db.one(
          `insert into core.creator_permissions
             (institution_id, account_id, department_id, committee_id,
              can_create_agenda, can_edit_agenda, can_scan_attendance,
              can_view_department_staff, can_view_department_events,
              can_view_committee_events, valid_from, valid_until, granted_by)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
           returning *`,
          [
            user.institutionId,
            dto.accountId,
            dto.departmentId ?? null,
            dto.committeeId ?? null,
            ...values,
          ],
        );

    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'CREATOR_PERMISSION_GRANTED',
      entityType: 'creator_permission',
      entityId: row.id,
      metadata: {
        accountId: dto.accountId,
        ...flags,
        departmentId: dto.departmentId ?? null,
        committeeId: dto.committeeId ?? null,
      },
    });
    return row;
  }

  async updateCreatorPermission(
    user: AuthUser,
    id: string,
    dto: UpdateCreatorPermissionDto,
  ) {
    this.assertCanGrantCreator(user);
    const existing = await this.db.maybeOne<Record<string, any>>(
      'select * from core.creator_permissions where id = $1 and institution_id = $2',
      [id, user.institutionId],
    );
    if (!existing) throw new NotFoundException('Creator permission not found');
    if (dto.departmentId) {
      await this.assertDepartment(user.institutionId!, dto.departmentId);
    }
    if (dto.committeeId) {
      await this.assertCommittee(user.institutionId!, dto.committeeId);
    }
    if (dto.isActive === false) {
      return this.revokeCreatorPermission(user, id);
    }

    const fields: string[] = [];
    const values: unknown[] = [];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      fields.push(sql.replace('?', `$${values.length}`));
    };
    if (dto.departmentId !== undefined) push('department_id = ?', dto.departmentId);
    if (dto.committeeId !== undefined) push('committee_id = ?', dto.committeeId);
    if (dto.canCreateAgenda !== undefined)
      push('can_create_agenda = ?', dto.canCreateAgenda);
    if (dto.canEditAgenda !== undefined)
      push('can_edit_agenda = ?', dto.canEditAgenda);
    if (dto.canScanAttendance !== undefined)
      push('can_scan_attendance = ?', dto.canScanAttendance);
    if (dto.canViewDepartmentStaff !== undefined)
      push('can_view_department_staff = ?', dto.canViewDepartmentStaff);
    if (dto.canViewDepartmentEvents !== undefined)
      push('can_view_department_events = ?', dto.canViewDepartmentEvents);
    if (dto.canViewCommitteeEvents !== undefined)
      push('can_view_committee_events = ?', dto.canViewCommitteeEvents);
    if (dto.validFrom !== undefined)
      push('valid_from = ?', dto.validFrom ? new Date(dto.validFrom) : new Date());
    if (dto.validUntil !== undefined)
      push('valid_until = ?', dto.validUntil ? new Date(dto.validUntil) : null);
    if (dto.isActive === true) {
      fields.push('is_active = true');
      fields.push('revoked_at = null');
      fields.push('revoked_by = null');
    }
    if (fields.length === 0) return existing;
    values.push(id, user.institutionId);
    const row = await this.db.one(
      `update core.creator_permissions set ${fields.join(', ')}
        where id = $${values.length - 1} and institution_id = $${values.length}
        returning *`,
      values,
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'CREATOR_PERMISSION_UPDATED',
      entityType: 'creator_permission',
      entityId: id,
      metadata: dto,
    });
    return row;
  }

  async revokeCreatorPermission(user: AuthUser, id: string) {
    this.assertCanGrantCreator(user);
    const row = await this.db.maybeOne(
      `update core.creator_permissions
          set is_active = false, revoked_at = now(), revoked_by = $1
        where id = $2 and institution_id = $3
        returning *`,
      [user.accountId, id, user.institutionId],
    );
    if (!row) throw new NotFoundException('Creator permission not found');
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'CREATOR_PERMISSION_REVOKED',
      entityType: 'creator_permission',
      entityId: id,
    });
    return { message: 'Creator permission revoked' };
  }

  // ─── User-level permission grants ────────────────────────────────────────

  async listUserGrants(user: AuthUser, accountId: string) {
    this.assertCanGrant(user, []);
    await this.assertGrantableAccount(user.institutionId!, accountId, {
      forbidSelf: false,
      allowPrincipal: true,
      actorAccountId: user.accountId,
    });
    const rows = await this.db
      .query<{ permission_name: string }>(
        `select permission_name from core.user_permission_grants
          where institution_id = $1 and account_id = $2
            and is_active = true and revoked_at is null
          order by permission_name`,
        [user.institutionId, accountId],
      )
      .then((result) => result.rows.map((row) => row.permission_name));
    return { permissions: rows };
  }

  async setUserGrants(
    user: AuthUser,
    accountId: string,
    permissionNames: string[],
  ) {
    const canonical = this.normalizeGrantNames(permissionNames);
    this.assertCanGrant(user, canonical);
    await this.assertGrantableAccount(user.institutionId!, accountId, {
      forbidSelf: true,
      actorAccountId: user.accountId,
    });

    const current = await this.db
      .query<{ permission_name: string }>(
        `select permission_name from core.user_permission_grants
          where institution_id = $1 and account_id = $2
            and is_active = true and revoked_at is null`,
        [user.institutionId, accountId],
      )
      .then((result) => result.rows.map((row) => row.permission_name));

    const toAdd = canonical.filter((name) => !current.includes(name));
    const toRemove = current.filter((name) => !canonical.includes(name));

    await this.db.transaction(async (client) => {
      if (toRemove.length > 0) {
        await client.query(
          `update core.user_permission_grants
              set is_active = false, revoked_at = now()
            where institution_id = $1 and account_id = $2
              and permission_name = any($3::text[])
              and is_active = true`,
          [user.institutionId, accountId, toRemove],
        );
      }
      for (const name of toAdd) {
        await client.query(
          `insert into core.user_permission_grants
             (institution_id, account_id, permission_name, granted_by)
           values ($1, $2, $3, $4)
           on conflict (institution_id, account_id, permission_name)
             where is_active
             do update set granted_by = excluded.granted_by,
                           revoked_at = null,
                           is_active = true`,
          [user.institutionId, accountId, name, user.accountId],
        );
      }
    });

    if (toAdd.length > 0 || toRemove.length > 0) {
      await this.audit.record({
        institutionId: user.institutionId,
        actorAccountId: user.accountId,
        action: 'USER_PERMISSION_GRANTS_UPDATED',
        entityType: 'user_permission_grant',
        entityId: accountId,
        metadata: { added: toAdd, removed: toRemove },
      });
    }
    return this.listUserGrants(user, accountId);
  }

  // ─── Designation-level permission grants ─────────────────────────────────

  async listDesignationGrants(user: AuthUser, designationId: string) {
    this.assertCanGrant(user, []);
    await this.assertGrantableDesignation(user.institutionId!, designationId);
    const rows = await this.db
      .query<{ permission_name: string }>(
        `select permission_name from core.designation_permission_grants
          where institution_id = $1 and designation_id = $2
          order by permission_name`,
        [user.institutionId, designationId],
      )
      .then((result) => result.rows.map((row) => row.permission_name));
    return { permissions: rows };
  }

  async setDesignationGrants(
    user: AuthUser,
    designationId: string,
    permissionNames: string[],
  ) {
    const canonical = this.normalizeGrantNames(permissionNames);
    this.assertCanGrant(user, canonical);
    await this.assertGrantableDesignation(user.institutionId!, designationId);

    const current = await this.db
      .query<{ permission_name: string }>(
        `select permission_name from core.designation_permission_grants
          where institution_id = $1 and designation_id = $2`,
        [user.institutionId, designationId],
      )
      .then((result) => result.rows.map((row) => row.permission_name));

    const toAdd = canonical.filter((name) => !current.includes(name));
    const toRemove = current.filter((name) => !canonical.includes(name));

    await this.db.transaction(async (client) => {
      if (toRemove.length > 0) {
        await client.query(
          `delete from core.designation_permission_grants
            where institution_id = $1 and designation_id = $2
              and permission_name = any($3::text[])`,
          [user.institutionId, designationId, toRemove],
        );
      }
      for (const name of toAdd) {
        await client.query(
          `insert into core.designation_permission_grants
             (institution_id, designation_id, permission_name, granted_by)
           values ($1, $2, $3, $4)
           on conflict (designation_id, permission_name)
           do update set granted_by = excluded.granted_by`,
          [user.institutionId, designationId, name, user.accountId],
        );
      }
    });

    if (toAdd.length > 0 || toRemove.length > 0) {
      await this.audit.record({
        institutionId: user.institutionId,
        actorAccountId: user.accountId,
        action: 'DESIGNATION_PERMISSION_GRANTS_UPDATED',
        entityType: 'designation_permission_grant',
        entityId: designationId,
        metadata: { added: toAdd, removed: toRemove },
      });
    }
    return this.listDesignationGrants(user, designationId);
  }

  // ─── Guards / helpers ────────────────────────────────────────────────────

  private normalizeGrantNames(names: string[]): string[] {
    const result = new Set<string>();
    for (const raw of names ?? []) {
      const name = `${raw ?? ''}`.trim();
      if (!name) continue;
      const expanded = expandPermissionNames([name]);
      for (const capability of expanded) {
        if (capability === CAPABILITIES.PLATFORM_TENANTS_MANAGE) {
          throw new BadRequestException(
            'Platform capabilities cannot be granted to tenant members',
          );
        }
        if (!CANONICAL.has(capability)) {
          throw new BadRequestException(`Unknown permission "${name}"`);
        }
        result.add(capability);
      }
    }
    return [...result];
  }

  private assertCanGrant(user: AuthUser, requested: string[]) {
    if (user.isPlatformAdmin) return;
    if (user.capabilities.includes(CAPABILITIES.ORG_PERMISSIONS_GRANT)) return;

    const isAccountsManager =
      user.designationCode === 'ACCOUNTS_MANAGER' ||
      user.designationCode === 'ACCOUNTS';
    if (isAccountsManager) {
      const outside = requested.filter((name) => !SALARY_GRANTABLE.has(name));
      if (outside.length > 0) {
        throw new ForbiddenException({
          code: 'CAPABILITY_DENIED',
          message:
            'Accounts can only grant salary and staff-profile permissions',
          details: { blocked: outside },
        });
      }
      return;
    }
    throw new ForbiddenException({
      code: 'CAPABILITY_DENIED',
      message: 'Only the Principal, Dean or Accounts can grant permissions',
      details: { required: [CAPABILITIES.ORG_PERMISSIONS_GRANT] },
    });
  }

  private assertCanGrantCreator(user: AuthUser) {
    if (user.isPlatformAdmin) return;
    if (
      user.capabilities.includes(CAPABILITIES.EVENTS_ASSIGN_CREATOR) ||
      user.capabilities.includes(CAPABILITIES.ORG_PERMISSIONS_GRANT)
    ) {
      return;
    }
    throw new ForbiddenException({
      code: 'CAPABILITY_DENIED',
      message: 'Only leadership can assign creator permissions',
      details: { required: [CAPABILITIES.EVENTS_ASSIGN_CREATOR] },
    });
  }

  private async assertGrantableAccount(
    institutionId: string,
    accountId: string,
    options: {
      forbidSelf: boolean;
      allowPrincipal?: boolean;
      actorAccountId: string;
    },
  ) {
    const target = await this.db.maybeOne<{
      account_id: string;
      persona: string;
      status: string;
      designation_code: string | null;
      designation_name: string | null;
    }>(
      `select m.account_id, m.persona, m.status,
              d.code as designation_code, d.name as designation_name
         from core.institution_memberships m
         left join core.designations d on d.id = m.designation_id
        where m.institution_id = $1 and m.account_id = $2
        limit 1`,
      [institutionId, accountId],
    );
    if (!target || target.status !== 'active') {
      throw new NotFoundException('Member not found in your institution');
    }
    if (options.forbidSelf && accountId === options.actorAccountId) {
      throw new ForbiddenException('You cannot change your own permission grants');
    }
    if (
      !options.allowPrincipal &&
      (target.designation_code === 'PRINCIPAL' ||
        target.persona === 'institution_owner')
    ) {
      throw new ForbiddenException(
        'The Principal already holds all permissions',
      );
    }
  }

  private async assertGrantableDesignation(
    institutionId: string,
    designationId: string,
  ) {
    const row = await this.db.maybeOne<{ id: string; code: string }>(
      `select id, code from core.designations
        where id = $1 and institution_id = $2`,
      [designationId, institutionId],
    );
    if (!row) throw new NotFoundException('Designation not found');
    if (row.code === 'PRINCIPAL') {
      throw new ForbiddenException(
        'The Principal already holds all permissions',
      );
    }
  }

  private async assertDepartment(institutionId: string, departmentId: string) {
    const row = await this.db.maybeOne(
      'select 1 from core.departments where id = $1 and institution_id = $2',
      [departmentId, institutionId],
    );
    if (!row) throw new BadRequestException('Department not found');
  }

  private async assertCommittee(institutionId: string, committeeId: string) {
    const row = await this.db.maybeOne(
      'select 1 from core.committees where id = $1 and institution_id = $2',
      [committeeId, institutionId],
    );
    if (!row) throw new BadRequestException('Committee not found');
  }
}
