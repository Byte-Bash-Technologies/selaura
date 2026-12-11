import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service';
import { AuditService } from '../../audit/audit.service';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import {
  isInstitutionAdminUser,
  isPlatformAdminUser,
  legacyRoleOf,
} from '../../../common/utils/legacy-role';

/**
 * Port of Edumind's InstitutionService onto Selaura raw SQL.
 *
 * Mapping notes:
 * - `public.users` -> core.institution_memberships joined to core.accounts
 *   (`role` is `legacy_role`, department lives on the membership).
 * - `departments.access_code/teacher_code` have no Selaura columns;
 *   `core.departments.code` is exposed under both legacy aliases, and
 *   departments created here get a generated unique code so the legacy
 *   resolve-code / hod-join flows keep working.
 * - `institutions.allowed_email_domains` lives in
 *   `core.institutions.settings.allowedEmailDomains`.
 * - `assignments.department_id` does not exist; departments are resolved
 *   through the assignment's subject.
 */
@Injectable()
export class InstitutionService {
  private readonly logger = new Logger(InstitutionService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  // ─── Helpers ─────────────────────────────────────────────────────────────

  private isHodActor(user: AuthUser): boolean {
    return (
      legacyRoleOf(user) === 'admin' ||
      (user.designationCode ?? '').toUpperCase() === 'HOD'
    );
  }

  private assertAdminOrHod(user: AuthUser): void {
    if (!isInstitutionAdminUser(user) && !this.isHodActor(user)) {
      throw new ForbiddenException('Admin access required');
    }
  }

  /** Department an HOD caller is scoped to (undefined for non-HOD admins). */
  private async hodDepartmentId(
    user: AuthUser,
    institutionId: string,
  ): Promise<string | undefined> {
    if (!this.isHodActor(user)) return undefined;
    if (user.departmentId) return user.departmentId;

    const membership = await this.db.maybeOne<{ department_id: string | null }>(
      `select department_id from core.institution_memberships
        where institution_id = $1 and account_id = $2
        order by created_at asc limit 1`,
      [institutionId, user.accountId],
    );
    if (membership?.department_id) return membership.department_id;

    const headed = await this.db.maybeOne<{ id: string }>(
      `select id from core.departments
        where institution_id = $1 and hod_account_id = $2
        order by created_at asc limit 1`,
      [institutionId, user.accountId],
    );
    if (headed) return headed.id;

    throw new BadRequestException(
      'No department is linked to your HOD account',
    );
  }

  private shapeDepartment(row: Record<string, any>) {
    return {
      ...row,
      access_code: row.code ?? null,
      teacher_code: row.code ?? null,
      hod_id: row.hod_account_id ?? row.hod_id ?? null,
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

  private sinceFor(timeFilter?: string): string | null {
    const now = new Date();
    if (timeFilter === 'This Week') {
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    }
    if (timeFilter === 'This Month') {
      return new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    }
    if (timeFilter === 'This Semester') {
      return new Date(
        now.getFullYear(),
        now.getMonth() >= 6 ? 6 : 0,
        1,
      ).toISOString();
    }
    return null;
  }

  private allowedDomainsOf(settings: Record<string, any> | null): string[] {
    const raw =
      settings?.allowedEmailDomains ?? settings?.allowed_email_domains ?? [];
    return Array.isArray(raw) ? raw : [];
  }

  // ─── Profile ─────────────────────────────────────────────────────────────

  async getProfile(institutionId: string) {
    const row = await this.db.maybeOne<Record<string, any>>(
      `select i.id, i.name, i.email, i.status, i.created_at,
              (select s.status from core.institution_subscriptions s
                where s.institution_id = i.id
                order by s.created_at desc limit 1) as subscription_status
         from core.institutions i
        where i.id = $1`,
      [institutionId],
    );
    if (!row) throw new NotFoundException('Institution not found');
    return row;
  }

  // ─── Departments ─────────────────────────────────────────────────────────

  async createDepartment(user: AuthUser, institutionId: string, name: string) {
    this.assertAdminOrHod(user);

    const existing = await this.db.maybeOne(
      `select id from core.departments
        where institution_id = $1 and lower(name) = lower($2)
        limit 1`,
      [institutionId, name.trim()],
    );
    if (existing) {
      throw new ConflictException(
        `A department named "${name}" already exists in this institution.`,
      );
    }

    let code = this.generateCode(6);
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const clash = await this.db.maybeOne(
        'select 1 from core.departments where upper(code) = upper($1) limit 1',
        [code],
      );
      if (!clash) break;
      code = this.generateCode(6);
    }

    const row = await this.db.one<Record<string, any>>(
      `insert into core.departments (institution_id, name, code)
       values ($1, $2, $3) returning *`,
      [institutionId, name.trim(), code],
    );
    await this.audit.record({
      institutionId,
      actorAccountId: user.accountId,
      action: 'DEPARTMENT_CREATED',
      entityType: 'department',
      entityId: row.id,
      metadata: { name: row.name },
    });
    return this.shapeDepartment(row);
  }

  async assignHod(
    user: AuthUser,
    institutionId: string,
    departmentId: string,
    userId: string,
  ) {
    this.assertAdminOrHod(user);
    const dept = await this.db.maybeOne(
      'select id from core.departments where id = $1 and institution_id = $2',
      [departmentId, institutionId],
    );
    if (!dept) throw new NotFoundException('Department not found');

    const member = await this.db.maybeOne(
      `select 1 from core.institution_memberships
        where institution_id = $1 and account_id = $2`,
      [institutionId, userId],
    );
    if (!member) {
      throw new BadRequestException(
        'User does not belong to this institution',
      );
    }

    const row = await this.db.one<Record<string, any>>(
      `update core.departments set hod_account_id = $1, updated_at = now()
        where id = $2 and institution_id = $3 returning *`,
      [userId, departmentId, institutionId],
    );
    await this.audit.record({
      institutionId,
      actorAccountId: user.accountId,
      action: 'DEPARTMENT_HOD_ASSIGNED',
      entityType: 'department',
      entityId: departmentId,
      metadata: { hodAccountId: userId },
    });
    return this.shapeDepartment(row);
  }

  async listDepartments(user: AuthUser, institutionId: string) {
    this.assertAdminOrHod(user);
    const rows = await this.db
      .query<Record<string, any>>(
        `select d.id, d.name, d.institution_id, d.hod_account_id, d.code,
                d.created_at, hod.full_name as hod_name
           from core.departments d
           left join core.accounts hod on hod.id = d.hod_account_id
          where d.institution_id = $1
          order by d.name`,
        [institutionId],
      )
      .then((r) => r.rows);
    return rows.map((row) => ({
      ...row,
      hod_id: row.hod_account_id ?? null,
      access_code: row.code ?? null,
      teacher_code: row.code ?? null,
      users: row.hod_name ? { full_name: row.hod_name } : null,
    }));
  }

  async hodJoin(user: AuthUser, departmentId: string, accessCode: string) {
    const dept = await this.db.maybeOne<Record<string, any>>(
      `select id, institution_id, code, hod_account_id
         from core.departments where id = $1`,
      [departmentId],
    );
    if (!dept) throw new BadRequestException('Department not found');

    if (
      !dept.code ||
      `${dept.code}`.toUpperCase() !== accessCode.trim().toUpperCase()
    ) {
      throw new BadRequestException('Invalid access code for this department');
    }

    if (dept.hod_account_id && dept.hod_account_id !== user.accountId) {
      throw new ConflictException(
        'This department already has an HOD assigned',
      );
    }

    await this.db.query(
      `update core.departments set hod_account_id = $1, updated_at = now()
        where id = $2`,
      [user.accountId, departmentId],
    );

    const hodDesignation = await this.db.maybeOne<{ id: string }>(
      `select id from core.designations
        where institution_id = $1 and upper(code) = 'HOD'
        order by created_at asc limit 1`,
      [dept.institution_id],
    );

    const membership = await this.db.maybeOne<{ id: string }>(
      `select id from core.institution_memberships
        where institution_id = $1 and account_id = $2`,
      [dept.institution_id, user.accountId],
    );
    if (membership) {
      await this.db.query(
        `update core.institution_memberships
            set legacy_role = 'admin',
                department_id = $1,
                designation_id = coalesce(designation_id, $2),
                updated_at = now()
          where id = $3`,
        [departmentId, hodDesignation?.id ?? null, membership.id],
      );
    } else {
      await this.db.query(
        `insert into core.institution_memberships
           (institution_id, account_id, persona, legacy_role, designation_id,
            department_id, status, barcode_value, prefix, approved_at, approved_by)
         values ($1, $2, 'teaching_staff', 'admin', $3, $4, 'active', $5, '', now(), $2)`,
        [
          dept.institution_id,
          user.accountId,
          hodDesignation?.id ?? null,
          departmentId,
          `M${this.generateCode(7)}`,
        ],
      );
    }

    await this.audit.record({
      institutionId: dept.institution_id,
      actorAccountId: user.accountId,
      action: 'DEPARTMENT_HOD_JOINED',
      entityType: 'department',
      entityId: departmentId,
    });

    return {
      message: 'Successfully joined as Head of Department',
      department: { id: dept.id, institution_id: dept.institution_id },
    };
  }

  // ─── Public (unauthenticated) reads ──────────────────────────────────────

  async getPublicInstitution(institutionId: string) {
    const row = await this.db.maybeOne(
      `select id, name, slug from core.institutions where id = $1`,
      [institutionId],
    );
    if (!row) throw new NotFoundException('Institution not found');
    return row;
  }

  async listPublicDepartments(institutionId: string) {
    return this.db
      .query(
        `select id, name, code from core.departments
          where institution_id = $1
          order by name asc`,
        [institutionId],
      )
      .then((r) => r.rows);
  }

  async getPublicDepartment(institutionId: string, departmentId: string) {
    const row = await this.db.maybeOne<Record<string, any>>(
      `select d.id, d.name, d.code, d.institution_id, i.name as institution_name
         from core.departments d
         join core.institutions i on i.id = d.institution_id
        where d.id = $1 and d.institution_id = $2`,
      [departmentId, institutionId],
    );
    if (!row) throw new NotFoundException('Department not found');
    return {
      ...row,
      institutions: { name: row.institution_name ?? null },
    };
  }

  async getPublicSubject(subjectId: string) {
    const row = await this.db.maybeOne<Record<string, any>>(
      `select s.id, s.name, s.code, s.class_name, s.institution_id,
              i.name as institution_name
         from lms.subjects s
         join core.institutions i on i.id = s.institution_id
        where s.id = $1`,
      [subjectId],
    );
    if (!row) throw new NotFoundException('Subject not found');
    return {
      ...row,
      institutions: { name: row.institution_name ?? null },
    };
  }

  async getPublicSubjectByCode(code: string) {
    const row = await this.db.maybeOne<Record<string, any>>(
      `select s.id, s.name, s.code, s.class_name, s.institution_id,
              i.name as institution_name
         from lms.subjects s
         join core.institutions i on i.id = s.institution_id
        where upper(s.code) = upper($1) or upper(s.class_code) = upper($1)
        order by s.created_at desc
        limit 1`,
      [code.trim()],
    );
    if (!row) throw new NotFoundException('Subject not found by code');
    return {
      ...row,
      institutions: { name: row.institution_name ?? null },
    };
  }

  async resolveDepartmentCode(code: string) {
    const row = await this.db.maybeOne<Record<string, any>>(
      `select d.id, d.name, d.code, d.institution_id,
              i.name as institution_name, i.settings as institution_settings
         from core.departments d
         join core.institutions i on i.id = d.institution_id
        where upper(d.code) = upper($1)
        order by d.created_at desc
        limit 1`,
      [code.trim().toUpperCase()],
    );
    if (!row) {
      throw new BadRequestException('Invalid or expired access code');
    }
    return {
      id: row.id,
      name: row.name,
      code: row.code,
      institution_id: row.institution_id,
      access_code: row.code ?? null,
      teacher_code: row.code ?? null,
      institutions: {
        id: row.institution_id,
        name: row.institution_name ?? null,
        allowed_email_domains: this.allowedDomainsOf(
          row.institution_settings,
        ),
      },
    };
  }

  // ─── Dashboard ───────────────────────────────────────────────────────────

  async getDashboard(user: AuthUser, institutionId: string, timeFilter?: string) {
    this.assertAdminOrHod(user);
    const hodDeptId = await this.hodDepartmentId(user, institutionId);
    const sinceISO = this.sinceFor(timeFilter);

    const countMemberships = async (
      roles: string[],
      departmentId?: string,
    ): Promise<number> => {
      const where = ['institution_id = $1', 'legacy_role = any($2::text[])'];
      const values: unknown[] = [institutionId, roles];
      if (departmentId) {
        values.push(departmentId);
        where.push(`department_id = $${values.length}`);
      }
      if (sinceISO) {
        values.push(sinceISO);
        where.push(`created_at >= $${values.length}`);
      }
      const row = await this.db.one<{ count: number }>(
        `select count(*)::int as count from core.institution_memberships
          where ${where.join(' and ')}`,
        values,
      );
      return row.count;
    };

    const deptWhere = ['institution_id = $1'];
    const deptValues: unknown[] = [institutionId];
    if (sinceISO) {
      deptValues.push(sinceISO);
      deptWhere.push(`created_at >= $${deptValues.length}`);
    }

    const [totalStudents, totalStaff, totalDeptsRow] = await Promise.all([
      countMemberships(['student'], hodDeptId),
      countMemberships(['teacher', 'admin'], hodDeptId),
      this.db.one<{ count: number }>(
        `select count(*)::int as count from core.departments
          where ${deptWhere.join(' and ')}`,
        deptValues,
      ),
    ]);
    const totalDepts = totalDeptsRow.count;

    const assignmentsWhere = ['institution_id = $1', 'deleted_at is null'];
    const assignmentsValues: unknown[] = [institutionId];
    if (sinceISO) {
      assignmentsValues.push(sinceISO);
      assignmentsWhere.push(`created_at >= $${assignmentsValues.length}`);
    }
    const assessmentsWhere = ['institution_id = $1'];
    const assessmentsValues: unknown[] = [institutionId];
    if (sinceISO) {
      assessmentsValues.push(sinceISO);
      assessmentsWhere.push(`created_at >= $${assessmentsValues.length}`);
    }

    const [departments, users, subjects, assignments, assessments] =
      await Promise.all([
        this.db
          .query<any>(
            `select id, name from core.departments
              where institution_id = $1 order by name`,
            [institutionId],
          )
          .then((r) => r.rows),
        this.db
          .query<any>(
            `select account_id as id, legacy_role as role, department_id
               from core.institution_memberships
              where institution_id = $1`,
            [institutionId],
          )
          .then((r) => r.rows),
        this.db
          .query<any>(
            `select id, department_id from lms.subjects
              where institution_id = $1`,
            [institutionId],
          )
          .then((r) => r.rows),
        this.db
          .query<any>(
            `select id, subject_id, created_at from lms.assignments
              where ${assignmentsWhere.join(' and ')}`,
            assignmentsValues,
          )
          .then((r) => r.rows),
        this.db
          .query<any>(
            `select id, subject_id, created_at from lms.assessments
              where ${assessmentsWhere.join(' and ')}`,
            assessmentsValues,
          )
          .then((r) => r.rows),
      ]);

    const assessmentIds = (assessments || []).map((a: any) => a.id).filter(Boolean);
    let assessmentResponses: any[] = [];
    if (assessmentIds.length > 0) {
      assessmentResponses = await this.db
        .query<any>(
          `select assessment_id, score from lms.assessment_responses
            where assessment_id = any($1::uuid[]) and institution_id = $2`,
          [assessmentIds, institutionId],
        )
        .then((r) => r.rows);
    }

    const chartData = {
      populationByDept: [] as any[],
      performanceByDept: [] as any[],
      studentDistribution: [] as any[],
      comprehensive: [] as any[],
    };

    if (departments) {
      for (const dept of departments) {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const startOfSemester = new Date(
          now.getFullYear(),
          now.getMonth() >= 6 ? 6 : 0,
          1,
        );

        const filterDate = (dateStr: string) => {
          if (!dateStr) return true;
          const d = new Date(dateStr);
          if (timeFilter === 'This Month') return d >= startOfMonth;
          if (timeFilter === 'This Semester') return d >= startOfSemester;
          return true;
        };

        const deptUsers =
          users?.filter((u) => u.department_id === dept.id) || [];
        const students = deptUsers.filter((u) => u.role === 'student').length;
        const staff = deptUsers.filter(
          (u) => u.role === 'teacher' || u.role === 'admin',
        ).length;

        chartData.populationByDept.push({ dept: dept.name, students, staff });
        chartData.studentDistribution.push({
          name: dept.name,
          value: students,
        });

        const deptSubjects =
          subjects?.filter((s) => s.department_id === dept.id) || [];
        const deptSubjectIds = new Set(deptSubjects.map((s) => s.id));
        const deptAssignments =
          assignments?.filter(
            (a) => deptSubjectIds.has(a.subject_id) && filterDate(a.created_at),
          ) || [];
        const deptAssessments =
          assessments?.filter(
            (a) =>
              filterDate(a.created_at) &&
              (deptSubjectIds.has(a.subject_id) ||
                a.department_id === dept.id),
          ) || [];

        const deptAssessmentIds = deptAssessments.map((a) => a.id);
        const deptResponses =
          assessmentResponses?.filter((r) =>
            deptAssessmentIds.includes(r.assessment_id),
          ) || [];

        let avgScore = 0;
        if (deptResponses.length > 0) {
          avgScore = Math.round(
            deptResponses.reduce((sum, r) => sum + (r.score || 0), 0) /
              deptResponses.length,
          );
        }

        chartData.performanceByDept.push({ dept: dept.name, avgScore });
        chartData.comprehensive.push({
          dept: dept.name.substring(0, 3).toUpperCase(),
          assignments: deptAssignments.length,
          assessments: deptAssessments.length,
          avgPerformance: avgScore,
        });
      }
    }

    let totalSubjects = 0;
    if (sinceISO) {
      const where = ['institution_id = $1', 'created_at >= $2'];
      const values: unknown[] = [institutionId, sinceISO];
      if (hodDeptId) {
        values.push(hodDeptId);
        where.push(`department_id = $${values.length}`);
      }
      const row = await this.db.one<{ count: number }>(
        `select count(*)::int as count from lms.subjects
          where ${where.join(' and ')}`,
        values,
      );
      totalSubjects = row.count;
    } else if (hodDeptId) {
      totalSubjects =
        subjects?.filter((s) => s.department_id === hodDeptId).length || 0;
    } else {
      totalSubjects = subjects?.length || 0;
    }

    return { totalStudents, totalStaff, totalDepts, totalSubjects, chartData };
  }

  // ─── Lists ───────────────────────────────────────────────────────────────

  async listSubjects(user: AuthUser, institutionId: string) {
    this.assertAdminOrHod(user);
    const hodDeptId = await this.hodDepartmentId(user, institutionId);
    const where = ['s.institution_id = $1'];
    const values: unknown[] = [institutionId];
    if (hodDeptId) {
      values.push(hodDeptId);
      where.push(`s.department_id = $${values.length}`);
    }
    const rows = await this.db
      .query<Record<string, any>>(
        `select s.id, s.name, s.code, s.year, s.class_name, s.department_id,
                d.name as department_name
           from lms.subjects s
           left join core.departments d on d.id = s.department_id
          where ${where.join(' and ')}
          order by s.name asc`,
        values,
      )
      .then((r) => r.rows);
    return rows.map((row) => ({
      ...row,
      departments: row.department_name ? { name: row.department_name } : null,
    }));
  }

  async getHierarchy(user: AuthUser, institutionId: string) {
    this.assertAdminOrHod(user);
    const hodDeptId = await this.hodDepartmentId(user, institutionId);

    const deptWhere = ['institution_id = $1'];
    const deptValues: unknown[] = [institutionId];
    if (hodDeptId) {
      deptValues.push(hodDeptId);
      deptWhere.push(`id = $${deptValues.length}`);
    }

    const [departments, subjects] = await Promise.all([
      this.db
        .query<any>(
          `select * from core.departments where ${deptWhere.join(' and ')}`,
          deptValues,
        )
        .then((r) => r.rows),
      this.db
        .query<any>(
          `select id, name, code, class_name, year, department_id
             from lms.subjects where institution_id = $1`,
          [institutionId],
        )
        .then((r) => r.rows),
    ]);

    const hierarchy = (departments || []).map((dept) => {
      const deptSubjects = (subjects || []).filter(
        (s) => s.department_id === dept.id,
      );

      const yearsMap = new Map<string, any>();
      deptSubjects.forEach((sub) => {
        const yearLabel = sub.year || '';
        const year = yearLabel || 'General';
        if (!yearsMap.has(year))
          yearsMap.set(year, {
            id: `${dept.id}-${yearLabel}`,
            name: year,
            type: 'year',
            classes: new Map(),
          });

        const yearNode = yearsMap.get(year);
        const className = sub.class_name || 'General Class';
        if (!yearNode.classes.has(className))
          yearNode.classes.set(className, {
            id: `${dept.id}-${yearLabel}-${className}`,
            name: className,
            type: 'class',
            subjects: [],
          });

        yearNode.classes.get(className).subjects.push({
          id: sub.id,
          name: sub.name,
          code: sub.code,
          type: 'subject',
        });
      });

      return {
        ...this.shapeDepartment(dept),
        id: dept.id,
        name: dept.name,
        type: 'department',
        years: Array.from(yearsMap.values()).map((y) => ({
          ...y,
          classes: Array.from(y.classes.values()),
        })),
      };
    });

    return hierarchy;
  }

  async listUsers(
    user: AuthUser,
    institutionId: string,
    role?: string,
    departmentId?: string,
    status?: string,
  ) {
    this.assertAdminOrHod(user);
    const hodDeptId = await this.hodDepartmentId(user, institutionId);
    const targetDeptId = hodDeptId ?? departmentId;

    const where = ['m.institution_id = $1'];
    const values: unknown[] = [institutionId];
    if (role === 'staff') {
      where.push(`m.legacy_role in ('teacher', 'admin')`);
    } else if (role === 'student') {
      where.push(`m.legacy_role = 'student'`);
    } else if (role) {
      values.push(role);
      where.push(`m.legacy_role = $${values.length}`);
    }
    if (targetDeptId) {
      values.push(targetDeptId);
      where.push(`m.department_id = $${values.length}`);
    }
    if (status) {
      values.push(status);
      where.push(`m.status = $${values.length}`);
    }

    const rows = await this.db
      .query<Record<string, any>>(
        `select m.account_id as id, m.account_id, m.id as membership_id,
                a.full_name, a.email, m.legacy_role as role, m.persona,
                m.department_id, d.name as department_name, m.status,
                coalesce((
                  select jsonb_agg(
                    jsonb_build_object(
                      'section', e.section,
                      'subjects', jsonb_build_object(
                        'year', s.year,
                        'class_name', s.class_name,
                        'department_id', s.department_id,
                        'departments', jsonb_build_object('name', sd.name)
                      )
                    )
                  )
                  from lms.student_enrollments e
                  join lms.subjects s on s.id = e.subject_id
                  left join core.departments sd on sd.id = s.department_id
                  where e.student_account_id = m.account_id
                    and e.institution_id = m.institution_id
                ), '[]'::jsonb) as student_enrollments
           from core.institution_memberships m
           join core.accounts a on a.id = m.account_id
           left join core.departments d on d.id = m.department_id
          where ${where.join(' and ')}
          order by a.full_name asc`,
        values,
      )
      .then((r) => r.rows);
    return rows.map((row) => ({
      ...row,
      departments: row.department_name ? { name: row.department_name } : null,
    }));
  }

  async getUserProfile(user: AuthUser, institutionId: string, userId: string) {
    const row = await this.db.maybeOne<Record<string, any>>(
      `select m.account_id as id, m.account_id, m.id as membership_id,
              a.full_name, a.email, m.legacy_role as role, m.persona,
              m.department_id, d.name as department_name,
              a.created_at, a.avatar_no, a.phone_number,
              m.register_number, m.roll_number, m.year_of_study, m.status
         from core.institution_memberships m
         join core.accounts a on a.id = m.account_id
         left join core.departments d on d.id = m.department_id
        where m.institution_id = $1 and (m.account_id = $2 or m.id = $2)
        order by m.created_at asc
        limit 1`,
      [institutionId, userId],
    );
    if (!row) throw new NotFoundException('User not found');
    return {
      ...row,
      departments: row.department_name ? { name: row.department_name } : null,
      date_of_birth: null,
      gender: null,
      address: null,
      bio: null,
      year_section: null,
      semester: null,
      year: row.year_of_study ?? null,
      birthday: null,
      sex: null,
    };
  }

  // ─── Settings ────────────────────────────────────────────────────────────

  async getInstitutionSettings(user: AuthUser, institutionId: string) {
    this.assertAdminOrHod(user);
    const row = await this.db.maybeOne<Record<string, any>>(
      'select id, name, settings from core.institutions where id = $1',
      [institutionId],
    );
    if (!row) throw new NotFoundException('Institution not found');
    return {
      id: row.id,
      name: row.name,
      allowedEmailDomains: this.allowedDomainsOf(row.settings),
    };
  }

  async updateInstitutionSettings(
    user: AuthUser,
    institutionId: string,
    allowedEmailDomains: string[],
  ) {
    if (
      legacyRoleOf(user) !== 'institution' &&
      !isPlatformAdminUser(user)
    ) {
      throw new BadRequestException(
        'Only the institution can manage join restrictions',
      );
    }

    const domains = (allowedEmailDomains || [])
      .map((d: string) =>
        d
          .trim()
          .toLowerCase()
          .replace(/^@/, ''),
      )
      .filter((d: string) => d.length > 0);

    const deduped = [...new Set(domains)];
    await this.db.query(
      `update core.institutions
          set settings = coalesce(settings, '{}'::jsonb) || $1::jsonb,
              updated_at = now()
        where id = $2`,
      [{ allowedEmailDomains: deduped }, institutionId],
    );
    return { success: true, allowedEmailDomains: deduped };
  }

  // ─── Analytics ───────────────────────────────────────────────────────────

  async getAnalytics(
    user: AuthUser,
    institutionId: string,
    nodeType?: string,
    nodeId?: string,
    timeFilter?: string,
  ) {
    this.assertAdminOrHod(user);
    const hodDeptId = await this.hodDepartmentId(user, institutionId);

    let targetDeptId: string | undefined = hodDeptId;
    let targetYear = '';
    let targetClassName = '';

    if (nodeType === 'department' && nodeId) {
      targetDeptId = nodeId;
    } else if (nodeType === 'year' && nodeId) {
      const parts = nodeId.split('-');
      if (parts.length >= 6) {
        targetDeptId = parts.slice(0, 5).join('-');
        const yearPart = parts.slice(5).join('-');
        if (yearPart && yearPart !== 'General') targetYear = yearPart;
      }
    } else if (nodeType === 'class' && nodeId) {
      const parts = nodeId.split('-');
      if (parts.length >= 7) {
        targetDeptId = parts.slice(0, 5).join('-');
        if (parts[5] && parts[5] !== 'General') targetYear = parts[5];
        const classNamePart = parts.slice(6).join('-');
        if (classNamePart && classNamePart !== 'General Class')
          targetClassName = classNamePart;
      }
    }

    const sinceISO = this.sinceFor(timeFilter);

    const subjectWhere = ['s.institution_id = $1'];
    const subjectValues: unknown[] = [institutionId];
    if (targetDeptId) {
      subjectValues.push(targetDeptId);
      subjectWhere.push(`s.department_id = $${subjectValues.length}`);
    }
    if (targetYear) {
      subjectValues.push(targetYear);
      subjectWhere.push(`s.year = $${subjectValues.length}`);
    }
    if (targetClassName) {
      subjectValues.push(targetClassName);
      subjectWhere.push(`s.class_name = $${subjectValues.length}`);
    }
    if (nodeType === 'subject' && nodeId) {
      subjectValues.push(nodeId);
      subjectWhere.push(`s.id = $${subjectValues.length}`);
    }

    const resolvedSubjects = await this.db
      .query<any>(
        `select s.id, s.name, s.class_name, s.department_id,
                d.name as department_name
           from lms.subjects s
           left join core.departments d on d.id = s.department_id
          where ${subjectWhere.join(' and ')}`,
        subjectValues,
      )
      .then((r) => r.rows);
    const subjectIds = (resolvedSubjects || []).map((s: any) => s.id);

    let totalSubjects = subjectIds.length;
    const isCountingNode =
      nodeType === 'institution' ||
      (!nodeType && !hodDeptId) ||
      (nodeType === 'department' && !targetYear && !targetClassName);
    if (sinceISO && isCountingNode) {
      const where = ['institution_id = $1', 'created_at >= $2'];
      const values: unknown[] = [institutionId, sinceISO];
      if (nodeType === 'department') {
        values.push(targetDeptId);
        where.push(`department_id = $${values.length}`);
      }
      const row = await this.db.one<{ count: number }>(
        `select count(*)::int as count from lms.subjects
          where ${where.join(' and ')}`,
        values,
      );
      totalSubjects = row.count ?? totalSubjects;
    }

    const countMembers = async (
      roles: string[],
      departmentId?: string,
    ): Promise<number> => {
      const where = ['institution_id = $1', 'legacy_role = any($2::text[])'];
      const values: unknown[] = [institutionId, roles];
      if (departmentId) {
        values.push(departmentId);
        where.push(`department_id = $${values.length}`);
      }
      if (sinceISO) {
        values.push(sinceISO);
        where.push(`created_at >= $${values.length}`);
      }
      const row = await this.db.one<{ count: number }>(
        `select count(*)::int as count from core.institution_memberships
          where ${where.join(' and ')}`,
        values,
      );
      return row.count;
    };

    let totalStudents = 0;
    let totalStaff = 0;
    const facultyNames: string[] = [];

    if (nodeType === 'institution' || (!nodeType && !hodDeptId)) {
      totalStudents = await countMembers(['student']);
      totalStaff = await countMembers(['teacher', 'admin']);
    } else if (nodeType === 'department' && !targetYear && !targetClassName) {
      totalStudents = await countMembers(['student'], targetDeptId);
      totalStaff = await countMembers(['teacher', 'admin'], targetDeptId);
    } else if (subjectIds.length > 0) {
      const studentRow = await this.db.one<{ count: number }>(
        `select count(distinct student_account_id)::int as count
           from lms.student_enrollments
          where subject_id = any($1::uuid[])`,
        [subjectIds],
      );
      totalStudents = studentRow.count;

      const teacherRows = await this.db
        .query<any>(
          `select ts.teacher_account_id, a.full_name
             from lms.teacher_subjects ts
             join core.accounts a on a.id = ts.teacher_account_id
            where ts.subject_id = any($1::uuid[])`,
          [subjectIds],
        )
        .then((r) => r.rows);
      const seen = new Set<string>();
      for (const ts of teacherRows || []) {
        if (!seen.has(ts.teacher_account_id)) {
          seen.add(ts.teacher_account_id);
          if (ts.full_name) facultyNames.push(ts.full_name);
        }
      }
      totalStaff = seen.size;
    }

    const scopedCount = async (
      table: string,
      extraWhere: string,
      extraValues: unknown[],
    ): Promise<number> => {
      const where = [`institution_id = $1`, extraWhere];
      const values: unknown[] = [institutionId, ...extraValues];
      if (sinceISO) {
        values.push(sinceISO);
        where.push(`created_at >= $${values.length}`);
      }
      const row = await this.db.one<{ count: number }>(
        `select count(*)::int as count from ${table}
          where ${where.join(' and ')}`,
        values,
      );
      return row.count;
    };

    const assignmentScope = (): { sql: string; values: unknown[] } => {
      if (nodeType === 'institution' || (!nodeType && !hodDeptId)) {
        return { sql: 'deleted_at is null', values: [] };
      }
      if (subjectIds.length > 0) {
        return { sql: 'deleted_at is null and subject_id = any($1::uuid[])', values: [subjectIds] };
      }
      return {
        sql: `deleted_at is null and id = '00000000-0000-0000-0000-000000000000'::uuid`,
        values: [],
      };
    };

    const aScope = assignmentScope();
    let totalAssignments: number;
    if (aScope.values.length > 0) {
      const where = ['institution_id = $1', aScope.sql.replace('$1', '$2')];
      const values: unknown[] = [institutionId, subjectIds];
      if (sinceISO) {
        values.push(sinceISO);
        where.push(`created_at >= $${values.length}`);
      }
      const row = await this.db.one<{ count: number }>(
        `select count(*)::int as count from lms.assignments
          where ${where.join(' and ')}`,
        values,
      );
      totalAssignments = row.count;
    } else {
      totalAssignments = await scopedCount('lms.assignments', aScope.sql, []);
    }

    let nodeName = 'Overview';
    if (nodeType === 'department' && nodeId) {
      const dept = await this.db.maybeOne<{ name: string }>(
        'select name from core.departments where id = $1',
        [nodeId],
      );
      if (dept) nodeName = dept.name;
    } else if (
      nodeType === 'subject' &&
      nodeId &&
      resolvedSubjects &&
      resolvedSubjects.length > 0
    ) {
      nodeName = resolvedSubjects[0].name;
    } else if (nodeType === 'class' && nodeId) {
      if (targetClassName) nodeName = targetClassName;
    } else if (nodeType === 'year' && nodeId) {
      if (targetYear) nodeName = targetYear;
    }

    const stats = {
      totalStaff,
      facultyNames,
      totalStudents,
      totalSubjects,
      totalAssignments: totalAssignments || 0,
    };

    const insightsList: string[] = [];

    if (stats.totalStudents === 0 && stats.totalStaff > 0) {
      insightsList.push(
        'The institution currently has staff members but no enrolled students, indicating a potential need for recruitment strategies.',
      );
    } else if (stats.totalStudents > 0 && stats.totalStaff === 0) {
      insightsList.push(
        'There are enrolled students but no staff members. Immediate hiring is recommended to support the student body.',
      );
    } else if (stats.totalStudents > 0 && stats.totalStaff > 0) {
      const ratio = Math.round(stats.totalStudents / stats.totalStaff);
      if (ratio > 50) {
        insightsList.push(
          `The student-to-staff ratio is high (${ratio}:1). Consider hiring more staff to ensure personalized attention.`,
        );
      } else {
        insightsList.push(
          `The student-to-staff ratio is healthy (${ratio}:1), promoting a supportive learning environment.`,
        );
      }
    } else {
      insightsList.push(
        'The institution currently has no staff or students. Begin onboarding users to activate the platform.',
      );
    }

    if (stats.totalSubjects === 0 && stats.totalAssignments === 0) {
      insightsList.push(
        'The absence of active subjects and assignments suggests a need to develop and deploy curriculum materials.',
      );
    } else if (stats.totalAssignments === 0) {
      insightsList.push(
        'While subjects exist, there are no active assignments. Encourage faculty to utilize the assessment tools.',
      );
    } else {
      insightsList.push(
        `Curriculum delivery is active with ${stats.totalSubjects} subjects and ${stats.totalAssignments} assignments currently in progress.`,
      );
    }

    const metadata = {
      institutionName: '',
      departmentName: '',
      className: '',
      staffName: facultyNames.join(', '),
    };

    try {
      const inst = await this.db.maybeOne<{ name: string }>(
        'select name from core.institutions where id = $1',
        [institutionId],
      );
      if (inst) metadata.institutionName = inst.name;

      if (targetDeptId) {
        const dept = await this.db.maybeOne<{ name: string }>(
          'select name from core.departments where id = $1',
          [targetDeptId],
        );
        if (dept) metadata.departmentName = dept.name;
      }

      if (targetClassName) {
        metadata.className = targetClassName;
      } else if (
        nodeType === 'subject' &&
        resolvedSubjects &&
        resolvedSubjects.length > 0
      ) {
        metadata.className = resolvedSubjects[0].class_name || '';
        if (!metadata.departmentName && resolvedSubjects[0].department_name) {
          metadata.departmentName = resolvedSubjects[0].department_name;
        }
      }
    } catch (e) {
      this.logger.warn(`getAnalytics metadata failed: ${(e as Error).message}`);
    }

    const chartData = {
      assessments: {
        pass: 0,
        fail: 0,
        attended: 0,
        unattended: 0,
        total: 0,
        markFrequencies: [0, 0, 0, 0, 0],
      },
      assignments: { submitted: 0, unsubmitted: 0 },
      users: {
        students: stats.totalStudents || 0,
        staffs: stats.totalStaff || 0,
      },
    };

    try {
      const fetchAssignments = async (): Promise<any[]> => {
        const where = ['institution_id = $1', 'deleted_at is null'];
        const values: unknown[] = [institutionId];
        if (aScope.values.length > 0) {
          values.push(subjectIds);
          where.push(`subject_id = any($${values.length}::uuid[])`);
        } else if (
          !(nodeType === 'institution' || (!nodeType && !hodDeptId))
        ) {
          where.push(`id = '00000000-0000-0000-0000-000000000000'::uuid`);
        }
        if (sinceISO) {
          values.push(sinceISO);
          where.push(`created_at >= $${values.length}`);
        }
        return this.db
          .query<any>(
            `select id from lms.assignments where ${where.join(' and ')}`,
            values,
          )
          .then((r) => r.rows);
      };

      const assignmentsList = await fetchAssignments();
      if (assignmentsList) {
        const ids = assignmentsList.map((a) => a.id);
        let subCount = 0;
        if (ids.length > 0) {
          const row = await this.db.one<{ count: number }>(
            `select count(*)::int as count from lms.assignment_submissions
              where assignment_id = any($1::uuid[])`,
            [ids],
          );
          subCount = row.count;
        }
        chartData.assignments.submitted = subCount;
        const totalExpected = stats.totalStudents * assignmentsList.length;
        chartData.assignments.unsubmitted = Math.max(0, totalExpected - subCount);
      }

      const fetchAssessments = async (): Promise<any[]> => {
        const where = ['institution_id = $1'];
        const values: unknown[] = [institutionId];
        if (aScope.values.length > 0) {
          values.push(subjectIds);
          where.push(`subject_id = any($${values.length}::uuid[])`);
        } else if (
          !(nodeType === 'institution' || (!nodeType && !hodDeptId))
        ) {
          where.push(`id = '00000000-0000-0000-0000-000000000000'::uuid`);
        }
        if (sinceISO) {
          values.push(sinceISO);
          where.push(`created_at >= $${values.length}`);
        }
        return this.db
          .query<any>(
            `select id from lms.assessments where ${where.join(' and ')}`,
            values,
          )
          .then((r) => r.rows);
      };

      const assessmentsList = await fetchAssessments();
      if (assessmentsList) {
        const ids = assessmentsList.map((a) => a.id);
        let pass = 0;
        let fail = 0;
        let attended = 0;
        const markFreq = [0, 0, 0, 0, 0];

        if (ids.length > 0) {
          const responses = await this.db
            .query<any>(
              `select score from lms.assessment_responses
                where assessment_id = any($1::uuid[])`,
              [ids],
            )
            .then((r) => r.rows);
          // Selaura assessments carry no total_marks; Edumind defaulted to 100.
          const tm = 100;
          attended += responses.length;
          responses.forEach((r: any) => {
            const pct = ((r.score ?? 0) / tm) * 100;
            if (pct <= 20) markFreq[0]++;
            else if (pct <= 40) markFreq[1]++;
            else if (pct <= 60) markFreq[2]++;
            else if (pct <= 80) markFreq[3]++;
            else markFreq[4]++;

            if ((r.score ?? 0) >= tm / 2) pass++;
            else fail++;
          });
        }

        const totalAssessments = assessmentsList.length;
        const totalExpectedResponses = stats.totalStudents * totalAssessments;
        chartData.assessments.pass = pass;
        chartData.assessments.fail = fail;
        chartData.assessments.attended = attended;
        chartData.assessments.unattended = Math.max(
          0,
          totalExpectedResponses - attended,
        );
        chartData.assessments.markFrequencies = markFreq;
        chartData.assessments.total = totalAssessments;
      }
    } catch (err) {
      this.logger.warn(
        `Error fetching analytics chart data: ${(err as Error).message}`,
      );
    }

    const { pass, fail, attended } = chartData.assessments;
    const totalResponses = pass + fail;
    if (totalResponses > 0) {
      const passRate = Math.round((pass / totalResponses) * 100);
      if (passRate >= 75) {
        insightsList.push(
          `Academic performance is strong with a ${passRate}% pass rate across ${totalResponses} assessment responses (${attended} attended).`,
        );
      } else if (passRate < 50) {
        insightsList.push(
          `Academic performance needs attention — only ${passRate}% of ${totalResponses} assessment responses passed. Early intervention is recommended.`,
        );
      } else {
        insightsList.push(
          `Academic performance is moderate at a ${passRate}% pass rate across ${totalResponses} assessment responses. Continue monitoring to ensure sustained success.`,
        );
      }
    } else if (stats.totalStudents > 0) {
      insightsList.push(
        'No assessment responses have been recorded yet. Encourage faculty to administer assessments so performance can be measured.',
      );
    }

    const aiInsights = insightsList.map((i) => `- ${i}`).join('\n');

    return {
      stats: {
        ...stats,
        totalAssessments: chartData.assessments.total || 0,
      },
      aiInsights,
      nodeName,
      metadata,
      chartData,
    };
  }

  // ─── Activity feed ───────────────────────────────────────────────────────

  async getActivity(user: AuthUser, institutionId: string) {
    this.assertAdminOrHod(user);
    const hodDeptId = await this.hodDepartmentId(user, institutionId);

    const userWhere = ['m.institution_id = $1'];
    const userValues: unknown[] = [institutionId];
    if (hodDeptId) {
      userValues.push(hodDeptId);
      userWhere.push(`m.department_id = $${userValues.length}`);
      userWhere.push(`m.legacy_role in ('teacher', 'admin', 'student')`);
    }
    const recentUsers = await this.db
      .query<any>(
        `select m.account_id as id, a.full_name, m.created_at, m.legacy_role as role
           from core.institution_memberships m
           join core.accounts a on a.id = m.account_id
          where ${userWhere.join(' and ')}
          order by m.created_at desc
          limit 5`,
        userValues,
      )
      .then((r) => r.rows);

    const subjectWhere = ['institution_id = $1'];
    const subjectValues: unknown[] = [institutionId];
    if (hodDeptId) {
      subjectValues.push(hodDeptId);
      subjectWhere.push(`department_id = $${subjectValues.length}`);
    }
    const recentSubjects = await this.db
      .query<any>(
        `select id, name, created_at from lms.subjects
          where ${subjectWhere.join(' and ')}
          order by created_at desc limit 5`,
        subjectValues,
      )
      .then((r) => r.rows);

    const assignmentWhere = ['institution_id = $1', 'deleted_at is null'];
    const assignmentValues: unknown[] = [institutionId];
    if (hodDeptId) {
      const deptSubjects = await this.db
        .query<any>(
          `select id from lms.subjects
            where institution_id = $1 and department_id = $2`,
          [institutionId, hodDeptId],
        )
        .then((r) => r.rows);
      const deptSubjectIds = (deptSubjects || []).map((s) => s.id);
      if (deptSubjectIds.length > 0) {
        assignmentValues.push(deptSubjectIds);
        assignmentWhere.push(`subject_id = any($${assignmentValues.length}::uuid[])`);
      } else {
        assignmentWhere.push(
          `id = '00000000-0000-0000-0000-000000000000'::uuid`,
        );
      }
    }
    const recentAssignments = await this.db
      .query<any>(
        `select id, title, created_at from lms.assignments
          where ${assignmentWhere.join(' and ')}
          order by created_at desc limit 5`,
        assignmentValues,
      )
      .then((r) => r.rows);

    const activities = [
      ...(recentUsers || []).map((u) => ({
        id: u.id,
        type: 'user',
        text: `New ${u.role} joined: ${u.full_name}`,
        date: u.created_at,
      })),
      ...(recentSubjects || []).map((s) => ({
        id: s.id,
        type: 'subject',
        text: `New subject created: ${s.name}`,
        date: s.created_at,
      })),
      ...(recentAssignments || []).map((a) => ({
        id: a.id,
        type: 'assignment',
        text: `New assignment posted: ${a.title}`,
        date: a.created_at,
      })),
    ]
      .sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
      )
      .slice(0, 10);

    return activities;
  }
}
