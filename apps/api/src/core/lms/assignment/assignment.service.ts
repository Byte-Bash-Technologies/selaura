import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service';
import { SupabaseService } from '../../../supabase/supabase.service';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import {
  assertStudent,
  assertTeacher,
  institutionIdOf,
  isInstitutionAdminUser,
  isStudentUser,
  isTeacherUser,
  legacyRoleOf,
} from '../../../common/utils/legacy-role';
import { NotificationsService } from '../../notifications/notifications.service';
import { AiService } from '../ai/ai.service';
import {
  CreateAssignmentAttachmentDto,
  CreateAssignmentDto,
  GradeSubmissionDto,
  SubmitAssignmentDto,
  GenerateAssignmentDto,
  UpdateAssignmentDto,
} from './dto/assignment.dto';

const MAX_SUBMISSION_FILE_SIZE = 50 * 1024 * 1024;

/** Structural multer file shape (Selaura has no @types/multer). */
export interface AssignmentUploadFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

@Injectable()
export class AssignmentService {
  private readonly logger = new Logger(AssignmentService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly supabase: SupabaseService,
    private readonly notifications: NotificationsService,
    private readonly ai: AiService,
  ) {}

  // ─── Notification helpers (Edumind broadcastToSection /
  // createDirectNotification translated to Selaura NotificationsService) ───

  private async broadcastToStudents(input: {
    institutionId?: string | null;
    subjectId: string;
    section?: string | null;
    type: string;
    title: string;
    body?: string | null;
    referenceId?: string | null;
    referenceType?: string | null;
  }) {
    try {
      if (!input.institutionId || !input.subjectId) return;
      const section = (input.section || '').trim() || null;
      const rows = await this.db
        .query<{ student_account_id: string }>(
          `select distinct student_account_id
             from lms.student_enrollments
            where subject_id = $1::uuid
              and institution_id = $2::uuid
              and ($3::text is null or section is null or section = $3)`,
          [input.subjectId, input.institutionId, section],
        )
        .then((r) => r.rows);
      for (const row of rows) {
        try {
          await this.notifications.create({
            institutionId: input.institutionId,
            accountId: row.student_account_id,
            type: input.type,
            title: input.title,
            body: input.body ?? null,
            data: { subjectId: input.subjectId, section },
            referenceType: input.referenceType ?? input.type,
            referenceId: input.referenceId ?? null,
          });
        } catch (err) {
          this.logger.warn(
            `Failed to create notification for ${row.student_account_id}: ${(err as Error).message}`,
          );
        }
      }
    } catch (err) {
      this.logger.warn(
        `broadcastToStudents failed: ${(err as Error).message}`,
      );
    }
  }

  private async notifyDirect(input: {
    institutionId?: string | null;
    recipientId: string;
    type: string;
    title: string;
    body?: string | null;
    referenceId?: string | null;
    referenceType?: string | null;
  }) {
    try {
      await this.notifications.create({
        institutionId: input.institutionId ?? null,
        accountId: input.recipientId,
        type: input.type,
        title: input.title,
        body: input.body ?? null,
        referenceType: input.referenceType ?? input.type,
        referenceId: input.referenceId ?? null,
      });
    } catch (err) {
      this.logger.warn(
        `notifyDirect failed: ${(err as Error).message}`,
      );
    }
  }

  private async resolveInstitutionForUser(
    user: AuthUser,
  ): Promise<string | null> {
    if (user.institutionId) return user.institutionId;
    if (isStudentUser(user)) {
      const row = await this.db.maybeOne<any>(
        `select institution_id from lms.student_enrollments
          where student_account_id = $1::uuid
          limit 1`,
        [user.id],
      );
      return row?.institution_id ?? null;
    }
    return user.institutionId ?? null;
  }

  /** Enforce that a student is enrolled in the assignment's subject (+section). */
  private async assertStudentCanAccessAssignment(
    studentId: string,
    assignment: any,
  ) {
    const rows = await this.db
      .query<any>(
        `select * from lms.student_enrollments
          where student_account_id = $1::uuid and subject_id = $2::uuid`,
        [studentId, assignment.subject_id],
      )
      .then((r) => r.rows);

    if (rows.length === 0)
      throw new ForbiddenException('You are not enrolled in this subject');
    if (!rows.some((e: any) => e.institution_id === assignment.institution_id))
      throw new ForbiddenException('Access denied: institution mismatch');
    if (
      assignment.section &&
      !rows.some((e: any) => !e.section || e.section === assignment.section)
    ) {
      throw new ForbiddenException(
        'Access denied: not enrolled in the section this assignment targets',
      );
    }
  }

  /** Enforce a teacher actually teaches the given subject. */
  private async assertTeacherOwnsSubject(teacherId: string, subjectId: string) {
    const row = await this.db.maybeOne<any>(
      `select subject_id from lms.teacher_subjects
        where teacher_account_id = $1::uuid and subject_id = $2::uuid
        limit 1`,
      [teacherId, subjectId],
    );
    // Also accept the subject's primary teacher.
    if (!row) {
      const subject = await this.db.maybeOne<any>(
        `select primary_teacher_account_id from lms.subjects
          where id = $1::uuid limit 1`,
        [subjectId],
      );
      if (subject?.primary_teacher_account_id !== teacherId) {
        throw new ForbiddenException('You do not teach this subject');
      }
    }
  }

  /** Shared read policy for assignment detail/history endpoints. */
  private async assertCanViewAssignment(user: AuthUser, assignment: any) {
    const role = legacyRoleOf(user);
    if (role === 'admin' || role === 'institution' || role === 'super_admin' || isInstitutionAdminUser(user)) {
      return;
    }
    if (isTeacherUser(user)) {
      if (assignment.teacher_id === user.id) return;
      const teaches = await this.db.maybeOne<any>(
        `select subject_id from lms.teacher_subjects
          where teacher_account_id = $1::uuid and subject_id = $2::uuid
          limit 1`,
        [user.id, assignment.subject_id],
      );
      if (!teaches) {
        const subject = await this.db.maybeOne<any>(
          `select primary_teacher_account_id from lms.subjects
            where id = $1::uuid limit 1`,
          [assignment.subject_id],
        );
        if (subject?.primary_teacher_account_id !== user.id) {
          throw new ForbiddenException('Access denied');
        }
      }
      return;
    }
    if (isStudentUser(user)) {
      const rows = await this.db
        .query<any>(
          `select * from lms.student_enrollments
            where student_account_id = $1::uuid and subject_id = $2::uuid`,
          [user.id, assignment.subject_id],
        )
        .then((r) => r.rows);
      if (rows.length === 0) throw new ForbiddenException('Access denied');
      if (!rows.some((e: any) => e.institution_id === assignment.institution_id)) {
        throw new ForbiddenException('Access denied: institution mismatch');
      }
      if (
        assignment.section &&
        !rows.some((e: any) => !e.section || e.section === assignment.section)
      ) {
        throw new ForbiddenException('Access denied');
      }
      return;
    }
    throw new ForbiddenException('Access denied');
  }

  /** Re-issue a fresh signed URL for a stored storage URL/path (best-effort). */
  private async reSignUrl(url: string): Promise<string> {
    if (!url) return url;
    try {
      const publicMarker = '/object/public/';
      const signMarker = '/object/sign/';
      let rest: string | null = null;
      if (url.includes(publicMarker)) rest = url.split(publicMarker)[1];
      else if (url.includes(signMarker)) rest = url.split(signMarker)[1];
      if (!rest) return url;
      const slash = rest.indexOf('/');
      if (slash === -1) return url;
      const bucketName = rest.slice(0, slash);
      const path = rest.slice(slash + 1).split('?')[0];
      if (!bucketName || !path) return url;
      try {
        return await this.supabase.createSignedDownload(
          bucketName,
          path,
          7 * 24 * 60 * 60,
        );
      } catch {
        const { data } = await this.supabase
          .getAdmin()
          .storage.from(bucketName)
          .createSignedUrl(path, 7 * 24 * 60 * 60);
        return data?.signedUrl ?? url;
      }
    } catch {
      return url;
    }
  }

