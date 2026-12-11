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
import { CAPABILITIES } from '../../common/capabilities';
import { pageMeta, normalizePage } from '../../common/utils/pagination';
import {
  AddMemberCommitteeDto,
  AddMemberDesignationDto,
  CreateMemberDto,
  DecideMembershipDto,
  UpdateMemberDto,
  UpsertStaffHrDto,
} from './dto/org.dto';
import {
  legacyRoleForPersona,
  personaForDesignation,
} from '../auth/designations.constants';
import { StructureService } from './structure.service';

@Injectable()
export class MembersService {
  private readonly logger = new Logger(MembersService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
    private readonly supabaseAuth: SupabaseAuthService,
    private readonly structure: StructureService,
  ) {}

  async list(user: AuthUser, query: Record<string, any>) {
    const { page, limit, offset } = normalizePage(query);
    const where = ['m.institution_id = $1'];
    const values: unknown[] = [user.institutionId];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      where.push(sql.replace('?', `$${values.length}`));
    };
    if (query.status) push('m.status = ?', query.status);
    if (query.persona) push('m.persona = ?', query.persona);
    if (query.departmentId) push('m.department_id = ?', query.departmentId);
    if (query.designationId) push('m.designation_id = ?', query.designationId);
    if (query.cohortId) push('m.cohort_id = ?', query.cohortId);
    if (query.search) {
      const term = `%${query.search}%`;
      values.push(term, term, term, term);
      const last = values.length;
      where.push(
        `(a.full_name ilike $${last - 3} or a.email ilike $${last - 2} or m.barcode_value ilike $${last - 1} or m.roll_number ilike $${last})`,
      );
    }
    if (query.committeeId) {
      push(
        'exists (select 1 from core.committee_users cu where cu.committee_id = ? and cu.account_id = m.account_id)',
        query.committeeId,
      );
    }

    const baseSql = `from core.institution_memberships m
        join core.accounts a on a.id = m.account_id
        left join core.designations d on d.id = m.designation_id
        left join core.departments dep on dep.id = m.department_id
        left join core.cohorts coh on coh.id = m.cohort_id
       where ${where.join(' and ')}`;

    const [rows, total] = await Promise.all([
      this.db
        .query(
          `select m.id, m.account_id, m.persona, m.legacy_role, m.status,
                  m.designation_id, d.code as designation_code,
                  d.name as designation_name, m.department_id,
                  dep.name as department_name, m.cohort_id,
                  coh.name as cohort_name, m.barcode_value,
                  m.register_number, m.roll_number, m.year_of_study,
                  m.prefix, m.approved_at, m.created_at,
                  a.email, a.full_name, a.phone_number, a.avatar_no,
                  a.status as account_status
             ${baseSql}
             order by a.full_name nulls last, a.email
             limit $${values.length + 1} offset $${values.length + 2}`,
          [...values, limit, offset],
        )
        .then((result) => result.rows),
      this.db
        .one<{ count: string }>(
          `select count(*)::text as count ${baseSql}`,
          values,
        )
        .then((result) => Number(result.count)),
    ]);

