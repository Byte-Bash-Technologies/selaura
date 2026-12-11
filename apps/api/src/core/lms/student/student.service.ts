import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import { assertStudent } from '../../../common/utils/legacy-role';
import { NotificationsService } from '../../notifications/notifications.service';
import { SyllabusVersionService } from '../syllabus/syllabus-version.service';

@Injectable()
export class StudentService {
  private readonly logger = new Logger(StudentService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly notifications: NotificationsService,
    private readonly syllabusVersions: SyllabusVersionService,
  ) {}

  private async resolveInstitutionId(user: AuthUser): Promise<string | null> {
    if (user.institutionId) return user.institutionId;
    const membership = await this.db.maybeOne<any>(
      `select institution_id from core.institution_memberships
        where account_id = $1::uuid and status = 'active'
        order by created_at desc
        limit 1`,
      [user.id],
    );
    return membership?.institution_id ?? null;
  }

  async getMyDepartments(user: AuthUser) {
    assertStudent(user);
    const institutionId = await this.resolveInstitutionId(user);

    if (!institutionId) return [];

    const departments = await this.db
      .query<any>(
        `select id, name from core.departments
          where institution_id = $1::uuid and is_active = true
          order by name`,
        [institutionId],
      )
      .then((r) => r.rows);

    return departments || [];
  }

  async setMyDepartment(user: AuthUser, departmentId: string) {
    assertStudent(user);
    const institutionId = await this.resolveInstitutionId(user);

    if (!institutionId) {
      throw new BadRequestException(
        'Your account is not linked to an institution yet',
      );
    }

    const department = await this.db.maybeOne<any>(
      `select id, name, institution_id from core.departments
        where id = $1::uuid and institution_id = $2::uuid
        limit 1`,
      [departmentId, institutionId],
    );

    if (!department || department.institution_id !== institutionId) {
      throw new BadRequestException(
        'This department does not belong to your institution',
      );
    }

    // public.users.department_id maps to the active membership in Selaura.
    const result = await this.db.query(
      `update core.institution_memberships
          set department_id = $1::uuid, updated_at = now()
        where account_id = $2::uuid and institution_id = $3::uuid`,
      [department.id, user.id, institutionId],
    );

    if ((result.rowCount ?? 0) === 0) {
      throw new BadRequestException('Failed to update department');
    }

    return {
      department_id: department.id,
      department_name: department.name,
    };
  }

  async getMyEnrollments(user: AuthUser, page?: number, limit?: number) {
    assertStudent(user);
    const studentId = user.id;

    const enrollmentSelect = `
      e.*,
      jsonb_build_object(
        'id', s.id, 'name', s.name, 'code', s.code, 'semester', s.semester,
        'updated_at', s.updated_at,
        'departments', jsonb_build_object('name', d.name)
      ) as subjects`;

    const fromClause = `
      from lms.student_enrollments e
      left join lms.subjects s on s.id = e.subject_id
      left join core.departments d on d.id = s.department_id
      where e.student_account_id = $1::uuid`;

    // No pagination requested: keep the legacy full-list response so the
    // existing web client is unaffected.
    if (limit === undefined) {
      const data = await this.db
        .query<any>(
          `select ${enrollmentSelect} ${fromClause}
            order by e.subject_id asc`,
          [studentId],
        )
        .then((r) => r.rows);
      return data;
    }

    const safeLimit = Math.min(100, Math.max(1, Math.trunc(limit) || 21));
    const safePage = Math.max(1, Math.trunc(page ?? 1) || 1);
    const from = (safePage - 1) * safeLimit;
    const to = from + safeLimit - 1;

    const [data, totalRow] = await Promise.all([
      this.db
        .query<any>(
          `select ${enrollmentSelect} ${fromClause}
            order by e.subject_id asc
            limit $2 offset $3`,
          [studentId, safeLimit, from],
        )
        .then((r) => r.rows),
      this.db.one<{ count: number }>(
        `select count(*)::int as count from lms.student_enrollments e
          where e.student_account_id = $1::uuid`,
        [studentId],
      ),
    ]);

    const total = totalRow.count ?? 0;
    return {
      enrollments: data ?? [],
      page: safePage,
      limit: safeLimit,
      total,
      hasMore: to + 1 < total,
    };
  }

