import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../../../database/database.service';

@Injectable()
export class PeopleService {
  constructor(private readonly db: DatabaseService) {}

  private async verifyTeacher(userId: string, subjectId: string) {
    const primary = await this.db.maybeOne<{ primary_teacher_account_id: string | null }>(
      `select primary_teacher_account_id from lms.subjects where id = $1`,
      [subjectId],
    );
    if (primary?.primary_teacher_account_id === userId) return;
    const data = await this.db.maybeOne(
      `select id from lms.teacher_subjects where subject_id = $1 and teacher_account_id = $2`,
      [subjectId, userId],
    );
    if (!data) throw new BadRequestException('Not authorized for this class');
  }

  async getClassMembers(subjectId: string) {
    const subject = await this.db.maybeOne(
      `select id, name, class_name from lms.subjects where id = $1`, [subjectId],
    );
    if (!subject) throw new NotFoundException('Subject not found');

    const teachers = (await this.db.query(
      `select ts.teacher_account_id, ts.section,
              jsonb_build_object('id', a.id, 'full_name', a.full_name, 'email', a.email) as users
         from lms.teacher_subjects ts
         left join core.accounts a on a.id = ts.teacher_account_id
        where ts.subject_id = $1`,
      [subjectId],
    )).rows;
    // Shape parity: legacy rows expose `teacher_id`.
    const teacherRows = teachers.map((t: any) => ({ ...t, teacher_id: t.teacher_account_id }));

    const students = (await this.db.query(
      `select se.student_account_id, se.section,
              jsonb_build_object('id', a.id, 'full_name', a.full_name, 'email', a.email) as users
         from lms.student_enrollments se
         left join core.accounts a on a.id = se.student_account_id
        where se.subject_id = $1`,
      [subjectId],
    )).rows;
    const studentRows = students.map((s: any) => ({ ...s, student_id: s.student_account_id }));

    return { subject, teachers: teacherRows, students: studentRows };
  }

  async addCoTeacher(userId: string, subjectId: string, email: string) {
    await this.verifyTeacher(userId, subjectId);
    const subject = await this.db.maybeOne<{ institution_id: string }>(
      `select institution_id from lms.subjects where id = $1`, [subjectId]);
    if (!subject) throw new NotFoundException('Subject not found');

    // Legacy `users.role='teacher'` -> membership legacy_role/persona in target.
    const teacher = await this.db.maybeOne<{ id: string }>(
      `select a.id from core.accounts a
         join core.institution_memberships m on m.account_id = a.id and m.status = 'active'
        where a.email = $1 and (m.legacy_role = 'teacher' or m.persona = 'teaching_staff')
        limit 1`,
      [email],
    );
    if (!teacher) throw new NotFoundException('Teacher not found');

    const existing = await this.db.maybeOne(
      `select id from lms.teacher_subjects where subject_id = $1 and teacher_account_id = $2`,
      [subjectId, teacher.id]);
    if (existing) throw new BadRequestException('Teacher already added to this class');

    try {
      return await this.db.one(
        `insert into lms.teacher_subjects (subject_id, teacher_account_id, institution_id)
         values ($1,$2,$3) returning *`,
        [subjectId, teacher.id, subject.institution_id]);
    } catch (e) { throw new BadRequestException((e as Error).message); }
  }

  async removeCoTeacher(userId: string, subjectId: string, teacherId: string) {
    await this.verifyTeacher(userId, subjectId);
    await this.db.query(
      `delete from lms.teacher_subjects where subject_id = $1 and teacher_account_id = $2`,
      [subjectId, teacherId]);
    return { success: true };
  }

  async inviteStudents(userId: string, subjectId: string, emails: string[]) {
    await this.verifyTeacher(userId, subjectId);
    const subject = await this.db.maybeOne<any>(
      `select institution_id, department_id from lms.subjects where id = $1`, [subjectId]);
    if (!subject) throw new NotFoundException('Subject not found');

    const results: any[] = [];
    for (const email of emails) {
      const student = await this.db.maybeOne<any>(
        `select a.id,
                (select institution_id from core.institution_memberships m where m.account_id = a.id and m.status='active' order by created_at desc limit 1) as institution_id,
                (select department_id from core.institution_memberships m where m.account_id = a.id and m.status='active' order by created_at desc limit 1) as department_id
           from core.accounts a
           join core.institution_memberships m2 on m2.account_id = a.id and m2.status = 'active'
          where a.email = $1 and (m2.legacy_role = 'student' or m2.persona = 'student')
          limit 1`,
        [email]);
      if (!student) throw new NotFoundException(`Student with email ${email} not found`);

      const existing = await this.db.maybeOne(
        `select id from lms.student_enrollments where subject_id = $1 and student_account_id = $2`,
        [subjectId, student.id]);
      if (existing) throw new BadRequestException(`Student ${email} is already enrolled`);

      const enrollment = await this.db.one<any>(
        `insert into lms.student_enrollments (subject_id, student_account_id, institution_id)
         values ($1,$2,$3) returning *`,
        [subjectId, student.id, subject.institution_id]);
      // Back-fill membership institution/department when missing (target equivalent of updating users row).
      if (!student.institution_id || !student.department_id) {
        await this.db.query(
          `update core.institution_memberships m set
             institution_id = coalesce(m.institution_id, $2),
             department_id = coalesce(m.department_id, $3)
            where m.account_id = $1 and m.status = 'active'`,
          [student.id, student.institution_id || subject.institution_id, student.department_id || subject.department_id],
        ).catch(() => undefined);
      }
      results.push(enrollment);
    }
    return results;
  }

