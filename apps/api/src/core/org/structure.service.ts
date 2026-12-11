import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { buildUpdate } from '../../common/utils/sql';
import { pageMeta, normalizePage } from '../../common/utils/pagination';
import {
  CreateCohortDto,
  CreateCommitteeDto,
  UpdateCohortDto,
  UpdateCommitteeDto,
  UpdateDepartmentDto,
  UpdateDesignationDto,
} from './dto/org.dto';

@Injectable()
export class StructureService {
  private readonly logger = new Logger(StructureService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  // ─── Departments ─────────────────────────────────────────────────────────

  async listDepartments(user: AuthUser) {
    return this.db
      .query(
        `select d.id, d.name, d.code, d.hod_account_id,
                hod.full_name as hod_name,
                d.is_active, d.created_at, d.updated_at,
                (select count(*)::int from core.institution_memberships m
                  where m.department_id = d.id and m.status = 'active') as member_count,
                (select count(*)::int from lms.subjects s
                  where s.department_id = d.id and s.is_active = true) as subject_count
           from core.departments d
           left join core.accounts hod on hod.id = d.hod_account_id
          where d.institution_id = $1
          order by d.name`,
        [user.institutionId],
      )
      .then((result) => ({ data: result.rows }));
  }

  async createDepartment(
    user: AuthUser,
    input: { name: string; code?: string; hodAccountId?: string },
  ) {
    if (input.hodAccountId) {
      await this.assertAccountInInstitution(user.institutionId!, input.hodAccountId);
    }
    const row = await this.db.one(
      `insert into core.departments
         (institution_id, name, code, hod_account_id)
       values ($1, $2, $3, $4)
       returning *`,
      [
        user.institutionId,
        input.name.trim(),
        input.code?.trim().toUpperCase() || null,
        input.hodAccountId ?? null,
      ],
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'DEPARTMENT_CREATED',
      entityType: 'department',
      entityId: row.id,
      metadata: { name: row.name },
    });
    return row;
  }