  /** Rewrite a submission's stored file URLs into freshly signed URLs. */
  private async signSubmissionFiles<T extends Record<string, any>>(
    row: T,
    latestAttemptOnly = false,
  ): Promise<T> {
    const copy: any = { ...row };
    const history: any[] = Array.isArray(copy.submission_history)
      ? copy.submission_history
      : [];
    const latestHistory = history.length > 0 ? history[history.length - 1] : null;
    const currentAttempt = copy.current_attempt ?? latestHistory?.attempt_number;

    if (latestAttemptOnly) {
      if (latestHistory) copy.text_content = latestHistory.text_content ?? '';
      delete copy.submission_history;
      if (Array.isArray(copy.assignment_submission_attachments)) {
        const numbered = copy.assignment_submission_attachments.filter(
          (att: any) => att.attempt_number != null,
        );
        if (numbered.length > 0) {
          copy.assignment_submission_attachments = numbered.filter(
            (att: any) => att.attempt_number === currentAttempt,
          );
        }
      }
    } else if (copy.text_content == null && latestHistory) {
      copy.text_content = latestHistory.text_content ?? '';
    }
    if (copy.file_url) copy.file_url = await this.reSignUrl(copy.file_url);
    if (copy.files?.length) {
      copy.files = await Promise.all(
        copy.files.map(async (f: any) =>
          f?.url ? { ...f, url: await this.reSignUrl(f.url) } : f,
        ),
      );
    }
    if (copy.assignment_submission_attachments?.length) {
      copy.assignment_submission_attachments = await Promise.all(
        copy.assignment_submission_attachments.map(async (att: any) => ({
          ...att,
          file_url: att.file_url ? await this.reSignUrl(att.file_url) : att.file_url,
        })),
      );
      if (!copy.files?.length) {
        copy.files = copy.assignment_submission_attachments.map((att: any) => ({
          url: att.file_url,
          name: att.file_name,
          size: att.file_size,
          type: att.file_type,
          attempt_number: att.attempt_number ?? null,
        }));
      }
    }
    if (!Array.isArray(copy.files)) copy.files = [];
    if (!copy.file_url && copy.files.length > 0) {
      copy.file_url = copy.files[0].url;
    }
    return copy;
  }

  private async fetchAttachments(assignmentIds: string[]) {
    if (!assignmentIds.length) return new Map<string, any[]>();
    const rows = await this.db
      .query<any>(
        `select * from lms.assignment_attachments where assignment_id = any($1::uuid[])`,
        [assignmentIds],
      )
      .then((r) => r.rows);
    const map = new Map<string, any[]>();
    for (const row of rows) {
      const list = map.get(row.assignment_id) ?? [];
      list.push(row);
      map.set(row.assignment_id, list);
    }
    return map;
  }

  private attachSubjectsAndFiles(rows: any[], attachmentsById: Map<string, any[]>, includeSubject = true) {
    return rows.map((row) => ({
      ...row,
      ...(includeSubject && row.subjects !== undefined ? {} : {}),
      assignment_attachments: attachmentsById.get(row.id) ?? [],
      _count: {
        ...(row._count || {}),
        submissions: row.submission_count ?? row._count?.submissions ?? 0,
      },
    }));
  }

  async create(user: AuthUser, dto: CreateAssignmentDto) {
    assertTeacher(user);
    const teacherId = user.id;
    const institutionId = institutionIdOf(user);

    let versionNumber = 1;
    let originalAssignmentId: string | null = null;

    if (dto.originalAssignmentId) {
      originalAssignmentId = dto.originalAssignmentId;
      const parent = await this.db.maybeOne<any>(
        `select version_number from lms.assignments where id = $1::uuid`,
        [originalAssignmentId],
      );
      if (parent) versionNumber = (parent.version_number ?? 1) + 1;
    }

    const normalizedStatus =
      (dto.status as string) === 'submission closed'
        ? 'submission_closed'
        : (dto.status ?? 'draft');

    let assignment: any;
    try {
      assignment = await this.db.one<any>(
        `insert into lms.assignments
           (teacher_id, institution_id, subject_id, title, description, instructions,
            learning_outcomes, questions, due_date, late_submission_deadline,
            schedule_publish_date, total_marks, difficulty, assignment_type, status,
            section, version_number, original_assignment_id, max_attempts)
         values ($1::uuid,$2::uuid,$3::uuid,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18::uuid,$19)
         returning *`,
        [
          teacherId,
          institutionId,
          dto.subjectId,
          dto.title,
          dto.description ?? null,
          dto.instructions ?? '',
          JSON.stringify(dto.learningOutcomes ?? []),
          JSON.stringify(dto.questions ?? []),
          dto.dueDate ?? null,
          dto.lateSubmissionDeadline ?? null,
          dto.schedulePublishDate ?? null,
          dto.totalMarks ?? 100,
          dto.difficulty ?? 'medium',
          dto.assignmentType ?? 'theory',
          normalizedStatus,
          dto.section ?? null,
          versionNumber,
          originalAssignmentId,
          dto.maxAttempts ?? 3,
        ],
      );
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }

    if (assignment.status === 'active') {
      await this.broadcastToStudents({
        institutionId,
        subjectId: dto.subjectId,
        section: dto.section ?? '',
        type: 'assignment',
        title: `New Assignment: ${dto.title}`,
        body: dto.dueDate
          ? `Due ${new Date(dto.dueDate).toLocaleDateString()}`
          : 'No due date',
        referenceId: assignment.id,
        referenceType: 'assignment',
      });
    }

    return assignment;
  }

  async generateDraft(user: AuthUser, dto: GenerateAssignmentDto) {
    assertTeacher(user);
    const teacherId = user.id;
    const institutionId = institutionIdOf(user);

    const subject = await this.db.maybeOne<any>(
      `select name from lms.subjects where id = $1::uuid`,
      [dto.subjectId],
    );
    if (!subject) throw new NotFoundException('Subject not found');

    let topicNames: string[] = [];
    if (dto.topicIds && dto.topicIds.length > 0) {
      const topics = await this.db
        .query<any>(
          `select name from lms.syllabus_topics where id = any($1::uuid[])`,
          [dto.topicIds],
        )
        .then((r) => r.rows);
      if (topics) topicNames = topics.map((t) => t.name);
    }
    if (topicNames.length === 0) topicNames = ['General Overview'];

    const generated = await this.ai.generateAssignmentQuestionsAndOutcomes(
      subject.name,
      topicNames,
      dto.assignmentType,
      dto.difficulty,
      dto.count,
    );

    let assignment: any;
    try {
      assignment = await this.db.one<any>(
        `insert into lms.assignments
           (teacher_id, institution_id, subject_id, title, instructions,
            learning_outcomes, questions, status, assignment_type, difficulty,
            total_marks, version_number, max_attempts)
         values ($1::uuid,$2::uuid,$3::uuid,$4,$5,$6::jsonb,$7::jsonb,'draft',$8,$9,100,1,3)
         returning *`,
        [
          teacherId,
          institutionId,
          dto.subjectId,
          generated.title,
          generated.instructions,
          JSON.stringify(generated.learningOutcomes ?? []),
          JSON.stringify(generated.questions ?? []),
          dto.assignmentType,
          dto.difficulty,
        ],
      );
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }
    return assignment;
  }

