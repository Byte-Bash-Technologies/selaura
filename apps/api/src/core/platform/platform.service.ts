import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseAuthService } from '../../supabase/supabase-auth.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { MODULE_KEYS } from '../../common/capabilities';
import { buildUpdate } from '../../common/utils/sql';
import { normalizePage, pageMeta } from '../../common/utils/pagination';
import { DEFAULT_DESIGNATIONS } from '../auth/designations.constants';
import {
  CreatePlanDto,
  CreateTenantDto,
  RecordUsageDto,
  UpdatePlanDto,
  UpdateTenantDto,
  UpsertSubscriptionDto,
} from './dto/platform.dto';

interface TenantRow {
  id: string;
  name: string;
  slug: string;
  invite_code: string | null;
}

@Injectable()
export class PlatformService {
  private readonly logger = new Logger(PlatformService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
    private readonly supabaseAuth: SupabaseAuthService,
  ) {}

  // ─── Tenants ─────────────────────────────────────────────────────────────

  async listTenants(query: Record<string, any>) {
    const { page, limit, offset } = normalizePage(query);
    const where: string[] = ['1 = 1'];
    const values: unknown[] = [];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      where.push(sql.replace('?', `$${values.length}`));
    };
    if (query.status) push('i.status = ?', query.status);
    if (query.isActive !== undefined) {
      push('i.is_active = ?', query.isActive === 'true' || query.isActive === true);
    }
    if (query.search) {
      values.push(`%${query.search}%`, `%${query.search}%`);
      where.push(
        `(i.name ilike $${values.length - 1} or i.slug ilike $${values.length})`,
      );
    }
    if (query.module) {
      values.push(query.module);
      where.push(
        `exists (select 1 from core.institution_entitlements e
                  where e.institution_id = i.id and e.module_key = $${values.length}
                    and e.is_enabled = true and e.disabled_at is null)`,
      );
    }

    const base = `from core.institutions i
      left join core.institution_usage_counters u
        on u.institution_id = i.id
       and u.period_start = (date_trunc('month', now()))::date
      left join lateral (
        select s.status, s.current_period_start, s.current_period_end,
               p.code as plan_code, p.name as plan_name,
               p.max_students, p.max_staff, p.ai_tokens_monthly,
               p.storage_bytes, p.included_modules
          from core.institution_subscriptions s
          join core.saas_plans p on p.id = s.plan_id
         where s.institution_id = i.id
         order by s.created_at desc
         limit 1
      ) sub on true
      where ${where.join(' and ')}`;

