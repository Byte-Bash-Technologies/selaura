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
  isInstitutionAdminUser,
} from '../../../common/utils/legacy-role';
import {
  BookmarkDto,
  CreateTimetableDto,
  GenerateTasksDto,
  PreferenceDto,
  RescheduleDto,
  SyllabusUnitInput,
  TaskCompleteDto,
  UpdateTaskDto,
} from './dto/exam-prep.dto';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function uuidOrNull(value: unknown): string | null {
  return typeof value === 'string' && UUID_RE.test(value) ? value : null;
}

function dateOnly(d: Date): string {
  return d.toISOString().split('T')[0];
}

/**
 * Exam-prep timetables/tasks. The mobile student app shipped this feature
 * against endpoints that existed in neither legacy backend (it falls back
 * to AsyncStorage); this module implements the same contract server-side
 * over lms.exam_timetables / exam_prep_tasks / student_task_progress /
 * student_exam_preferences / exam_student_stats.
 */
@Injectable()
export class ExamPrepService {
  private readonly logger = new Logger(ExamPrepService.name);

  constructor(private readonly db: DatabaseService) {}

  // ─── ownership helpers ──────────────────────────────────────────────────

  private async assertTeacherOfClass(user: AuthUser, classId: string): Promise<void> {
    assertTeacher(user);
    if (isInstitutionAdminUser(user)) return;
    const row = await this.db.maybeOne<any>(
      `select 1 as ok from lms.subjects s
        where s.id = $1::uuid
          and (s.primary_teacher_account_id = $2::uuid
               or exists (select 1 from lms.teacher_subjects ts
                           where ts.subject_id = s.id and ts.teacher_account_id = $2::uuid))`,
      [classId, user.id],
    );
    if (!row) throw new ForbiddenException('You do not teach this class');
  }

  private async assertEnrolled(user: AuthUser, classId: string): Promise<void> {
    assertStudent(user);
    if (isInstitutionAdminUser(user)) return;
    const row = await this.db.maybeOne<any>(
      `select 1 as ok from lms.student_enrollments
        where subject_id = $1::uuid and student_account_id = $2::uuid`,
      [classId, user.id],
    );
    if (!row) throw new ForbiddenException('You are not enrolled in this class');
  }

  private async getTimetableRow(timetableId: string): Promise<any> {
    const row = await this.db.maybeOne<any>(
      `select * from lms.exam_timetables where id = $1::uuid`,
      [timetableId],
    );
    if (!row) throw new NotFoundException('Timetable not found');
    return row;
  }

  private async getTaskRow(taskId: string): Promise<any> {
    const row = await this.db.maybeOne<any>(
      `select t.*, tt.class_id as timetable_class_id
         from lms.exam_prep_tasks t
         join lms.exam_timetables tt on tt.id = t.timetable_id
        where t.id = $1::uuid`,
      [taskId],
    );
    if (!row) throw new NotFoundException('Task not found');
    return row;
  }

  private async listTasks(timetableId: string): Promise<any[]> {
    const result = await this.db.query<any>(
      `select * from lms.exam_prep_tasks
        where timetable_id = $1::uuid
        order by scheduled_date asc nulls last, sequence_order asc, created_at asc`,
      [timetableId],
    );
    return result.rows;
  }

  // ─── staff: timetables ──────────────────────────────────────────────────

  async listTimetables(user: AuthUser, classId: string) {
    await this.assertTeacherOfClass(user, classId);
    const result = await this.db.query<any>(
      `select * from lms.exam_timetables
        where class_id = $1::uuid order by created_at desc`,
      [classId],
    );
    return result.rows;
  }

  async createTimetable(user: AuthUser, dto: CreateTimetableDto) {
    const classId = dto.classId ?? dto.class_id;
    if (!classId || !uuidOrNull(classId)) {
      throw new BadRequestException('classId (subject id) is required');
    }
    await this.assertTeacherOfClass(user, classId);
    const syllabusVersionId =
      uuidOrNull(dto.syllabusVersionId) ?? uuidOrNull(dto.syllabus_version_id);
    return this.db.one<any>(
      `insert into lms.exam_timetables
         (class_id, title, exam_date, prep_start_date, syllabus_version_id, status, created_by)
       values ($1::uuid, $2, $3, $4, $5::uuid, 'draft', $6::uuid)
       returning *`,
      [classId, dto.title, dto.examDate, dto.prepStartDate, syllabusVersionId, user.id],
    );
  }