  async removeStudent(userId: string, subjectId: string, studentId: string) {
    await this.removeStudents(userId, subjectId, [studentId]);
    return { success: true };
  }

  async removeStudents(userId: string, subjectId: string, studentIds: string[]) {
    await this.verifyTeacher(userId, subjectId);
    const ids = Array.from(new Set((studentIds ?? []).filter((id) => typeof id === 'string').map((id) => id.trim()).filter(Boolean)));
    if (!ids.length) return { success: true, removed: 0 };
    const result = await this.db.query(
      `delete from lms.student_enrollments where subject_id = $1 and student_account_id = any($2::uuid[])
       returning student_account_id`,
      [subjectId, ids]);
    return { success: true, removed: result.rowCount ?? 0 };
  }

  async getClassCode(subjectId: string): Promise<string> {
    const subject = await this.db.maybeOne<any>(
      `select class_code, code from lms.subjects where id = $1`, [subjectId]);
    if (!subject) throw new NotFoundException('Subject not found');
    return subject.class_code ?? subject.code ?? subjectId.substring(0, 6).toUpperCase();
  }

  private generateClassCode(): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let index = 0; index < 6; index += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return code;
  }

  async resetClassCode(
    userId: string,
    isPlatformAdmin: boolean,
    subjectId: string,
  ): Promise<string> {
    const subject = await this.db.maybeOne<any>(
      `select id, institution_id, class_code from lms.subjects where id = $1`,
      [subjectId],
    );
    if (!subject) throw new NotFoundException('Subject not found');
    if (!isPlatformAdmin) {
      await this.verifyTeacher(userId, subjectId);
    }
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const candidate = this.generateClassCode();
      if (candidate === subject.class_code) continue;
      const clash = await this.db.maybeOne(
        `select 1 from lms.subjects
          where institution_id = $1 and upper(class_code) = $2 and id <> $3`,
        [subject.institution_id, candidate, subjectId],
      );
      if (clash) continue;
      await this.db.query(
        `update lms.subjects set class_code = $1, updated_at = now() where id = $2`,
        [candidate, subjectId],
      );
      return candidate;
    }
    throw new BadRequestException('Could not allocate a unique class code');
  }

  async joinClassByCode(studentId: string, classCode: string) {
    const code = classCode.trim().toUpperCase();
    let subject = await this.db.maybeOne<any>(
      `select id, institution_id, department_id from lms.subjects where upper(class_code) = $1`, [code]);
    if (!subject) {
      subject = await this.db.maybeOne<any>(
        `select id, institution_id, department_id from lms.subjects where upper(code) = $1`, [code]);
    }
    if (!subject) throw new NotFoundException('Invalid class code');

    const existing = await this.db.maybeOne(
      `select id from lms.student_enrollments where subject_id = $1 and student_account_id = $2`,
      [subject.id, studentId]);
    if (existing) throw new BadRequestException('Already enrolled in this class');

    let enrollment: any;
    try {
      enrollment = await this.db.one(
        `insert into lms.student_enrollments (subject_id, student_account_id, institution_id)
         values ($1,$2,$3) returning *`,
        [subject.id, studentId, subject.institution_id]);
    } catch (e) { throw new BadRequestException((e as Error).message); }

    const user = await this.db.maybeOne<any>(
      `select institution_id, department_id from core.institution_memberships
        where account_id = $1 and status = 'active' order by created_at desc limit 1`, [studentId]);
    if (user && (!user.institution_id || !user.department_id)) {
      await this.db.query(
        `update core.institution_memberships set
           institution_id = coalesce(institution_id, $2),
           department_id = coalesce(department_id, $3)
          where account_id = $1 and status = 'active'`,
        [studentId, user.institution_id || subject.institution_id, user.department_id || subject.department_id],
      ).catch(() => undefined);
    }
    return enrollment;
  }
}
