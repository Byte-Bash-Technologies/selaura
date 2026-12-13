import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { SupabaseAuthService } from '../../supabase/supabase-auth.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { PlatformService } from './platform.service';
import {
  CreateDepartmentDto,
  CreateInstitutionDto,
  CreateSubjectDto,
  UpdateDepartmentDto,
  UpdateInstitutionStatusDto,
  UpdateInstitutionSubscriptionDto,
  UpdateSubjectDto,
  UpdateUserDto,
} from './dto/super-admin-legacy.dto';

/**
 * Port of Edumind's SuperAdminService. Institution/tenant operations
 * delegate to PlatformService where semantics match (list/get/update
 * status/subscription); subjects, departments and cross-tenant users —
 * which the platform module does not manage — are raw SQL here.
 *
 * Edumind `public.users` map to accounts + institution_memberships
 * (`role` = membership `legacy_role`). Accounts are resolved by account
 * id (or membership id). Department `access_code` values are exposed
 * from `core.departments.code`.
 */
@Injectable()
export class SuperAdminLegacyService {
  private readonly logger = new Logger(SuperAdminLegacyService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly platform: PlatformService,
    private readonly supabaseAuth: SupabaseAuthService,
    private readonly audit: AuditService,
  ) {}

  // ─── Helpers ─────────────────────────────────────────────────────────────

