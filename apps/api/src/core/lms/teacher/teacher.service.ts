import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { DatabaseService } from '../../../database/database.service';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import { assertTeacher } from '../../../common/utils/legacy-role';
import { CreateClassDto, UpdateClassDto } from './dto/teacher.dto';

@Injectable()
export class TeacherService {
  private readonly logger = new Logger(TeacherService.name);

  constructor(private readonly db: DatabaseService) {}

  private generateCode(length = 6): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let index = 0; index < length; index += 1) {
      code += alphabet[crypto.randomInt(alphabet.length)];
    }
    return code;
  }

  private async resolveMembershipContext(user: AuthUser) {
    const membership = await this.db.maybeOne<any>(
      `select institution_id, department_id
         from core.institution_memberships
        where account_id = $1::uuid and status = 'active'
        order by created_at desc
        limit 1`,
      [user.id],
    );
    return {
      institutionId: user.institutionId ?? membership?.institution_id ?? null,
      departmentId: user.departmentId ?? membership?.department_id ?? null,
    };
  }

  private subjectDeptJson(alias = 'd') {
    return `jsonb_build_object('name', ${alias}.name)`;
  }

  async teacherJoin(
    user: AuthUser,
    accessCode: string,
  ): Promise<{ message: string; subject: any }> {
    const code = accessCode.trim().toUpperCase();
    const preferredInstitutionId = user.institutionId ?? null;

    // Resolve subject by access code (lms.subjects.class_code is the unique
    // per-institution join code; Edumind matched on `code`, so accept either).
    const subject = await this.db.maybeOne<any>(
      `select id, name, code, department_id, institution_id
         from lms.subjects
        where (upper(code) = $1 or upper(class_code) = $1)
          and ($2::uuid is null or institution_id = $2::uuid)
        order by created_at desc
        limit 1`,
      [code, preferredInstitutionId],
    );

    if (!subject) {
      throw new BadRequestException('Invalid or expired access code');
    }

    // Check if already assigned
    const existing = await this.db.maybeOne<any>(
      `select id from lms.teacher_subjects
        where teacher_account_id = $1::uuid and subject_id = $2::uuid
        limit 1`,
      [user.id, subject.id],
    );

    if (existing) {
      throw new ConflictException('You are already assigned to this subject');
    }

    // Assign teacher to subject
    try {
      await this.db.query(
        `insert into lms.teacher_subjects (institution_id, teacher_account_id, subject_id)
         values ($1::uuid, $2::uuid, $3::uuid)`,
        [subject.institution_id, user.id, subject.id],
      );
    } catch (e: any) {
      throw new BadRequestException(e.message);
    }

    // Edumind flipped public.users.role/department/institution; in Selaura
    // the equivalent is the institution membership (best-effort).
    try {
      const membership = await this.db.maybeOne<any>(
        `select id from core.institution_memberships
          where account_id = $1::uuid and institution_id = $2::uuid
          limit 1`,
        [user.id, subject.institution_id],
      );
      if (!membership) {
        await this.db.query(
          `insert into core.institution_memberships
             (account_id, institution_id, persona, legacy_role, department_id, status)
           values ($1::uuid, $2::uuid, 'teaching_staff', 'teacher', $3::uuid, 'active')`,
          [user.id, subject.institution_id, subject.department_id],
        );
      } else {
        await this.db.query(
          `update core.institution_memberships
              set legacy_role = 'teacher',
                  department_id = coalesce(department_id, $3::uuid),
                  updated_at = now()
            where id = $1::uuid`,
          [membership.id, subject.institution_id, subject.department_id],
        );
      }
    } catch (e: any) {
      this.logger.warn(
        `teacherJoin: membership sync failed for ${user.id}: ${e.message}`,
      );
    }

    return {
      message: 'Successfully joined as teacher',
      subject: { id: subject.id, name: subject.name, code: subject.code },
    };
  }

  async createClass(user: AuthUser, dto: CreateClassDto) {
    assertTeacher(user);

    const name = dto.subjectName?.trim() || dto.className?.trim();
    if (!name) {
      throw new BadRequestException(
        'Either subjectName or className is required',
      );
    }

    const { institutionId, departmentId } =
      await this.resolveMembershipContext(user);

    if (!institutionId || !departmentId) {
      throw new BadRequestException(
        'Your account has no department assigned; ask an admin to invite you first',
      );
    }

    let subject: any = null;
    let lastError: any = null;
    for (let attempt = 0; attempt < 5 && !subject; attempt++) {
      const classCode = this.generateCode(6);
      try {
        subject = await this.db.one<any>(
          `insert into lms.subjects
             (institution_id, department_id, name, code, course_id, year,
              class_name, semester, description, primary_teacher_account_id, class_code)
           values ($1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9, $10::uuid, $11)
           returning *`,
          [
            institutionId,
            departmentId,
            name,
            dto.subjectCode || dto.courseId || null,
            dto.courseId || dto.subjectCode || null,
            dto.year ?? null,
            dto.className ?? null,
            dto.semester ?? null,
            dto.description ?? null,
            user.id,
            classCode,
          ],
        );
      } catch (e: any) {
        lastError = e;
        if (e.code !== '23505') throw new BadRequestException(e.message);
      }
    }
    if (!subject) {
      throw new BadRequestException(lastError?.message ?? 'Failed to create class');
    }

    try {
      await this.db.query(
        `insert into lms.teacher_subjects (institution_id, teacher_account_id, subject_id, section)
         values ($1::uuid, $2::uuid, $3::uuid, $4)`,
        [institutionId, user.id, subject.id, dto.section ?? null],
      );
    } catch (e: any) {
      throw new BadRequestException(e.message);
    }

    return {
      message: 'Class created successfully',
      ...subject,
      subjectId: subject.id,
      // A class and a subject are now the same record.
      classId: subject.id,
    };
  }

  async getMySubjects(user: AuthUser) {
    assertTeacher(user);

    const rows = await this.db
      .query<any>(
        `select ts.id, ts.institution_id, ts.teacher_account_id, ts.subject_id,
                ts.section, ts.created_at, s.class_code as invite_code,
                jsonb_build_object(
                  'id', s.id, 'name', s.name, 'code', s.code,
                  'semester', s.semester, 'class_name', s.class_name,
                  'year', s.year, 'course_id', s.course_id,
                  'class_code', s.class_code, 'invite_code', s.class_code,
                  'teacher_id', s.primary_teacher_account_id,
                  'updated_at', s.updated_at,
                  'departments', jsonb_build_object('name', d.name)
                ) as subjects
           from lms.teacher_subjects ts
           left join lms.subjects s on s.id = ts.subject_id
           left join core.departments d on d.id = s.department_id
          where ts.teacher_account_id = $1::uuid
          order by ts.created_at asc`,
        [user.id],
      )
      .then((r) => r.rows);

    const enriched = await Promise.all(
      rows.map(async (row) => {
        const approved = await this.db.maybeOne<any>(
          `select id, version_number, status, published_at
             from lms.syllabus_versions
            where subject_id = $1::uuid and status = 'APPROVED'
            order by version_number desc
            limit 1`,
          [row.subject_id],
        );

        return {
          ...row,
          approvedSyllabus: approved ?? null,
        };
      }),
    );

    return enriched;
  }

  async getDashboard(user: AuthUser) {
    assertTeacher(user);

    const [assignmentCount, assessmentCount, examCount] = await Promise.all([
      this.db
        .one<{ count: number }>(
          `select count(*)::int as count from lms.assignments
            where teacher_id = $1::uuid and deleted_at is null`,
          [user.id],
        )
        .then((r) => r.count),
      this.db
        .one<{ count: number }>(
          `select count(*)::int as count from lms.assessments
            where teacher_id = $1::uuid`,
          [user.id],
        )
        .then((r) => r.count),
      this.db
        .one<{ count: number }>(
          `select count(*)::int as count from lms.exams
            where teacher_id = $1::uuid`,
          [user.id],
        )
        .then((r) => r.count),
    ]);

    return { assignmentCount, assessmentCount, examCount };
  }

  async getClassOverview(user: AuthUser, subjectId: string) {
    assertTeacher(user);
    const institutionId = user.institutionId;

    const subject = await this.db.maybeOne<any>(
      `select s.*, ${this.subjectDeptJson()} as departments
         from lms.subjects s
         left join core.departments d on d.id = s.department_id
        where s.id = $1::uuid
          and ($2::uuid is null or s.institution_id = $2::uuid)
        limit 1`,
      [subjectId, institutionId],
    );

    if (!subject) throw new NotFoundException('Subject not found');

    const [assignments, assessments, students] = await Promise.all([
      this.db
        .query<any>(
          `select * from lms.assignments
            where subject_id = $1::uuid and teacher_id = $2::uuid
              and deleted_at is null
            order by created_at desc`,
          [subjectId, user.id],
        )
        .then((r) => r.rows),
      this.db
        .query<any>(
          `select * from lms.assessments
            where subject_id = $1::uuid and teacher_id = $2::uuid
            order by created_at desc`,
          [subjectId, user.id],
        )
        .then((r) => r.rows),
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
    ]);

    return {
      subject,
      assignments: assignments ?? [],
      assessments: assessments ?? [],
      students: students ?? [],
      studentCount: students?.length ?? 0,
    };
  }

  async getClassForEdit(user: AuthUser, subjectId: string) {
    assertTeacher(user);

    const teacherSub = await this.db.maybeOne<any>(
      `select * from lms.teacher_subjects
        where subject_id = $1::uuid and teacher_account_id = $2::uuid
        limit 1`,
      [subjectId, user.id],
    );

    if (!teacherSub) throw new NotFoundException('Class not found');

    const subject = await this.db.maybeOne<any>(
      `select * from lms.subjects where id = $1::uuid limit 1`,
      [subjectId],
    );

    return { ...teacherSub, subjects: subject ?? null };
  }

  async updateClass(user: AuthUser, subjectId: string, dto: UpdateClassDto) {
    assertTeacher(user);

    // Verify teacher owns this class
    const teacherSub = await this.db.maybeOne<any>(
      `select id from lms.teacher_subjects
        where subject_id = $1::uuid and teacher_account_id = $2::uuid
        limit 1`,
      [subjectId, user.id],
    );

    if (!teacherSub) throw new NotFoundException('Class not found');

    const { section, ...subjectFields } = dto;

    if (section !== undefined) {
      await this.db.query(
        `update lms.teacher_subjects set section = $1
          where subject_id = $2::uuid and teacher_account_id = $3::uuid`,
        [section, subjectId, user.id],
      );
    }

    const subjectUpdate: Record<string, unknown> = {};
    if (subjectFields.className)
      subjectUpdate.class_name = subjectFields.className;
    if (subjectFields.subjectName)
      subjectUpdate.name = subjectFields.subjectName;
    if (subjectFields.courseId) subjectUpdate.code = subjectFields.courseId;
    if (subjectFields.courseId) subjectUpdate.course_id = subjectFields.courseId;
    if (subjectFields.year) subjectUpdate.year = subjectFields.year;
    if (subjectFields.semester) subjectUpdate.semester = subjectFields.semester;
    if (subjectFields.description !== undefined)
      subjectUpdate.description = subjectFields.description;
    if (subjectFields.avatar_url !== undefined)
      subjectUpdate.avatar_url = subjectFields.avatar_url;

    const entries = Object.entries(subjectUpdate);
    if (entries.length > 0) {
      const sets = entries.map(([k], i) => `${k} = $${i + 1}`).join(', ');
      try {
        await this.db.query(
          `update lms.subjects set ${sets}, updated_at = now() where id = $${entries.length + 1}::uuid`,
          [...entries.map(([, v]) => v), subjectId],
        );
      } catch (e: any) {
        throw new BadRequestException(e.message);
      }
    }

    return { message: 'Class updated successfully' };
  }

  async deleteClass(user: AuthUser, subjectId: string) {
    assertTeacher(user);

    const teacherSub = await this.db.maybeOne<any>(
      `select id from lms.teacher_subjects
        where subject_id = $1::uuid and teacher_account_id = $2::uuid
        limit 1`,
      [subjectId, user.id],
    );

    if (!teacherSub) throw new NotFoundException('Class not found');

    try {
      await this.db.query(
        `delete from lms.teacher_subjects
          where subject_id = $1::uuid and teacher_account_id = $2::uuid`,
        [subjectId, user.id],
      );
    } catch (e: any) {
      throw new BadRequestException(e.message);
    }

    // A class is a subject. Removing this teacher's assignment should also
    // drop the implicit owner flag when no teacher remains, otherwise the
    // subject would keep authorising them after "delete".
    const { count } = await this.db.one<{ count: number }>(
      `select count(*)::int as count from lms.teacher_subjects
        where subject_id = $1::uuid`,
      [subjectId],
    );

    if (!count) {
      await this.db.query(
        `update lms.subjects set primary_teacher_account_id = null, updated_at = now()
          where id = $1::uuid and primary_teacher_account_id = $2::uuid`,
        [subjectId, user.id],
      );
    }

    return { message: 'Class deleted successfully' };
  }
}