  async getTimetable(user: AuthUser, timetableId: string) {
    const timetable = await this.getTimetableRow(timetableId);
    if (isInstitutionAdminUser(user)) {
      // platform/institution admins may view any timetable in scope
    } else if (user.persona === 'student' || user.legacyRole === 'student' || user.role === 'student') {
      await this.assertEnrolled(user, timetable.class_id);
    } else {
      await this.assertTeacherOfClass(user, timetable.class_id);
    }
    const tasks = await this.listTasks(timetableId);
    return { timetable, tasks };
  }

  async publishTimetable(user: AuthUser, timetableId: string) {
    const timetable = await this.getTimetableRow(timetableId);
    await this.assertTeacherOfClass(user, timetable.class_id);
    return this.db.one<any>(
      `update lms.exam_timetables set status = 'published', updated_at = now()
        where id = $1::uuid returning *`,
      [timetableId],
    );
  }

  async generateTasks(user: AuthUser, timetableId: string, dto: GenerateTasksDto) {
    const timetable = await this.getTimetableRow(timetableId);
    await this.assertTeacherOfClass(user, timetable.class_id);

    const groups: Array<{
      unitId?: string;
      unitName: string;
      topics: Array<{ topicId?: string; topicName: string }>;
      raw: SyllabusUnitInput;
    }> = [];
    for (const unit of dto.syllabusUnits ?? []) {
      const topics = (unit.topics ?? [])
        .map((t) => ({
          topicId: t.id,
          topicName: (t.name || t.title || '').trim(),
        }))
        .filter((t) => t.topicName.length > 0);
      if (topics.length === 0) continue;
      groups.push({
        unitId: unit.id,
        unitName: (unit.name || 'Unit').trim(),
        topics,
        raw: unit,
      });
    }
    if (groups.length === 0) {
      throw new BadRequestException('syllabusUnits has no topics to schedule');
    }

    const start = new Date(dto.prepStartDate);
    const exam = new Date(dto.examDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(exam.getTime())) {
      throw new BadRequestException('examDate/prepStartDate must be valid dates');
    }
    const diffDays = Math.floor((exam.getTime() - start.getTime()) / 86400000);
    const bufferDays = diffDays > 3 ? 2 : 0;
    const totalDurationDays = Math.max(
      1,
      Math.floor((exam.getTime() - bufferDays * 86400000 - start.getTime()) / 86400000),
    );

    const rows: Array<Record<string, unknown>> = [];
    let order = 1;
    groups.forEach((group, uIdx) => {
      const dayOffset = Math.min(
        totalDurationDays - 1,
        Math.floor((uIdx / groups.length) * totalDurationDays),
      );
      const scheduled = dateOnly(new Date(start.getTime() + dayOffset * 86400000));
      const primary = group.topics[0];
      const subTopics = group.topics.map((t) => t.topicName);
      const base = {
        timetable_id: timetableId,
        unit_id: uuidOrNull(group.unitId),
        topic_id: uuidOrNull(primary.topicId),
        chapter_name: group.unitName,
        topic_name: primary.topicName,
        scheduled_date: scheduled,
        sub_topics: subTopics,
        importance: 'VERY_HIGH',
        learning_content: group.raw.learning_content ?? group.raw.learningContent ?? null,
        quick_revision_data:
          group.raw.quick_revision_data ?? group.raw.quickRevisionData ?? null,
        quiz_data: group.raw.quiz_data ?? group.raw.quizData ?? null,
      };
      rows.push({
        ...base,
        title: `${group.unitName}: Study Quest`,
        node_type: 'study',
        marks_weightage: 16,
        estimated_minutes: 35,
        sequence_order: order++,
      });
      rows.push({
        ...base,
        title: `${group.unitName}: Mastery Quiz`,
        node_type: 'quiz',
        marks_weightage: 10,
        estimated_minutes: 15,
        sequence_order: order++,
      });
    });

    return this.db.transaction(async (client) => {
      await client.query(
        `delete from lms.student_task_progress where task_id in
           (select id from lms.exam_prep_tasks where timetable_id = $1::uuid)`,
        [timetableId],
      );
      await client.query(`delete from lms.exam_prep_tasks where timetable_id = $1::uuid`, [
        timetableId,
      ]);
      const inserted: any[] = [];
      for (const r of rows) {
        const res = await client.query<any>(
          `insert into lms.exam_prep_tasks
             (timetable_id, unit_id, topic_id, title, chapter_name, topic_name, scheduled_date,
              estimated_minutes, sequence_order, learning_content, quick_revision_data, quiz_data,
              node_type, sub_topics, importance, marks_weightage)
           values ($1::uuid,$2::uuid,$3::uuid,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12::jsonb,$13,$14::jsonb,$15,$16)
           returning *`,
          [
            r.timetable_id, r.unit_id, r.topic_id, r.title, r.chapter_name, r.topic_name,
            r.scheduled_date, r.estimated_minutes, r.sequence_order,
            r.learning_content === null ? null : JSON.stringify(r.learning_content),
            r.quick_revision_data === null ? null : JSON.stringify(r.quick_revision_data),
            r.quiz_data === null ? null : JSON.stringify(r.quiz_data),
            r.node_type, JSON.stringify(r.sub_topics), r.importance, r.marks_weightage,
          ],
        );
        inserted.push(res.rows[0]);
      }
      return inserted;
    });
  }