  async getDashboard(user: AuthUser) {
    assertStudent(user);
    const studentId = user.id;

    const [enrollmentCount, submissionCount, responseCount] =
      await Promise.all([
        this.db
          .one<{ count: number }>(
            `select count(*)::int as count from lms.student_enrollments
              where student_account_id = $1::uuid`,
            [studentId],
          )
          .then((r) => r.count),
        this.db
          .one<{ count: number }>(
            `select count(*)::int as count from lms.assignment_submissions
              where student_id = $1::uuid`,
            [studentId],
          )
          .then((r) => r.count),
        this.db
          .one<{ count: number }>(
            `select count(*)::int as count from lms.assessment_responses
              where student_id = $1::uuid`,
            [studentId],
          )
          .then((r) => r.count),
      ]);

    return { enrollmentCount, submissionCount, responseCount };
  }

  async getMyGrades(user: AuthUser) {
    assertStudent(user);

    const data = await this.db
      .query<any>(
        `select sub.score, sub.teacher_comment, sub.status, sub.submitted_at,
                jsonb_build_object(
                  'title', a.title, 'due_date', a.due_date, 'total_marks', a.total_marks
                ) as assignments
           from lms.assignment_submissions sub
           join lms.assignments a on a.id = sub.assignment_id
          where sub.student_id = $1::uuid and sub.status = 'graded'`,
        [user.id],
      )
      .then((r) => r.rows);
    return data;
  }

  async getClassOverview(user: AuthUser, subjectId: string) {
    assertStudent(user);
    const studentId = user.id;
    const institutionId = user.institutionId;

    const subject = await this.db.maybeOne<any>(
      `select s.*, jsonb_build_object('name', d.name) as departments
         from lms.subjects s
         left join core.departments d on d.id = s.department_id
        where s.id = $1::uuid
          and ($2::uuid is null or s.institution_id = $2::uuid)
        limit 1`,
      [subjectId, institutionId],
    );

    if (!subject) throw new NotFoundException('Subject not found');

    const [enrollments, assignments, assessments, studentCountRow] =
      await Promise.all([
        this.db
          .query<any>(
            `select e.*,
                    jsonb_build_object('full_name', a.full_name, 'email', a.email) as users
               from lms.student_enrollments e
               left join core.accounts a on a.id = e.student_account_id
              where e.subject_id = $1::uuid`,
            [subjectId],
          )
          .then((r) => r.rows),
        this.db
          .query<any>(
            `select * from lms.assignments
              where subject_id = $1::uuid
                and deleted_at is null
                and status = any($2::text[])
              order by created_at desc`,
            [
              subjectId,
              ['active', 'submission_closed', 'submission closed', 'archived'],
            ],
          )
          .then((r) => r.rows),
        this.db
          .query<any>(
            `select * from lms.assessments
              where subject_id = $1::uuid and status = 'published'
              order by created_at desc`,
            [subjectId],
          )
          .then((r) => r.rows),
        this.db.one<{ count: number }>(
          `select count(*)::int as count from lms.student_enrollments
            where subject_id = $1::uuid`,
          [subjectId],
        ),
      ]);

    // Resolve the professor from the subject/class owner, falling back to
    // the first teacher_subjects assignment.
    const classRecord = await this.db.maybeOne<any>(
      `select s.primary_teacher_account_id as teacher_id,
              jsonb_build_object('full_name', a.full_name, 'email', a.email) as users
         from lms.subjects s
         left join core.accounts a on a.id = s.primary_teacher_account_id
        where s.id = $1::uuid
        limit 1`,
      [subjectId],
    );

    let teacher: any =
      classRecord?.teacher_id === null || classRecord?.teacher_id === undefined
        ? null
        : classRecord.users ?? null;
    // jsonb_build_object over a missing join yields {full_name: null,...};
    // treat an owner-less record as no teacher (matches Edumind embed null).
    if (!classRecord?.teacher_id) teacher = null;

    if (!teacher) {
      const teacherSub = await this.db.maybeOne<any>(
        `select ts.teacher_account_id as teacher_id,
                jsonb_build_object('full_name', a.full_name, 'email', a.email) as users
           from lms.teacher_subjects ts
           left join core.accounts a on a.id = ts.teacher_account_id
          where ts.subject_id = $1::uuid
          order by ts.created_at asc
          limit 1`,
        [subjectId],
      );
      teacher = teacherSub?.users ?? null;
      if (!teacherSub?.teacher_id) teacher = null;
    }

    const myEnrollment = (enrollments ?? []).find(
      (e: any) => e.student_account_id === studentId,
    );

    return {
      subject,
      teacher,
      myEnrollment: myEnrollment ?? null,
      studentCount: studentCountRow.count ?? 0,
      assignments: assignments ?? [],
      assessments: assessments ?? [],
      classmates: enrollments ?? [],
    };
  }

