import { Injectable, Logger } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { CAPABILITIES } from '../../common/capabilities';
import { UpdateInstitutionDto } from './dto/org.dto';

@Injectable()
export class InstitutionsService {
  private readonly logger = new Logger(InstitutionsService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  async getMine(user: AuthUser) {
    const institution = await this.db.one(
      `select i.id, i.name, i.slug, i.email, i.status, i.timezone,
              i.settings, i.invite_enabled, i.is_active,
              i.created_at, i.updated_at,
              (select count(*)::int from core.institution_memberships m
                where m.institution_id = i.id and m.status = 'active') as active_members,
              (select count(*)::int from core.departments d
                where d.institution_id = i.id and d.is_active = true) as departments,
              (select count(*)::int from core.designations dg
                where dg.institution_id = i.id and dg.is_active = true) as designations,
              (select count(*)::int from core.committees c
                where c.institution_id = i.id and c.is_active = true) as committees,
              (select count(*)::int from lms.subjects s
                where s.institution_id = i.id and s.is_active = true) as subjects
         from core.institutions i
        where i.id = $1`,
      [user.institutionId],
    );

    const canManage =
      user.isPlatformAdmin ||
      user.capabilities.includes(CAPABILITIES.ORG_USERS_MANAGE);
    if (canManage) {
      const invite = await this.db.maybeOne<{ invite_code: string }>(
        'select invite_code from core.institutions where id = $1',
        [user.institutionId],
      );
      return { ...institution, inviteCode: invite?.invite_code ?? null };
    }

    const { settings, ...safe } = institution as Record<string, any>;
    return {
      ...safe,
      settings: {
        branding: settings?.branding ?? null,
        documentPrefix: settings?.documentPrefix ?? null,
      },
    };
  }

  async updateMine(user: AuthUser, dto: UpdateInstitutionDto) {
    const fields: string[] = [];
    const values: unknown[] = [];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      fields.push(sql.replace('?', `$${values.length}`));
    };
    if (dto.name !== undefined) push('name = ?', dto.name.trim());
    if (dto.email !== undefined) push('email = ?', dto.email.trim().toLowerCase());
    if (dto.timezone !== undefined) push('timezone = ?', dto.timezone.trim());
    if (dto.settings !== undefined) {
      values.push(dto.settings);
      fields.push(`settings = coalesce(settings, '{}'::jsonb) || $${values.length}::jsonb`);
    }
    if (fields.length === 0) {
      return this.getMine(user);
    }
    values.push(user.institutionId);
    await this.db.query(
      `update core.institutions set ${fields.join(', ')} where id = $${values.length}`,
      values,
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'INSTITUTION_UPDATED',
      entityType: 'institution',
      entityId: user.institutionId,
      metadata: dto,
    });
    return this.getMine(user);
  }

  async regenerateInviteCode(user: AuthUser) {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const code = this.generateCode(8);
      const collision = await this.db.maybeOne(
        `select 1 from core.institutions where invite_code = $1
         union all
         select 1 from core.invitations where code = $1
         limit 1`,
        [code],
      );
      if (collision) continue;
      const row = await this.db.one<{ invite_code: string }>(
        `update core.institutions set invite_code = $1
          where id = $2 returning invite_code`,
        [code, user.institutionId],
      );
      await this.audit.record({
        institutionId: user.institutionId,
        actorAccountId: user.accountId,
        action: 'INVITE_CODE_REGENERATED',
        entityType: 'institution',
        entityId: user.institutionId,
      });
      return { inviteCode: row.invite_code };
    }
    return { inviteCode: this.generateCode(12) };
  }

  async updateInviteSettings(
    user: AuthUser,
    dto: { inviteEnabled?: boolean; autoApproveMembers?: boolean },
  ) {
    const current = await this.db.one<{ settings: Record<string, any> }>(
      'select settings from core.institutions where id = $1',
      [user.institutionId],
    );
    const settings = { ...(current.settings ?? {}) };
    if (dto.autoApproveMembers !== undefined) {
      settings.autoApproveMembers = dto.autoApproveMembers;
    }
    const row = await this.db.one(
      `update core.institutions
          set invite_enabled = coalesce($1, invite_enabled),
              settings = $2
        where id = $3
        returning id, invite_enabled, settings`,
      [dto.inviteEnabled ?? null, settings, user.institutionId],
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'INVITE_SETTINGS_UPDATED',
      entityType: 'institution',
      entityId: user.institutionId,
      metadata: dto,
    });
    return row;
  }

  async overview(user: AuthUser) {
    const [
      personas,
      statuses,
      counts,
      pending,
      modules,
      subscription,
      usage,
      upcoming,
    ] = await Promise.all([
      this.db
        .query<{ persona: string; count: string }>(
          `select persona, count(*)::text as count
             from core.institution_memberships
            where institution_id = $1
            group by persona`,
          [user.institutionId],
        )
        .then((result) => result.rows),
      this.db
        .query<{ status: string; count: string }>(
          `select status, count(*)::text as count
             from core.institution_memberships
            where institution_id = $1
            group by status`,
          [user.institutionId],
        )
        .then((result) => result.rows),
      this.db.one<{
        departments: string;
        cohorts: string;
        designations: string;
        committees: string;
        subjects: string;
        memberships: string;
      }>(
        `select
           (select count(*)::text from core.departments where institution_id = $1) as departments,
           (select count(*)::text from core.cohorts where institution_id = $1) as cohorts,
           (select count(*)::text from core.designations where institution_id = $1) as designations,
           (select count(*)::text from core.committees where institution_id = $1) as committees,
           (select count(*)::text from lms.subjects where institution_id = $1) as subjects,
           (select count(*)::text from core.institution_memberships where institution_id = $1) as memberships`,
        [user.institutionId],
      ),
      this.db
        .query(
          `select m.id, m.account_id, m.persona, m.status, m.created_at,
                  a.full_name, a.email, a.avatar_no,
                  d.code as designation_code, d.name as designation_name,
                  dep.name as department_name
             from core.institution_memberships m
             join core.accounts a on a.id = m.account_id
             left join core.designations d on d.id = m.designation_id
             left join core.departments dep on dep.id = m.department_id
            where m.institution_id = $1 and m.status = 'pending'
            order by m.created_at
            limit 20`,
          [user.institutionId],
        )
        .then((result) => result.rows),
      this.db
        .query<{ module_key: string }>(
          `select module_key from core.institution_entitlements
            where institution_id = $1 and is_enabled = true
              and disabled_at is null`,
          [user.institutionId],
        )
        .then((result) => result.rows.map((row) => row.module_key)),
      this.db.maybeOne(
        `select s.status, s.current_period_end,
                p.code as plan_code, p.name as plan_name, p.max_students,
                p.max_staff, p.ai_tokens_monthly, p.storage_bytes
           from core.institution_subscriptions s
           join core.saas_plans p on p.id = s.plan_id
          where s.institution_id = $1
          order by s.created_at desc limit 1`,
        [user.institutionId],
      ),
      this.db.maybeOne(
        `select period_start, ai_tokens_used, storage_bytes_used, active_seats
           from core.institution_usage_counters
          where institution_id = $1 order by period_start desc limit 1`,
        [user.institutionId],
      ),
      this.db
        .query(
          `select id, title, agenda_date, start_time, end_time, status, venue
             from ops.agendas
            where institution_id = $1 and status = 'PUBLISHED'
              and agenda_date >= current_date
            order by agenda_date, start_time
            limit 5`,
          [user.institutionId],
        )
        .then((result) => result.rows),
    ]);

    return {
      institution: await this.getMine(user),
      members: { personas, statuses },
      counts: Object.fromEntries(
        Object.entries(counts ?? {}).map(([key, value]) => [key, Number(value)]),
      ),
      pendingMemberships: pending,
      enabledModules: modules,
      subscription,
      usage,
      upcomingEvents: upcoming,
    };
  }

  private generateCode(length: number): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let index = 0; index < length; index += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return code;
  }
}