  async updateTask(user: AuthUser, taskId: string, dto: UpdateTaskDto) {
    const task = await this.getTaskRow(taskId);
    await this.assertTeacherOfClass(user, task.timetable_class_id);
    const mapping: Record<string, string[]> = {
      title: ['title'],
      chapter_name: ['chapter_name', 'chapterName'],
      topic_name: ['topic_name', 'topicName'],
      scheduled_date: ['scheduled_date', 'scheduledDate'],
      estimated_minutes: ['estimated_minutes', 'estimatedMinutes'],
      sequence_order: ['sequence_order', 'sequenceOrder'],
      node_type: ['node_type', 'nodeType'],
      importance: ['importance'],
      marks_weightage: ['marks_weightage', 'marksWeightage'],
      sub_topics: ['sub_topics', 'subTopics'],
      learning_content: ['learning_content', 'learningContent'],
      quick_revision_data: ['quick_revision_data', 'quickRevisionData'],
      quiz_data: ['quiz_data', 'quizData'],
    };
    const sets: string[] = [];
    const params: unknown[] = [taskId];
    for (const [column, keys] of Object.entries(mapping)) {
      const key = keys.find((k) => (dto as any)[k] !== undefined);
      if (!key) continue;
      const value = (dto as any)[key];
      params.push(
        ['sub_topics', 'learning_content', 'quick_revision_data', 'quiz_data'].includes(column)
          ? JSON.stringify(value)
          : value,
      );
      const cast = ['sub_topics', 'learning_content', 'quick_revision_data', 'quiz_data'].includes(column)
        ? `::jsonb`
        : '';
      sets.push(`${column} = $${params.length}${cast}`);
    }
    if (sets.length === 0) {
      throw new BadRequestException('No updatable fields provided');
    }
    return this.db.one<any>(
      `update lms.exam_prep_tasks set ${sets.join(', ')}, updated_at = now()
        where id = $1::uuid returning *`,
      params,
    );
  }

  async deleteTask(user: AuthUser, taskId: string) {
    const task = await this.getTaskRow(taskId);
    await this.assertTeacherOfClass(user, task.timetable_class_id);
    await this.db.query(`delete from lms.student_task_progress where task_id = $1::uuid`, [
      taskId,
    ]);
    await this.db.query(`delete from lms.exam_prep_tasks where id = $1::uuid`, [taskId]);
    return { success: true, id: taskId };
  }

  // ─── student ────────────────────────────────────────────────────────────