  async update(user: AuthUser, assignmentId: string, dto: UpdateAssignmentDto) {
    assertTeacher(user);
    const teacherId = user.id;

    const current = await this.db.maybeOne<any>(
      `select * from lms.assignments where id = $1::uuid`,
      [assignmentId],
    );
    if (!current) throw new NotFoundException('Assignment not found');
    if (current.teacher_id !== teacherId)
      throw new ForbiddenException('Access denied');

    const normalizedStatus =
      (dto.status as string) === 'submission closed'
        ? 'submission_closed'
        : (dto.status ?? current.status);

    const currentDue = current.due_date
      ? new Date(current.due_date).getTime()
      : null;
    const nextDue =
      dto.dueDate !== undefined
        ? dto.dueDate
          ? new Date(dto.dueDate).getTime()
          : null
        : currentDue;
    const dueDateChanged =
      dto.dueDate !== undefined && currentDue !== nextDue;

    const changedLabels: string[] = [];
    if (dto.title !== undefined && dto.title !== current.title)
      changedLabels.push('title');
    if (
      dto.description !== undefined &&
      dto.description !== (current.description ?? '')
    )
      changedLabels.push('description');
    if (
      dto.instructions !== undefined &&
      dto.instructions !== (current.instructions ?? '')
    )
      changedLabels.push('instructions');
    if (dto.totalMarks !== undefined && dto.totalMarks !== current.total_marks)
      changedLabels.push('marks');
    if (dueDateChanged) changedLabels.push('due date');

    let updated: any;
    try {
      updated = await this.db.one<any>(
        `update lms.assignments set
           subject_id = $2::uuid,
           section = $3,
           title = $4,
           description = $5,
           instructions = $6,
           learning_outcomes = $7::jsonb,
           questions = $8::jsonb,
           due_date = $9,
           late_submission_deadline = $10,
           schedule_publish_date = $11,
           total_marks = $12,
           difficulty = $13,
           status = $14,
           max_attempts = $15,
           version_number = $16,
           original_assignment_id = $17::uuid,
           updated_at = now()
         where id = $1::uuid
         returning *`,
        [
          assignmentId,
          dto.subjectId ?? current.subject_id,
          dto.section !== undefined ? dto.section : current.section,
          dto.title ?? current.title,
          dto.description ?? current.description,
          dto.instructions ?? current.instructions,
          JSON.stringify(dto.learningOutcomes ?? current.learning_outcomes ?? []),
          JSON.stringify(dto.questions ?? current.questions ?? []),
          dto.dueDate !== undefined ? dto.dueDate : current.due_date,
          dto.lateSubmissionDeadline ?? current.late_submission_deadline,
          dto.schedulePublishDate ?? current.schedule_publish_date,
          dto.totalMarks ?? current.total_marks,
          dto.difficulty ?? current.difficulty,
          normalizedStatus,
          dto.maxAttempts ?? current.max_attempts ?? 3,
          (current.version_number ?? 1) + 1,
          current.original_assignment_id ?? current.id,
        ],
      );
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }

    if (normalizedStatus === 'active' && changedLabels.length > 0) {
      const dueDateLabel = updated.due_date
        ? new Date(updated.due_date).toLocaleDateString()
        : null;
      const onlyDueDateChanged =
        changedLabels.length === 1 && dueDateChanged;
      const dueDateExtended =
        onlyDueDateChanged &&
        nextDue !== null &&
        (currentDue === null || nextDue > currentDue);

      let title = 'Assignment updated';
      let body = `${updated.title} was updated by your teacher.`;
      if (onlyDueDateChanged) {
        title = dueDateExtended
          ? 'Assignment due date extended'
          : 'Assignment due date updated';
        body = dueDateLabel
          ? `${updated.title} · New due date: ${dueDateLabel}`
          : `${updated.title} · Due date removed`;
      } else if (dueDateChanged && dueDateLabel) {
        body = `${updated.title} was updated by your teacher. New due date: ${dueDateLabel}.`;
      }

      await this.broadcastToStudents({
        institutionId: updated.institution_id ?? current.institution_id,
        subjectId: updated.subject_id ?? current.subject_id,
        section: updated.section ?? '',
        type: 'assignment',
        title,
        body,
        referenceId: assignmentId,
        referenceType: 'assignment',
      });
    }

    return { message: 'Updated assignment', assignment: updated };
  }

  async publish(user: AuthUser, assignmentId: string) {
    assertTeacher(user);
    const teacherId = user.id;

    const current = await this.db.maybeOne<any>(
      `select * from lms.assignments where id = $1::uuid`,
      [assignmentId],
    );
    if (!current) throw new NotFoundException('Assignment not found');
    if (current.teacher_id !== teacherId)
      throw new ForbiddenException('Access denied');

    const updated = await this.db.one<any>(
      `update lms.assignments set status = 'active', updated_at = now()
        where id = $1::uuid returning *`,
      [assignmentId],
    );

    await this.broadcastToStudents({
      institutionId: current.institution_id,
      subjectId: current.subject_id,
      section: current.section ?? '',
      type: 'assignment',
      title: `Published: ${current.title}`,
      body: `Due ${current.due_date ? new Date(current.due_date).toLocaleDateString() : 'no due date'}`,
      referenceId: current.id,
      referenceType: 'assignment',
    });

    return updated;
  }

  async getTeacherAssignments(user: AuthUser) {
    assertTeacher(user);
    const rows = await this.db
      .query<any>(
        `select a.*,
                (select count(*)::int from lms.assignment_submissions sub where sub.assignment_id = a.id) as submission_count,
                jsonb_build_object('name', s.name, 'code', s.code) as subjects
           from lms.assignments a
           left join lms.subjects s on s.id = a.subject_id
          where a.teacher_id = $1::uuid and a.deleted_at is null
          order by a.created_at desc`,
        [user.id],
      )
      .then((r) => r.rows);
    const attachments = await this.fetchAttachments(rows.map((r) => r.id));
    return this.attachSubjectsAndFiles(rows, attachments);
  }

  async getTeacherTrash(user: AuthUser) {
    assertTeacher(user);
    const rows = await this.db
      .query<any>(
        `select a.*,
                (select count(*)::int from lms.assignment_submissions sub where sub.assignment_id = a.id) as submission_count,
                jsonb_build_object('name', s.name, 'code', s.code) as subjects
           from lms.assignments a
           left join lms.subjects s on s.id = a.subject_id
          where a.teacher_id = $1::uuid and a.deleted_at is not null
          order by a.deleted_at desc`,
        [user.id],
      )
      .then((r) => r.rows);
    const attachments = await this.fetchAttachments(rows.map((r) => r.id));
    return this.attachSubjectsAndFiles(rows, attachments);
  }

  async restoreAssignment(user: AuthUser, assignmentId: string) {
    assertTeacher(user);
    const teacherId = user.id;

    const assignment = await this.db.maybeOne<any>(
      `select * from lms.assignments where id = $1::uuid`,
      [assignmentId],
    );
    if (!assignment) throw new NotFoundException('Assignment not found');
    if (assignment.teacher_id !== teacherId)
      throw new ForbiddenException('Access denied');

    let data: any;
    try {
      data = await this.db.one<any>(
        `update lms.assignments set
           deleted_at = null, deleted_by = null, purge_after = null,
           status = $2, updated_at = now()
         where id = $1::uuid returning *`,
        [assignmentId, assignment.pre_delete_status || assignment.status],
      );
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }
    return { message: 'Restored assignment from trash', assignment: data };
  }