  async updateDepartment(
    user: AuthUser,
    departmentId: string,
    dto: UpdateDepartmentDto,
  ) {
    await this.assertDepartment(user.institutionId!, departmentId);
    if (typeof dto.hodAccountId === 'string') {
      await this.assertAccountInInstitution(user.institutionId!, dto.hodAccountId);
    }
    const { fields, values, nextIndex } = buildUpdate(dto, {
      name: 'name',
      code: 'code',
      hodAccountId: 'hod_account_id',
      isActive: 'is_active',
    });
    if (dto.code && typeof dto.code === 'string') {
      dto.code = dto.code.trim().toUpperCase();
      values[fields.findIndex((f) => f.startsWith('code'))] = dto.code;
    }
    values.push(departmentId);
    const row = await this.db.one(
      `update core.departments set ${fields.join(', ')}
        where id = $${nextIndex} and institution_id = $${nextIndex + 1}
        returning *`,
      [...values, user.institutionId],
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'DEPARTMENT_UPDATED',
      entityType: 'department',
      entityId: departmentId,
      metadata: dto,
    });
    return row;
  }

  async removeDepartment(user: AuthUser, departmentId: string) {
    await this.assertDepartment(user.institutionId!, departmentId);
    const [members, subjects] = await Promise.all([
      this.db.maybeOne<{ count: string }>(
        `select count(*)::text as count from core.institution_memberships
          where department_id = $1`,
        [departmentId],
      ),
      this.db.maybeOne<{ count: string }>(
        `select count(*)::text as count from lms.subjects where department_id = $1`,
        [departmentId],
      ),
    ]);
    if (Number(members?.count ?? 0) > 0 || Number(subjects?.count ?? 0) > 0) {
      throw new ConflictException({
        code: 'DEPARTMENT_IN_USE',
        message:
          'Move members and subjects to another department before deleting it',
        details: {
          members: Number(members?.count ?? 0),
          subjects: Number(subjects?.count ?? 0),
        },
      });
    }
    await this.db.query(
      'delete from core.departments where id = $1 and institution_id = $2',
      [departmentId, user.institutionId],
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'DEPARTMENT_DELETED',
      entityType: 'department',
      entityId: departmentId,
    });
    return { message: 'Department deleted' };
  }

  async getDepartmentMembers(user: AuthUser, departmentId: string) {
    await this.assertDepartment(user.institutionId!, departmentId);
    const rows = await this.db
      .query(
        `select m.id, m.account_id, m.persona, m.status, m.designation_id,
                m.barcode_value, a.full_name, a.email, a.avatar_no,
                d.code as designation_code, d.name as designation_name
           from core.institution_memberships m
           join core.accounts a on a.id = m.account_id
           left join core.designations d on d.id = m.designation_id
          where m.institution_id = $1 and m.department_id = $2
          order by a.full_name`,
        [user.institutionId, departmentId],
      )
      .then((result) => ({ data: result.rows }));
    return rows;
  }

  // ─── Cohorts ─────────────────────────────────────────────────────────────

  async listCohorts(user: AuthUser, query: Record<string, any>) {
    const { page, limit, offset } = normalizePage(query);
    const where = ['c.institution_id = $1'];
    const values: unknown[] = [user.institutionId];
    if (query.departmentId) {
      values.push(query.departmentId);
      where.push(`c.department_id = $${values.length}`);
    }
    if (query.isActive !== undefined) {
      values.push(query.isActive === 'true' || query.isActive === true);
      where.push(`c.is_active = $${values.length}`);
    }
    const [rows, total] = await Promise.all([
      this.db
        .query(
          `select c.*, d.name as department_name,
                  (select count(*)::int from core.institution_memberships m
                    where m.cohort_id = c.id) as member_count
             from core.cohorts c
             left join core.departments d on d.id = c.department_id
            where ${where.join(' and ')}
            order by c.year nulls last, c.name
            limit $${values.length + 1} offset $${values.length + 2}`,
          [...values, limit, offset],
        )
        .then((result) => result.rows),
      this.db
        .one<{ count: string }>(
          `select count(*)::text as count from core.cohorts c
            where ${where.join(' and ')}`,
          values,
        )
        .then((result) => Number(result.count)),
    ]);
    return { data: rows, meta: pageMeta(total, page, limit) };
  }

  async createCohort(user: AuthUser, dto: CreateCohortDto) {
    if (dto.departmentId) {
      await this.assertDepartment(user.institutionId!, dto.departmentId);
    }
    const row = await this.db.one(
      `insert into core.cohorts
         (institution_id, department_id, name, year, batch, section)
       values ($1, $2, $3, $4, $5, $6)
       returning *`,
      [
        user.institutionId,
        dto.departmentId ?? null,
        dto.name.trim(),
        dto.year ?? null,
        dto.batch?.trim() || null,
        dto.section?.trim() || null,
      ],
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'COHORT_CREATED',
      entityType: 'cohort',
      entityId: row.id,
    });
    return row;
  }

  async updateCohort(user: AuthUser, cohortId: string, dto: UpdateCohortDto) {
    await this.assertCohort(user.institutionId!, cohortId);
    if (dto.departmentId) {
      await this.assertDepartment(user.institutionId!, dto.departmentId);
    }
    const { fields, values, nextIndex } = buildUpdate(dto, {
      departmentId: 'department_id',
      name: 'name',
      year: 'year',
      batch: 'batch',
      section: 'section',
      isActive: 'is_active',
    });
    const row = await this.db.one(
      `update core.cohorts set ${fields.join(', ')}
        where id = $${nextIndex} and institution_id = $${nextIndex + 1}
        returning *`,
      [...values, cohortId, user.institutionId],
    );
    return row;
  }

  async removeCohort(user: AuthUser, cohortId: string) {
    await this.assertCohort(user.institutionId!, cohortId);
    await this.db.query(
      'delete from core.cohorts where id = $1 and institution_id = $2',
      [cohortId, user.institutionId],
    );
    return { message: 'Cohort deleted' };
  }

  // ─── Designations ────────────────────────────────────────────────────────

  async listDesignations(user: AuthUser) {
    return this.db
      .query(
        `select d.id, d.code, d.name, d.level_hierarchy, d.is_active,
                d.created_at,
                (select count(*)::int from core.institution_memberships m
                  where m.designation_id = d.id) as primary_member_count,
                (select count(*)::int from core.designation_users du
                  where du.designation_id = d.id) as portfolio_member_count,
                (select count(*)::int from core.invitations i
                  where i.designation_id = d.id and i.is_active = true
                    and (i.expires_at is null or i.expires_at > now())) as active_invitation_count
           from core.designations d
          where d.institution_id = $1
          order by d.level_hierarchy, d.name`,
        [user.institutionId],
      )
      .then((result) => ({ data: result.rows }));
  }

  async createDesignation(
    user: AuthUser,
    input: { code: string; name: string; levelHierarchy?: number },
  ) {
    const row = await this.db.one(
      `insert into core.designations
         (institution_id, code, name, level_hierarchy)
       values ($1, $2, $3, $4)
       returning *`,
      [
        user.institutionId,
        input.code.trim().toUpperCase().replace(/\s+/g, '_'),
        input.name.trim(),
        input.levelHierarchy ?? 50,
      ],
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'DESIGNATION_CREATED',
      entityType: 'designation',
      entityId: row.id,
      metadata: { code: row.code, name: row.name },
    });
    return row;
  }

  async updateDesignation(
    user: AuthUser,
    designationId: string,
    dto: UpdateDesignationDto,
  ) {
    await this.assertDesignation(user.institutionId!, designationId);
    if (dto.code) dto.code = `${dto.code}`.trim().toUpperCase().replace(/\s+/g, '_');
    const { fields, values, nextIndex } = buildUpdate(dto, {
      code: 'code',
      name: 'name',
      levelHierarchy: 'level_hierarchy',
      isActive: 'is_active',
    });
    const row = await this.db.one(
      `update core.designations set ${fields.join(', ')}
        where id = $${nextIndex} and institution_id = $${nextIndex + 1}
        returning *`,
      [...values, designationId, user.institutionId],
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'DESIGNATION_UPDATED',
      entityType: 'designation',
      entityId: designationId,
      metadata: dto,
    });
    return row;
  }

  async removeDesignation(
    user: AuthUser,
    designationId: string,
    reassignToDesignationId?: string,
  ) {
    const designation = await this.assertDesignation(
      user.institutionId!,
      designationId,
    );
    if (['PRINCIPAL', 'STUDENT'].includes(designation.code)) {
      throw new BadRequestException(
        `The ${designation.code} designation cannot be deleted`,
      );
    }

    const counts = await this.db.one<{
      members: string;
      portfolios: string;
      invitations: string;
    }>(
      `select
         (select count(*)::text from core.institution_memberships
           where designation_id = $1) as members,
         (select count(*)::text from core.designation_users
           where designation_id = $1) as portfolios,
         (select count(*)::text from core.invitations
           where designation_id = $1 and is_active = true) as invitations`,
      [designationId],
    );
    const inUse =
      Number(counts.members) + Number(counts.portfolios) + Number(counts.invitations) >
      0;

    if (inUse && !reassignToDesignationId) {
      throw new ConflictException({
        code: 'DESIGNATION_IN_USE',
        message:
          'This designation has members, portfolios or active invitations. Supply reassignToDesignationId.',
        details: {
          members: Number(counts.members),
          portfolios: Number(counts.portfolios),
          invitations: Number(counts.invitations),
        },
      });
    }

    await this.db.transaction(async (client) => {
      if (reassignToDesignationId) {
        const target = await client.query(
          `select id from core.designations
            where id = $1 and institution_id = $2`,
          [reassignToDesignationId, user.institutionId],
        );
        if (!target.rows[0]) {
          throw new BadRequestException(
            'Reassignment designation does not belong to this organisation',
          );
        }
        await client.query(
          `update core.institution_memberships
              set designation_id = $1
            where designation_id = $2 and institution_id = $3`,
          [reassignToDesignationId, designationId, user.institutionId],
        );
        await client.query(
          `delete from core.designation_users
            where designation_id = $1
              and account_id in (
                select account_id from core.designation_users
                 where designation_id = $2
              )`,
          [designationId, reassignToDesignationId],
        );
        await client.query(
          `update core.designation_users set designation_id = $1
            where designation_id = $2`,
          [reassignToDesignationId, designationId],
        );
        await client.query(
          `update core.invitations set designation_id = $1
            where designation_id = $2 and institution_id = $3`,
          [reassignToDesignationId, designationId, user.institutionId],
        );
      }
      await client.query(
        'delete from core.designations where id = $1 and institution_id = $2',
        [designationId, user.institutionId],
      );
    });

    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'DESIGNATION_DELETED',
      entityType: 'designation',
      entityId: designationId,
      metadata: { reassignToDesignationId: reassignToDesignationId ?? null },
    });
    return { message: 'Designation deleted' };
  }

  async listDesignationMembers(user: AuthUser, designationId: string) {
    await this.assertDesignation(user.institutionId!, designationId);
    return this.db
      .query(
        `select du.id, du.account_id, du.role, du.assigned_at,
                a.full_name, a.email, a.avatar_no,
                m.department_id, dep.name as department_name
           from core.designation_users du
           join core.accounts a on a.id = du.account_id
           left join core.institution_memberships m
             on m.account_id = du.account_id
            and m.institution_id = du.institution_id
           left join core.departments dep on dep.id = m.department_id
          where du.designation_id = $1 and du.institution_id = $2
          order by a.full_name`,
        [designationId, user.institutionId],
      )
      .then((result) => ({ data: result.rows }));
  }

  async addDesignationMember(
    user: AuthUser,
    designationId: string,
    input: { accountId: string; role?: string },
  ) {
    await this.assertDesignation(user.institutionId!, designationId);
    await this.assertAccountInInstitution(user.institutionId!, input.accountId);
    const row = await this.db.one(
      `insert into core.designation_users
         (institution_id, designation_id, account_id, role, assigned_by)
       values ($1, $2, $3, $4, $5)
       returning *`,
      [
        user.institutionId,
        designationId,
        input.accountId,
        input.role ?? 'MEMBER',
        user.accountId,
      ],
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'DESIGNATION_MEMBER_ADDED',
      entityType: 'designation_user',
      entityId: row.id,
      metadata: { designationId, accountId: input.accountId },
    });
    return row;
  }

  async updateDesignationMember(
    user: AuthUser,
    designationId: string,
    accountId: string,
    dto: { role?: string },
  ) {
    await this.assertDesignation(user.institutionId!, designationId);
    const row = await this.db.maybeOne(
      `update core.designation_users set role = coalesce($1, role)
        where designation_id = $2 and account_id = $3 and institution_id = $4
        returning *`,
      [dto.role ?? null, designationId, accountId, user.institutionId],
    );
    if (!row) throw new NotFoundException('Portfolio assignment not found');
    return row;
  }

  async removeDesignationMember(
    user: AuthUser,
    designationId: string,
    accountId: string,
  ) {
    await this.db.query(
      `delete from core.designation_users
        where designation_id = $1 and account_id = $2 and institution_id = $3`,
      [designationId, accountId, user.institutionId],
    );
    return { message: 'Portfolio assignment removed' };
  }

  // ─── Committees ──────────────────────────────────────────────────────────

  async listCommittees(user: AuthUser) {
    return this.db
      .query(
        `select c.*, head.full_name as head_name,
                (select count(*)::int from core.committee_users cu
                  where cu.committee_id = c.id) as member_count
           from core.committees c
           left join core.accounts head on head.id = c.head_account_id
          where c.institution_id = $1
          order by c.name`,
        [user.institutionId],
      )
      .then((result) => ({ data: result.rows }));
  }

  async createCommittee(user: AuthUser, dto: CreateCommitteeDto) {
    if (dto.headAccountId) {
      await this.assertAccountInInstitution(user.institutionId!, dto.headAccountId);
    }
    const row = await this.db.one(
      `insert into core.committees
         (institution_id, name, code, group_name, event_series,
          head_account_id, requires_department)
       values ($1, $2, $3, $4, $5, $6, $7)
       returning *`,
      [
        user.institutionId,
        dto.name.trim(),
        dto.code?.trim().toUpperCase() || null,
        dto.groupName?.trim() || null,
        dto.eventSeries?.trim() || null,
        dto.headAccountId ?? null,
        dto.requiresDepartment === true,
      ],
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'COMMITTEE_CREATED',
      entityType: 'committee',
      entityId: row.id,
      metadata: { name: row.name },
    });
    return row;
  }

  async updateCommittee(user: AuthUser, committeeId: string, dto: UpdateCommitteeDto) {
    await this.assertCommittee(user.institutionId!, committeeId);
    if (dto.headAccountId) {
      await this.assertAccountInInstitution(user.institutionId!, dto.headAccountId);
    }
    const { fields, values, nextIndex } = buildUpdate(dto, {
      name: 'name',
      code: 'code',
      groupName: 'group_name',
      eventSeries: 'event_series',
      headAccountId: 'head_account_id',
      requiresDepartment: 'requires_department',
      isActive: 'is_active',
    });
    const row = await this.db.one(
      `update core.committees set ${fields.join(', ')}
        where id = $${nextIndex} and institution_id = $${nextIndex + 1}
        returning *`,
      [...values, committeeId, user.institutionId],
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'COMMITTEE_UPDATED',
      entityType: 'committee',
      entityId: committeeId,
      metadata: dto,
    });
    return row;
  }

  async removeCommittee(user: AuthUser, committeeId: string) {
    await this.assertCommittee(user.institutionId!, committeeId);
    await this.db.query(
      'delete from core.committees where id = $1 and institution_id = $2',
      [committeeId, user.institutionId],
    );
    return { message: 'Committee deleted' };
  }

  async setCommitteeHead(
    user: AuthUser,
    committeeId: string,
    accountId: string | null,
  ) {
    await this.assertCommittee(user.institutionId!, committeeId);
    if (accountId) {
      await this.assertAccountInInstitution(user.institutionId!, accountId);
    }
    return this.db.one(
      `update core.committees set head_account_id = $1
        where id = $2 and institution_id = $3
        returning *`,
      [accountId, committeeId, user.institutionId],
    );
  }

  async listCommitteeMembers(user: AuthUser, committeeId: string) {
    await this.assertCommittee(user.institutionId!, committeeId);
    return this.db
      .query(
        `select cu.id, cu.account_id, cu.role, cu.sort_order, cu.assigned_at,
                a.full_name, a.email, a.avatar_no,
                m.department_id, dep.name as department_name
           from core.committee_users cu
           join core.accounts a on a.id = cu.account_id
           left join core.institution_memberships m
             on m.account_id = cu.account_id
            and m.institution_id = cu.institution_id
           left join core.departments dep on dep.id = m.department_id
          where cu.committee_id = $1 and cu.institution_id = $2
          order by cu.sort_order, a.full_name`,
        [committeeId, user.institutionId],
      )
      .then((result) => ({ data: result.rows }));
  }

  async addCommitteeMember(
    user: AuthUser,
    committeeId: string,
    input: { accountId: string; role?: string; sortOrder?: number },
  ) {
    await this.assertCommittee(user.institutionId!, committeeId);
    await this.assertAccountInInstitution(user.institutionId!, input.accountId);
    const row = await this.db.one(
      `insert into core.committee_users
         (institution_id, committee_id, account_id, role, sort_order, assigned_by)
       values ($1, $2, $3, $4, $5, $6)
       returning *`,
      [
        user.institutionId,
        committeeId,
        input.accountId,
        input.role ?? 'MEMBER',
        input.sortOrder ?? 0,
        user.accountId,
      ],
    );
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'COMMITTEE_MEMBER_ADDED',
      entityType: 'committee_user',
      entityId: row.id,
      metadata: { committeeId, accountId: input.accountId },
    });
    return row;
  }

  async updateCommitteeMember(
    user: AuthUser,
    committeeId: string,
    accountId: string,
    dto: { role?: string; sortOrder?: number },
  ) {
    await this.assertCommittee(user.institutionId!, committeeId);
    const row = await this.db.maybeOne(
      `update core.committee_users
          set role = coalesce($1, role),
              sort_order = coalesce($2, sort_order)
        where committee_id = $3 and account_id = $4 and institution_id = $5
        returning *`,
      [
        dto.role ?? null,
        dto.sortOrder ?? null,
        committeeId,
        accountId,
        user.institutionId,
      ],
    );
    if (!row) throw new NotFoundException('Committee member not found');
    return row;
  }

  async removeCommitteeMember(
    user: AuthUser,
    committeeId: string,
    accountId: string,
  ) {
    await this.db.query(
      `delete from core.committee_users
        where committee_id = $1 and account_id = $2 and institution_id = $3`,
      [committeeId, accountId, user.institutionId],
    );
    return { message: 'Committee member removed' };
  }

  /** Persist the arranged hierarchy order of a committee (SMCE parity). */
  async reorderCommitteeMembers(
    user: AuthUser,
    committeeId: string,
    orderedAccountIds: string[],
  ) {
    await this.assertCommittee(user.institutionId!, committeeId);
    const ids = [
      ...new Set(
        (orderedAccountIds || []).map((id) => String(id).trim()).filter(Boolean),
      ),
    ];
    if (ids.length === 0) {
      throw new BadRequestException('orderedAccountIds must not be empty');
    }
    if (ids.length > 500) {
      throw new BadRequestException('Cannot reorder more than 500 members at once');
    }
    let updated = 0;
    for (let i = 0; i < ids.length; i++) {
      const res = await this.db.query(
        `update core.committee_users set sort_order = $1
          where committee_id = $2 and account_id = $3 and institution_id = $4`,
        [i, committeeId, ids[i], user.institutionId],
      );
      updated += res.rowCount ?? 0;
    }
    await this.audit.record({
      institutionId: user.institutionId,
      actorAccountId: user.accountId,
      action: 'COMMITTEE_MEMBERS_REORDERED',
      entityType: 'committee',
      entityId: committeeId,
      metadata: { orderedCount: ids.length },
    });
    return { committeeId, updated, orderedAccountIds: ids };
  }

  // ─── Guards / helpers ────────────────────────────────────────────────────

  async assertDepartment(institutionId: string, departmentId: string) {
    const row = await this.db.maybeOne(
      'select * from core.departments where id = $1 and institution_id = $2',
      [departmentId, institutionId],
    );
    if (!row) {
      throw new NotFoundException('Department not found');
    }
    return row;
  }

  async assertCohort(institutionId: string, cohortId: string) {
    const row = await this.db.maybeOne(
      'select * from core.cohorts where id = $1 and institution_id = $2',
      [cohortId, institutionId],
    );
    if (!row) {
      throw new NotFoundException('Cohort not found');
    }
    return row;
  }

  async assertDesignation(institutionId: string, designationId: string) {
    const row = await this.db.maybeOne<{
      id: string;
      code: string;
      name: string;
    }>(
      'select id, code, name from core.designations where id = $1 and institution_id = $2',
      [designationId, institutionId],
    );
    if (!row) {
      throw new NotFoundException('Designation not found');
    }
    return row;
  }

  async assertCommittee(institutionId: string, committeeId: string) {
    const row = await this.db.maybeOne(
      'select * from core.committees where id = $1 and institution_id = $2',
      [committeeId, institutionId],
    );
    if (!row) {
      throw new NotFoundException('Committee not found');
    }
    return row;
  }

  async assertAccountInInstitution(institutionId: string, accountId: string) {
    const row = await this.db.maybeOne(
      `select 1 from core.institution_memberships
        where institution_id = $1 and account_id = $2`,
      [institutionId, accountId],
    );
    if (!row) {
      throw new BadRequestException(
        'Account does not belong to this institution',
      );
    }
  }
}