  async getClassSyllabus(user: AuthUser, subjectId: string) {
    assertStudent(user);
    return this.syllabusVersions.getLatestApprovedSyllabus(user, subjectId);
  }

  async enrolInSubject(
    user: AuthUser,
    subjectId: string,
    section?: string,
  ) {
    assertStudent(user);
    const studentId = user.id;

    // Get subject to find institution_id and department_id
    const subject = await this.db.maybeOne<any>(
      `select institution_id, department_id from lms.subjects
        where id = $1::uuid limit 1`,
      [subjectId],
    );

    if (!subject) throw new Error('Subject not found');

    // Enforce the institution's email-domain gate before auto-enrolling.
    // Edumind read institutions.allowed_email_domains; in Selaura the gate
    // lives in core.institutions.settings (allowedEmailDomains).
    const institution = await this.db.maybeOne<any>(
      `select settings from core.institutions
        where id = $1::uuid limit 1`,
      [subject.institution_id],
    );

    const settings = (institution?.settings ?? {}) as Record<string, any>;
    const allowedDomains: string[] =
      settings.allowedEmailDomains ?? settings.allowed_email_domains ?? [];

    if (Array.isArray(allowedDomains) && allowedDomains.length > 0) {
      const student = await this.db.maybeOne<any>(
        `select email from core.accounts where id = $1::uuid limit 1`,
        [studentId],
      );

      const emailDomain = (student?.email || '')
        .split('@')[1]
        ?.toLowerCase();
      const matches = allowedDomains.some(
        (d) => d.trim().toLowerCase() === emailDomain,
      );

      if (!matches) {
        throw new BadRequestException(
          `This institution only allows students from ${allowedDomains.join(', ')} to enroll`,
        );
      }
    }

    let data: any;
    try {
      data = await this.db.one<any>(
        `insert into lms.student_enrollments
           (student_account_id, subject_id, institution_id, section)
         values ($1::uuid, $2::uuid, $3::uuid, $4)
         returning *`,
        [studentId, subjectId, subject.institution_id, section || null],
      );
    } catch (error: any) {
      if (error.code === '23505') {
        throw new Error('Already enrolled in this subject');
      }
      throw new Error(error.message);
    }

    // Backfill membership institution/department if missing (Edumind updated
    // public.users.institution_id/department_id).
    try {
      const membership = await this.db.maybeOne<any>(
        `select id, department_id from core.institution_memberships
          where account_id = $1::uuid and institution_id = $2::uuid
          limit 1`,
        [studentId, subject.institution_id],
      );
      if (!membership) {
        await this.db.query(
          `insert into core.institution_memberships
             (account_id, institution_id, persona, legacy_role, department_id, status)
           values ($1::uuid, $2::uuid, 'student', 'student', $3::uuid, 'active')`,
          [studentId, subject.institution_id, subject.department_id],
        );
      } else if (!membership.department_id && subject.department_id) {
        await this.db.query(
          `update core.institution_memberships
              set department_id = $1::uuid, updated_at = now()
            where id = $2::uuid`,
          [subject.department_id, membership.id],
        );
      }
    } catch (e: any) {
      this.logger.warn(
        `enrolInSubject: membership sync failed for ${studentId}: ${e.message}`,
      );
    }

    // Notify teacher about new enrollment (fire-and-forget)
    this.notifyTeacherEnrollment(
      studentId,
      subjectId,
      subject.institution_id,
    ).catch((err) => {
      this.logger.error('Failed to notify teacher about enrollment', err);
    });

    return data;
  }

  private async notifyTeacherEnrollment(
    studentId: string,
    subjectId: string,
    institutionId: string,
  ) {
    try {
      const [student, teacherSub] = await Promise.all([
        this.db.maybeOne<any>(
          `select full_name from core.accounts where id = $1::uuid limit 1`,
          [studentId],
        ),
        this.db.maybeOne<any>(
          `select teacher_account_id from lms.teacher_subjects
            where subject_id = $1::uuid
            order by created_at asc
            limit 1`,
          [subjectId],
        ),
      ]);

      const studentName = student?.full_name || 'A student';

      if (teacherSub) {
        await this.notifications.create({
          institutionId,
          accountId: teacherSub.teacher_account_id,
          type: 'student_enrolled',
          title: `${studentName} joined your class`,
          body: 'Tap to view your class roster',
          data: { subjectId, studentId },
          referenceType: 'subject',
          referenceId: subjectId,
        });
      }
    } catch (err: any) {
      this.logger.warn(
        `notifyTeacherEnrollment failed: ${err?.message ?? err}`,
      );
    }
  }
}