  async getSubjectAssignments(user: AuthUser, subjectId: string) {
    // Legacy allowed teacher/admin/institution; Selaura: teacher must own it,
    // admins scoped by institution.
    if (isTeacherUser(user) && !isInstitutionAdminUser(user)) {
      await this.assertTeacherOwnsSubject(user.id, subjectId);
    } else if (!isInstitutionAdminUser(user)) {
      throw new ForbiddenException('Access denied');
    }
    const rows = await this.db
      .query<any>(
        `select a.*,
                jsonb_build_object('name', s.name, 'code', s.code) as subjects,
                (select count(*)::int from lms.assignment_submissions sub where sub.assignment_id = a.id) as submission_count
           from lms.assignments a
           left join lms.subjects s on s.id = a.subject_id
          where a.subject_id = $1::uuid and a.deleted_at is null
          order by a.created_at desc`,
        [subjectId],
      )
      .then((r) => r.rows);
    const attachments = await this.fetchAttachments(rows.map((r) => r.id));
    return this.attachSubjectsAndFiles(rows, attachments);
  }

  async getAssignmentById(id: string, user?: AuthUser) {
    const attachments = await this.db
      .query<any>(
        `select * from lms.assignment_attachments where assignment_id = $1::uuid order by created_at asc`,
        [id],
      )
      .then((r) => r.rows);
    const data = await this.db.maybeOne<any>(
      `select a.*,
              jsonb_build_object('name', s.name, 'code', s.code, 'semester', s.semester, 'class_name', s.class_name, 'year', s.year,
                'departments', (select jsonb_build_object('name', d.name, 'code', d.code) from core.departments d where d.id = s.department_id)) as subjects,
              jsonb_build_object('name', i.name) as institutions,
              jsonb_build_object('full_name', t.full_name) as teacher
         from lms.assignments a
         left join lms.subjects s on s.id = a.subject_id
         left join core.institutions i on i.id = a.institution_id
         left join core.accounts t on t.id = a.teacher_id
        where a.id = $1::uuid`,
      [id],
    );
    if (!data) throw new NotFoundException('Assignment not found');

    if (user) {
      if (isStudentUser(user) && data.deleted_at) {
        throw new NotFoundException('Assignment not found');
      }
      // Students: tenancy is enforced via their enrollment row inside
      // assertCanViewAssignment — the token's selected membership may belong
      // to a different institution than the enrolled subject.
      if (!isStudentUser(user)) {
        const institutionId = await this.resolveInstitutionForUser(user);
        if (institutionId && data.institution_id !== institutionId) {
          throw new ForbiddenException('Access denied: institution mismatch');
        }
      }
      await this.assertCanViewAssignment(user, data);
    }

    return { ...data, assignment_attachments: attachments };
  }

  private async loadSubmissionAttachments(submissionIds: string[]) {
    if (!submissionIds.length) return new Map<string, any[]>();
    const rows = await this.db
      .query<any>(
        `select * from lms.assignment_submission_attachments where submission_id = any($1::uuid[]) order by uploaded_at asc`,
        [submissionIds],
      )
      .then((r) => r.rows);
    const map = new Map<string, any[]>();
    for (const row of rows) {
      const list = map.get(row.submission_id) ?? [];
      list.push(row);
      map.set(row.submission_id, list);
    }
    return map;
  }

  private async loadSubmissionHistory(submissionIds: string[]) {
    if (!submissionIds.length) return new Map<string, any[]>();
    const rows = await this.db
      .query<any>(
        `select * from lms.submission_history where submission_id = any($1::uuid[]) order by attempt_number asc`,
        [submissionIds],
      )
      .then((r) => r.rows);
    const map = new Map<string, any[]>();
    for (const row of rows) {
      const list = map.get(row.submission_id) ?? [];
      list.push(row);
      map.set(row.submission_id, list);
    }
    return map;
  }

  async getSubmissionsForAssignment(teacherId: string, assignmentId: string, user?: AuthUser) {
    const assignment = await this.db.maybeOne<any>(
      `select institution_id, teacher_id, subject_id from lms.assignments where id = $1::uuid`,
      [assignmentId],
    );
    if (!assignment) throw new NotFoundException('Assignment not found');

    if (user) {
      const institutionId = await this.resolveInstitutionForUser(user);
      if (institutionId && assignment.institution_id !== institutionId) {
        throw new ForbiddenException('Access denied: institution mismatch');
      }
      if (!isInstitutionAdminUser(user) && assignment.teacher_id !== user.id) {
        throw new ForbiddenException('Access denied: not the owner');
      }
    } else if (assignment.teacher_id !== teacherId) {
      throw new ForbiddenException('Access denied: not the owner');
    }

    let students: any[] = [];
    if (assignment.subject_id) {
      const enrollments = await this.db
        .query<any>(
          `select e.student_account_id as student_id,
                  jsonb_build_object('id', a.id, 'full_name', a.full_name, 'email', a.email, 'avatar_no', a.avatar_no) as users
             from lms.student_enrollments e
             left join core.accounts a on a.id = e.student_account_id
            where e.subject_id = $1::uuid`,
          [assignment.subject_id],
        )
        .then((r) => r.rows);
      students = enrollments.map((e) => e.users).filter(Boolean);
    }

    const submissions = await this.db
      .query<any>(
        `select * from lms.assignment_submissions where assignment_id = $1::uuid`,
        [assignmentId],
      )
      .then((r) => r.rows);

    if (submissions.length) {
      const enrolledIds = new Set(students.map((s: any) => s.id));
      const extraIds = [...new Set(submissions.map((s: any) => s.student_id))].filter(
        (id: string) => !enrolledIds.has(id),
      );
      if (extraIds.length > 0) {
        const extraUsers = await this.db
          .query<any>(
            `select id, full_name, email, avatar_no from core.accounts where id = any($1::uuid[])`,
            [extraIds],
          )
          .then((r) => r.rows);
        students = [...students, ...(extraUsers ?? [])];
      }
    }

    const historyBySub = await this.loadSubmissionHistory(submissions.map((s) => s.id));
    const attachmentsBySub = await this.loadSubmissionAttachments(submissions.map((s) => s.id));

    const allSubmissions = await Promise.all(
      students.map(async (student) => {
        const sub = submissions.find((s) => s.student_id === student.id);
        if (sub) {
          const enriched = {
            ...sub,
            submission_history: historyBySub.get(sub.id) ?? [],
            assignment_submission_attachments: attachmentsBySub.get(sub.id) ?? [],
          };
          enriched.submission_history.sort(
            (a: any, b: any) => a.attempt_number - b.attempt_number,
          );
          return { ...(await this.signSubmissionFiles(enriched)), users: student };
        } else {
          return {
            id: `unsub-${student.id}`,
            student_id: student.id,
            assignment_id: assignmentId,
            status: 'unsubmitted',
            current_attempt: 1,
            is_late: false,
            score: null,
            grade: null,
            isPlaceholder: true,
            users: student,
          };
        }
      }),
    );

    return allSubmissions;
  }