    return { data: rows, meta: pageMeta(total, page, limit) };
  }

  async get(user: AuthUser, membershipId: string) {
    const membership = await this.getMembershipRow(user.institutionId!, membershipId);
    const [extraDesignations, committees, hrProfile] = await Promise.all([
      this.db
        .query(
          `select du.id, du.designation_id, du.role, d.code, d.name
             from core.designation_users du
             join core.designations d on d.id = du.designation_id
            where du.account_id = $1 and du.institution_id = $2
            order by d.level_hierarchy`,
          [membership.account_id, user.institutionId],
        )
        .then((result) => result.rows),
      this.db
        .query(
          `select cu.id, cu.committee_id, cu.role, c.name
             from core.committee_users cu
             join core.committees c on c.id = cu.committee_id
            where cu.account_id = $1 and cu.institution_id = $2
            order by c.name`,
          [membership.account_id, user.institutionId],
        )
        .then((result) => result.rows),
      this.db.maybeOne(
        `select * from core.staff_hr_profiles
          where institution_id = $1 and account_id = $2`,
        [user.institutionId, membership.account_id],
      ),
    ]);

    return {
      ...membership,
      extraDesignations,
      committees,
      hrProfile: this.visibleHrProfile(user, membership.account_id, hrProfile),
    };
  }

  async create(user: AuthUser, dto: CreateMemberDto) {
    const email = dto.email.toLowerCase().trim();
    const designation = await this.structure.assertDesignation(
      user.institutionId!,
      dto.designationId,
    );
    if (dto.departmentId) {
      await this.structure.assertDepartment(user.institutionId!, dto.departmentId);
    }
    if (dto.cohortId) {
      await this.structure.assertCohort(user.institutionId!, dto.cohortId);
    }

    const existingMembership = await this.db.maybeOne(
      `select 1 from core.institution_memberships
        where institution_id = $1 and account_id in (
          select id from core.accounts where lower(email) = lower($2)
        )`,
      [user.institutionId, email],
    );
    if (existingMembership) {
      throw new ConflictException(
        'This account is already a member of the institution',
      );
    }

    const existingAccount = await this.db.maybeOne<{
      id: string;
      email: string;
      full_name: string | null;
    }>('select id, email, full_name from core.accounts where lower(email) = lower($1)', [
      email,
    ]);

    let accountId = existingAccount?.id ?? null;
    let temporaryPassword: string | null = null;
    let createdAuthUserId: string | null = null;

    if (!accountId) {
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
        createdAuthUserId = authUser.id;
        accountId = authUser.id;
      } catch (error) {
        const message = (error as Error).message ?? '';
        if (/already|exists|registered/i.test(message)) {
          throw new ConflictException('An account with this email already exists');
        }
        throw new BadRequestException(message || 'Could not create login');
      }
    }

    const persona =
      dto.persona ??
      personaForDesignation(designation.code);
    const legacyRole = dto.legacyRole ?? legacyRoleForPersona(persona);

    try {
      const membership = await this.db.transaction(async (client) => {
        if (!existingAccount) {
          await client.query(
            `insert into core.accounts
               (id, email, full_name, phone_number)
             values ($1, $2, $3, $4)`,
            [
              accountId,
              email,
              `${dto.firstName} ${dto.lastName}`.trim(),
              dto.phone ?? null,
            ],
          );
        }
        const membershipResult = await client.query(
          `insert into core.institution_memberships
             (institution_id, account_id, persona, legacy_role, designation_id,
              department_id, cohort_id, status, barcode_value, year_of_study,
              prefix, roll_number, register_number, approved_at, approved_by)
           values ($1, $2, $3, $4, $5, $6, $7, 'active', $8, $9, $10, $11,
                   $12, now(), $13)
           returning *`,
          [
            user.institutionId,
            accountId,
            persona,
            legacyRole,
            dto.designationId,
            dto.departmentId ?? null,
            dto.cohortId ?? null,
            dto.barcodeValue?.trim() || this.generateBarcode('M'),
            dto.yearOfStudy ?? null,
            dto.prefix?.trim() ?? '',
            dto.rollNumber?.trim() || null,
            dto.registerNumber?.trim() || null,
            user.accountId,
          ],
        );
        return membershipResult.rows[0];
      });

      await this.audit.record({
        institutionId: user.institutionId,
        actorAccountId: user.accountId,
        action: 'MEMBER_CREATED',
        entityType: 'institution_membership',
        entityId: membership.id,
        metadata: {
          accountId,
          email,
          designationCode: designation.code,
          persona,
        },
      });

      return {
        membership,
        accountId,
        temporaryPassword,
        existingAccount: Boolean(existingAccount),
      };
    } catch (error) {
      if (createdAuthUserId) {
        await this.supabaseAuth
          .adminDeleteUser(createdAuthUserId)
          .catch(() => undefined);
      }
      throw error;
    }
  }

  async update(user: AuthUser, membershipId: string, dto: UpdateMemberDto) {
    const membership = await this.getMembershipRow(user.institutionId!, membershipId);
    if (dto.designationId) {
      await this.structure.assertDesignation(user.institutionId!, dto.designationId);
    }
    if (dto.departmentId) {
      await this.structure.assertDepartment(user.institutionId!, dto.departmentId);
    }
    if (dto.cohortId) {
      await this.structure.assertCohort(user.institutionId!, dto.cohortId);
    }

    const fields: string[] = [];
    const values: unknown[] = [];
    const push = (sql: string, value: unknown) => {
      values.push(value);
      fields.push(sql.replace('?', `$${values.length}`));
    };
    if (dto.persona !== undefined) push('persona = ?', dto.persona);
    if (dto.legacyRole !== undefined) push('legacy_role = ?', dto.legacyRole);
    if (dto.designationId !== undefined) push('designation_id = ?', dto.designationId);
    if (dto.departmentId !== undefined) push('department_id = ?', dto.departmentId);
    if (dto.cohortId !== undefined) push('cohort_id = ?', dto.cohortId);
    if (dto.prefix !== undefined) push('prefix = ?', dto.prefix.trim());
    if (dto.barcodeValue !== undefined) {
      push('barcode_value = ?', dto.barcodeValue.trim());
    }
    if (dto.yearOfStudy !== undefined) {
      push('year_of_study = ?', dto.yearOfStudy);
    }
    if (dto.rollNumber !== undefined) {
      push('roll_number = ?', dto.rollNumber.trim() || null);
    }
    if (dto.registerNumber !== undefined) {
      push('register_number = ?', dto.registerNumber.trim() || null);
    }
    if (dto.status !== undefined) {
      push('status = ?', dto.status);
      if (dto.status === 'active') {
        fields.push('approved_at = coalesce(approved_at, now())');
        push('approved_by = ?', user.accountId);
      }
    }
    if (fields.length === 0) {
      return this.get(user, membershipId);
    }
    values.push(membershipId, user.institutionId);
    await this.db.query(
      `update core.institution_memberships
          set ${fields.join(', ')}
        where id = $${values.length - 1} and institution_id = $${values.length}`,
      values,
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'MEMBER_UPDATED',
      entityType: 'institution_membership',
      entityId: membershipId,
      metadata: dto,
    });
    return this.get(user, membershipId);
  }

  async decide(user: AuthUser, membershipId: string, dto: DecideMembershipDto) {
    const membership = await this.getMembershipRow(user.institutionId!, membershipId);
    if (dto.designationId) {
      await this.structure.assertDesignation(user.institutionId!, dto.designationId);
    }
    if (dto.departmentId) {
      await this.structure.assertDepartment(user.institutionId!, dto.departmentId);
    }
    const persona =
      dto.persona ?? (membership.persona as string | undefined) ?? undefined;
    const row = await this.db.one(
      `update core.institution_memberships
          set status = $1,
              persona = coalesce($2, persona),
              legacy_role = coalesce($3, legacy_role),
              designation_id = coalesce($4, designation_id),
              department_id = coalesce($5, department_id),
              approved_at = case when $1 = 'active' then now() else approved_at end,
              approved_by = case when $1 = 'active' then $6 else approved_by end
        where id = $7 and institution_id = $8
        returning *`,
      [
        dto.status,
        persona ?? null,
        persona ? legacyRoleForPersona(persona) : null,
        dto.designationId ?? null,
        dto.departmentId ?? null,
        user.accountId,
        membershipId,
        user.institutionId,
      ],
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: `MEMBERSHIP_${dto.status.toUpperCase()}`,
      entityType: 'institution_membership',
      entityId: membershipId,
      metadata: { accountId: membership.account_id, ...dto },
    });
    return row;
  }

  async remove(user: AuthUser, membershipId: string) {
    const membership = await this.getMembershipRow(user.institutionId!, membershipId);
    if (membership.account_id === user.accountId) {
      throw new BadRequestException('You cannot remove your own membership');
    }
    await this.db.transaction(async (client) => {
      await client.query(
        `delete from core.committee_users
          where institution_id = $1 and account_id = $2`,
        [user.institutionId, membership.account_id],
      );
      await client.query(
        `delete from core.designation_users
          where institution_id = $1 and account_id = $2`,
        [user.institutionId, membership.account_id],
      );
      await client.query(
        `delete from core.institution_memberships
          where id = $1 and institution_id = $2`,
        [membershipId, user.institutionId],
      );
    });
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'MEMBER_REMOVED',
      entityType: 'institution_membership',
      entityId: membershipId,
      metadata: { accountId: membership.account_id },
    });
    return { message: 'Membership removed' };
  }

  async listRoles(user: AuthUser, membershipId: string) {
    const membership = await this.getMembershipRow(user.institutionId!, membershipId);
    const [designations, committees] = await Promise.all([
      this.db
        .query(
          `select du.id, du.designation_id, du.role, d.code, d.name
             from core.designation_users du
             join core.designations d on d.id = du.designation_id
            where du.account_id = $1 and du.institution_id = $2
            order by d.level_hierarchy`,
          [membership.account_id, user.institutionId],
        )
        .then((result) => result.rows),
      this.db
        .query(
          `select cu.id, cu.committee_id, cu.role, c.name
             from core.committee_users cu
             join core.committees c on c.id = cu.committee_id
            where cu.account_id = $1 and cu.institution_id = $2
            order by c.name`,
          [membership.account_id, user.institutionId],
        )
        .then((result) => result.rows),
    ]);
    const primary = await this.db.maybeOne(
      `select m.designation_id, d.code, d.name, m.persona, m.legacy_role
         from core.institution_memberships m
         left join core.designations d on d.id = m.designation_id
        where m.id = $1`,
      [membershipId],
    );
    return { primary, extraDesignations: designations, committees };
  }

  async addDesignation(
    user: AuthUser,
    membershipId: string,
    dto: AddMemberDesignationDto,
  ) {
    const membership = await this.getMembershipRow(user.institutionId!, membershipId);
    await this.structure.assertDesignation(user.institutionId!, dto.designationId);
    const row = await this.db.one(
      `insert into core.designation_users
         (institution_id, designation_id, account_id, role, assigned_by)
       values ($1, $2, $3, $4, $5)
       returning *`,
      [
        user.institutionId,
        dto.designationId,
        membership.account_id,
        dto.role ?? 'MEMBER',
        user.accountId,
      ],
    );
    return row;
  }

  async removeDesignation(
    user: AuthUser,
    membershipId: string,
    designationId: string,
  ) {
    const membership = await this.getMembershipRow(user.institutionId!, membershipId);
    await this.db.query(
      `delete from core.designation_users
        where institution_id = $1 and account_id = $2 and designation_id = $3`,
      [user.institutionId, membership.account_id, designationId],
    );
    return { message: 'Portfolio removed' };
  }

  async addCommittee(
    user: AuthUser,
    membershipId: string,
    dto: AddMemberCommitteeDto,
  ) {
    const membership = await this.getMembershipRow(user.institutionId!, membershipId);
    await this.structure.assertCommittee(user.institutionId!, dto.committeeId);
    const row = await this.db.one(
      `insert into core.committee_users
         (institution_id, committee_id, account_id, role, sort_order, assigned_by)
       values ($1, $2, $3, $4, $5, $6)
       returning *`,
      [
        user.institutionId,
        dto.committeeId,
        membership.account_id,
        dto.role ?? 'MEMBER',
        dto.sortOrder ?? 0,
        user.accountId,
      ],
    );
    return row;
  }

  async removeCommittee(
    user: AuthUser,
    membershipId: string,
    committeeId: string,
  ) {
    const membership = await this.getMembershipRow(user.institutionId!, membershipId);
    await this.db.query(
      `delete from core.committee_users
        where institution_id = $1 and account_id = $2 and committee_id = $3`,
      [user.institutionId, membership.account_id, committeeId],
    );
    return { message: 'Committee membership removed' };
  }

  async getHrProfile(user: AuthUser, membershipId: string) {
    const membership = await this.getMembershipRow(user.institutionId!, membershipId);
    const profile = await this.db.maybeOne(
      `select * from core.staff_hr_profiles
        where institution_id = $1 and account_id = $2`,
      [user.institutionId, membership.account_id],
    );
    return {
      hrProfile: this.visibleHrProfile(user, membership.account_id, profile),
    };
  }

  async upsertHrProfile(
    user: AuthUser,
    membershipId: string,
    dto: UpsertStaffHrDto,
  ) {
    const membership = await this.getMembershipRow(user.institutionId!, membershipId);
    const row = await this.db.one(
      `insert into core.staff_hr_profiles
         (institution_id, account_id, bank_account_no, pan_number,
          aadhaar_number, address, signature_s3_key, scale_of_pay)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       on conflict (institution_id, account_id) do update
         set bank_account_no = coalesce(excluded.bank_account_no, staff_hr_profiles.bank_account_no),
             pan_number = coalesce(excluded.pan_number, staff_hr_profiles.pan_number),
             aadhaar_number = coalesce(excluded.aadhaar_number, staff_hr_profiles.aadhaar_number),
             address = coalesce(excluded.address, staff_hr_profiles.address),
             signature_s3_key = coalesce(excluded.signature_s3_key, staff_hr_profiles.signature_s3_key),
             scale_of_pay = coalesce(excluded.scale_of_pay, staff_hr_profiles.scale_of_pay)
       returning *`,
      [
        user.institutionId,
        membership.account_id,
        dto.bankAccountNo?.trim() || null,
        dto.panNumber?.trim()?.toUpperCase() || null,
        dto.aadhaarNumber?.trim() || null,
        dto.address?.trim() || null,
        dto.signatureS3Key?.trim() || null,
        dto.scaleOfPay?.trim() || null,
      ],
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'STAFF_HR_PROFILE_UPDATED',
      entityType: 'staff_hr_profile',
      entityId: row.id,
      metadata: { accountId: membership.account_id },
    });
    return this.visibleHrProfile(user, membership.account_id, row);
  }

  /**
   * Resolve a legacy SMCE user id (account id, or membership id) to the
   * membership id used by the org endpoints.
   */
  async resolveMembershipId(
    institutionId: string,
    id: string,
  ): Promise<string> {
    const row = await this.db.maybeOne<{ id: string }>(
      `select id from core.institution_memberships
        where institution_id = $1 and (account_id = $2 or id = $2)
        limit 1`,
      [institutionId, id],
    );
    if (!row) throw new NotFoundException('Member not found');
    return row.id;
  }

  async getMembershipRow(institutionId: string, membershipId: string) {
    const row = await this.db.maybeOne<Record<string, any>>(
      `select m.*, a.email, a.full_name, a.phone_number, a.avatar_no,
              d.code as designation_code, d.name as designation_name
         from core.institution_memberships m
         join core.accounts a on a.id = m.account_id
         left join core.designations d on d.id = m.designation_id
        where m.id = $1 and m.institution_id = $2`,
      [membershipId, institutionId],
    );
    if (!row) throw new NotFoundException('Membership not found');
    return row;
  }

  private visibleHrProfile(
    user: AuthUser,
    accountId: string,
    profile: Record<string, any> | null,
  ) {
    if (!profile) return null;
    const canManage =
      user.isPlatformAdmin ||
      user.capabilities.includes(CAPABILITIES.STAFF_PII_EDIT);
    const isSelf = accountId === user.accountId;
    if (!canManage && !isSelf) return null;
    if (canManage) return profile;
    return {
      ...profile,
      bank_account_no: this.mask(profile.bank_account_no),
      pan_number: this.mask(profile.pan_number),
      aadhaar_number: this.mask(profile.aadhaar_number),
    };
  }

  private mask(value: string | null): string | null {
    if (!value) return value;
    const clean = `${value}`.replace(/\s+/g, '');
    if (clean.length <= 4) return '****';
    return `${'*'.repeat(Math.max(0, clean.length - 4))}${clean.slice(-4)}`;
  }

  private generateCode(length: number): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789abcdefghjkmnpqrstuvwxyz';
    let code = '';
    for (let index = 0; index < length; index += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return code;
  }

  private generateBarcode(prefix: string): string {
    return `${prefix}${this.generateCode(7).toUpperCase()}`;
  }
}
