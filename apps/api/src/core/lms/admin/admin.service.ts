import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { DatabaseService } from '../../../database/database.service';
import { SupabaseAuthService } from '../../../supabase/supabase-auth.service';
import { AuditService } from '../../audit/audit.service';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import {
  assertAdminLike,
  institutionIdOf,
  isInstitutionAdminUser,
  legacyRoleOf,
} from '../../../common/utils/legacy-role';
import {
  AddTeacherDto,
  AssignTeacherSubjectDto,
  CreateAdminSubjectDto,
  EnrolStudentDto,
  EnrolStudentSubjectDto,
} from './dto/admin.dto';

/**
 * Port of Edumind's AdminService (HOD/admin helpers) onto Selaura's
 * core.accounts + core.institution_memberships model with raw SQL.
 *
 * Edumind `public.users` rows map to accounts + memberships: teachers are
 * persona `teaching_staff` / legacy_role `teacher`, students are
 * `student` / `student`. `public.departments.access_code/teacher_code`
 * have no Selaura columns; `core.departments.code` is exposed under both
 * legacy aliases.
 */
@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly supabaseAuth: SupabaseAuthService,
    private readonly audit: AuditService,
  ) {}

  // ─── Helpers ─────────────────────────────────────────────────────────────

  private isHodActor(user: AuthUser): boolean {
    return (
      legacyRoleOf(user) === 'admin' ||
      (user.designationCode ?? '').toUpperCase() === 'HOD'
    );
  }

  private assertHodOrAdmin(user: AuthUser): void {
    if (!isInstitutionAdminUser(user) && !this.isHodActor(user)) {
      throw new ForbiddenException('Admin access required');
    }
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

  private async assertDepartmentInInstitution(
    institutionId: string,
    departmentId: string,
  ) {
    const row = await this.db.maybeOne(
      'select id from core.departments where id = $1 and institution_id = $2',
      [departmentId, institutionId],
    );
    if (!row) {
      throw new BadRequestException('Invalid department for this institution');
    }
    return row;
  }

  private async assertMemberOfInstitution(
    institutionId: string,
    accountId: string,
    label: string,
  ) {
    const row = await this.db.maybeOne(
      `select 1 from core.institution_memberships
        where institution_id = $1 and account_id = $2`,
      [institutionId, accountId],
    );
    if (!row) {
      throw new BadRequestException(
        `${label} does not belong to this institution`,
      );
    }
  }

  private async designationIdFor(
    institutionId: string,
    code: string,
  ): Promise<string | null> {
    const row = await this.db.maybeOne<{ id: string }>(
      `select id from core.designations
        where institution_id = $1 and upper(code) = upper($2)
        order by created_at asc limit 1`,
      [institutionId, code],
    );
    return row?.id ?? null;
  }

  private async resolveHodDepartment(
    institutionId: string,
    accountId: string,
  ) {
    const byHead = await this.db.maybeOne<Record<string, any>>(
      `select * from core.departments
        where institution_id = $1 and hod_account_id = $2
        order by created_at asc limit 1`,
      [institutionId, accountId],
    );
    if (byHead) return byHead;

    const membership = await this.db.maybeOne<{ department_id: string | null }>(
      `select department_id from core.institution_memberships
        where institution_id = $1 and account_id = $2
        order by created_at asc limit 1`,
      [institutionId, accountId],
    );
    if (!membership?.department_id) {
      throw new BadRequestException(
        'No department is linked to your HOD account',
      );
    }

    const dept = await this.db.maybeOne<Record<string, any>>(
      `select * from core.departments
        where id = $1 and institution_id = $2`,
      [membership.department_id, institutionId],
    );
    if (!dept) {
      throw new BadRequestException(
        'No department is linked to your HOD account',
      );
    }
    return dept;
  }

  private async ensureTeacherCode(row: Record<string, any>) {
    if (row.code) return this.shapeDepartment(row);
    const teacherCode = this.generateCode(6);
    const updated = await this.db.one<Record<string, any>>(
      `update core.departments set code = $1, updated_at = now()
        where id = $2 returning *`,
      [teacherCode, row.id],
    );
    return this.shapeDepartment(updated);
  }

  // ─── My department (HOD) ─────────────────────────────────────────────────

  async getMyDepartment(user: AuthUser) {
    this.assertHodOrAdmin(user);
    const institutionId = institutionIdOf(user);
    if (!institutionId) {
      throw new BadRequestException('An active institution is required');
    }
    const dept = await this.resolveHodDepartment(institutionId, user.accountId);
    return this.ensureTeacherCode(dept);
  }

  // ─── User creation ───────────────────────────────────────────────────────

  private async createUserWithRole(input: {
    actor: AuthUser;
    institutionId: string;
    fullName: string;
    email: string;
    password: string;
    persona: string;
    legacyRole: string;
    designationCode: string;
    departmentId?: string | null;
  }) {
    const email = input.email.toLowerCase().trim();

    const existingMembership = await this.db.maybeOne(
      `select 1 from core.institution_memberships
        where institution_id = $1 and account_id in (
          select id from core.accounts where lower(email) = lower($2)
        )`,
      [input.institutionId, email],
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
    }>(
      'select id, email, full_name from core.accounts where lower(email) = lower($1)',
      [email],
    );

    let accountId = existingAccount?.id ?? null;
    let createdAuthUserId: string | null = null;

    if (!accountId) {
      try {
        const authUser = await this.supabaseAuth.adminCreateUser({
          email,
          password: input.password,
          emailConfirm: true,
          userMetadata: { full_name: input.fullName.trim() },
        });
        createdAuthUserId = authUser.id;
        accountId = authUser.id;
      } catch (error) {
        const message = (error as Error).message ?? '';
        if (/already|exists|registered/i.test(message)) {
          throw new ConflictException(
            'An account with this email already exists',
          );
        }
        throw new BadRequestException(message || 'Could not create login');
      }
    }

    const designationId = await this.designationIdFor(
      input.institutionId,
      input.designationCode,
    );

    try {
      const membership = await this.db.transaction(async (client) => {
        if (!existingAccount) {
          await client.query(
            `insert into core.accounts (id, email, full_name)
              values ($1, $2, $3)`,
            [accountId, email, input.fullName.trim()],
          );
        }
        const result = await client.query(
          `insert into core.institution_memberships
             (institution_id, account_id, persona, legacy_role, designation_id,
              department_id, status, barcode_value, prefix, approved_at, approved_by)
           values ($1, $2, $3, $4, $5, $6, 'active', $7, '', now(), $8)
           returning *`,
          [
            input.institutionId,
            accountId,
            input.persona,
            input.legacyRole,
            designationId,
            input.departmentId ?? null,
            `M${this.generateCode(7)}`,
            input.actor.accountId,
          ],
        );
        return result.rows[0];
      });

      await this.audit.record({
        institutionId: input.institutionId,
        actorAccountId: input.actor.accountId,
        action: input.legacyRole === 'teacher' ? 'TEACHER_CREATED' : 'STUDENT_CREATED',
        entityType: 'institution_membership',
        entityId: membership.id,
        metadata: { accountId, email, legacyRole: input.legacyRole },
      });

      // Shape mirrors the legacy `public.users` row Edumind returned.
      return {
        id: accountId,
        account_id: accountId,
        membership_id: membership.id,
        institution_id: input.institutionId,
        role: input.legacyRole,
        persona: input.persona,
        full_name: input.fullName.trim(),
        email,
        department_id: input.departmentId ?? null,
        designation_id: designationId,
        status: 'active',
        created_at: membership.created_at,
        approved_at: membership.approved_at,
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

  async addTeacher(user: AuthUser, institutionId: string, dto: AddTeacherDto) {
    assertAdminLike(user);
    let departmentId = dto.departmentId;

    if (legacyRoleOf(user) === 'admin') {
      const dept = await this.resolveHodDepartment(institutionId, user.accountId);
      departmentId = dept.id;
    }

    if (!departmentId) {
      throw new BadRequestException('departmentId is required');
    }
    await this.assertDepartmentInInstitution(institutionId, departmentId);

    return this.createUserWithRole({
      actor: user,
      institutionId,
      fullName: dto.fullName,
      email: dto.email,
      password: dto.password,
      persona: 'teaching_staff',
      legacyRole: 'teacher',
      designationCode: 'FACULTY',
      departmentId,
    });
  }

  async enrolStudent(user: AuthUser, institutionId: string, dto: EnrolStudentDto) {
    assertAdminLike(user);
    if (dto.departmentId) {
      await this.assertDepartmentInInstitution(institutionId, dto.departmentId);
    }
    return this.createUserWithRole({
      actor: user,
      institutionId,
      fullName: dto.fullName,
      email: dto.email,
      password: dto.password,
      persona: 'student',
      legacyRole: 'student',
      designationCode: 'STUDENT',
      departmentId: dto.departmentId ?? null,
    });
  }

  // ─── Subjects / assignments ──────────────────────────────────────────────

  async assignTeacherSubject(
    user: AuthUser,
    institutionId: string,
    dto: AssignTeacherSubjectDto,
  ) {
    assertAdminLike(user);
    const subject = await this.db.maybeOne(
      'select id from lms.subjects where id = $1 and institution_id = $2',
      [dto.subjectId, institutionId],
    );
    if (!subject) {
      throw new BadRequestException('Subject not found in this institution');
    }
    await this.assertMemberOfInstitution(institutionId, dto.teacherId, 'Teacher');

    const existing = await this.db.maybeOne<Record<string, any>>(
      `select * from lms.teacher_subjects
        where teacher_account_id = $1 and subject_id = $2
        order by created_at asc limit 1`,
      [dto.teacherId, dto.subjectId],
    );
    if (existing) {
      return { ...existing, teacher_id: existing.teacher_account_id };
    }

    const row = await this.db.one<Record<string, any>>(
      `insert into lms.teacher_subjects
         (institution_id, teacher_account_id, subject_id, section)
       values ($1, $2, $3, $4) returning *`,
      [institutionId, dto.teacherId, dto.subjectId, dto.section ?? null],
    );
    await this.db.query(
      `update lms.subjects
          set primary_teacher_account_id = coalesce(primary_teacher_account_id, $1),
              updated_at = now()
        where id = $2`,
      [dto.teacherId, dto.subjectId],
    );
    await this.audit.record({
      institutionId,
      actorAccountId: user.accountId,
      action: 'TEACHER_SUBJECT_ASSIGNED',
      entityType: 'teacher_subject',
      entityId: row.id,
      metadata: { teacherId: dto.teacherId, subjectId: dto.subjectId },
    });
    return { ...row, teacher_id: row.teacher_account_id };
  }

  async createSubject(
    user: AuthUser,
    institutionId: string,
    dto: CreateAdminSubjectDto,
  ) {
    assertAdminLike(user);
    await this.assertDepartmentInInstitution(institutionId, dto.departmentId);

    const base =
      (dto.code || dto.name || 'CLASS')
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '')
        .slice(0, 10) || 'CLASS';

    let subject: Record<string, any> | null = null;
    let lastError: any = null;
    for (let attempt = 0; attempt < 5 && !subject; attempt += 1) {
      const classCode = `${base}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      try {
        subject = await this.db.one<Record<string, any>>(
          `insert into lms.subjects
             (institution_id, department_id, name, code, course_id, year,
              class_name, semester, class_code)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           returning *`,
          [
            institutionId,
            dto.departmentId,
            dto.name,
            dto.code ?? null,
            dto.code ?? null,
            dto.year ?? null,
            dto.class_name ?? null,
            dto.semester ?? null,
            classCode,
          ],
        );
      } catch (error: any) {
        lastError = error;
        if (error.code !== '23505') {
          throw new BadRequestException(error.message);
        }
      }
    }
    if (!subject) {
      throw new BadRequestException(
        lastError?.message ?? 'Failed to create subject',
      );
    }

    await this.audit.record({
      institutionId,
      actorAccountId: user.accountId,
      action: 'SUBJECT_CREATED',
      entityType: 'subject',
      entityId: subject.id,
      metadata: { name: subject.name, departmentId: dto.departmentId },
    });
    return subject;
  }

  async enrolStudentSubject(
    user: AuthUser,
    institutionId: string,
    dto: EnrolStudentSubjectDto,
  ) {
    assertAdminLike(user);
    const subject = await this.db.maybeOne(
      'select id from lms.subjects where id = $1 and institution_id = $2',
      [dto.subjectId, institutionId],
    );
    if (!subject) {
      throw new BadRequestException('Subject not found in this institution');
    }
    await this.assertMemberOfInstitution(institutionId, dto.studentId, 'Student');

    try {
      const row = await this.db.one<Record<string, any>>(
        `insert into lms.student_enrollments
           (institution_id, student_account_id, subject_id, section)
         values ($1, $2, $3, $4) returning *`,
        [institutionId, dto.studentId, dto.subjectId, dto.section ?? null],
      );
      await this.audit.record({
        institutionId,
        actorAccountId: user.accountId,
        action: 'STUDENT_ENROLLED',
        entityType: 'student_enrollment',
        entityId: row.id,
        metadata: { studentId: dto.studentId, subjectId: dto.subjectId },
      });
      return { ...row, student_id: row.student_account_id };
    } catch (error: any) {
      if (error.code === '23505') {
        throw new ConflictException('Student is already enrolled in this subject');
      }
      throw error;
    }
  }

  // ─── Reports / logs ──────────────────────────────────────────────────────

  async getActivityLogs(user: AuthUser, institutionId: string) {
    assertAdminLike(user);
    const rows = await this.db
      .query<Record<string, any>>(
        `select l.id, l.institution_id, l.actor_account_id, l.action,
                l.entity_type, l.entity_id, l.metadata, l.created_at,
                a.full_name as actor_full_name,
                m.legacy_role as actor_role
           from core.audit_logs l
           left join core.accounts a on a.id = l.actor_account_id
           left join core.institution_memberships m
             on m.account_id = l.actor_account_id
            and m.institution_id = l.institution_id
          where l.institution_id = $1
          order by l.created_at desc
          limit 100`,
        [institutionId],
      )
      .then((r) => r.rows);
    return rows.map((row) => ({
      ...row,
      users: row.actor_account_id
        ? { full_name: row.actor_full_name ?? null, role: row.actor_role ?? null }
        : null,
    }));
  }

  async getAssignmentReport(user: AuthUser, institutionId: string) {
    assertAdminLike(user);
    const rows = await this.db
      .query<Record<string, any>>(
        `select a.id, a.title, a.due_date, a.status, a.subject_id,
                (select count(*)::int from lms.assignment_submissions s
                  where s.assignment_id = a.id) as submission_count
           from lms.assignments a
          where a.institution_id = $1 and a.deleted_at is null
          order by a.created_at desc`,
        [institutionId],
      )
      .then((r) => r.rows);
    return rows.map((row) => ({
      ...row,
      assignment_submissions: [{ count: row.submission_count }],
    }));
  }

  async getAssessmentReport(user: AuthUser, institutionId: string) {
    assertAdminLike(user);
    return this.db
      .query(
        `select a.id, a.topic_name, a.status, a.subject_id,
                coalesce(
                  (select jsonb_agg(jsonb_build_object('score', r.score))
                     from lms.assessment_responses r
                    where r.assessment_id = a.id),
                  '[]'::jsonb
                ) as assessment_responses
           from lms.assessments a
          where a.institution_id = $1
          order by a.created_at desc`,
        [institutionId],
      )
      .then((r) => r.rows);
  }

  async listUsers(
    user: AuthUser,
    institutionId: string,
    role?: string,
    departmentId?: string,
  ) {
    assertAdminLike(user);
    let targetDepartmentId = departmentId;
    if (this.isHodActor(user)) {
      const dept = await this.resolveHodDepartment(institutionId, user.accountId);
      targetDepartmentId = dept.id;
    }

    const where = ['m.institution_id = $1'];
    const values: unknown[] = [institutionId];
    if (role) {
      values.push(role);
      where.push(`m.legacy_role = $${values.length}`);
    }
    if (targetDepartmentId) {
      values.push(targetDepartmentId);
      where.push(`m.department_id = $${values.length}`);
    }

    return this.db
      .query(
        `select m.account_id as id, m.account_id, m.id as membership_id,
                a.full_name, a.email, m.legacy_role as role, m.persona,
                m.department_id, a.avatar_no, m.status,
                a.status as account_status, a.created_at,
                m.created_at as membership_created_at, m.approved_at
           from core.institution_memberships m
           join core.accounts a on a.id = m.account_id
          where ${where.join(' and ')}
          order by m.created_at desc`,
        values,
      )
      .then((r) => r.rows);
  }
}