  private generateCode(length: number): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let index = 0; index < length; index += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return code;
  }

  private slugify(input: string): string {
    return `${input ?? ''}`
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60);
  }

  private async uniqueSlug(base: string): Promise<string> {
    let slug =
      this.slugify(base) || `org-${this.generateCode(4).toLowerCase()}`;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const hit = await this.db.maybeOne(
        'select 1 from core.institutions where slug = $1 limit 1',
        [slug],
      );
      if (!hit) return slug;
      slug = `${this.slugify(base)}_${this.generateCode(4).toLowerCase()}`;
    }
    return `${this.slugify(base)}_${Date.now().toString(36)}`;
  }

  private async uniqueInviteCode(): Promise<string> {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const code = this.generateCode(8);
      const hit = await this.db.maybeOne(
        `select 1 from core.institutions where invite_code = $1
         union all select 1 from core.invitations where code = $1 limit 1`,
        [code],
      );
      if (!hit) return code;
    }
    return this.generateCode(12);
  }

  private async uniqueDepartmentCode(): Promise<string> {
    let code = this.generateCode(6);
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const hit = await this.db.maybeOne(
        'select 1 from core.departments where upper(code) = upper($1) limit 1',
        [code],
      );
      if (!hit) return code;
      code = this.generateCode(6);
    }
    return code;
  }

  private shapeDepartment(row: Record<string, any>) {
    return {
      ...row,
      access_code: row.code ?? null,
      teacher_code: row.code ?? null,
      hod_id: row.hod_account_id ?? row.hod_id ?? null,
    };
  }

  private shapeInstitutionRow(tenant: Record<string, any>) {
    const subscription = tenant.subscription ?? null;
    return {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug ?? null,
      email: tenant.email ?? null,
      status: tenant.status ?? null,
      timezone: tenant.timezone ?? null,
      settings: tenant.settings ?? null,
      invite_code: tenant.invite_code ?? null,
      invite_enabled: tenant.invite_enabled ?? null,
      is_active: tenant.is_active ?? null,
      subscription_status: subscription?.status ?? null,
      subscription_end_date: subscription?.current_period_end ?? null,
      plan: subscription?.plan_code ?? null,
      created_at: tenant.created_at ?? null,
      updated_at: tenant.updated_at ?? null,
    };
  }

  private async getTenantOr404(id: string) {
    try {
      return await this.platform.getTenant(id);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw new NotFoundException('Institution not found');
      }
      throw error;
    }
  }

  /** Resolve an account id (or legacy membership id) to the account. */
  private async resolveAccountId(id: string): Promise<string> {
    const account = await this.db.maybeOne<{ id: string }>(
      'select id from core.accounts where id = $1',
      [id],
    );
    if (account) return account.id;
    const membership = await this.db.maybeOne<{ account_id: string }>(
      'select account_id from core.institution_memberships where id = $1',
      [id],
    );
    if (membership) return membership.account_id;
    throw new NotFoundException('User not found');
  }

  // ─── Global stats ────────────────────────────────────────────────────────

  async getStats() {
    const platformStats: any = await this.platform.stats();
    const counts = await this.db.one<{
      students: number;
      teachers: number;
      hods: number;
      departments: number;
      subjects: number;
      dsa_problems: number;
    }>(
      `select
         (select count(*)::int from core.institution_memberships
           where legacy_role = 'student') as students,
         (select count(*)::int from core.institution_memberships
           where legacy_role = 'teacher') as teachers,
         (select count(*)::int from core.institution_memberships
           where legacy_role = 'admin') as hods,
         (select count(*)::int from core.departments) as departments,
         (select count(*)::int from lms.subjects) as subjects,
         (select count(*)::int from prep.dsa_problems) as dsa_problems`,
    );

    return {
      institutions: platformStats?.institutions?.total ?? 0,
      pendingInstitutions: platformStats?.institutions?.pending ?? 0,
      totalUsers: platformStats?.accounts?.accounts ?? 0,
      students: counts.students ?? 0,
      teachers: counts.teachers ?? 0,
      hods: counts.hods ?? 0,
      departments: counts.departments ?? 0,
      subjects: counts.subjects ?? 0,
      dsaProblems: counts.dsa_problems ?? 0,
    };
  }

  // ─── Institutions (delegated to PlatformService) ─────────────────────────

  async listInstitutions() {
    const first: any = await this.platform.listTenants({ page: 1, limit: 200 });
    const rows: any[] = [...(first?.data ?? [])];
    const totalPages = first?.meta?.totalPages ?? 1;
    for (let page = 2; page <= totalPages; page += 1) {
      const next: any = await this.platform.listTenants({ page, limit: 200 });
      rows.push(...(next?.data ?? []));
    }

    const ids = rows.map((r) => r.id);
    const countsBy = new Map<string, { users: number; subjects: number }>();
    if (ids.length > 0) {
      const [userRows, subjectRows] = await Promise.all([
        this.db
          .query<{ institution_id: string; count: number }>(
            `select institution_id, count(*)::int as count
               from core.institution_memberships
              where institution_id = any($1::uuid[])
              group by institution_id`,
            [ids],
          )
          .then((r) => r.rows),
        this.db
          .query<{ institution_id: string; count: number }>(
            `select institution_id, count(*)::int as count
               from lms.subjects
              where institution_id = any($1::uuid[])
              group by institution_id`,
            [ids],
          )
          .then((r) => r.rows),
      ]);
      for (const row of userRows) {
        const entry = countsBy.get(row.institution_id) ?? { users: 0, subjects: 0 };
        entry.users = row.count;
        countsBy.set(row.institution_id, entry);
      }
      for (const row of subjectRows) {
        const entry = countsBy.get(row.institution_id) ?? { users: 0, subjects: 0 };
        entry.subjects = row.count;
        countsBy.set(row.institution_id, entry);
      }
    }

    return rows.map((inst) => {
      const counts = countsBy.get(inst.id) ?? { users: 0, subjects: 0 };
      return {
        id: inst.id,
        name: inst.name,
        email: inst.email ?? null,
        status: inst.status ?? null,
        subscription_status: inst.subscription_status ?? null,
        subscription_end_date: inst.current_period_end ?? null,
        plan: inst.plan_code ?? null,
        created_at: inst.created_at ?? null,
        user_count: counts.users,
        department_count: inst.departments ?? 0,
        subject_count: counts.subjects,
      };
    });
  }

  async getInstitution(id: string) {
    const tenant: any = await this.getTenantOr404(id);
    const shaped = this.shapeInstitutionRow(tenant);

    const [counts, recentUsers] = await Promise.all([
      this.db.one<{ users: number; departments: number; subjects: number }>(
        `select
           (select count(*)::int from core.institution_memberships
             where institution_id = $1) as users,
           (select count(*)::int from core.departments
             where institution_id = $1) as departments,
           (select count(*)::int from lms.subjects
             where institution_id = $1) as subjects`,
        [id],
      ),
      this.db
        .query(
          `select m.account_id as id, a.full_name, a.email,
                  m.legacy_role as role, m.created_at
             from core.institution_memberships m
             join core.accounts a on a.id = m.account_id
            where m.institution_id = $1
            order by m.created_at desc
            limit 10`,
          [id],
        )
        .then((r) => r.rows),
    ]);

    return {
      ...shaped,
      stats: {
        users: counts.users ?? 0,
        departments: counts.departments ?? 0,
        subjects: counts.subjects ?? 0,
      },
      recentUsers: recentUsers ?? [],
    };
  }

  async createInstitution(actor: AuthUser, dto: CreateInstitutionDto) {
    // Edumind created a bare institution row (no owner login), which
    // PlatformService.createTenant cannot do (it provisions an owner), so
    // this stays a direct insert.
    const slug = await this.uniqueSlug(dto.name);
    const inviteCode = await this.uniqueInviteCode();
    const subscriptionStatus = dto.subscription_status ?? 'inactive';
    const settings = {
      branding: { displayName: dto.name.trim() },
      subscriptionStatus,
    };

    const row = await this.db.one<Record<string, any>>(
      `insert into core.institutions
         (name, slug, email, status, timezone, settings, invite_code, invite_enabled)
       values ($1, $2, $3, $4, 'Asia/Kolkata', $5, $6, true)
       returning *`,
      [
        dto.name.trim(),
        slug,
        dto.email.toLowerCase().trim(),
        dto.status ?? 'pending',
        settings,
        inviteCode,
      ],
    );

    await this.audit.record({
      institutionId: row.id,
      actorAccountId: actor.accountId,
      action: 'INSTITUTION_CREATED',
      entityType: 'institution',
      entityId: row.id,
      metadata: { name: row.name, slug: row.slug },
    });

    return {
      ...row,
      subscription_status: subscriptionStatus,
      subscription_end_date: null,
      plan: null,
    };
  }

  async updateInstitutionStatus(
    actor: AuthUser,
    id: string,
    dto: UpdateInstitutionStatusDto,
  ) {
    let updated: any;
    try {
      updated = await this.platform.updateTenant(actor, id, {
        status: dto.status,
      });
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw new NotFoundException('Institution not found');
      }
      throw error;
    }
    return this.shapeInstitutionRow(updated);
  }

  async updateInstitutionSubscription(
    actor: AuthUser,
    id: string,
    dto: UpdateInstitutionSubscriptionDto,
  ) {
    const tenant: any = await this.getTenantOr404(id);

    // Edumind vocab (active/inactive/trial) maps onto Selaura's
    // subscription statuses (active/cancelled/trialing).
    const statusMap: Record<string, string> = {
      active: 'active',
      trial: 'trialing',
      inactive: 'cancelled',
    };
    const mappedStatus = dto.subscription_status
      ? statusMap[dto.subscription_status]
      : undefined;

    if (dto.subscription_status !== undefined || dto.subscription_end_date !== undefined) {
      const planCode = tenant.subscription?.plan_code ?? 'selaura_core';
      await this.platform.upsertSubscription(actor, id, {
        planCode,
        status: mappedStatus,
        currentPeriodStart: tenant.subscription?.current_period_start
          ? new Date(tenant.subscription.current_period_start).toISOString()
          : undefined,
        currentPeriodEnd: dto.subscription_end_date,
      });
    }

    const refreshed: any = await this.getTenantOr404(id);
    return this.shapeInstitutionRow(refreshed);
  }

  async deleteInstitution(actor: AuthUser, id: string) {
    const inst = await this.db.maybeOne<{ id: string; name: string }>(
      'select id, name from core.institutions where id = $1',
      [id],
    );
    if (!inst) throw new NotFoundException('Institution not found');

    const memberAccounts = await this.db
      .query<{ account_id: string }>(
        `select distinct account_id from core.institution_memberships
          where institution_id = $1`,
        [id],
      )
      .then((r) => r.rows.map((row) => row.account_id));

    // Children with RESTRICT/NO ACTION institution FKs must go first;
    // everything else cascades from the institution delete.
    const cleanupTables = [
      'lms.assessment_responses',
      'lms.exam_submissions',
      'lms.assignment_submissions',
      'lms.assessments',
      'lms.assignments',
      'lms.exams',
      'lms.syllabuses',
      'lms.module_progress',
      'prep.xp_transactions',
      'prep.student_stats',
      'prep.daily_challenges',
      'core.notifications',
      'core.audit_logs',
    ];

    await this.db.transaction(async (client) => {
      for (const table of cleanupTables) {
        await client.query(`delete from ${table} where institution_id = $1`, [id]);
      }
      await client.query('delete from core.institutions where id = $1', [id]);
    });

    // Remove auth accounts left with no membership anywhere (best effort,
    // mirroring Edumind deleting the institution's auth users).
    for (const accountId of memberAccounts) {
      try {
        const remaining = await this.db.maybeOne<{ count: number }>(
          `select count(*)::int as count from core.institution_memberships
            where account_id = $1`,
          [accountId],
        );
        const account = await this.db.maybeOne<{ is_platform_admin: boolean }>(
          'select is_platform_admin from core.accounts where id = $1',
          [accountId],
        );
        if ((remaining?.count ?? 0) === 0 && account && !account.is_platform_admin) {
          await this.supabaseAuth.adminDeleteUser(accountId).catch((e) => {
            this.logger.warn(
              `deleteInstitution: auth delete failed for ${accountId}: ${(e as Error).message}`,
            );
          });
          await this.db
            .query('delete from core.accounts where id = $1', [accountId])
            .catch((e) => {
              this.logger.warn(
                `deleteInstitution: account row delete failed for ${accountId}: ${(e as Error).message}`,
              );
            });
        }
      } catch (error) {
        this.logger.warn(
          `deleteInstitution: orphan cleanup failed for ${accountId}: ${(error as Error).message}`,
        );
      }
    }

    return { success: true, message: `Deleted institution "${inst.name}"` };
  }

  // ─── Users (cross-tenant, raw SQL) ───────────────────────────────────────

  async listUsers(query: {
    role?: string;
    institutionId?: string;
    search?: string;
  }) {
    const where = ['1 = 1'];
    const values: unknown[] = [];
    if (query.role) {
      values.push(query.role);
      where.push(`m.legacy_role = $${values.length}`);
    }
    if (query.institutionId) {
      values.push(query.institutionId);
      where.push(`m.institution_id = $${values.length}`);
    }
    if (query.search) {
      const term = `%${query.search}%`;
      values.push(term, term);
      where.push(
        `(a.full_name ilike $${values.length - 1} or a.email ilike $${values.length})`,
      );
    }

    const rows = await this.db
      .query<Record<string, any>>(
        `select m.account_id as id, a.full_name, a.email, m.legacy_role as role,
                a.avatar_no, a.created_at, m.institution_id, m.department_id,
                i.name as institution_name, d.name as department_name
           from core.institution_memberships m
           join core.accounts a on a.id = m.account_id
           left join core.institutions i on i.id = m.institution_id
           left join core.departments d on d.id = m.department_id
          where ${where.join(' and ')}
          order by a.created_at desc`,
        values,
      )
      .then((r) => r.rows);

    return rows.map((u) => ({
      id: u.id,
      full_name: u.full_name,
      email: u.email,
      role: u.role,
      avatar_no: u.avatar_no,
      created_at: u.created_at,
      institution_id: u.institution_id,
      department_id: u.department_id,
      institution_name: u.institution_name ?? null,
      department_name: u.department_name ?? null,
    }));
  }

  async getUser(id: string) {
    const membership = await this.db.maybeOne<Record<string, any>>(
      `select m.account_id, m.id as membership_id, m.legacy_role as role,
              m.persona, m.institution_id, m.department_id, m.status as membership_status,
              a.full_name, a.email, a.phone_number, a.avatar_no, a.status,
              a.is_platform_admin, a.created_at, a.updated_at,
              i.name as institution_name, d.name as department_name
         from core.institution_memberships m
         join core.accounts a on a.id = m.account_id
         left join core.institutions i on i.id = m.institution_id
         left join core.departments d on d.id = m.department_id
        where m.account_id = $1 or m.id = $1
        order by m.created_at desc
        limit 1`,
      [id],
    );
    if (membership) {
      return {
        id: membership.account_id,
        membership_id: membership.membership_id,
        full_name: membership.full_name,
        email: membership.email,
        phone_number: membership.phone_number,
        avatar_no: membership.avatar_no,
        status: membership.status,
        is_platform_admin: membership.is_platform_admin,
        created_at: membership.created_at,
        updated_at: membership.updated_at,
        role: membership.role,
        persona: membership.persona,
        institution_id: membership.institution_id,
        department_id: membership.department_id,
        membership_status: membership.membership_status,
        institution_name: membership.institution_name ?? null,
        department_name: membership.department_name ?? null,
      };
    }

    const account = await this.db.maybeOne<Record<string, any>>(
      'select * from core.accounts where id = $1',
      [id],
    );
    if (!account) throw new NotFoundException('User not found');
    return {
      ...account,
      role: account.is_platform_admin ? 'super_admin' : null,
      persona: account.is_platform_admin ? 'platform_admin' : null,
      institution_id: null,
      department_id: null,
      membership_id: null,
      membership_status: null,
      institution_name: null,
      department_name: null,
    };
  }

  async updateUser(actor: AuthUser, id: string, dto: UpdateUserDto) {
    const accountId = await this.resolveAccountId(id);
    const { password, email, full_name, role, institution_id, department_id } =
      dto as UpdateUserDto;

    // Auth-side changes first so a failure leaves no partial profile change.
    if (password) {
      try {
        await this.supabaseAuth.adminUpdateUser(accountId, { password });
      } catch (error) {
        throw new BadRequestException((error as Error).message);
      }
    }
    if (email) {
      try {
        await this.supabaseAuth.adminUpdateUser(accountId, {
          email: email.toLowerCase().trim(),
        });
      } catch (error) {
        throw new BadRequestException((error as Error).message);
      }
    }

    if (full_name !== undefined || email !== undefined || role !== undefined) {
      const accountSets: string[] = [];
      const accountValues: unknown[] = [];
      if (full_name !== undefined) {
        accountValues.push(full_name.trim());
        accountSets.push(`full_name = $${accountValues.length}`);
      }
      if (email !== undefined) {
        accountValues.push(email.toLowerCase().trim());
        accountSets.push(`email = $${accountValues.length}`);
      }
      if (role !== undefined) {
        accountValues.push(role === 'super_admin');
        accountSets.push(`is_platform_admin = $${accountValues.length}`);
      }
      accountValues.push(accountId);
      await this.db.query(
        `update core.accounts
            set ${accountSets.join(', ')}, updated_at = now()
          where id = $${accountValues.length}`,
        accountValues,
      );
    }

    const personaByLegacy: Record<string, string> = {
      super_admin: 'platform_admin',
      institution: 'institution_owner',
      admin: 'non_teaching_staff',
      teacher: 'teaching_staff',
      student: 'student',
    };

    let primaryMembership: Record<string, any> | null = null;
    if (institution_id) {
      primaryMembership = await this.db.maybeOne<Record<string, any>>(
        `select * from core.institution_memberships
          where account_id = $1 and institution_id = $2
          order by created_at asc limit 1`,
        [accountId, institution_id],
      );
    }
    if (!primaryMembership) {
      primaryMembership = await this.db.maybeOne<Record<string, any>>(
        `select * from core.institution_memberships
          where account_id = $1
          order by created_at asc limit 1`,
        [accountId],
      );
    }

    if (
      !primaryMembership &&
      institution_id &&
      (role !== undefined || department_id !== undefined)
    ) {
      if (department_id) {
        const dept = await this.db.maybeOne(
          'select id from core.departments where id = $1 and institution_id = $2',
          [department_id, institution_id],
        );
        if (!dept) {
          throw new BadRequestException(
            'Department does not belong to this institution',
          );
        }
      }
      await this.db.query(
        `insert into core.institution_memberships
           (institution_id, account_id, persona, legacy_role, department_id,
            status, barcode_value, prefix)
         values ($1, $2, $3, $4, $5, 'active', $6, '')`,
        [
          institution_id,
          accountId,
          personaByLegacy[role ?? 'student'] ?? 'non_teaching_staff',
          role ?? 'student',
          department_id ?? null,
          `M${this.generateCode(7)}`,
        ],
      );
      primaryMembership = await this.db.maybeOne<Record<string, any>>(
        `select * from core.institution_memberships
          where account_id = $1 and institution_id = $2`,
        [accountId, institution_id],
      );
    } else if (primaryMembership) {
      const sets: string[] = [];
      const values: unknown[] = [];
      const push = (sql: string, value: unknown) => {
        values.push(value);
        sets.push(sql.replace('?', `$${values.length}`));
      };

      if (role !== undefined) {
        push('legacy_role = ?', role);
        push('persona = ?', personaByLegacy[role] ?? primaryMembership.persona);
      }
      if (
        institution_id &&
        institution_id !== primaryMembership.institution_id
      ) {
        const clash = await this.db.maybeOne(
          `select 1 from core.institution_memberships
            where account_id = $1 and institution_id = $2 and id <> $3`,
          [accountId, institution_id, primaryMembership.id],
        );
        if (clash) {
          throw new ConflictException(
            'User already has a membership in that institution',
          );
        }
        push('institution_id = ?', institution_id);
      }
      if (department_id !== undefined) {
        const targetInstitutionId = institution_id ?? primaryMembership.institution_id;
        if (department_id !== null) {
          const dept = await this.db.maybeOne(
            'select id from core.departments where id = $1 and institution_id = $2',
            [department_id, targetInstitutionId],
          );
          if (!dept) {
            throw new BadRequestException(
              'Department does not belong to this institution',
            );
          }
        }
        push('department_id = ?', department_id);
      }

      if (sets.length > 0) {
        values.push(primaryMembership.id);
        await this.db.query(
          `update core.institution_memberships
              set ${sets.join(', ')}, updated_at = now()
            where id = $${values.length}`,
          values,
        );
      }
    }

    await this.audit.record({
      institutionId: primaryMembership?.institution_id ?? null,
      actorAccountId: actor.accountId,
      action: 'USER_UPDATED',
      entityType: 'account',
      entityId: accountId,
      metadata: { ...dto, password: undefined },
    });

    return this.getUser(accountId);
  }

  async deleteUser(actor: AuthUser, id: string) {
    const accountId = await this.resolveAccountId(id);
    const account = await this.db.one<{ full_name: string | null }>(
      'select full_name from core.accounts where id = $1',
      [accountId],
    );

    const bestEffort = async (sql: string, params: unknown[] = [accountId]) => {
      try {
        await this.db.query(sql, params);
      } catch (error) {
        this.logger.warn(
          `deleteUser cleanup (${sql.slice(0, 60)}...): ${(error as Error).message}`,
        );
      }
    };

    await bestEffort(
      `delete from lms.assignment_submissions
        where assignment_id in (select id from lms.assignments where teacher_id = $1)`,
    );
    await bestEffort(
      `delete from lms.assessment_responses
        where assessment_id in (select id from lms.assessments where teacher_id = $1)`,
    );
    await bestEffort(
      `delete from lms.exam_submissions
        where exam_id in (select id from lms.exams where teacher_id = $1)`,
    );
    await bestEffort('delete from lms.assignments where teacher_id = $1');
    await bestEffort('delete from lms.assessments where teacher_id = $1');
    await bestEffort('delete from lms.exams where teacher_id = $1');
    await bestEffort('delete from lms.syllabuses where teacher_id = $1');
    await bestEffort('update core.departments set hod_account_id = null where hod_account_id = $1');
    await bestEffort('update core.committees set head_account_id = null where head_account_id = $1');
    await bestEffort('update lms.subjects set primary_teacher_account_id = null where primary_teacher_account_id = $1');
    await bestEffort('delete from lms.teacher_subjects where teacher_account_id = $1');
    await bestEffort('delete from lms.student_enrollments where student_account_id = $1');
    await bestEffort('delete from lms.assignment_submissions where student_id = $1');
    await bestEffort('delete from lms.assessment_responses where student_id = $1');
    await bestEffort('delete from lms.exam_submissions where student_id = $1');
    await bestEffort('delete from lms.chat_messages where sender_id = $1');
    await bestEffort('delete from lms.class_posts where teacher_id = $1');
    await bestEffort('delete from core.notifications where account_id = $1');

    try {
      await this.supabaseAuth.adminDeleteUser(accountId);
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }

    await this.db
      .query('delete from core.accounts where id = $1', [accountId])
      .catch((e) => {
        this.logger.warn(
          `deleteUser: account row still present for ${accountId}: ${(e as Error).message}`,
        );
      });

    await this.audit.record({
      actorAccountId: actor.accountId,
      action: 'USER_DELETED',
      entityType: 'account',
      entityId: accountId,
    });

    return {
      success: true,
      message: `Deleted user "${account.full_name}" (including auth account)`,
    };
  }

  async resetUserPassword(actor: AuthUser, id: string, password: string) {
    const accountId = await this.resolveAccountId(id);
    const account = await this.db.one<{ full_name: string | null }>(
      'select full_name from core.accounts where id = $1',
      [accountId],
    );
    try {
      await this.supabaseAuth.adminUpdateUser(accountId, { password });
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }
    await this.audit.record({
      actorAccountId: actor.accountId,
      action: 'USER_PASSWORD_RESET',
      entityType: 'account',
      entityId: accountId,
    });
    return {
      success: true,
      message: `Password reset for ${account.full_name}`,
    };
  }

  // ─── Departments (cross-tenant, raw SQL) ─────────────────────────────────

  async listDepartments(query: { institutionId?: string; search?: string }) {
    const where = ['1 = 1'];
    const values: unknown[] = [];
    if (query.institutionId) {
      values.push(query.institutionId);
      where.push(`d.institution_id = $${values.length}`);
    }
    if (query.search) {
      values.push(`%${query.search}%`);
      where.push(`d.name ilike $${values.length}`);
    }

    const rows = await this.db
      .query<Record<string, any>>(
        `select d.id, d.institution_id, d.name, d.hod_account_id, d.code,
                i.name as institution_name, hod.full_name as hod_name,
                (select count(*)::int from core.institution_memberships m
                  where m.department_id = d.id) as user_count,
                (select count(*)::int from lms.subjects s
                  where s.department_id = d.id) as subject_count
           from core.departments d
           left join core.institutions i on i.id = d.institution_id
           left join core.accounts hod on hod.id = d.hod_account_id
          where ${where.join(' and ')}
          order by d.name asc`,
        values,
      )
      .then((r) => r.rows);

    return rows.map((d) => ({
      id: d.id,
      institution_id: d.institution_id,
      name: d.name,
      hod_id: d.hod_account_id ?? null,
      hod_account_id: d.hod_account_id ?? null,
      access_code: d.code ?? null,
      teacher_code: d.code ?? null,
      institution_name: d.institution_name ?? null,
      hod_name: d.hod_name ?? null,
      user_count: d.user_count ?? 0,
      subject_count: d.subject_count ?? 0,
    }));
  }

  async createDepartment(actor: AuthUser, dto: CreateDepartmentDto) {
    const institution = await this.db.maybeOne(
      'select id from core.institutions where id = $1',
      [dto.institution_id],
    );
    if (!institution) throw new NotFoundException('Institution not found');

    const code = await this.uniqueDepartmentCode();
    const row = await this.db.one<Record<string, any>>(
      `insert into core.departments (institution_id, name, code)
       values ($1, $2, $3) returning *`,
      [dto.institution_id, dto.name.trim(), code],
    );
    await this.audit.record({
      institutionId: dto.institution_id,
      actorAccountId: actor.accountId,
      action: 'DEPARTMENT_CREATED',
      entityType: 'department',
      entityId: row.id,
      metadata: { name: row.name },
    });
    return this.shapeDepartment(row);
  }

  async updateDepartment(actor: AuthUser, id: string, dto: UpdateDepartmentDto) {
    const existing = await this.db.maybeOne<Record<string, any>>(
      'select * from core.departments where id = $1',
      [id],
    );
    if (!existing) throw new NotFoundException('Department not found');

    if (dto.hod_id) {
      const hod = await this.db.maybeOne(
        'select id from core.accounts where id = $1',
        [dto.hod_id],
      );
      if (!hod) throw new BadRequestException('HOD account not found');
    }

    const sets: string[] = [];
    const values: unknown[] = [];
    if (dto.name !== undefined) {
      values.push(dto.name.trim());
      sets.push(`name = $${values.length}`);
    }
    if (dto.hod_id !== undefined) {
      values.push(dto.hod_id);
      sets.push(`hod_account_id = $${values.length}`);
    }
    if (sets.length === 0) return this.shapeDepartment(existing);

    values.push(id);
    const row = await this.db.one<Record<string, any>>(
      `update core.departments
          set ${sets.join(', ')}, updated_at = now()
        where id = $${values.length} returning *`,
      values,
    );
    await this.audit.record({
      institutionId: row.institution_id,
      actorAccountId: actor.accountId,
      action: 'DEPARTMENT_UPDATED',
      entityType: 'department',
      entityId: id,
      metadata: dto,
    });
    return this.shapeDepartment(row);
  }

  async deleteDepartment(actor: AuthUser, id: string) {
    const dept = await this.db.maybeOne<{ id: string; name: string; institution_id: string }>(
      'select id, name, institution_id from core.departments where id = $1',
      [id],
    );
    if (!dept) throw new NotFoundException('Department not found');

    const counts = await this.db.one<{ users: number; subjects: number }>(
      `select
         (select count(*)::int from core.institution_memberships
           where department_id = $1) as users,
         (select count(*)::int from lms.subjects
           where department_id = $1) as subjects`,
      [id],
    );
    if ((counts.users ?? 0) > 0 || (counts.subjects ?? 0) > 0) {
      throw new BadRequestException(
        'Cannot delete this department: it still has users or subjects assigned. Re-assign them first.',
      );
    }

    await this.db.query('delete from core.departments where id = $1', [id]);
    await this.audit.record({
      institutionId: dept.institution_id,
      actorAccountId: actor.accountId,
      action: 'DEPARTMENT_DELETED',
      entityType: 'department',
      entityId: id,
    });
    return { success: true, message: `Deleted department "${dept.name}"` };
  }

  // ─── Subjects (cross-tenant, raw SQL) ────────────────────────────────────

  async listSubjects(query: {
    institutionId?: string;
    departmentId?: string;
    search?: string;
  }) {
    const where = ['1 = 1'];
    const values: unknown[] = [];
    if (query.institutionId) {
      values.push(query.institutionId);
      where.push(`s.institution_id = $${values.length}`);
    }
    if (query.departmentId) {
      values.push(query.departmentId);
      where.push(`s.department_id = $${values.length}`);
    }
    if (query.search) {
      const term = `%${query.search}%`;
      values.push(term, term);
      where.push(
        `(s.name ilike $${values.length - 1} or s.code ilike $${values.length})`,
      );
    }

    const rows = await this.db
      .query<Record<string, any>>(
        `select s.id, s.institution_id, s.department_id, s.name, s.code,
                s.year, s.class_name, s.semester, s.created_at,
                i.name as institution_name, d.name as department_name
           from lms.subjects s
           left join core.institutions i on i.id = s.institution_id
           left join core.departments d on d.id = s.department_id
          where ${where.join(' and ')}
          order by s.name asc`,
        values,
      )
      .then((r) => r.rows);

    return rows.map((s) => ({
      id: s.id,
      institution_id: s.institution_id,
      department_id: s.department_id,
      name: s.name,
      code: s.code,
      year: s.year,
      class_name: s.class_name,
      semester: s.semester,
      institution_name: s.institution_name ?? null,
      department_name: s.department_name ?? null,
    }));
  }

  async createSubject(actor: AuthUser, dto: CreateSubjectDto) {
    const institution = await this.db.maybeOne(
      'select id from core.institutions where id = $1',
      [dto.institution_id],
    );
    if (!institution) throw new NotFoundException('Institution not found');
    const department = await this.db.maybeOne(
      'select id from core.departments where id = $1 and institution_id = $2',
      [dto.department_id, dto.institution_id],
    );
    if (!department) {
      throw new BadRequestException('Invalid department for this institution');
    }

    let row: Record<string, any> | null = null;
    for (let attempt = 0; attempt < 5 && !row; attempt += 1) {
      const classCode = this.generateCode(6);
      try {
        row = await this.db.one<Record<string, any>>(
          `insert into lms.subjects
             (institution_id, department_id, name, code, course_id, year,
              class_name, semester, class_code)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           returning *`,
          [
        dto.institution_id,
        dto.department_id,
        dto.name.trim(),
        dto.code ?? null,
        dto.code ?? null,
        dto.year ?? null,
        dto.class_name ?? null,
        dto.semester ?? null,
            classCode,
          ],
        );
      } catch (error: any) {
        if (error.code !== '23505') throw error;
      }
    }
    if (!row) {
      throw new ConflictException('Could not allocate a unique class code');
    }
    await this.audit.record({
      institutionId: dto.institution_id,
      actorAccountId: actor.accountId,
      action: 'SUBJECT_CREATED',
      entityType: 'subject',
      entityId: row.id,
      metadata: { name: row.name, departmentId: dto.department_id },
    });
    return row;
  }

  async updateSubject(actor: AuthUser, id: string, dto: UpdateSubjectDto) {
    const existing = await this.db.maybeOne<Record<string, any>>(
      'select * from lms.subjects where id = $1',
      [id],
    );
    if (!existing) throw new NotFoundException('Subject not found');

    if (dto.department_id !== undefined) {
      const dept = await this.db.maybeOne(
        'select id from core.departments where id = $1 and institution_id = $2',
        [dto.department_id, existing.institution_id],
      );
      if (!dept) {
        throw new BadRequestException('Invalid department for this institution');
      }
    }

    const mapping: Record<string, string> = {
      name: 'name',
      code: 'code',
      year: 'year',
      class_name: 'class_name',
      semester: 'semester',
      department_id: 'department_id',
    };
    const sets: string[] = [];
    const values: unknown[] = [];
    for (const [key, column] of Object.entries(mapping)) {
      const value = (dto as Record<string, any>)[key];
      if (value !== undefined) {
        values.push(value);
        sets.push(`${column} = $${values.length}`);
      }
    }
    if (sets.length === 0) return existing;

    values.push(id);
    const row = await this.db.one<Record<string, any>>(
      `update lms.subjects
          set ${sets.join(', ')}, updated_at = now()
        where id = $${values.length} returning *`,
      values,
    );
    await this.audit.record({
      institutionId: row.institution_id,
      actorAccountId: actor.accountId,
      action: 'SUBJECT_UPDATED',
      entityType: 'subject',
      entityId: id,
      metadata: dto,
    });
    return row;
  }

  async deleteSubject(actor: AuthUser, id: string) {
    const subject = await this.db.maybeOne<{
      id: string;
      name: string;
      institution_id: string;
    }>('select id, name, institution_id from lms.subjects where id = $1', [id]);
    if (!subject) throw new NotFoundException('Subject not found');

    const refs: Array<[string, string]> = [
      ['lms.teacher_subjects', 'subject_id'],
      ['lms.student_enrollments', 'subject_id'],
    ];
    for (const [table, column] of refs) {
      const row = await this.db.one<{ count: number }>(
        `select count(*)::int as count from ${table} where ${column} = $1`,
        [id],
      );
      if ((row.count ?? 0) > 0) {
        throw new BadRequestException(
          `Cannot delete this subject: it is referenced by ${table.replace('lms.', '')}.`,
        );
      }
    }

    try {
      await this.db.query('delete from lms.subjects where id = $1', [id]);
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }

    await this.audit.record({
      institutionId: subject.institution_id,
      actorAccountId: actor.accountId,
      action: 'SUBJECT_DELETED',
      entityType: 'subject',
      entityId: id,
    });
    return { success: true, message: `Deleted subject "${subject.name}"` };
  }
}