  async getSubmissionById(submissionId: string, user?: AuthUser) {
    const data = await this.db.maybeOne<any>(
      `select s.*,
              jsonb_build_object('id', a.id, 'teacher_id', a.teacher_id, 'title', a.title, 'total_marks', a.total_marks, 'institution_id', a.institution_id, 'subject_id', a.subject_id, 'status', a.status, 'questions', a.questions) as assignments,
              jsonb_build_object('full_name', u.full_name, 'email', u.email) as users
         from lms.assignment_submissions s
         left join lms.assignments a on a.id = s.assignment_id
         left join core.accounts u on u.id = s.student_id
        where s.id = $1::uuid`,
      [submissionId],
    );
    if (!data) throw new NotFoundException('Submission not found');

    const history = await this.loadSubmissionHistory([data.id]);
    const atts = await this.loadSubmissionAttachments([data.id]);
    data.submission_history = history.get(data.id) ?? [];
    data.assignment_submission_attachments = atts.get(data.id) ?? [];
    data.submission_history.sort((a: any, b: any) => a.attempt_number - b.attempt_number);

    if (user) {
      // Students are scoped by ownership below (stronger than an institution
      // comparison against the token's selected membership).
      if (!isStudentUser(user)) {
        const institutionId = await this.resolveInstitutionForUser(user);
        if (institutionId && data.institution_id !== institutionId) {
          throw new ForbiddenException('Access denied: institution mismatch');
        }
      }
      if (isStudentUser(user) && data.student_id !== user.id) {
        throw new ForbiddenException('Access denied: not your submission');
      }
      if (isTeacherUser(user) && !isInstitutionAdminUser(user) && data.assignments?.teacher_id !== user.id) {
        throw new ForbiddenException(
          'Access denied: not the owner of this assignment',
        );
      }
    }

    return this.signSubmissionFiles(data);
  }

  async gradeSubmission(user: AuthUser, submissionId: string, dto: GradeSubmissionDto) {
    assertTeacher(user);
    const teacherId = user.id;

    const sub = await this.db.maybeOne<any>(
      `select s.*, a.teacher_id as assignment_teacher_id, a.title as assignment_title, a.total_marks as assignment_total_marks
         from lms.assignment_submissions s
         join lms.assignments a on a.id = s.assignment_id
        where s.id = $1::uuid`,
      [submissionId],
    );
    if (!sub) throw new NotFoundException('Submission not found');
    if (sub.assignment_teacher_id !== teacherId) {
      throw new ForbiddenException('Access denied');
    }

    const totalMarks = sub.assignment_total_marks;
    if (dto.score < 0 || (totalMarks && dto.score > totalMarks)) {
      throw new BadRequestException(
        `Score must be between 0 and ${totalMarks ?? 100}`,
      );
    }

    const isResubmission = dto.status === 'returned_for_resubmission';
    const gradedAt = new Date().toISOString();

    const data = await this.db.one<any>(
      `update lms.assignment_submissions set
         score = $2, teacher_comment = $3, status = $4, graded_at = $5, graded_by = $6::uuid, updated_at = now()
       where id = $1::uuid returning *`,
      [
        submissionId,
        dto.score,
        dto.comment ?? null,
        dto.status ?? 'graded',
        gradedAt,
        teacherId,
      ],
    );

    await this.db.query(
      `update lms.submission_history set
         score = $2, teacher_comment = $3, graded_at = $4, graded_by = $5::uuid
       where submission_id = $1::uuid and attempt_number = $6`,
      [submissionId, dto.score, dto.comment ?? null, gradedAt, teacherId, sub.current_attempt],
    );

    await this.notifyDirect({
      institutionId: sub.institution_id,
      recipientId: sub.student_id,
      type: 'grade',
      title: isResubmission
        ? `Assignment returned for resubmission`
        : `Assignment graded: ${sub.assignment_title}`,
      body: isResubmission
        ? `Teacher comments: ${dto.comment}`
        : `Your score: ${dto.score}${dto.grade ? ` (Grade: ${dto.grade})` : ''}`,
      referenceId: sub.assignment_id,
      referenceType: 'assignment',
    });

    return data;
  }

  async getStudentAssignments(user: AuthUser) {
    assertStudent(user);
    const studentId = user.id;

    const enrollments = await this.db
      .query<any>(
        `select subject_id, section from lms.student_enrollments where student_account_id = $1::uuid`,
        [studentId],
      )
      .then((r) => r.rows);

    const subjectIds = enrollments.map((e: any) => e.subject_id);
    if (subjectIds.length === 0) return [];

    const rows = await this.db
      .query<any>(
        `select a.*,
                jsonb_build_object('name', s.name, 'code', s.code) as subjects
           from lms.assignments a
           left join lms.subjects s on s.id = a.subject_id
          where a.deleted_at is null
            and a.status = any($2::text[])
            and a.subject_id = any($1::uuid[])
          order by a.created_at desc`,
        [subjectIds, ['active', 'submission_closed', 'submission closed', 'archived']],
      )
      .then((r) => r.rows);

    const attachments = await this.fetchAttachments(rows.map((r) => r.id));

    const subs = await this.db
      .query<any>(
        `select * from lms.assignment_submissions where assignment_id = any($1::uuid[]) and student_id = $2::uuid`,
        [rows.map((r) => r.id), studentId],
      )
      .then((r) => r.rows)
      .catch(() => [] as any[]);
    const subsByAssignment = new Map<string, any[]>();
    for (const s of subs as any[]) {
      const list = subsByAssignment.get(s.assignment_id) ?? [];
      list.push(s);
      subsByAssignment.set(s.assignment_id, list);
    }
    const historyBySub = await this.loadSubmissionHistory((subs as any[]).map((s) => s.id));
    const attachmentsBySub = await this.loadSubmissionAttachments((subs as any[]).map((s) => s.id));

    const visible = rows.filter((a: any) => {
      const aSection = a.section || null;
      if (aSection === null) return true;
      return enrollments.some((e: any) => {
        const eSection = e.section || null;
        return (
          e.subject_id === a.subject_id &&
          (eSection === null || eSection === aSection)
        );
      });
    });

    const mapped = await Promise.all(
      visible.map(async (a: any) => {
        const mySubmissions = ((subsByAssignment.get(a.id) as any[]) ?? [])
          .slice()
          .sort(
            (x: any, y: any) =>
              new Date(y.submitted_at ?? 0).getTime() -
              new Date(x.submitted_at ?? 0).getTime(),
          );
        const latest = mySubmissions[0] ?? null;
        let enrichedLatest: any = null;
        if (latest) {
          const history = (historyBySub.get(latest.id) ?? []).slice();
          history.sort((x: any, y: any) => x.attempt_number - y.attempt_number);
          enrichedLatest = {
            ...latest,
            submission_history: history,
            assignment_submission_attachments: attachmentsBySub.get(latest.id) ?? [],
          };
        }
        const { assignment_submissions: _drop, ...rest } = a as any;
        return {
          ...rest,
          assignment_attachments: attachments.get(a.id) ?? [],
          submission: enrichedLatest
            ? await this.signSubmissionFiles(enrichedLatest, true)
            : null,
        };
      }),
    );

    return mapped.sort((a: any, b: any) => {
      const aSub = !!a.submission;
      const bSub = !!b.submission;
      if (!aSub && bSub) return -1;
      if (aSub && !bSub) return 1;
      if (!aSub && !bSub) {
        if (a.due_date && b.due_date) {
          const diff =
            new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
          if (diff !== 0) return diff;
        } else if (a.due_date) {
          return -1;
        } else if (b.due_date) {
          return 1;
        }
      }
      const ta = new Date(a.created_at ?? 0).getTime();
      const tb = new Date(b.created_at ?? 0).getTime();
      return tb - ta;
    });
  }

