import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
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
import { AiService } from '../ai/ai.service';

/** How long a computed analytics payload is reused. */
const ANALYTICS_CACHE_TTL_MS = 5_000;

@Injectable()
export class AssessmentService {
  private readonly logger = new Logger(AssessmentService.name);

  /** Memoised analytics payloads; see getAnalytics. */
  private readonly analyticsCache = new Map<
    string,
    { at: number; value: any }
  >();

  constructor(
    private readonly db: DatabaseService,
    private readonly ai: AiService,
    private readonly notifications: NotificationsService,
  ) {}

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
      this.logger.warn(`broadcastToStudents failed: ${(err as Error).message}`);
    }
  }

  private async enrolledSubjectIds(studentId: string): Promise<string[]> {
    const rows = await this.db
      .query<{ subject_id: string }>(
        `select subject_id from lms.student_enrollments where student_account_id = $1::uuid`,
        [studentId],
      )
      .then((r) => r.rows);
    return rows.map((e) => e.subject_id);
  }

  private async assertOwnedAssessment(teacherId: string, assessmentId: string) {
    const row = await this.db.maybeOne<any>(
      `select * from lms.assessments where id = $1::uuid and teacher_id = $2::uuid`,
      [assessmentId, teacherId],
    );
    if (!row) throw new ForbiddenException('Assessment not found or access denied');
    return row;
  }

  // ─── LEGACY: kept for backward compatibility ────────────────────────────

  /** @deprecated Use createTopicAssessment for new flow */
  async generateDraft(
    user: AuthUser,
    subjectId: string,
    subjectName: string,
    unitId: string,
    topicName: string,
    count = 7,
  ) {
    assertTeacher(user);
    const teacherId = user.id;
    const institutionId = institutionIdOf(user);
    const flashcards = await this.ai.generateFlashcards(
      topicName,
      subjectName,
      count,
    );

    const data = await this.db.one<any>(
      `insert into lms.assessments
         (teacher_id, institution_id, subject_id, unit_id, topic_name, flashcards, status)
       values ($1::uuid,$2::uuid,$3::uuid,$4,$5,$6::jsonb,'draft')
       returning *`,
      [
        teacherId,
        institutionId,
        subjectId,
        unitId,
        topicName,
        JSON.stringify(flashcards),
      ],
    );
    return data;
  }

  /** @deprecated */
  async updateFlashcards(
    user: AuthUser,
    assessmentId: string,
    flashcards: any[],
  ) {
    assertTeacher(user);
    const teacherId = user.id;
    const edited = flashcards.map((f) => ({ ...f, teacher_edited: true }));

    const data = await this.db.maybeOne<any>(
      `update lms.assessments set flashcards = $1::jsonb
        where id = $2::uuid and teacher_id = $3::uuid and status = 'draft'
        returning *`,
      [JSON.stringify(edited), assessmentId, teacherId],
    );
    if (!data)
      throw new ForbiddenException(
        'Cannot edit — not owner or already published',
      );
    return data;
  }

  // ─── NEW: Topic-based Assessment Creation Flow ──────────────────────────

  async createTopicAssessment(
    user: AuthUser,
    subjectId: string,
    subjectName: string,
    unitId: string,
    unitName: string,
    topicName: string,
    count = 10,
    difficulty: 'easy' | 'medium' | 'hard' | 'mixed' = 'mixed',
    assessmentName?: string,
    durationMinutes = 30,
  ) {
    assertTeacher(user);
    const teacherId = user.id;
    const institutionId = institutionIdOf(user);
    let questions: any[];
    let flashcards: any[];
    let summary: any;
    try {
      [questions, flashcards, summary] = await Promise.all([
        this.ai.generateAssessmentQuestions(
          topicName,
          subjectName,
          count,
          difficulty,
        ),
        this.ai.generateFlashcards(topicName, subjectName, count),
        this.ai.generateTopicOverview(topicName, subjectName),
      ]);
    } catch (err) {
      this.logger.error(
        `AI assessment generation failed: ${(err as Error).message}`,
        (err as Error).stack,
      );
      throw err;
    }

    if (!Array.isArray(questions) || questions.length === 0) {
      throw new InternalServerErrorException('AI returned no questions');
    }

    const name = assessmentName || `${topicName} Assessment`;

    let data: any;
    try {
      data = await this.db.one<any>(
        `insert into lms.assessments
           (teacher_id, institution_id, subject_id, unit_id, topic_name, flashcards, study_flashcards, summary, status)
         values ($1::uuid,$2::uuid,$3::uuid,$4,$5,$6::jsonb,$7::jsonb,$8::jsonb,'draft')
         returning *`,
        [
          teacherId,
          institutionId,
          subjectId,
          unitId,
          topicName,
          JSON.stringify(questions),
          JSON.stringify(flashcards),
          JSON.stringify(summary),
        ],
      );
    } catch (err: any) {
      this.logger.error(
        `Assessment insert failed: ${err?.message}`,
        JSON.stringify({ teacherId, subjectId, unitId, topicName }),
      );
      if (err?.code === '23503') {
        throw new InternalServerErrorException(
          'Invalid subject or institution reference',
        );
      }
      if (err?.code === '23502') {
        throw new InternalServerErrorException('Missing required field');
      }
      throw new InternalServerErrorException('Failed to create assessment');
    }

    return {
      ...data,
      assessment_name: name,
      unit_name: unitName,
      duration_minutes: durationMinutes,
      difficulty,
    };
  }

  async approveQuestion(user: AuthUser, assessmentId: string, questionId: string) {
    assertTeacher(user);
    return this._updateQuestionStatus(user.id, assessmentId, questionId, 'approved');
  }

  async rejectQuestion(user: AuthUser, assessmentId: string, questionId: string) {
    assertTeacher(user);
    return this._updateQuestionStatus(user.id, assessmentId, questionId, 'rejected');
  }

  private async _updateQuestionStatus(
    teacherId: string,
    assessmentId: string,
    questionId: string,
    status: 'approved' | 'rejected',
  ) {
    const assessment = await this.db.maybeOne<any>(
      `select flashcards, teacher_id from lms.assessments
        where id = $1::uuid and teacher_id = $2::uuid`,
      [assessmentId, teacherId],
    );
    if (!assessment)
      throw new ForbiddenException('Assessment not found or access denied');

    const updated = ((assessment.flashcards ?? []) as any[]).map((q) =>
      q.id === questionId ? { ...q, status } : q,
    );

    const data = await this.db.one<any>(
      `update lms.assessments set flashcards = $1::jsonb where id = $2::uuid returning *`,
      [JSON.stringify(updated), assessmentId],
    );
    return data;
  }

  async editQuestion(
    user: AuthUser,
    assessmentId: string,
    questionId: string,
    updates: {
      question: string;
      options: string[];
      answer: string;
      explanation?: string;
    },
  ) {
    assertTeacher(user);
    const teacherId = user.id;
    const assessment = await this.db.maybeOne<any>(
      `select flashcards, teacher_id from lms.assessments
        where id = $1::uuid and teacher_id = $2::uuid`,
      [assessmentId, teacherId],
    );
    if (!assessment) throw new ForbiddenException('Access denied');

    const updated = ((assessment.flashcards ?? []) as any[]).map((q) =>
      q.id === questionId
        ? { ...q, ...updates, teacher_edited: true, status: 'approved' }
        : q,
    );

    const data = await this.db.one<any>(
      `update lms.assessments set flashcards = $1::jsonb where id = $2::uuid returning *`,
      [JSON.stringify(updated), assessmentId],
    );
    return data;
  }

  async regenQuestion(user: AuthUser, assessmentId: string, questionId: string) {
    assertTeacher(user);
    const teacherId = user.id;
    const assessment = await this.db.maybeOne<any>(
      `select a.flashcards, a.topic_name, s.name as subject_name
         from lms.assessments a
         left join lms.subjects s on s.id = a.subject_id
        where a.id = $1::uuid and a.teacher_id = $2::uuid`,
      [assessmentId, teacherId],
    );
    if (!assessment) throw new ForbiddenException('Access denied');

    const subjectName = assessment.subject_name ?? 'the subject';
    const newQuestions = await this.ai.generateAssessmentQuestions(
      assessment.topic_name,
      subjectName,
      1,
      'mixed',
    );

    if (!newQuestions || newQuestions.length === 0) {
      throw new InternalServerErrorException('Failed to regenerate question');
    }

    const newQ: any = newQuestions[0];
    newQ.id = questionId;
    newQ.status = 'approved';

    const updated = ((assessment.flashcards ?? []) as any[]).map((q) =>
      q.id === questionId ? newQ : q,
    );

    const data = await this.db.one<any>(
      `update lms.assessments set flashcards = $1::jsonb where id = $2::uuid returning *`,
      [JSON.stringify(updated), assessmentId],
    );
    return data;
  }

  async approveAllQuestions(user: AuthUser, assessmentId: string) {
    assertTeacher(user);
    const teacherId = user.id;
    const assessment = await this.db.maybeOne<any>(
      `select flashcards, teacher_id from lms.assessments
        where id = $1::uuid and teacher_id = $2::uuid`,
      [assessmentId, teacherId],
    );
    if (!assessment) throw new ForbiddenException('Access denied');

    const updated = ((assessment.flashcards ?? []) as any[]).map((q) =>
      q.status === 'rejected' ? q : { ...q, status: 'approved' },
    );

    const data = await this.db.one<any>(
      `update lms.assessments set flashcards = $1::jsonb where id = $2::uuid returning *`,
      [JSON.stringify(updated), assessmentId],
    );
    return data;
  }

  async publishAssessment(
    user: AuthUser,
    assessmentId: string,
    scheduledAt?: string,
    section = 'all',
  ) {
    assertTeacher(user);
    const teacherId = user.id;

    const assessment = await this.assertOwnedAssessment(teacherId, assessmentId);

    const approvedCount = ((assessment.flashcards ?? []) as any[]).filter(
      (q) => q.status === 'approved',
    ).length;

    if (approvedCount === 0) {
      throw new ForbiddenException(
        'At least one question must be approved before publishing',
      );
    }

    let status = 'published';
    let scheduledValue: string | null = null;
    if (scheduledAt) {
      const scheduledDate = new Date(scheduledAt);
      if (scheduledDate > new Date()) {
        status = 'scheduled';
        scheduledValue = scheduledAt;
      }
    }

    const data = await this.db.one<any>(
      `update lms.assessments set status = $1, scheduled_at = $2
        where id = $3::uuid returning *`,
      [status, scheduledValue, assessmentId],
    );

    if (status === 'published') {
      await this.broadcastToStudents({
        institutionId: assessment.institution_id,
        subjectId: assessment.subject_id,
        section: section === 'all' ? '' : section,
        type: 'assessment',
        title: `New Assessment: ${assessment.topic_name}`,
        body: `${approvedCount} questions ready — Take it now!`,
        referenceId: assessment.id,
        referenceType: 'assessment',
      });
    }

    return { ...data, approvedCount, scheduledAt };
  }

  /** Step 3 (legacy): Teacher publishes */
  async publish(user: AuthUser, assessmentId: string, section: string) {
    return this.publishAssessment(user, assessmentId, undefined, section);
  }

  async rescheduleAssessment(user: AuthUser, assessmentId: string, scheduledAt: string) {
    assertTeacher(user);
    const teacherId = user.id;

    const assessment = await this.db.maybeOne<any>(
      `select status from lms.assessments
        where id = $1::uuid and teacher_id = $2::uuid`,
      [assessmentId, teacherId],
    );
    if (!assessment) throw new ForbiddenException('Access denied');
    if (!['scheduled', 'published'].includes(assessment.status)) {
      throw new ForbiddenException(
        'Only scheduled or published assessments can be rescheduled',
      );
    }

    const scheduledDate = new Date(scheduledAt);
    const status =
      scheduledDate > new Date() ? 'scheduled' : assessment.status;

    const data = await this.db.one<any>(
      `update lms.assessments set scheduled_at = $1, status = $2
        where id = $3::uuid returning *`,
      [scheduledAt, status, assessmentId],
    );
    return data;
  }

  async unpublishAssessment(user: AuthUser, assessmentId: string) {
    assertTeacher(user);
    const teacherId = user.id;
    const data = await this.db.maybeOne<any>(
      `update lms.assessments set status = 'draft', scheduled_at = null
        where id = $1::uuid and teacher_id = $2::uuid and status = any($3::text[])
        returning *`,
      [assessmentId, teacherId, ['scheduled', 'published']],
    );
    if (!data)
      throw new ForbiddenException(
        'Cannot unpublish — not owner or not in scheduled/published status',
      );
    return data;
  }

  /** Check if the auto-publish cron job is running. Target DB has no
   *  cron_heartbeat table (verified); return the legacy stub shape. */
  async getCronStatus() {
    try {
      const row = await this.db.maybeOne<any>(
        `select * from cron_heartbeat where job_name = $1 limit 1`,
        ['publish-scheduled-assessments'],
      );
      if (row) return row;
    } catch {
      // fall through to stub
    }
    return {
      job_name: 'publish-scheduled-assessments',
      last_run_at: null,
      rows_processed: 0,
    };
  }

  async getTeacherAssessments(user: AuthUser) {
    assertTeacher(user);
    const rows = await this.db
      .query<any>(
        `select id, topic_name, status, created_at, subject_id, scheduled_at, flashcards, study_flashcards, summary
           from lms.assessments
          where teacher_id = $1::uuid
          order by created_at desc`,
        [user.id],
      )
      .then((r) => r.rows);

    return (rows ?? []).map((a) => ({
      ...a,
      totalQuestions: ((a.flashcards ?? []) as any[]).length,
      approvedQuestions: ((a.flashcards ?? []) as any[]).filter(
        (q: any) => q.status === 'approved',
      ).length,
      draftQuestions: ((a.flashcards ?? []) as any[]).filter(
        (q: any) => !q.status || q.status === 'draft',
      ).length,
    }));
  }

  async getSubjectAssessments(user: AuthUser, subjectId: string) {
    if (isTeacherUserForAssessments(user)) {
      // Teacher must teach the subject (or be its primary teacher).
      const teaches = await this.db.maybeOne<any>(
        `select subject_id from lms.teacher_subjects
          where teacher_account_id = $1::uuid and subject_id = $2::uuid limit 1`,
        [user.id, subjectId],
      );
      if (!teaches) {
        const subject = await this.db.maybeOne<any>(
          `select primary_teacher_account_id from lms.subjects where id = $1::uuid`,
          [subjectId],
        );
        if (subject?.primary_teacher_account_id !== user.id && !isInstitutionAdminUser(user)) {
          throw new ForbiddenException('Access denied');
        }
      }
    } else if (!isInstitutionAdminUser(user)) {
      throw new ForbiddenException('Access denied');
    }
    const rows = await this.db
      .query<any>(
        `select id, topic_name, status, created_at, subject_id, scheduled_at, flashcards, study_flashcards, summary
           from lms.assessments
          where subject_id = $1::uuid
          order by created_at desc`,
        [subjectId],
      )
      .then((r) => r.rows);

    return (rows ?? []).map((a) => ({
      ...a,
      totalQuestions: ((a.flashcards ?? []) as any[]).length,
      approvedQuestions: ((a.flashcards ?? []) as any[]).filter(
        (q: any) => q.status === 'approved',
      ).length,
      draftQuestions: ((a.flashcards ?? []) as any[]).filter(
        (q: any) => !q.status || q.status === 'draft',
      ).length,
    }));
  }

  async deleteAssessment(user: AuthUser, assessmentId: string) {
    assertTeacher(user);
    await this.db.query(
      `delete from lms.assessments where id = $1::uuid and teacher_id = $2::uuid`,
      [assessmentId, user.id],
    );
    return { success: true };
  }

  async duplicateAssessment(user: AuthUser, assessmentId: string) {
    assertTeacher(user);
    const original = await this.db.maybeOne<any>(
      `select * from lms.assessments
        where id = $1::uuid and teacher_id = $2::uuid`,
      [assessmentId, user.id],
    );
    if (!original) throw new NotFoundException('Assessment not found');

    // Target lms.assessments columns only (legacy allowedFields filtered
    // to those present in the Selaura schema).
    let data: any;
    try {
      data = await this.db.one<any>(
        `insert into lms.assessments
           (teacher_id, institution_id, subject_id, unit_id, topic_name, flashcards, study_flashcards, summary, status)
         values ($1::uuid,$2::uuid,$3::uuid,$4,$5,$6::jsonb,$7::jsonb,$8::jsonb,'draft')
         returning *`,
        [
          original.teacher_id,
          original.institution_id,
          original.subject_id,
          original.unit_id,
          original.topic_name,
          JSON.stringify(original.flashcards ?? []),
          JSON.stringify(original.study_flashcards ?? []),
          JSON.stringify(original.summary ?? null),
        ],
      );
    } catch (err) {
      throw new BadRequestException((err as Error).message);
    }

    return { ...data, duplicated_from: assessmentId };
  }

  async updateAssessment(user: AuthUser, assessmentId: string, updates: any) {
    assertTeacher(user);
    const teacherId = user.id;
    // Target schema only has topic_name/status (no duration column);
    // durationMinutes is accepted by the DTO but has nowhere to persist.
    const sets: string[] = [];
    const params: unknown[] = [];
    if (updates.topicName !== undefined) {
      params.push(updates.topicName);
      sets.push(`topic_name = $${params.length}`);
    }
    if (updates.status !== undefined) {
      params.push(updates.status);
      sets.push(`status = $${params.length}`);
    }
    // Tolerate already-snake_case keys as well.
    if ((updates as any).topic_name !== undefined && updates.topicName === undefined) {
      params.push((updates as any).topic_name);
      sets.push(`topic_name = $${params.length}`);
    }
    if (!sets.length) {
      const existing = await this.db.maybeOne<any>(
        `select * from lms.assessments where id = $1::uuid and teacher_id = $2::uuid`,
        [assessmentId, teacherId],
      );
      if (!existing) throw new NotFoundException('Assessment not found');
      return existing;
    }
    params.push(assessmentId, teacherId);
    const data = await this.db.maybeOne<any>(
      `update lms.assessments set ${sets.join(', ')}
        where id = $${params.length - 1}::uuid and teacher_id = $${params.length}::uuid
        returning *`,
      params,
    );
    if (!data) throw new NotFoundException('Assessment not found');
    return data;
  }

  async updateSummary(user: AuthUser, assessmentId: string, summary: any) {
    assertTeacher(user);
    const data = await this.db.maybeOne<any>(
      `update lms.assessments set summary = $1::jsonb
        where id = $2::uuid and teacher_id = $3::uuid returning *`,
      [JSON.stringify(summary), assessmentId, user.id],
    );
    if (!data) throw new ForbiddenException('Cannot edit summary — not owner');
    return data;
  }

  async updateStudyFlashcards(user: AuthUser, assessmentId: string, studyFlashcards: any[]) {
    assertTeacher(user);
    const list = Array.isArray(studyFlashcards) ? studyFlashcards : ((studyFlashcards as any)?.flashcards ?? []);
    const edited = list.map((f: any) => ({ ...f, teacher_edited: true }));
    const data = await this.db.maybeOne<any>(
      `update lms.assessments set study_flashcards = $1::jsonb
        where id = $2::uuid and teacher_id = $3::uuid returning *`,
      [JSON.stringify(edited), assessmentId, user.id],
    );
    if (!data)
      throw new ForbiddenException('Cannot edit flashcards — not owner');
    return data;
  }

  async getAssessmentDetail(user: AuthUser, assessmentId: string) {
    assertTeacher(user);
    const data = await this.db.maybeOne<any>(
      `select a.*,
              jsonb_build_object('name', s.name, 'code', s.code) as subjects
         from lms.assessments a
         left join lms.subjects s on s.id = a.subject_id
        where a.id = $1::uuid and a.teacher_id = $2::uuid`,
      [assessmentId, user.id],
    );
    if (!data) throw new NotFoundException('Assessment not found');
    return data;
  }

  async getStudentAssessments(user: AuthUser) {
    assertStudent(user);
    const studentId = user.id;
    const subjectIds = await this.enrolledSubjectIds(studentId);
    if (!subjectIds.length) return [];

    const rows = await this.db
      .query<any>(
        `select id, topic_name, flashcards, status, created_at, subject_id, scheduled_at
           from lms.assessments
          where status = 'published' and subject_id = any($1::uuid[])`,
        [subjectIds],
      )
      .then((r) => r.rows);

    const responses = await this.db
      .query<{ assessment_id: string }>(
        `select assessment_id from lms.assessment_responses where student_id = $1::uuid`,
        [studentId],
      )
      .then((r) => r.rows);

    const takenIds = new Set(responses.map((r: any) => r.assessment_id));

    const progressRows = await this.db
      .query<any>(
        `select assessment_id, completion_count, best_score from lms.module_progress where student_id = $1::uuid`,
        [studentId],
      )
      .then((r) => r.rows)
      .catch(() => [] as any[]);

    const progressByAssessment = new Map(
      (progressRows ?? []).map((p: any) => [
        p.assessment_id,
        { completed: p.completion_count > 0, best_score: p.best_score },
      ]),
    );

    return (rows ?? []).map((a: any) => ({
      ...a,
      flashcards: ((a.flashcards ?? []) as any[]).filter(
        (q: any) => q.status === 'approved' || !q.status,
      ),
      taken: takenIds.has(a.id),
      completed: progressByAssessment.get(a.id)?.completed ?? false,
      best_score: progressByAssessment.get(a.id)?.best_score ?? null,
    }));
  }

  async getStudentAssessment(user: AuthUser, assessmentId: string) {
    assertStudent(user);
    const studentId = user.id;
    const subjectIds = await this.enrolledSubjectIds(studentId);

    const data = await this.db.maybeOne<any>(
      `select a.id, a.topic_name, a.flashcards, a.study_flashcards, a.summary, a.status, a.created_at, a.subject_id, a.scheduled_at,
              jsonb_build_object('name', s.name) as subjects
         from lms.assessments a
         left join lms.subjects s on s.id = a.subject_id
        where a.id = $1::uuid and a.status = 'published' and a.subject_id = any($2::uuid[])`,
      [assessmentId, subjectIds],
    );
    if (!data) throw new NotFoundException('Assessment not found');

    const response = await this.db.maybeOne<any>(
      `select id, score, answers from lms.assessment_responses
        where assessment_id = $1::uuid and student_id = $2::uuid`,
      [assessmentId, studentId],
    );

    const flashcards = ((data.flashcards ?? []) as any[]).filter(
      (q: any) => q.status === 'approved' || !q.status,
    );

    let results: any;
    if (response) {
      results = {
        score: response.score || 0,
        total: flashcards.length,
        percentage:
          flashcards.length > 0
            ? Math.round(((response.score || 0) / flashcards.length) * 100)
            : 0,
        answers: response.answers || [],
      };
    }

    const progress = await this.db.maybeOne<any>(
      `select first_completed_at, completion_count, best_score, xp_awarded, summary_read_xp_awarded, flashcards_xp_awarded
         from lms.module_progress
        where assessment_id = $1::uuid and student_id = $2::uuid`,
      [assessmentId, studentId],
    ).catch(() => null);

    return {
      ...data,
      flashcards,
      study_flashcards: data.study_flashcards ?? [],
      summary: data.summary ?? null,
      taken: !!response,
      results,
      progress: progress
        ? {
            completed: progress.completion_count > 0,
            revision_mode: progress.completion_count > 0,
            completion_count: progress.completion_count,
            best_score: progress.best_score,
            first_completed_at: progress.first_completed_at,
            rewards_awarded: !!progress.xp_awarded,
            summary_read: !!progress.summary_read_xp_awarded,
            flashcards_completed: !!progress.flashcards_xp_awarded,
          }
        : {
            completed: false,
            revision_mode: false,
            completion_count: 0,
            best_score: null,
            first_completed_at: null,
            rewards_awarded: false,
            summary_read: false,
            flashcards_completed: false,
          },
    };
  }

  async getTopicOverview(user: AuthUser, assessmentId: string) {
    assertStudent(user);
    const studentId = user.id;
    const subjectIds = await this.enrolledSubjectIds(studentId);

    const assessment = await this.db.maybeOne<any>(
      `select a.topic_name, a.summary,
              jsonb_build_object('name', s.name) as subjects
         from lms.assessments a
         left join lms.subjects s on s.id = a.subject_id
        where a.id = $1::uuid and a.status = 'published' and a.subject_id = any($2::uuid[])`,
      [assessmentId, subjectIds],
    );
    if (!assessment) throw new NotFoundException('Assessment not found');

    if (assessment.summary) return assessment.summary;

    return {
      overview: `A quick overview for "${assessment.topic_name}" will appear here once the teacher publishes the study summary.`,
      keyConcepts: [],
      importantPoints: [],
      quickSummary: '',
    };
  }

  async answerDoubt(user: AuthUser, assessmentId: string, question: string) {
    assertStudent(user);
    const studentId = user.id;
    const subjectIds = await this.enrolledSubjectIds(studentId);

    const assessment = await this.db.maybeOne<any>(
      `select a.topic_name,
              jsonb_build_object('name', s.name) as subjects
         from lms.assessments a
         left join lms.subjects s on s.id = a.subject_id
        where a.id = $1::uuid and a.status = 'published' and a.subject_id = any($2::uuid[])`,
      [assessmentId, subjectIds],
    );
    if (!assessment) throw new NotFoundException('Assessment not found');

    const subjectName = (assessment.subjects as any)?.name ?? 'the subject';

    return this.ai.answerTopicDoubt(
      question,
      assessment.topic_name,
      subjectName,
    );
  }

  /**
   * Student submits answers — auto-scored.
   * Progression: Edumind delegated to ProgressionService (not ported in
   * this cluster). We upsert lms.module_progress directly (completion_count,
   * best_score, first_completed_at) best-effort; XP/streak side-effects are
   * a documented gap.
   */
  async submitResponse(
    user: AuthUser,
    assessmentId: string,
    answers: Array<{ flashcard_id: string; student_answer: string }>,
    tzOffsetMin = 0,
  ) {
    assertStudent(user);
    const studentId = user.id;
    const institutionId = user.institutionId ?? null;

    const assessment = await this.db.maybeOne<any>(
      `select a.flashcards, a.topic_name, a.institution_id,
              jsonb_build_object('name', s.name) as subjects
         from lms.assessments a
         left join lms.subjects s on s.id = a.subject_id
        where a.id = $1::uuid and a.status = 'published'`,
      [assessmentId],
    );
    if (!assessment)
      throw new NotFoundException('Assessment not found or not published');

    const approvedQuestions = ((assessment.flashcards ?? []) as any[]).filter(
      (q: any) => q.status === 'approved' || !q.status,
    );

    const scored = answers.map((a) => {
      const card = approvedQuestions.find((f: any) => f.id === a.flashcard_id);
      const is_correct = card
        ? String(a.student_answer ?? '').trim().toLowerCase() ===
          String(card.answer ?? '').trim().toLowerCase()
        : false;
      return {
        ...a,
        is_correct,
        correct_answer: card?.answer,
        explanation: card?.explanation,
      };
    });

    const score = scored.filter((a) => a.is_correct).length;
    const total = approvedQuestions.length;
    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;

    const data = await this.db.one<any>(
      `insert into lms.assessment_responses
         (student_id, institution_id, assessment_id, answers, score)
       values ($1::uuid,$2::uuid,$3::uuid,$4::jsonb,$5)
       returning *`,
      [
        studentId,
        institutionId || assessment.institution_id,
        assessmentId,
        JSON.stringify(scored),
        score,
      ],
    );

    let progression: any = null;
    try {
      progression = await this.db.one<any>(
        `insert into lms.module_progress
           (student_id, assessment_id, institution_id, first_completed_at, completion_count, best_score, best_score_at, updated_at)
         values ($1::uuid,$2::uuid,$3::uuid, now(), 1, $4, now(), now())
         on conflict (student_id, assessment_id) do update set
           completion_count = lms.module_progress.completion_count + 1,
           best_score = greatest(coalesce(lms.module_progress.best_score, $4), $4),
           best_score_at = case when $4 > coalesce(lms.module_progress.best_score, $4) then now() else lms.module_progress.best_score_at end,
           updated_at = now()
         returning *`,
        [studentId, assessmentId, institutionId || assessment.institution_id, percentage],
      ).catch(async () => {
        // Unique constraint target may differ; fall back to update-then-insert.
        const existing = await this.db.maybeOne<any>(
          `select id, completion_count, best_score from lms.module_progress
            where student_id = $1::uuid and assessment_id = $2::uuid`,
          [studentId, assessmentId],
        );
        if (existing) {
          return this.db.one<any>(
            `update lms.module_progress set
               completion_count = completion_count + 1,
               best_score = greatest(coalesce(best_score, $3), $3),
               updated_at = now()
             where id = $1::uuid returning *`,
            [existing.id, percentage, percentage],
          );
        }
        return this.db.one<any>(
          `insert into lms.module_progress
             (student_id, assessment_id, institution_id, first_completed_at, completion_count, best_score, best_score_at, updated_at)
           values ($1::uuid,$2::uuid,$3::uuid, now(), 1, $4, now(), now())
           returning *`,
          [studentId, assessmentId, institutionId || assessment.institution_id, percentage],
        );
      });
    } catch (err) {
      this.logger.error(
        `Progression processing failed: ${(err as Error).message}`,
        (err as Error).stack,
      );
    }

    return { ...data, total, score, percentage, answers: scored, progression };
  }

  async getAnalyticsSummary(user: AuthUser, assessmentId: string) {
    // Teacher owner or institution admin (legacy: role !== 'admin' => owner).
    await this.assertAssessmentAccess(user, assessmentId);

    const countRow = await this.db.one<{ count: number }>(
      `select count(*)::int as count from lms.assessment_responses where assessment_id = $1::uuid`,
      [assessmentId],
    );

    const latest = await this.db.maybeOne<any>(
      `select completed_at from lms.assessment_responses
        where assessment_id = $1::uuid
        order by completed_at desc limit 1`,
      [assessmentId],
    );

    return {
      assessmentId,
      responseCount: countRow.count || 0,
      lastResponseAt: latest?.completed_at ?? null,
      serverTime: new Date().toISOString(),
    };
  }

  private async assertAssessmentAccess(user: AuthUser, assessmentId: string) {
    if (isInstitutionAdminUser(user)) {
      const row = await this.db.maybeOne<any>(
        `select * from lms.assessments where id = $1::uuid`,
        [assessmentId],
      );
      if (!row) throw new ForbiddenException('Not authorized');
      return row;
    }
    assertTeacher(user);
    const row = await this.db.maybeOne<any>(
      `select * from lms.assessments
        where id = $1::uuid and teacher_id = $2::uuid`,
      [assessmentId, user.id],
    );
    if (!row) throw new ForbiddenException('Not authorized');
    return row;
  }

  async getAnalytics(user: AuthUser, assessmentId: string) {
    const cacheKey = `${assessmentId}:${user.id}`;
    const cached = this.analyticsCache.get(cacheKey);
    if (cached && Date.now() - cached.at < ANALYTICS_CACHE_TTL_MS) {
      return cached.value;
    }

    const assessment = await this.db.maybeOne<any>(
      `select a.*,
              jsonb_build_object('name', s.name, 'code', s.code, 'semester', s.semester, 'class_name', s.class_name, 'year', s.year,
                'departments', (select jsonb_build_object('name', d.name) from core.departments d where d.id = s.department_id)) as subjects,
              jsonb_build_object('name', i.name) as institutions,
              jsonb_build_object('full_name', t.full_name) as teacher
         from lms.assessments a
         left join lms.subjects s on s.id = a.subject_id
         left join core.institutions i on i.id = a.institution_id
         left join core.accounts t on t.id = a.teacher_id
        where a.id = $1::uuid`,
      [assessmentId],
    );
    if (!assessment) throw new ForbiddenException('Not authorized');
    if (!isInstitutionAdminUser(user) && assessment.teacher_id !== user.id) {
      throw new ForbiddenException('Not authorized');
    }

    // Students in the institution (persona student memberships).
    let students: any[] = [];
    try {
      students = await this.db
        .query<any>(
          `select a.id, a.full_name, a.email
             from core.institution_memberships m
             join core.accounts a on a.id = m.account_id
            where m.institution_id = $1::uuid and m.status = 'active'
              and (m.persona = 'student' or a.id in (
                select student_account_id from lms.student_enrollments where institution_id = $1::uuid))`,
          [assessment.institution_id],
        )
        .then((r) => r.rows);
    } catch {
      students = [];
    }
    if (!students.length) {
      // Fallback: enrolled students for this subject.
      students = await this.db
        .query<any>(
          `select a.id, a.full_name, a.email
             from lms.student_enrollments e
             join core.accounts a on a.id = e.student_account_id
            where e.subject_id = $1::uuid`,
          [assessment.subject_id],
        )
        .then((r) => r.rows)
        .catch(() => []);
    }

    const resp = await this.db
      .query<any>(
        `select * from lms.assessment_responses
          where assessment_id = $1::uuid
          order by completed_at desc`,
        [assessmentId],
      )
      .then((r) => r.rows);

    const allResponses = students.map((student) => {
      const r = resp.find((s: any) => s.student_id === student.id);
      if (r) {
        return { ...r, users: student, status: 'attended' };
      } else {
        return {
          id: `unsub-${student.id}`,
          student_id: student.id,
          assessment_id: assessmentId,
          status: 'unattended',
          score: null,
          users: student,
        };
      }
    });

    const scores = resp.map((r: any) => r.score as number);
    const total = ((assessment.flashcards ?? []) as any[]).filter(
      (q: any) => q.status === 'approved' || !q.status,
    ).length;

    const stats =
      scores.length > 0
        ? {
            count: scores.length,
            average: parseFloat(
              (
                scores.reduce((a: number, b: number) => a + b, 0) /
                scores.length
              ).toFixed(1),
            ),
            highest: Math.max(...scores),
            lowest: Math.min(...scores),
            passCount: scores.filter((s: number) => s >= Math.ceil(total * 0.5))
              .length,
            passRate: parseFloat(
              (
                (scores.filter((s: number) => s >= Math.ceil(total * 0.5))
                  .length /
                  scores.length) *
                100
              ).toFixed(1),
            ),
          }
        : {
            count: 0,
            average: 0,
            highest: 0,
            lowest: 0,
            passCount: 0,
            passRate: 0,
          };

    const questionMissMap: Record<string, number> = {};
    for (const r of resp) {
      const answersArr = (r.answers as any[]) ?? [];
      for (const a of answersArr) {
        if (!a.is_correct) {
          questionMissMap[a.flashcard_id] =
            (questionMissMap[a.flashcard_id] ?? 0) + 1;
        }
      }
    }

    const approvedQuestions = ((assessment.flashcards ?? []) as any[]).filter(
      (q: any) => q.status === 'approved' || !q.status,
    );

    const frequentlyMissed = approvedQuestions
      .map((q: any) => ({ ...q, missCount: questionMissMap[q.id] ?? 0 }))
      .filter((q: any) => q.missCount > 0)
      .sort((a: any, b: any) => b.missCount - a.missCount)
      .slice(0, 5);

    const result = {
      assessment: {
        ...assessment,
        totalApprovedQuestions: total,
      },
      stats,
      responses: allResponses,
      frequentlyMissed,
    };

    this.analyticsCache.set(cacheKey, { at: Date.now(), value: result });
    return result;
  }
}

function isTeacherUserForAssessments(user: AuthUser): boolean {
  const role = (user.legacyRole ?? user.role ?? null) as string | null;
  return role === 'teacher' || user.persona === 'teaching_staff';
}