  private async getPreference(user: AuthUser, timetableId: string): Promise<any> {
    const row = await this.db.maybeOne<any>(
      `select * from lms.student_exam_preferences
        where student_id = $1::uuid and timetable_id = $2::uuid`,
      [user.id, timetableId],
    );
    return (
      row ?? {
        id: null,
        student_id: user.id,
        timetable_id: timetableId,
        selected_path: 'detailed',
        bookmarked_topic_ids: [],
      }
    );
  }

  private async upsertPreference(
    user: AuthUser,
    timetableId: string,
    patch: { selected_path?: string; bookmarked_topic_ids?: string[] },
  ): Promise<any> {
    const existing = await this.db.maybeOne<any>(
      `select * from lms.student_exam_preferences
        where student_id = $1::uuid and timetable_id = $2::uuid`,
      [user.id, timetableId],
    );
    // NOTE: no transaction here; read-modify-write is acceptable for preferences.
    const current = existing ?? (await this.getPreference(user, timetableId));
    const selected = patch.selected_path ?? current.selected_path ?? 'detailed';
    const bookmarks = patch.bookmarked_topic_ids ?? current.bookmarked_topic_ids ?? [];
    if (existing) {
      return this.db.one<any>(
        `update lms.student_exam_preferences
            set selected_path = $1, bookmarked_topic_ids = $2, updated_at = now()
          where id = $3::uuid returning *`,
        [selected, bookmarks, existing.id],
      );
    }
    return this.db.one<any>(
      `insert into lms.student_exam_preferences
         (student_id, timetable_id, selected_path, bookmarked_topic_ids)
       values ($1::uuid, $2::uuid, $3, $4) returning *`,
      [user.id, timetableId, selected, bookmarks],
    );
  }

  private augmentTasks(tasks: any[], progressByTask: Map<string, any>, preference: any) {
    return tasks.map((t) => {
      const prog =
        progressByTask.get(t.id) ?? {
          id: null,
          student_id: preference.student_id,
          task_id: t.id,
          status: 'not_started',
          active_learning_path: preference.selected_path ?? 'detailed',
        };
      return {
        ...t,
        student_progress: prog,
        is_bookmarked: (preference.bookmarked_topic_ids ?? []).includes(t.topic_id ?? t.id),
        scheduled_date: prog.rescheduled_date ?? t.scheduled_date,
      };
    });
  }

  private async progressMap(user: AuthUser, timetableId: string): Promise<Map<string, any>> {
    const result = await this.db.query<any>(
      `select p.* from lms.student_task_progress p
         join lms.exam_prep_tasks t on t.id = p.task_id
        where p.student_id = $1::uuid and t.timetable_id = $2::uuid`,
      [user.id, timetableId],
    );
    return new Map(result.rows.map((r) => [r.task_id, r]));
  }

  async getStudentTasks(user: AuthUser, timetableId: string) {
    assertStudent(user);
    const timetable = await this.getTimetableRow(timetableId);
    await this.assertEnrolled(user, timetable.class_id);
    const [tasks, preference, progress] = await Promise.all([
      this.listTasks(timetableId),
      this.getPreference(user, timetableId),
      this.progressMap(user, timetableId),
    ]);
    return { timetable, tasks: this.augmentTasks(tasks, progress, preference), preference };
  }

  async updatePreference(user: AuthUser, timetableId: string, dto: PreferenceDto) {
    assertStudent(user);
    const timetable = await this.getTimetableRow(timetableId);
    await this.assertEnrolled(user, timetable.class_id);
    return this.upsertPreference(user, timetableId, { selected_path: dto.path });
  }

  async toggleBookmark(user: AuthUser, timetableId: string, dto: BookmarkDto) {
    assertStudent(user);
    const timetable = await this.getTimetableRow(timetableId);
    await this.assertEnrolled(user, timetable.class_id);
    const preference = await this.getPreference(user, timetableId);
    const current: string[] = preference.bookmarked_topic_ids ?? [];
    const bookmarked = !current.includes(dto.topicId);
    const next = bookmarked
      ? [...current, dto.topicId]
      : current.filter((id) => id !== dto.topicId);
    await this.upsertPreference(user, timetableId, { bookmarked_topic_ids: next });
    return { bookmarked, bookmarkedTopicIds: next, bookmarked_topic_ids: next };
  }