    const [rows, total] = await Promise.all([
      this.db
        .query(
          `select i.id, i.name, i.slug, i.email, i.status, i.timezone,
                  i.is_active, i.invite_code, i.invite_enabled,
                  i.settings, i.created_at, i.updated_at,
                  sub.status as subscription_status,
                  sub.current_period_start, sub.current_period_end,
                  sub.plan_code, sub.plan_name, sub.max_students, sub.max_staff,
                  sub.ai_tokens_monthly, sub.storage_bytes, sub.included_modules,
                  (select count(*)::int from core.institution_memberships m
                    where m.institution_id = i.id and m.status = 'active') as active_members,
                  (select count(*)::int from core.institution_memberships m
                    where m.institution_id = i.id and m.status = 'pending') as pending_members,
                  (select count(*)::int from core.departments d
                    where d.institution_id = i.id) as departments,
                  coalesce(
                    (select array_agg(e.module_key order by e.module_key)
                       from core.institution_entitlements e
                      where e.institution_id = i.id
                        and e.is_enabled = true and e.disabled_at is null),
                    '{}'::text[]
                  ) as enabled_modules,
                  u.ai_tokens_used, u.storage_bytes_used, u.active_seats
             ${base}
             order by i.created_at desc
             limit $${values.length + 1} offset $${values.length + 2}`,
          [...values, limit, offset],
        )
        .then((result) => result.rows),
      this.db
        .one<{ count: string }>(
          `select count(*)::text as count ${base}`,
          values,
        )
        .then((result) => Number(result.count)),
    ]);
    return { data: rows, meta: pageMeta(total, page, limit) };
  }

  async getTenant(id: string) {
    const tenant = await this.db.maybeOne(
      `select i.*, i.invite_code,
              (select count(*)::int from core.institution_memberships m
                where m.institution_id = i.id and m.status = 'active') as active_members,
              (select count(*)::int from core.institution_memberships m
                where m.institution_id = i.id and m.status = 'pending') as pending_members
         from core.institutions i where i.id = $1`,
      [id],
    );
    if (!tenant) throw new NotFoundException('Tenant not found');

    const [subscription, entitlements, usage, personas] = await Promise.all([
      this.db.maybeOne(
        `select s.id, s.status, s.started_at, s.current_period_start,
                s.current_period_end, s.cancelled_at,
                p.id as plan_id, p.code as plan_code, p.name as plan_name,
                p.max_students, p.max_staff, p.ai_tokens_monthly,
                p.storage_bytes, p.included_modules
           from core.institution_subscriptions s
           join core.saas_plans p on p.id = s.plan_id
          where s.institution_id = $1
          order by s.created_at desc limit 1`,
        [id],
      ),
      this.db
        .query(
          `select module_key, is_enabled, enabled_at, disabled_at
             from core.institution_entitlements
            where institution_id = $1
            order by module_key`,
          [id],
        )
        .then((result) => result.rows),
      this.db
        .query(
          `select period_start, ai_tokens_used, storage_bytes_used,
                  active_seats, updated_at
             from core.institution_usage_counters
            where institution_id = $1
            order by period_start desc limit 6`,
          [id],
        )
        .then((result) => result.rows),
      this.db
        .query<{ persona: string; count: string }>(
          `select persona, count(*)::text as count
             from core.institution_memberships
            where institution_id = $1
            group by persona`,
          [id],
        )
        .then((result) => result.rows),
    ]);

    return {
      ...tenant,
      subscription,
      entitlements,
      usage,
      personas,
    };
  }

  async createTenant(actor: AuthUser, dto: CreateTenantDto) {
    const email = dto.email.toLowerCase().trim();
    const existingAccount = await this.db.maybeOne<{
      id: string;
      status: string;
    }>('select id, status from core.accounts where lower(email) = lower($1)', [
      email,
    ]);

    let ownerAccountId = existingAccount?.id ?? null;
    let createdAuthUserId: string | null = null;
    let temporaryPassword: string | null = null;

    if (!ownerAccountId) {
      temporaryPassword =
        dto.password?.trim() || `Selaura-${this.generateCode(10)}!`;
      try {
        const authUser = await this.supabaseAuth.adminCreateUser({
          email,
          password: temporaryPassword,
          emailConfirm: true,
          userMetadata: {
            full_name: `${dto.firstName} ${dto.lastName}`.trim(),
            phone_number: dto.phone ?? undefined,
          },
        });
        ownerAccountId = authUser.id;
        createdAuthUserId = authUser.id;
      } catch (error) {
        const message = (error as Error)?.message ?? '';
        if (/already|exists|registered/i.test(message)) {
          throw new ConflictException('An account with this email already exists');
        }
        throw new BadRequestException(message || 'Could not create owner login');
      }
    }

    let tenant: TenantRow;
    try {
      tenant = await this.db.transaction(async (client) => {
        const baseSlug =
          this.slugify(dto.slug?.trim() || dto.organizationName) ||
          `org-${this.generateCode(4).toLowerCase()}`;
        const slug = await this.uniqueSlug(baseSlug, client);
        const inviteCode = await this.uniqueInviteCode(client);
        const settings = {
          branding: { displayName: dto.organizationName.trim() },
          documentPrefix: slug.toUpperCase(),
          ...(dto.settings ?? {}),
        };

        const created = await client.query<TenantRow>(
          `insert into core.institutions
             (name, slug, email, status, timezone, settings, invite_code, invite_enabled)
           values ($1, $2, $3, $4, $5, $6, $7, true)
           returning id, name, slug, invite_code`,
          [
            dto.organizationName.trim(),
            slug,
            email,
            dto.status ?? 'verified',
            dto.timezone?.trim() || 'Asia/Kolkata',
            settings,
            inviteCode,
          ],
        );
        const row = created.rows[0];

        const designationIds = new Map<string, string>();
        for (const designation of DEFAULT_DESIGNATIONS) {
          const inserted = await client.query<{ id: string }>(
            `insert into core.designations
               (institution_id, code, name, level_hierarchy)
             values ($1, $2, $3, $4)
             returning id`,
            [
              row.id,
              designation.code,
              designation.name,
              designation.levelHierarchy,
            ],
          );
          designationIds.set(designation.code, inserted.rows[0].id);
        }

        if (!existingAccount) {
          await client.query(
            `insert into core.accounts
               (id, email, full_name, phone_number)
             values ($1, $2, $3, $4)`,
            [
              ownerAccountId,
              email,
              `${dto.firstName} ${dto.lastName}`.trim(),
              dto.phone ?? null,
            ],
          );
        }

        await client.query(
          `insert into core.institution_memberships
             (institution_id, account_id, persona, legacy_role, designation_id,
              status, barcode_value, prefix, approved_at, approved_by)
           values ($1, $2, 'institution_owner', 'institution', $3,
                   'active', $4, '', now(), $2)`,
          [
            row.id,
            ownerAccountId,
            designationIds.get('PRINCIPAL'),
            this.generateBarcode('P'),
          ],
        );

        const modules =
          dto.modules && dto.modules.length > 0
            ? [...new Set(dto.modules)]
            : ['lms', 'prep'];
        for (const moduleKey of modules) {
          await client.query(
            `insert into core.institution_entitlements
               (institution_id, module_key, is_enabled, enabled_at, enabled_by)
             values ($1, $2, true, now(), $3)
             on conflict (institution_id, module_key) do update
               set is_enabled = true, disabled_at = null,
                   enabled_at = now(), enabled_by = excluded.enabled_by`,
            [row.id, moduleKey, actor.accountId],
          );
        }

        const planCode = dto.planCode?.trim() || 'selaura_core';
        const plan = await client.query<{ id: string }>(
          'select id from core.saas_plans where code = $1',
          [planCode],
        );
        if (!plan.rows[0]) {
          throw new BadRequestException(`Unknown plan "${planCode}"`);
        }
        await client.query(
          `insert into core.institution_subscriptions
             (institution_id, plan_id, status, started_at,
              current_period_start, current_period_end)
           values ($1, $2, $3, now(), now(), now() + interval '1 year')`,
          [row.id, plan.rows[0].id, dto.subscriptionStatus ?? 'active'],
        );

        await client.query(
          `insert into core.institution_usage_counters (institution_id)
           values ($1)
           on conflict (institution_id, period_start) do nothing`,
          [row.id],
        );

        return row;
      });
    } catch (error) {
      if (createdAuthUserId) {
        await this.supabaseAuth
          .adminDeleteUser(createdAuthUserId)
          .catch(() => undefined);
      }
      throw error;
    }

    await this.audit.record({
      institutionId: tenant.id,
      actorAccountId: actor.accountId,
      action: 'TENANT_PROVISIONED',
      entityType: 'institution',
      entityId: tenant.id,
      metadata: {
        email,
        slug: tenant.slug,
        planCode: dto.planCode ?? 'selaura_core',
        modules: dto.modules ?? ['lms', 'prep'],
      },
    });

    return {
      ...(await this.getTenant(tenant.id)),
      ownerAccountId,
      temporaryPassword,
      existingAccount: Boolean(existingAccount),
    };
  }

  async updateTenant(actor: AuthUser, id: string, dto: UpdateTenantDto) {
    await this.getTenant(id);
    const record: Record<string, unknown> = { ...dto };
    if (dto.slug !== undefined) {
      const slug = this.slugify(dto.slug);
      if (!slug) throw new BadRequestException('Invalid slug');
      const collision = await this.db.maybeOne(
        'select 1 from core.institutions where slug = $1 and id <> $2',
        [slug, id],
      );
      if (collision) throw new ConflictException('That slug is already in use');
      record.slug = slug;
    }
    if (dto.email !== undefined) record.email = dto.email.toLowerCase().trim();
    if (dto.settings !== undefined) record.settings = dto.settings;
    if (dto.isActive === false && dto.status === undefined) record.status = 'suspended';

    const { fields, values, nextIndex } = buildUpdate(record, {
      name: 'name',
      slug: 'slug',
      email: 'email',
      status: 'status',
      timezone: 'timezone',
      settings: 'settings',
      isActive: 'is_active',
      inviteEnabled: 'invite_enabled',
    });
    values.push(id);
    await this.db.query(
      `update core.institutions set ${fields.join(', ')} where id = $${nextIndex}`,
      values,
    );
    if (dto.isActive === false) {
      await this.db.query(
        `update core.institution_entitlements
            set is_enabled = false, disabled_at = now()
          where institution_id = $1 and is_enabled = true`,
        [id],
      );
    }
    await this.audit.record({
      institutionId: id,
      actorAccountId: actor.accountId,
      action: 'TENANT_UPDATED',
      entityType: 'institution',
      entityId: id,
      metadata: dto as Record<string, any>,
    });
    return this.getTenant(id);
  }

  async deactivateTenant(actor: AuthUser, id: string) {
    await this.getTenant(id);
    await this.db.transaction(async (client) => {
      await client.query(
        `update core.institutions
            set is_active = false, status = 'suspended'
          where id = $1`,
        [id],
      );
      await client.query(
        `update core.institution_entitlements
            set is_enabled = false, disabled_at = now()
          where institution_id = $1 and is_enabled = true`,
        [id],
      );
    });
    await this.audit.record({
      institutionId: id,
      actorAccountId: actor.accountId,
      action: 'TENANT_ARCHIVED',
      entityType: 'institution',
      entityId: id,
    });
    return { message: 'Tenant archived' };
  }

  // ─── Entitlements ────────────────────────────────────────────────────────

  async listEntitlements(id: string) {
    await this.getTenant(id);
    return this.db
      .query(
        `select module_key, is_enabled, enabled_at, disabled_at, enabled_by
           from core.institution_entitlements
          where institution_id = $1
          order by module_key`,
        [id],
      )
      .then((result) => ({ data: result.rows }));
  }

  async setEntitlements(actor: AuthUser, id: string, modules: string[]) {
    await this.getTenant(id);
    const enabled = new Set(modules);
    const allModules = Object.values(MODULE_KEYS);
    const unknown = [...enabled].filter(
      (moduleKey) => !allModules.includes(moduleKey as any),
    );
    if (unknown.length > 0) {
      throw new BadRequestException(`Unknown modules: ${unknown.join(', ')}`);
    }

    await this.db.transaction(async (client) => {
      for (const moduleKey of allModules) {
        if (enabled.has(moduleKey)) {
          await client.query(
            `insert into core.institution_entitlements
               (institution_id, module_key, is_enabled, enabled_at, enabled_by)
             values ($1, $2, true, now(), $3)
             on conflict (institution_id, module_key) do update
               set is_enabled = true, disabled_at = null,
                   enabled_at = now(), enabled_by = excluded.enabled_by`,
            [id, moduleKey, actor.accountId],
          );
        } else {
          await client.query(
            `update core.institution_entitlements
                set is_enabled = false, disabled_at = now()
              where institution_id = $1 and module_key = $2 and is_enabled = true`,
            [id, moduleKey],
          );
        }
      }
    });

    await this.audit.record({
      institutionId: id,
      actorAccountId: actor.accountId,
      action: 'ENTITLEMENTS_UPDATED',
      entityType: 'institution_entitlement',
      entityId: id,
      metadata: { modules },
    });
    return this.listEntitlements(id);
  }

  // ─── Subscription ────────────────────────────────────────────────────────

  async upsertSubscription(
    actor: AuthUser,
    id: string,
    dto: UpsertSubscriptionDto,
  ) {
    await this.getTenant(id);
    const plan = await this.db.maybeOne<{ id: string }>(
      'select id from core.saas_plans where code = $1',
      [dto.planCode.trim()],
    );
    if (!plan) throw new BadRequestException(`Unknown plan "${dto.planCode}"`);

    const latest = await this.db.maybeOne<{ id: string }>(
      `select id from core.institution_subscriptions
        where institution_id = $1 order by created_at desc limit 1`,
      [id],
    );

    const start = dto.currentPeriodStart
      ? new Date(dto.currentPeriodStart)
      : new Date();
    const end = dto.currentPeriodEnd
      ? new Date(dto.currentPeriodEnd)
      : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
    for (const value of [start, end]) {
      if (Number.isNaN(value.getTime())) {
        throw new BadRequestException('Invalid subscription period');
      }
    }

    const row = latest
      ? await this.db.one(
          `update core.institution_subscriptions
              set plan_id = $1,
                  status = coalesce($2, status),
                  current_period_start = $3,
                  current_period_end = $4,
                  cancelled_at = case when $2 = 'cancelled' then now() else null end
            where id = $5
            returning *`,
          [plan.id, dto.status ?? null, start, end, latest.id],
        )
      : await this.db.one(
          `insert into core.institution_subscriptions
             (institution_id, plan_id, status, started_at,
              current_period_start, current_period_end)
           values ($1, $2, $3, now(), $4, $5)
           returning *`,
          [id, plan.id, dto.status ?? 'active', start, end],
        );

    await this.audit.record({
      institutionId: id,
      actorAccountId: actor.accountId,
      action: 'SUBSCRIPTION_UPDATED',
      entityType: 'institution_subscription',
      entityId: row.id,
      metadata: { planCode: dto.planCode, status: dto.status ?? null },
    });
    return row;
  }

  // ─── Usage meters ────────────────────────────────────────────────────────

  async listUsage(query: Record<string, any>) {
    const periodStart = query.periodStart
      ? new Date(`${query.periodStart}`)
      : new Date();
    if (Number.isNaN(periodStart.getTime())) {
      throw new BadRequestException('Invalid periodStart');
    }
    const normalized = `${periodStart.getUTCFullYear()}-${String(
      periodStart.getUTCMonth() + 1,
    ).padStart(2, '0')}-01`;
    return this.db
      .query(
        `select i.id as institution_id, i.name, i.slug, i.status,
                u.period_start, coalesce(u.ai_tokens_used, 0) as ai_tokens_used,
                coalesce(u.storage_bytes_used, 0) as storage_bytes_used,
                coalesce(u.active_seats, 0) as active_seats,
                u.updated_at,
                p.code as plan_code, p.name as plan_name,
                p.ai_tokens_monthly, p.storage_bytes as storage_bytes_limit,
                p.max_students, p.max_staff
           from core.institutions i
           left join core.institution_usage_counters u
             on u.institution_id = i.id and u.period_start = $1::date
           left join lateral (
             select p2.code, p2.name, p2.ai_tokens_monthly, p2.storage_bytes,
                    p2.max_students, p2.max_staff
               from core.institution_subscriptions s
               join core.saas_plans p2 on p2.id = s.plan_id
              where s.institution_id = i.id
              order by s.created_at desc limit 1
           ) p on true
          order by i.name`,
        [normalized],
      )
      .then((result) => ({
        periodStart: normalized,
        data: result.rows,
      }));
  }

  async recordUsage(actor: AuthUser, id: string, dto: RecordUsageDto) {
    await this.getTenant(id);
    const period = dto.periodStart ? new Date(dto.periodStart) : new Date();
    if (Number.isNaN(period.getTime())) {
      throw new BadRequestException('Invalid periodStart');
    }
    const normalized = `${period.getUTCFullYear()}-${String(
      period.getUTCMonth() + 1,
    ).padStart(2, '0')}-01`;
    const mode = dto.mode ?? 'increment';

    const row = await this.db.one(
      `insert into core.institution_usage_counters
         (institution_id, period_start, ai_tokens_used, storage_bytes_used, active_seats)
       values ($1, $2::date, coalesce($3, 0), coalesce($4, 0), coalesce($5, 0))
       on conflict (institution_id, period_start) do update
         set ai_tokens_used = case when $6 = 'set'
               then coalesce($3, institution_usage_counters.ai_tokens_used)
               else institution_usage_counters.ai_tokens_used + coalesce($3, 0) end,
             storage_bytes_used = case when $6 = 'set'
               then coalesce($4, institution_usage_counters.storage_bytes_used)
               else institution_usage_counters.storage_bytes_used + coalesce($4, 0) end,
             active_seats = case when $6 = 'set'
               then coalesce($5, institution_usage_counters.active_seats)
               else institution_usage_counters.active_seats + coalesce($5, 0) end,
             updated_at = now()
       returning *`,
      [
        id,
        normalized,
        dto.aiTokensUsed ?? null,
        dto.storageBytesUsed ?? null,
        dto.activeSeats ?? null,
        mode,
      ],
    );
    return row;
  }

  async syncSeats(actor: AuthUser, id: string) {
    await this.getTenant(id);
    const seats = await this.db.one<{ count: string }>(
      `select count(*)::text as count from core.institution_memberships
        where institution_id = $1 and status = 'active'`,
      [id],
    );
    return this.recordUsage(actor, id, {
      mode: 'set',
      activeSeats: Number(seats.count),
    });
  }

  // ─── Plans ───────────────────────────────────────────────────────────────

  async listPlans(query: Record<string, any>) {
    const { page, limit, offset } = normalizePage(query);
    const where: string[] = ['1 = 1'];
    const values: unknown[] = [];
    if (query.isActive !== undefined) {
      values.push(query.isActive === 'true' || query.isActive === true);
      where.push(`is_active = $${values.length}`);
    }
    if (query.search) {
      values.push(`%${query.search}%`, `%${query.search}%`);
      where.push(
        `(name ilike $${values.length - 1} or code ilike $${values.length})`,
      );
    }
    const [rows, total] = await Promise.all([
      this.db
        .query(
          `select * from core.saas_plans
            where ${where.join(' and ')}
            order by monthly_price_inr, name
            limit $${values.length + 1} offset $${values.length + 2}`,
          [...values, limit, offset],
        )
        .then((result) => result.rows),
      this.db
        .one<{ count: string }>(
          `select count(*)::text as count from core.saas_plans
            where ${where.join(' and ')}`,
          values,
        )
        .then((result) => Number(result.count)),
    ]);
    return { data: rows, meta: pageMeta(total, page, limit) };
  }

  async getPlan(idOrCode: string) {
    const row = await this.db.maybeOne(
      `select * from core.saas_plans
        where id::text = $1 or code = $1
        limit 1`,
      [idOrCode],
    );
    if (!row) throw new NotFoundException('Plan not found');
    return row;
  }

  async createPlan(actor: AuthUser, dto: CreatePlanDto) {
    const row = await this.db.one(
      `insert into core.saas_plans
         (code, name, description, monthly_price_inr, yearly_price_inr,
          max_students, max_staff, ai_tokens_monthly, storage_bytes,
          included_modules, price_per_student_year_inr, ai_tokens_yearly,
          is_custom_pricing, is_active)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       returning *`,
      [
        this.codeify(dto.code),
        dto.name.trim(),
        dto.description?.trim() || null,
        dto.monthlyPriceInr ?? 0,
        dto.yearlyPriceInr ?? 0,
        dto.maxStudents ?? null,
        dto.maxStaff ?? null,
        dto.aiTokensMonthly ?? null,
        dto.storageBytes ?? null,
        dto.includedModules ?? [],
        dto.pricePerStudentYearInr ?? null,
        dto.aiTokensYearly ?? null,
        dto.isCustomPricing === true,
        dto.isActive !== false,
      ],
    );
    await this.audit.record({
      actorAccountId: actor.accountId,
      action: 'PLAN_CREATED',
      entityType: 'saas_plan',
      entityId: row.id,
      metadata: { code: row.code, name: row.name },
    });
    return row;
  }

  async updatePlan(actor: AuthUser, id: string, dto: UpdatePlanDto) {
    await this.getPlan(id);
    const { fields, values, nextIndex } = buildUpdate(dto, {
      name: 'name',
      description: 'description',
      monthlyPriceInr: 'monthly_price_inr',
      yearlyPriceInr: 'yearly_price_inr',
      maxStudents: 'max_students',
      maxStaff: 'max_staff',
      aiTokensMonthly: 'ai_tokens_monthly',
      storageBytes: 'storage_bytes',
      includedModules: 'included_modules',
      pricePerStudentYearInr: 'price_per_student_year_inr',
      aiTokensYearly: 'ai_tokens_yearly',
      isCustomPricing: 'is_custom_pricing',
      isActive: 'is_active',
    });
    values.push(id);
    const row = await this.db.one(
      `update core.saas_plans set ${fields.join(', ')}
        where id = $${nextIndex} returning *`,
      values,
    );
    await this.audit.record({
      actorAccountId: actor.accountId,
      action: 'PLAN_UPDATED',
      entityType: 'saas_plan',
      entityId: id,
      metadata: dto as Record<string, any>,
    });
    return row;
  }

  // ─── Platform overview ───────────────────────────────────────────────────

  async stats() {
    const [institutions, accounts, plans, modules, usage] = await Promise.all([
      this.db.one(
        `select count(*)::int as total,
                count(*) filter (where status = 'active')::int as active,
                count(*) filter (where status = 'pending')::int as pending,
                count(*) filter (where status = 'suspended')::int as suspended,
                count(*) filter (where is_active = false)::int as inactive
           from core.institutions`,
      ),
      this.db.one(
        `select (select count(*)::int from core.accounts) as accounts,
                (select count(*)::int from core.institution_memberships
                  where status = 'active') as active_memberships`,
      ),
      this.db.one(
        `select count(*)::int as total,
                count(*) filter (where is_active = true)::int as active
           from core.saas_plans`,
      ),
      this.db
        .query<{ module_key: string; tenants: string }>(
          `select module_key, count(*)::text as tenants
             from core.institution_entitlements
            where is_enabled = true and disabled_at is null
            group by module_key
            order by module_key`,
        )
        .then((result) => result.rows),
      this.db.one(
        `select coalesce(sum(ai_tokens_used), 0)::text as ai_tokens_used,
                coalesce(sum(storage_bytes_used), 0)::text as storage_bytes_used,
                coalesce(sum(active_seats), 0)::int as active_seats
           from core.institution_usage_counters
          where period_start = (date_trunc('month', now()))::date`,
      ),
    ]);
    return {
      institutions,
      accounts,
      plans,
      moduleAdoption: modules,
      currentMonthUsage: usage,
    };
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────

  private slugify(input: string): string {
    return `${input ?? ''}`
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);
  }

  private codeify(input: string): string {
    return `${input ?? ''}`
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60);
  }

  private generateCode(length: number): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let index = 0; index < length; index += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return code;
  }

  private generateBarcode(prefix: string): string {
    return `${prefix}${this.generateCode(7)}`;
  }

  private async uniqueSlug(base: string, client: any): Promise<string> {
    let slug = base;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const hit = await client.query(
        'select 1 from core.institutions where slug = $1 limit 1',
        [slug],
      );
      if ((hit.rowCount ?? 0) === 0) return slug;
      slug = `${base}_${this.generateCode(4).toLowerCase()}`;
    }
    return `${base}_${Date.now().toString(36)}`;
  }

  private async uniqueInviteCode(client: any): Promise<string> {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const code = this.generateCode(8);
      const orgHit = await client.query(
        'select 1 from core.institutions where invite_code = $1 limit 1',
        [code],
      );
      const inviteHit = await client.query(
        'select 1 from core.invitations where code = $1 limit 1',
        [code],
      );
      if ((orgHit.rowCount ?? 0) === 0 && (inviteHit.rowCount ?? 0) === 0) {
        return code;
      }
    }
    return this.generateCode(12);
  }
}
