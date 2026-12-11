import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import {
  assertStudent,
  assertTeacher,
  institutionIdOf,
  isInstitutionAdminUser,
} from '../../../common/utils/legacy-role';
import { NotificationsService } from '../../notifications/notifications.service';
import { CreateExamDto } from './dto/exam.dto';

@Injectable()
export class ExamService {
  private readonly logger = new Logger(ExamService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly notifications: NotificationsService,
  ) {}

  private async broadcastToStudents(input: {
    institutionId?: string | null;
    subjectId: string;
    type: string;
    title: string;
    body?: string | null;
    referenceId?: string | null;
    referenceType?: string | null;
  }) {
    try {
      if (!input.institutionId || !input.subjectId) return;
      const rows = await this.db
        .query<{ student_account_id: string }>(
          `select distinct student_account_id
             from lms.student_enrollments
            where subject_id = $1::uuid and institution_id = $2::uuid`,
          [input.subjectId, input.institutionId],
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
            data: { subjectId: input.subjectId },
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
      this.logger.warn(`broadcastToStudents failed: ${(err as Error).message}`);
    }
  }

  async create(user: AuthUser, dto: CreateExamDto) {
    assertTeacher(user);
    const teacherId = user.id;
    const institutionId = institutionIdOf(user);

    let data: any;
    try {
      data = await this.db.one<any>(
        `insert into lms.exams
           (teacher_id, institution_id, subject_id, title, questions, duration_minutes, scheduled_at, status)
         values ($1::uuid,$2::uuid,$3::uuid,$4,$5::jsonb,$6,$7,'scheduled')
         returning *`,
        [
          teacherId,
          institutionId,
          dto.subjectId,
          dto.title,
          JSON.stringify(dto.questions ?? []),
          dto.durationMinutes,
          dto.scheduledAt ?? null,
        ],
      );
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }

    await this.broadcastToStudents({
      institutionId,
      subjectId: dto.subjectId,
      type: 'exam',
      title: `Exam Scheduled: ${dto.title}`,
      body: dto.scheduledAt
        ? `Scheduled for ${new Date(dto.scheduledAt).toLocaleString()}`
        : undefined,
      referenceId: data.id,
      referenceType: 'exam',
    });

    return data;
  }

  async updateStatus(
    user: AuthUser,
    examId: string,
    status: 'scheduled' | 'live' | 'closed',
  ) {
    assertTeacher(user);
    const teacherId = user.id;

    const data = await this.db.maybeOne<any>(
      `update lms.exams set status = $1
        where id = $2::uuid and teacher_id = $3::uuid
        returning *`,
      [status, examId, teacherId],
    );
    if (!data) throw new NotFoundException('Exam not found or access denied');

    if (status === 'live') {
      await this.broadcastToStudents({
        institutionId: data.institution_id,
        subjectId: data.subject_id,
        type: 'exam',
        title: `Exam is LIVE: ${data.title}`,
        body: `You have ${data.duration_minutes} minutes. Good luck!`,
        referenceId: data.id,
        referenceType: 'exam',
      });
    }

    return data;
  }

  async startExam(user: AuthUser, examId: string) {
    assertStudent(user);
    const studentId = user.id;
    const institutionId = user.institutionId ?? null;

    const exam = await this.db.maybeOne<any>(
      `select * from lms.exams where id = $1::uuid and status = 'live'`,
      [examId],
    );
    if (!exam) throw new NotFoundException('Exam is not live');

    if (institutionId && institutionId !== exam.institution_id) {
      throw new ForbiddenException('Access denied: institution mismatch');
    }

    // Enrolled in the exam's subject (Edumind did not check; Selaura tenant
    // scoping requires it). Skipped only when no enrollment rows exist
    // for the student at all in this institution would still fail closed.
    const enrollment = await this.db.maybeOne<any>(
      `select id from lms.student_enrollments
        where student_account_id = $1::uuid and subject_id = $2::uuid and institution_id = $3::uuid`,
      [studentId, exam.subject_id, exam.institution_id],
    );
    if (!enrollment) {
      throw new ForbiddenException('You are not enrolled in this subject');
    }

    let data: any;
    try {
      data = await this.db.one<any>(
        `insert into lms.exam_submissions
           (student_id, institution_id, exam_id, started_at, status, tab_switch_log)
         values ($1::uuid,$2::uuid,$3::uuid, now(), 'in_progress', '[]'::jsonb)
         returning *`,
        [studentId, exam.institution_id, examId],
      );
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }

    return {
      submissionId: data.id,
      durationMinutes: exam.duration_minutes,
      questions: exam.questions,
    };
  }

  /** Called each time student blurs/focuses/hides window */
  async logIntegrityEvent(
    submissionId: string,
    event: 'blur' | 'focus' | 'visibility_hidden',
  ) {
    const submission = await this.db.maybeOne<any>(
      `select tab_switch_log from lms.exam_submissions where id = $1::uuid`,
      [submissionId],
    );
    if (!submission) throw new NotFoundException('Submission not found');

    const log = [
      ...(submission.tab_switch_log ?? []),
      { timestamp: new Date().toISOString(), event },
    ];

    await this.db.query(
      `update lms.exam_submissions set tab_switch_log = $1::jsonb where id = $2::uuid`,
      [JSON.stringify(log), submissionId],
    );

    return { logged: true, entry: log[log.length - 1] };
  }

  async submitExam(
    user: AuthUser,
    submissionId: string,
    answers: any[],
    autoSubmitted = false,
  ) {
    assertStudent(user);
    const studentId = user.id;
    let data: any;
    try {
      data = await this.db.one<any>(
        `update lms.exam_submissions set
           answers = $1::jsonb, submitted_at = now(), auto_submitted = $2, status = 'submitted'
         where id = $3::uuid and student_id = $4::uuid and status = 'in_progress'
         returning *`,
        [JSON.stringify(answers ?? []), autoSubmitted, submissionId, studentId],
      );
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }
    return data;
  }

  async getSubmissionsForExam(user: AuthUser, examId: string) {
    assertTeacher(user);
    const exam = await this.db.maybeOne<any>(
      `select id, teacher_id, institution_id from lms.exams where id = $1::uuid`,
      [examId],
    );
    if (!exam) throw new NotFoundException('Exam not found');
    if (!isInstitutionAdminUser(user) && exam.teacher_id !== user.id) {
      throw new ForbiddenException('Access denied');
    }
    const institutionId = user.institutionId ?? null;
    if (institutionId && exam.institution_id !== institutionId) {
      throw new ForbiddenException('Access denied: institution mismatch');
    }

    const rows = await this.db
      .query<any>(
        `select s.*,
                jsonb_build_object('full_name', u.full_name, 'email', u.email) as users
           from lms.exam_submissions s
           left join core.accounts u on u.id = s.student_id
          where s.exam_id = $1::uuid
          order by s.started_at desc`,
        [examId],
      )
      .then((r) => r.rows);
    return rows;
  }
}