  async getStudentDashboard(user: AuthUser) {
    assertStudent(user);
    const timetablesResult = await this.db.query<any>(
      `select tt.* from lms.exam_timetables tt
         join lms.student_enrollments e on e.subject_id = tt.class_id
        where e.student_account_id = $1::uuid and tt.status = 'published'
        order by tt.exam_date asc`,
      [user.id],
    );
    const timetables = timetablesResult.rows;
    const today = dateOnly(new Date());
    const allTasks: any[] = [];
    let completed = 0;
    let revisionCompleted = 0;
    for (const tt of timetables) {
      const tasks = await this.listTasks(tt.id);
      const preference = await this.getPreference(user, tt.id);
      const progress = await this.progressMap(user, tt.id);
      const augmented = this.augmentTasks(tasks, progress, preference);
      for (const t of augmented) {
        if (t.student_progress?.status === 'completed' || t.student_progress?.status === 'revision_completed') completed += 1;
        if (t.student_progress?.status === 'revision_completed') revisionCompleted += 1;
      }
      allTasks.push(...augmented);
    }
    const isDone = (t: any) =>
      t.student_progress?.status === 'completed' || t.student_progress?.status === 'revision_completed';
    const effDate = (t: any) => String(t.scheduled_date ?? '').slice(0, 10);
    const todaysTasks = allTasks.filter((t) => !isDone(t) && effDate(t) <= today);
    const overdueTasks = allTasks.filter((t) => !isDone(t) && effDate(t) < today);
    const now = Date.now();
    const activeTimetable =
      timetables.find((t) => new Date(t.exam_date).getTime() >= now) ?? timetables[0];
    const pct = (n: number) => (allTasks.length === 0 ? 0 : Math.round((n / allTasks.length) * 100));
    return {
      upcomingExams: timetables,
      todaysTasks,
      overdueTasks,
      overallLearningProgress: pct(completed),
      overallRevisionProgress: pct(revisionCompleted),
      activeTimetable,
      allTasks,
    };
  }

  private async awardStats(userId: string, timetableId: string | null, xp: number): Promise<void> {
    if (!timetableId || !uuidOrNull(timetableId)) return;
    try {
      const existing = await this.db.maybeOne<any>(
        `select * from lms.exam_student_stats
          where student_id = $1::uuid and timetable_id = $2::uuid`,
        [userId, timetableId],
      );
      const today = dateOnly(new Date());
      if (!existing) {
        await this.db.query(
          `insert into lms.exam_student_stats
             (student_id, timetable_id, total_xp, current_streak, longest_streak, last_activity_date)
           values ($1::uuid,$2::uuid,$3,1,1,$4)`,
          [userId, timetableId, xp, today],
        );
        return;
      }
      let streak = existing.current_streak ?? 0;
      const last = existing.last_activity_date
        ? String(existing.last_activity_date).slice(0, 10)
        : null;
      if (!last) streak = 1;
      else if (last === today) streak = Math.max(1, streak);
      else {
        const diff = Math.round(
          (new Date(today).getTime() - new Date(last).getTime()) / 86400000,
        );
        streak = diff === 1 ? streak + 1 : 1;
      }
      await this.db.query(
        `update lms.exam_student_stats
            set total_xp = total_xp + $1, current_streak = $2,
                longest_streak = greatest(longest_streak, $2),
                last_activity_date = $3, updated_at = now()
          where id = $4::uuid`,
        [xp, streak, today, existing.id],
      );
    } catch (err) {
      this.logger.warn(`awardStats failed: ${(err as Error).message}`);
    }
  }