  async submitAssignment(user: AuthUser, assignmentId: string, dto: SubmitAssignmentDto) {
    assertStudent(user);
    const studentId = user.id;

    const assignment = await this.db.maybeOne<any>(
      `select * from lms.assignments where id = $1::uuid`,
      [assignmentId],
    );
    if (!assignment || assignment.deleted_at)
      throw new NotFoundException('Assignment not found');

    // Tenancy is enforced against the student's enrollment row
    // (assertStudentCanAccessAssignment), not the token's selected
    // membership: a student's first-active membership may belong to a
    // different institution than the subject they enrolled in (e.g.
    // registered under a personal/test institution, then joined a class
    // elsewhere), which previously produced false 403s here.
    await this.assertStudentCanAccessAssignment(studentId, assignment);

    if (assignment.status !== 'active') {
      throw new BadRequestException(
        'This assignment is not open for submissions.',
      );
    }
    const now = new Date();
    if (
      assignment.late_submission_deadline &&
      now > new Date(assignment.late_submission_deadline)
    ) {
      throw new BadRequestException('The late submission deadline has passed.');
    }
    if (
      assignment.due_date &&
      now > new Date(assignment.due_date) &&
      !assignment.late_submission_deadline
    ) {
      throw new BadRequestException('The submission deadline has passed.');
    }

    const isLate = assignment.due_date
      ? now > new Date(assignment.due_date)
      : false;

    const existingSubmission = await this.db.maybeOne<any>(
      `select * from lms.assignment_submissions
        where student_id = $1::uuid and assignment_id = $2::uuid`,
      [studentId, assignmentId],
    );

    const maxAttempts = assignment.max_attempts ?? 3;
    let attemptNumber = 1;
    let submissionRecord: any = existingSubmission;

    if (!existingSubmission) {
      try {
        submissionRecord = await this.db.one<any>(
          `insert into lms.assignment_submissions
             (student_id, institution_id, assignment_id, current_attempt, is_late, status, submitted_at)
           values ($1::uuid,$2::uuid,$3::uuid,1,$4,'submitted',$5)
           returning *`,
          [studentId, assignment.institution_id, assignmentId, isLate, now.toISOString()],
        );
      } catch (err) {
        throw new BadRequestException((err as Error).message || 'Failed to create submission record');
      }
      attemptNumber = 1;
    } else {
      if (existingSubmission.current_attempt >= maxAttempts) {
        throw new BadRequestException(
          `Maximum attempts (${maxAttempts}) reached for this assignment.`,
        );
      }
      attemptNumber = existingSubmission.current_attempt + 1;
      try {
        submissionRecord = await this.db.one<any>(
          `update lms.assignment_submissions set
             current_attempt = $2, is_late = $3, status = 'submitted', submitted_at = $4,
             score = null, teacher_comment = null, graded_at = null, graded_by = null, updated_at = now()
           where id = $1::uuid returning *`,
          [existingSubmission.id, attemptNumber, isLate, now.toISOString()],
        );
      } catch (err) {
        throw new BadRequestException((err as Error).message || 'Failed to update submission record');
      }
    }

    // Background AI analysis (best-effort, mirrors Edumind runBackgroundSubmissionAnalysis)
    if (dto.textContent) {
      this.runBackgroundSubmissionAnalysis(
        submissionRecord.id,
        assignment,
        dto.textContent,
      ).catch((err) =>
        this.logger.warn(`Background submission analysis failed: ${(err as Error).message}`),
      );
    }

    try {
      await this.db.query(
        `insert into lms.submission_history (submission_id, attempt_number, text_content, is_late, submitted_at)
         values ($1::uuid,$2,$3,$4,$5)`,
        [submissionRecord.id, attemptNumber, dto.textContent ?? null, isLate, now.toISOString()],
      );
    } catch (err) {
      throw new BadRequestException((err as Error).message || 'Failed to record submission history');
    }

    const incomingFiles: any[] = [];
    if (dto.files && dto.files.length > 0) {
      incomingFiles.push(...dto.files);
    } else if (dto.fileUrl) {
      incomingFiles.push({
        url: dto.fileUrl,
        name: 'submission_file',
        size: 1024,
        type: 'application/octet-stream',
      });
    }

    if (incomingFiles.length > 3) {
      throw new BadRequestException('Maximum 3 files allowed per attempt.');
    }

    const oversized = incomingFiles.find(
      (file) => Number(file.size ?? 0) > MAX_SUBMISSION_FILE_SIZE,
    );
    if (oversized) {
      const sizeMb = (Number(oversized.size) / (1024 * 1024)).toFixed(1);
      throw new BadRequestException(
        `"${oversized.name}" is ${sizeMb} MB. The maximum allowed file size is 50 MB.`,
      );
    }

    // Also mirror text_content onto the submission row when provided
    // (Edumind stored it only in history; keeping the row populated makes
    // evaluateSubmissionWithAI usable. History remains the source of truth.)
    if (dto.textContent) {
      await this.db
        .query(
          `update lms.assignment_submissions set text_content = $2, updated_at = now() where id = $1::uuid`,
          [submissionRecord.id, dto.textContent],
        )
        .catch(() => undefined);
    }

    for (const file of incomingFiles) {
      const storagePath =
        file.storage_path ||
        file.storagePath ||
        `${assignment.institution_id}/${assignmentId}/${studentId}/attempt-${attemptNumber}/${file.name}`;
      try {
        await this.db.query(
          `insert into lms.assignment_submission_attachments
             (submission_id, attempt_number, file_url, storage_path, file_name, file_type, file_size, uploaded_at)
           values ($1::uuid,$2,$3,$4,$5,$6,$7,$8)`,
          [
            submissionRecord.id,
            attemptNumber,
            file.url,
            storagePath,
            file.name,
            file.type || 'application/octet-stream',
            file.size || 1024,
            now.toISOString(),
          ],
        );
      } catch (err) {
        const msg = (err as Error).message;
        if (msg?.includes('file_size_check')) {
          throw new BadRequestException(
            `"${file.name}" exceeds the 50 MB file size limit.`,
          );
        }
        throw new BadRequestException(msg || 'Failed to attach submission file');
      }
    }

    this.notifyTeacherSubmission(assignment, studentId).catch((err) => {
      this.logger.error('Failed to notify teacher about submission', err);
    });

    return submissionRecord;
  }

  async getMySubmission(user: AuthUser, assignmentId: string) {
    assertStudent(user);
    const data = await this.db.maybeOne<any>(
      `select * from lms.assignment_submissions
        where student_id = $1::uuid and assignment_id = $2::uuid`,
      [user.id, assignmentId],
    );
    if (!data) return null;

    const history = await this.loadSubmissionHistory([data.id]);
    const atts = await this.loadSubmissionAttachments([data.id]);
    data.submission_history = history.get(data.id) ?? [];
    data.assignment_submission_attachments = atts.get(data.id) ?? [];
    data.submission_history.sort((a: any, b: any) => a.attempt_number - b.attempt_number);

    return this.signSubmissionFiles(data, true);
  }

  async unsubmitAssignment(user: AuthUser, assignmentId: string) {
    assertStudent(user);
    const existing = await this.db.maybeOne<any>(
      `select id, status from lms.assignment_submissions
        where student_id = $1::uuid and assignment_id = $2::uuid`,
      [user.id, assignmentId],
    );
    if (!existing) throw new NotFoundException('Submission not found');
    if (existing.status === 'graded')
      throw new BadRequestException('Cannot unsubmit a graded assignment');

    await this.db.query(
      `delete from lms.assignment_submission_attachments where submission_id = $1::uuid`,
      [existing.id],
    );
    await this.db.query(
      `delete from lms.submission_history where submission_id = $1::uuid`,
      [existing.id],
    );
    await this.db.query(
      `delete from lms.assignment_submissions where id = $1::uuid`,
      [existing.id],
    );
    return { success: true };
  }