  private async upsertProgress(
    user: AuthUser,
    taskId: string,
    patch: Record<string, unknown>,
  ): Promise<any> {
    const existing = await this.db.maybeOne<any>(
      `select * from lms.student_task_progress
        where student_id = $1::uuid and task_id = $2::uuid`,
      [user.id, taskId],
    );
    if (existing) {
      const sets: string[] = [];
      const params: unknown[] = [existing.id];
      for (const [col, val] of Object.entries(patch)) {
        if (val === undefined) continue;
        params.push(val);
        sets.push(`${col} = $${params.length}`);
      }
      if (sets.length === 0) return existing;
      return this.db.one<any>(
        `update lms.student_task_progress set ${sets.join(', ')}, updated_at = now()
          where id = $1::uuid returning *`,
        params,
      );
    }
    const cols = ['student_id', 'task_id', ...Object.keys(patch).filter((k) => patch[k] !== undefined)];
    const params: unknown[] = [user.id, taskId, ...cols.slice(2).map((c) => patch[c])];
    return this.db.one<any>(
      `insert into lms.student_task_progress (${cols.join(', ')})
       values (${cols.map((_, i) => `$${i + 1}`).join(', ')}) returning *`,
      params,
    );
  }

  async completeTask(user: AuthUser, taskId: string, dto: TaskCompleteDto) {
    assertStudent(user);
    const task = await this.getTaskRow(taskId);
    await this.assertEnrolled(user, task.timetable_class_id);
    const existing = await this.db.maybeOne<any>(
      `select * from lms.student_task_progress
        where student_id = $1::uuid and task_id = $2::uuid`,
      [user.id, taskId],
    );
    const alreadyDone =
      existing?.status === 'completed' || existing?.status === 'revision_completed';
    const xpAwarded = dto.xp_earned ?? dto.xpEarned ?? (task.node_type === 'quiz' ? 50 : 35);
    const preference = await this.getPreference(user, task.timetable_id);
    const row = await this.upsertProgress(user, taskId, {
      status: 'completed',
      active_learning_path: existing?.active_learning_path ?? preference.selected_path ?? 'detailed',
      completed_at: existing?.completed_at ?? new Date().toISOString(),
      notes: dto.notes ?? existing?.notes ?? null,
      quiz_score: dto.quiz_score ?? dto.quizScore ?? existing?.quiz_score ?? null,
      quiz_total: dto.quiz_total ?? dto.quizTotal ?? existing?.quiz_total ?? null,
      xp_earned: alreadyDone ? (existing?.xp_earned ?? xpAwarded) : xpAwarded,
    });
    if (!alreadyDone) await this.awardStats(user.id, task.timetable_id, xpAwarded);
    return { ...row, xp_awarded: !alreadyDone };
  }

  async completeTaskRevision(user: AuthUser, taskId: string) {
    assertStudent(user);
    const task = await this.getTaskRow(taskId);
    await this.assertEnrolled(user, task.timetable_class_id);
    const existing = await this.db.maybeOne<any>(
      `select * from lms.student_task_progress
        where student_id = $1::uuid and task_id = $2::uuid`,
      [user.id, taskId],
    );
    const alreadyAwarded = existing?.status === 'revision_completed';
    const xpAwarded = 35;
    const preference = await this.getPreference(user, task.timetable_id);
    const row = await this.upsertProgress(user, taskId, {
      status: 'revision_completed',
      active_learning_path: existing?.active_learning_path ?? preference.selected_path ?? 'detailed',
      completed_at: existing?.completed_at ?? new Date().toISOString(),
      revision_completed_at: new Date().toISOString(),
      xp_earned: alreadyAwarded
        ? (existing?.xp_earned ?? 0)
        : (existing?.xp_earned ?? 0) + xpAwarded,
    });
    if (!alreadyAwarded) await this.awardStats(user.id, task.timetable_id, xpAwarded);
    return { ...row, already_awarded: alreadyAwarded, xp_earned: alreadyAwarded ? 0 : xpAwarded };
  }

  async rescheduleTask(user: AuthUser, taskId: string, dto: RescheduleDto) {
    assertStudent(user);
    const task = await this.getTaskRow(taskId);
    await this.assertEnrolled(user, task.timetable_class_id);
    const preference = await this.getPreference(user, task.timetable_id);
    const existing = await this.db.maybeOne<any>(
      `select * from lms.student_task_progress
        where student_id = $1::uuid and task_id = $2::uuid`,
      [user.id, taskId],
    );
    return this.upsertProgress(
      user,
      taskId,
      existing
        ? { rescheduled_date: dto.newDate }
        : {
            status: 'not_started',
            active_learning_path: preference.selected_path ?? 'detailed',
            rescheduled_date: dto.newDate,
          },
    );
  }
}