  private async runBackgroundSubmissionAnalysis(
    submissionId: string,
    assignment: any,
    textContent: string,
  ) {
    try {
      await this.ai.analyzeSubmissionText(
        assignment.title,
        assignment.instructions ?? assignment.description ?? '',
        assignment.questions ?? [],
        textContent,
      );
      if (assignment.assignment_type === 'theory') {
        try {
          await this.ai.evaluateSubmission(
            assignment.title,
            assignment.questions ?? [],
            textContent,
            assignment.total_marks ?? 100,
          );
        } catch (evalErr) {
          this.logger.error('Failed to run AI evaluation', evalErr);
        }
      }
    } catch (err) {
      this.logger.error('Failed background AI analysis', err);
    }
  }

  async evaluateSubmissionWithAI(user: AuthUser, submissionId: string) {
    assertTeacher(user);
    const teacherId = user.id;

    const sub = await this.db.maybeOne<any>(
      `select s.*, a.teacher_id as assignment_teacher_id, a.title as assignment_title, a.questions as assignment_questions, a.total_marks as assignment_total_marks
         from lms.assignment_submissions s
         join lms.assignments a on a.id = s.assignment_id
        where s.id = $1::uuid`,
      [submissionId],
    );
    if (!sub) throw new NotFoundException('Submission not found');
    if (sub.assignment_teacher_id !== teacherId) {
      throw new ForbiddenException('Access denied');
    }

    let textContent: string | null = sub.text_content;
    if (!textContent) {
      const hist = await this.db.maybeOne<any>(
        `select text_content from lms.submission_history
          where submission_id = $1::uuid and attempt_number = $2`,
        [submissionId, sub.current_attempt],
      );
      textContent = hist?.text_content ?? null;
    }

    if (!textContent) {
      throw new BadRequestException(
        'No written submission content to evaluate.',
      );
    }

    const evaluation = await this.ai.evaluateSubmission(
      sub.assignment_title,
      sub.assignment_questions ?? [],
      textContent,
      sub.assignment_total_marks ?? 100,
    );

    return evaluation;
  }

  async getHistory(assignmentId: string, user?: AuthUser) {
    const current = await this.db.maybeOne<any>(
      `select original_assignment_id, id, institution_id, teacher_id, subject_id, section
         from lms.assignments where id = $1::uuid`,
      [assignmentId],
    );
    if (!current) throw new NotFoundException('Assignment not found');

    if (user) {
      if (!isStudentUser(user)) {
        const institutionId = await this.resolveInstitutionForUser(user);
        if (institutionId && current.institution_id !== institutionId) {
          throw new ForbiddenException('Access denied: institution mismatch');
        }
      }
      await this.assertCanViewAssignment(user, current);
    }

    const originalId = current.original_assignment_id ?? current.id;

    const rows = await this.db
      .query<any>(
        `select id, title, version_number, status, created_at
           from lms.assignments
          where deleted_at is null and (id = $1::uuid or original_assignment_id = $1::uuid)
          order by version_number asc`,
        [originalId],
      )
      .then((r) => r.rows);
    return rows;
  }

  async getAnalytics(user: AuthUser, subjectId: string) {
    assertTeacher(user);
    const teacherId = user.id;
    await this.assertTeacherOwnsSubject(teacherId, subjectId);

    const studentCountRow = await this.db.one<{ count: number }>(
      `select count(*)::int as count from lms.student_enrollments where subject_id = $1::uuid`,
      [subjectId],
    );
    const studentCount = studentCountRow.count ?? 0;

    const assignments = await this.db
      .query<any>(
        `select id, title, total_marks, due_date from lms.assignments
          where subject_id = $1::uuid and deleted_at is null and status = 'active'`,
        [subjectId],
      )
      .then((r) => r.rows);

    const subs = assignments.length
      ? await this.db
          .query<any>(
            `select id, assignment_id, score, status, submitted_at from lms.assignment_submissions where assignment_id = any($1::uuid[])`,
            [assignments.map((a) => a.id)],
          )
          .then((r) => r.rows)
      : [];
    const subsByAssignment = new Map<string, any[]>();
    for (const s of subs) {
      const list = subsByAssignment.get(s.assignment_id) ?? [];
      list.push(s);
      subsByAssignment.set(s.assignment_id, list);
    }
    for (const a of assignments as any[]) {
      a.assignment_submissions = subsByAssignment.get(a.id) ?? [];
    }

    let totalSubmissions = 0;
    let totalGraded = 0;
    let highestMark = 0;
    let lowestMark = 100;
    let sumMarks = 0;
    let gradedCount = 0;
    let lateSubmissions = 0;

    const topicPerformanceMap: Record<
      string,
      { totalScore: number; count: number; name: string }
    > = {};

    assignments.forEach((a: any) => {
      const subList = a.assignment_submissions ?? [];
      totalSubmissions += subList.length;

      subList.forEach((s: any) => {
        if (s.status === 'graded') {
          totalGraded++;
          const score = Number(s.score ?? 0);
          sumMarks += score;
          gradedCount++;
          if (score > highestMark) highestMark = score;
          if (score < lowestMark) lowestMark = score;

          const key = a.title || 'General';
          if (!topicPerformanceMap[key]) {
            topicPerformanceMap[key] = { totalScore: 0, count: 0, name: key };
          }
          topicPerformanceMap[key].totalScore +=
            (score / (a.total_marks ?? 100)) * 100;
          topicPerformanceMap[key].count++;
        }

        if (
          s.submitted_at &&
          a.due_date &&
          new Date(s.submitted_at) > new Date(a.due_date)
        ) {
          lateSubmissions++;
        }
      });
    });

    const submissionRate =
      studentCount > 0 && assignments.length > 0
        ? Math.round(
            (totalSubmissions / (studentCount * assignments.length)) * 100,
          )
        : 0;

    const completionRate =
      totalSubmissions > 0
        ? Math.round((totalGraded / totalSubmissions) * 100)
        : 0;

    const averageMarks =
      gradedCount > 0 ? Math.round(sumMarks / gradedCount) : 0;

    const topicPerformance = Object.values(topicPerformanceMap).map((t) => ({
      topic: t.name,
      avgPercent: Math.round(t.totalScore / t.count),
    }));

    return {
      studentCount,
      assignmentCount: assignments.length,
      submissionRate,
      completionRate,
      averageMarks,
      highestMarks: gradedCount > 0 ? highestMark : 0,
      lowestMarks: gradedCount > 0 ? lowestMark : 0,
      lateSubmissions,
      topicPerformance,
    };
  }

  async uploadFile(
    file: AssignmentUploadFile,
    assignmentId: string,
    user: AuthUser,
    attemptNumber?: number,
  ) {
    assertStudent(user);
    const userId = user.id;
    const bucket = this.supabase.submissionsBucket();

    const assignment = await this.db.maybeOne<any>(
      `select a.*, s.code as subject_code, s.class_name as subject_class_name
         from lms.assignments a
         join lms.subjects s on s.id = a.subject_id
        where a.id = $1::uuid`,
      [assignmentId],
    );
    if (!assignment || assignment.deleted_at)
      throw new NotFoundException('Assignment not found');

    // Enrollment-based tenancy check (see submitAssignment).
    await this.assertStudentCanAccessAssignment(userId, assignment);

    const attempt = attemptNumber || 1;
    const safeFilename = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${assignment.institution_id}/${assignmentId}/${userId}/attempt-${attempt}/${Date.now()}-${safeFilename}`;

    const { error } = await this.supabase
      .getAdmin()
      .storage.from(bucket)
      .upload(storagePath, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      });

    if (error) throw new Error((error as any).message);

    let signedUrl: string | null = null;
    try {
      signedUrl = await this.supabase.createSignedDownload(
        bucket,
        storagePath,
        7 * 24 * 60 * 60,
      );
    } catch {
      const { data } = await this.supabase
        .getAdmin()
        .storage.from(bucket)
        .createSignedUrl(storagePath, 7 * 24 * 60 * 60);
      signedUrl = data?.signedUrl ?? null;
    }

    return {
      url: signedUrl ?? `${bucket}/${storagePath}`,
      storage_path: storagePath,
      path: storagePath,
      name: file.originalname,
      size: file.size,
      type: file.mimetype,
    };
  }

  async addAttachment(user: AuthUser, assignmentId: string, dto: CreateAssignmentAttachmentDto) {
    assertTeacher(user);
    const teacherId = user.id;

    const assignment = await this.db.maybeOne<any>(
      `select teacher_id, institution_id, subject_id, section, title, status
         from lms.assignments where id = $1::uuid`,
      [assignmentId],
    );
    if (!assignment) throw new NotFoundException('Assignment not found');
    if (assignment.teacher_id !== teacherId)
      throw new ForbiddenException('Access denied');

    const storagePath =
      dto.storage_path ||
      `${assignment.institution_id}/${assignmentId}/${dto.file_name}`;

    let data: any;
    try {
      data = await this.db.one<any>(
        `insert into lms.assignment_attachments
           (assignment_id, file_url, storage_path, file_name, file_type, file_size, uploaded_by)
         values ($1::uuid,$2,$3,$4,$5,$6,$7::uuid)
         returning *`,
        [
          assignmentId,
          dto.file_url,
          storagePath,
          dto.file_name,
          dto.file_type || 'application/octet-stream',
          dto.file_size ?? 0,
          teacherId,
        ],
      );
    } catch (err) {
      const msg = (err as Error).message;
      if (msg?.includes('file_size_check')) {
        throw new BadRequestException(
          `"${dto.file_name}" exceeds the 50 MB file size limit.`,
        );
      }
      throw new Error(msg);
    }

    if (dto.notify !== false && assignment.status === 'active') {
      await this.broadcastToStudents({
        institutionId: assignment.institution_id,
        subjectId: assignment.subject_id,
        section: assignment.section ?? '',
        type: 'assignment',
        title: 'New reference material added',
        body: `${dto.file_name} · ${assignment.title}`,
        referenceId: assignmentId,
        referenceType: 'assignment',
      });
    }

    return data;
  }

  async removeAttachment(user: AuthUser, assignmentId: string, attachmentId: string) {
    assertTeacher(user);
    const teacherId = user.id;

    const assignment = await this.db.maybeOne<any>(
      `select teacher_id from lms.assignments where id = $1::uuid`,
      [assignmentId],
    );
    if (!assignment) throw new NotFoundException('Assignment not found');
    if (assignment.teacher_id !== teacherId)
      throw new ForbiddenException('Access denied');

    const attachment = await this.db.maybeOne<any>(
      `select * from lms.assignment_attachments
        where id = $1::uuid and assignment_id = $2::uuid`,
      [attachmentId, assignmentId],
    );
    if (!attachment) throw new NotFoundException('Attachment not found');

    await this.db.query(
      `delete from lms.assignment_attachments where id = $1::uuid and assignment_id = $2::uuid`,
      [attachmentId, assignmentId],
    );

    // Best-effort storage cleanup (legacy tryDeleteStorageFile).
    try {
      if (attachment.storage_path) {
        await this.supabase.removeObject(
          this.supabase.assignmentsBucket(),
          attachment.storage_path,
        );
      }
    } catch {
      // ignore
    }

    return { success: true };
  }

  async removeAssignment(user: AuthUser, assignmentId: string) {
    assertTeacher(user);
    const teacherId = user.id;

    const assignment = await this.db.maybeOne<any>(
      `select * from lms.assignments where id = $1::uuid`,
      [assignmentId],
    );
    if (!assignment) throw new NotFoundException('Assignment not found');
    if (assignment.teacher_id !== teacherId)
      throw new ForbiddenException('Access denied');

    await this.db.query(
      `update lms.assignments set
         deleted_at = $2, deleted_by = $3::uuid, pre_delete_status = $4, purge_after = $5, updated_at = now()
       where id = $1::uuid`,
      [
        assignmentId,
        new Date().toISOString(),
        teacherId,
        assignment.status,
        new Date(Date.now() + 120 * 24 * 60 * 60 * 1000).toISOString(),
      ],
    );

    return { success: true, message: 'Assignment moved to trash (120-day purge)' };
  }

  async getAIInsights(user: AuthUser, subjectId: string) {
    assertTeacher(user);
    const teacherId = user.id;
    await this.assertTeacherOwnsSubject(teacherId, subjectId);

    const assignments = await this.db
      .query<any>(
        `select id, title from lms.assignments
          where subject_id = $1::uuid and deleted_at is null and status = 'active'`,
        [subjectId],
      )
      .then((r) => r.rows);

    const submissionsList: any[] = [];
    if (assignments.length) {
      const subs = await this.db
        .query<any>(
          `select s.assignment_id, s.score, s.teacher_comment, acc.full_name as student_name
             from lms.assignment_submissions s
             left join core.accounts acc on acc.id = s.student_id
            where s.assignment_id = any($1::uuid[]) and s.score is not null`,
          [assignments.map((a) => a.id)],
        )
        .then((r) => r.rows);
      const titleById = new Map(assignments.map((a) => [a.id, a.title]));
      for (const s of subs) {
        submissionsList.push({
          studentName: s.student_name ?? 'Student',
          score: Number(s.score),
          topicName: titleById.get(s.assignment_id) || 'General',
          evaluation: { comment: s.teacher_comment },
        });
      }
    }

    if (submissionsList.length === 0) {
      return {
        struggledTopics: ['Not enough submission data yet.'],
        missingConcepts: ['Not enough submission data yet.'],
        commonMistakes: ['Not enough submission data yet.'],
        recommendedRevisionTopics: [
          'Collect more student submissions to generate insights.',
        ],
      };
    }

    const averageScore =
      submissionsList.reduce((acc, curr) => acc + curr.score, 0) /
      submissionsList.length;

    const lowestScorers = [...submissionsList]
      .sort((a, b) => a.score - b.score)
      .slice(0, 3);
    const struggledTopicsSet = new Set(lowestScorers.map((s) => s.topicName));

    return {
      struggledTopics:
        struggledTopicsSet.size > 0
          ? Array.from(struggledTopicsSet)
          : ['General Concepts'],
      missingConcepts:
        averageScore < 75
          ? ['Foundational knowledge requiring reinforcement.']
          : ['No major missing concepts identified.'],
      commonMistakes: [
        'Syntax errors',
        'Incomplete requirements',
        'Incorrect formatting',
      ],
      recommendedRevisionTopics:
        struggledTopicsSet.size > 0
          ? Array.from(struggledTopicsSet)
          : ['Review previous assignments'],
    };
  }

  private async notifyTeacherSubmission(assignment: any, studentId: string) {
    const student = await this.db.maybeOne<any>(
      `select full_name from core.accounts where id = $1::uuid limit 1`,
      [studentId],
    );
    const studentName = student?.full_name || 'A student';

    await this.notifyDirect({
      institutionId: assignment.institution_id,
      recipientId: assignment.teacher_id,
      type: 'submission_pending',
      title: `${studentName} submitted their assignment`,
      body: `"${assignment.title || 'Untitled'}" is ready for review`,
      referenceId: assignment.id,
      referenceType: 'assignment',
    });
  }
}
