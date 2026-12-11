import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../../../database/database.service';
import { AuthUser } from '../../../../common/interfaces/auth-user.interface';
import {
  isInstitutionAdminUser,
  isPlatformAdminUser,
} from '../../../../common/utils/legacy-role';

export type ProblemStatus = 'not_started' | 'attempted' | 'solved';

/**
 * DsaProgressService — tracks which problems each student has solved/attempted.
 * Progress is always keyed by (student_id, problem_id, language_id).
 */
@Injectable()
export class DsaProgressService {
  private readonly logger = new Logger(DsaProgressService.name);

  constructor(private readonly db: DatabaseService) {}

  async getMyProgress(
    studentId: string,
    languageId?: string,
    scope?: { courseId?: string; chapterId?: string; levelId?: string },
  ) {
    let scopedProblemIds: Set<string> | null = null;
    if (scope?.levelId) {
      scopedProblemIds = new Set(
        await this.getProblemIdsForLevel(scope.levelId),
      );
    } else if (scope?.chapterId) {
      scopedProblemIds = new Set(
        await this.getProblemIdsForChapter(scope.chapterId),
      );
    } else if (scope?.courseId) {
      scopedProblemIds = new Set(
        await this.getProblemIdsForCourse(scope.courseId),
      );
    }
    if (scopedProblemIds && scopedProblemIds.size === 0) return [];

    let rows: any[];
    if (languageId && scopedProblemIds) {
      rows = await this.db
        .query<any>(
          `select problem_id, status, attempt_count, best_score, first_solved_at, last_attempted_at, language_id
             from prep.dsa_student_problem_progress
            where student_id = $1::uuid and language_id = $2::uuid
              and problem_id = any($3::uuid[])`,
          [studentId, languageId, Array.from(scopedProblemIds)],
        )
        .then((r) => r.rows);
    } else if (languageId) {
      rows = await this.db
        .query<any>(
          `select problem_id, status, attempt_count, best_score, first_solved_at, last_attempted_at, language_id
             from prep.dsa_student_problem_progress
            where student_id = $1::uuid and language_id = $2::uuid`,
          [studentId, languageId],
        )
        .then((r) => r.rows);
    } else if (scopedProblemIds) {
      rows = await this.db
        .query<any>(
          `select problem_id, status, attempt_count, best_score, first_solved_at, last_attempted_at, language_id
             from prep.dsa_student_problem_progress
            where student_id = $1::uuid and problem_id = any($2::uuid[])`,
          [studentId, Array.from(scopedProblemIds)],
        )
        .then((r) => r.rows);
    } else {
      rows = await this.db
        .query<any>(
          `select problem_id, status, attempt_count, best_score, first_solved_at, last_attempted_at, language_id
             from prep.dsa_student_problem_progress
            where student_id = $1::uuid`,
          [studentId],
        )
        .then((r) => r.rows);
    }

    if (languageId || !rows?.length) return rows ?? [];

    const agg = new Map<string, any>();
    for (const row of rows) {
      const existing = agg.get(row.problem_id);
      if (!existing) {
        agg.set(row.problem_id, { ...row });
      } else {
        if (row.status === 'solved' && existing.status !== 'solved') {
          existing.status = 'solved';
        }
        existing.best_score = Math.max(
          existing.best_score ?? 0,
          row.best_score ?? 0,
        );
        existing.attempt_count =
          (existing.attempt_count ?? 0) + (row.attempt_count ?? 0);
      }
    }
    return Array.from(agg.values());
  }

  async getProblemProgress(
    studentId: string,
    problemId: string,
    languageId: string,
  ) {
    const data = await this.db.maybeOne<any>(
      `select * from prep.dsa_student_problem_progress
        where student_id = $1::uuid and problem_id = $2::uuid and language_id = $3::uuid
        limit 1`,
      [studentId, problemId, languageId],
    );

    return (
      data ?? {
        student_id: studentId,
        problem_id: problemId,
        status: 'not_started' as ProblemStatus,
        attempt_count: 0,
        best_score: 0,
        first_attempted_at: null,
        first_solved_at: null,
        last_attempted_at: null,
      }
    );
  }

  async getMySummary(studentId: string) {
    const data = await this.db
      .query<any>(
        `select p.problem_id, p.status, p.best_score, p.language_id,
                l.name as lang_name, l.slug as lang_slug
           from prep.dsa_student_problem_progress p
           left join prep.dsa_languages l on l.id = p.language_id
          where p.student_id = $1::uuid`,
        [studentId],
      )
      .then((r) => r.rows)
      .then((rows) =>
        rows.map((row: any) => ({
          ...row,
          language:
            row.lang_name || row.lang_slug
              ? { name: row.lang_name, slug: row.lang_slug }
              : null,
        })),
      );

    const byProblem = new Map<
      string,
      { solved: boolean; bestScore: number }
    >();
    const byLanguage = new Map<
      string,
      { name: string | null; slug: string | null; points: number; solved: number }
    >();
    let highestScore = 0;
    for (const row of data ?? []) {
      const cur =
        byProblem.get(row.problem_id) ?? { solved: false, bestScore: 0 };
      if (row.status === 'solved') cur.solved = true;
      cur.bestScore = Math.max(cur.bestScore, row.best_score ?? 0);
      byProblem.set(row.problem_id, cur);

      if (row.status === 'solved' && row.language_id) {
        const langRow: any = row.language ?? {};
        const l = byLanguage.get(row.language_id) ?? {
          name: langRow.name ?? null,
          slug: langRow.slug ?? null,
          points: 0,
          solved: 0,
        };
        l.points += row.best_score ?? 0;
        l.solved += 1;
        byLanguage.set(row.language_id, l);
      }

      highestScore = Math.max(highestScore, row.best_score ?? 0);
    }

    let totalPoints = 0;
    let solved = 0;
    for (const p of Array.from(byProblem.values())) {
      if (p.solved) {
        solved++;
        totalPoints += p.bestScore;
      }
    }

    let bestLanguage: {
      language_id: string;
      name: string | null;
      slug: string | null;
      points: number;
      problems_solved: number;
    } | null = null;
    for (const [languageId, l] of Array.from(byLanguage.entries())) {
      if (!bestLanguage || l.points > bestLanguage.points) {
        bestLanguage = {
          language_id: languageId,
          name: l.name,
          slug: l.slug,
          points: l.points,
          problems_solved: l.solved,
        };
      }
    }

    return {
      total_points: totalPoints,
      problems_solved: solved,
      highest_score: highestScore,
      best_language: bestLanguage,
    };
  }

  async getChapterProgress(studentId: string, courseId: string) {
    const overview = await this.getOverview(studentId);
    return overview.chaptersByCourse[courseId] ?? [];
  }

  async getOverview(studentId: string) {
    const [courseList, languages] = await Promise.all([
      this.db
        .query<any>(
          `select * from prep.dsa_courses where is_active = true order by created_at asc`,
        )
        .then((r) => r.rows),
      this.db
        .query<any>(`select id, name, slug from prep.dsa_languages`)
        .then((r) => r.rows),
    ]);

    if (!courseList.length) {
      return {
        courses: [],
        chaptersByCourse: {},
        summary: {
          total_points: 0,
          problems_solved: 0,
          highest_score: 0,
          best_language: null,
        },
      };
    }

    const courseIds = courseList.map((c: any) => c.id);
    const langById = new Map(
      (languages ?? []).map((l: any) => [l.id, l]),
    );

    const chapterList = await this.db
      .query<any>(
        `select id, course_id, title, slug, sort_order
           from prep.dsa_chapters
          where course_id = any($1::uuid[]) and is_active = true
          order by sort_order asc`,
        [courseIds],
      )
      .then((r) => r.rows);

    const chapterIds = chapterList.map((c: any) => c.id);

    let levelList: any[] = [];
    let courseLangs: any[] = [];
    if (chapterIds.length) {
      [levelList, courseLangs] = await Promise.all([
        this.db
          .query<any>(
            `select id, chapter_id from prep.dsa_levels
              where chapter_id = any($1::uuid[]) and is_active = true`,
            [chapterIds],
          )
          .then((r) => r.rows),
        this.db
          .query<any>(
            `select course_id, language_id from prep.dsa_course_languages
              where course_id = any($1::uuid[]) and is_default = true`,
            [courseIds],
          )
          .then((r) => r.rows),
      ]);
    }

    const levelIds = levelList.map((l: any) => l.id);
    const defaultLangByCourse = new Map(
      (courseLangs ?? []).map((cl: any) => [cl.course_id, cl.language_id]),
    );

    const problemList = levelIds.length
      ? await this.db
          .query<any>(
            `select id, level_id from prep.dsa_problems
              where level_id = any($1::uuid[]) and is_active = true and is_published = true`,
            [levelIds],
          )
          .then((r) => r.rows)
      : [];

    const problemIds = problemList.map((p: any) => p.id);
    const levelToChapter = new Map(
      levelList.map((l: any) => [l.id, l.chapter_id]),
    );
    const chapterToCourse = new Map(
      chapterList.map((c: any) => [c.id, c.course_id]),
    );

    const progress = problemIds.length
      ? await this.db
          .query<any>(
            `select problem_id, status, best_score, language_id
               from prep.dsa_student_problem_progress
              where student_id = $1::uuid and problem_id = any($2::uuid[])`,
            [studentId, problemIds],
          )
          .then((r) => r.rows)
      : [];

    const problemToLevel = new Map(
      problemList.map((p: any) => [p.id, p.level_id]),
    );
    const problemToCourse = new Map<string, string>();
    for (const p of problemList) {
      const chapterId = levelToChapter.get(p.level_id);
      const courseId = chapterId ? chapterToCourse.get(chapterId) : undefined;
      if (courseId) problemToCourse.set(p.id, courseId);
    }
    void problemToLevel;

    const solvedByProblem = new Map<string, boolean>();
    for (const row of progress ?? []) {
      const courseId = problemToCourse.get(row.problem_id);
      if (!courseId) continue;
      const defaultLang = defaultLangByCourse.get(courseId);
      if (defaultLang && row.language_id !== defaultLang) continue;
      if (row.status === 'solved') solvedByProblem.set(row.problem_id, true);
    }

    const chapterStats = new Map<string, { total: number; solved: number }>();
    for (const p of problemList) {
      const chapterId = levelToChapter.get(p.level_id);
      if (!chapterId) continue;
      const s =
        chapterStats.get(chapterId) ?? { total: 0, solved: 0 };
      s.total++;
      if (solvedByProblem.get(p.id)) s.solved++;
      chapterStats.set(chapterId, s);
    }

    const chaptersByCourse: Record<string, any[]> = {};
    for (const ch of chapterList) {
      const stats = chapterStats.get(ch.id) ?? { total: 0, solved: 0 };
      const row = {
        ...ch,
        total_problems: stats.total,
        solved_problems: stats.solved,
        progress_pct: stats.total
          ? Math.round((stats.solved / stats.total) * 100)
          : 0,
      };
      (chaptersByCourse[ch.course_id] ??= []).push(row);
    }

    const byProblem = new Map<string, { solved: boolean; best: number }>();
    const byLanguage = new Map<
      string,
      { name: string | null; slug: string | null; points: number; solved: number }
    >();
    let highestScore = 0;
    for (const row of progress ?? []) {
      const cur = byProblem.get(row.problem_id) ?? {
        solved: false,
        best: 0,
      };
      if (row.status === 'solved') cur.solved = true;
      cur.best = Math.max(cur.best, row.best_score ?? 0);
      byProblem.set(row.problem_id, cur);

      if (row.status === 'solved' && row.language_id) {
        const lang = langById.get(row.language_id) ?? {};
        const l = byLanguage.get(row.language_id) ?? {
          name: lang.name ?? null,
          slug: lang.slug ?? null,
          points: 0,
          solved: 0,
        };
        l.points += row.best_score ?? 0;
        l.solved += 1;
        byLanguage.set(row.language_id, l);
      }
      highestScore = Math.max(highestScore, row.best_score ?? 0);
    }

    let totalPoints = 0;
    let solved = 0;
    for (const p of byProblem.values()) {
      if (p.solved) {
        solved++;
        totalPoints += p.best;
      }
    }

    let bestLanguage: any = null;
    for (const [languageId, l] of byLanguage.entries()) {
      if (!bestLanguage || l.points > bestLanguage.points) {
        bestLanguage = {
          language_id: languageId,
          name: l.name,
          slug: l.slug,
          points: l.points,
          problems_solved: l.solved,
        };
      }
    }

    return {
      courses: courseList,
      chaptersByCourse,
      summary: {
        total_points: totalPoints,
        problems_solved: solved,
        highest_score: highestScore,
        best_language: bestLanguage,
      },
    };
  }

  async getChapterCurriculum(studentId: string, chapterId: string) {
    const levelList = await this.db
      .query<any>(
        `select * from prep.dsa_levels
          where chapter_id = $1::uuid and is_active = true
          order by sort_order asc`,
        [chapterId],
      )
      .then((r) =>
        r.rows.sort(
          (a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0),
        ),
      );

    const levelIds = levelList.map((l: any) => l.id);
    if (!levelIds.length) return { levels: [], problemsByLevel: {}, progress: [] };

    const problemList = await this.db
      .query<any>(
        `select id, level_id, title, slug, short_description, difficulty, points, sort_order, is_active, is_published, created_at
           from prep.dsa_problems
          where level_id = any($1::uuid[]) and is_active = true
          order by sort_order asc`,
        [levelIds],
      )
      .then((r) => r.rows);

    const problemIds = problemList.map((p: any) => p.id);

    const progress = problemIds.length
      ? await this.db
          .query<any>(
            `select problem_id, status, attempt_count, best_score, first_solved_at, last_attempted_at, language_id
               from prep.dsa_student_problem_progress
              where student_id = $1::uuid and problem_id = any($2::uuid[])`,
            [studentId, problemIds],
          )
          .then((r) => r.rows)
      : [];

    const agg = new Map<string, any>();
    for (const row of progress ?? []) {
      const existing = agg.get(row.problem_id);
      if (!existing) {
        agg.set(row.problem_id, { ...row });
      } else {
        if (row.status === 'solved' && existing.status !== 'solved') {
          existing.status = 'solved';
        }
        existing.best_score = Math.max(
          existing.best_score ?? 0,
          row.best_score ?? 0,
        );
        existing.attempt_count =
          (existing.attempt_count ?? 0) + (row.attempt_count ?? 0);
      }
    }

    const problemsByLevel: Record<string, any[]> = {};
    for (const lvl of levelList) {
      problemsByLevel[lvl.id] = problemList
        .filter((p: any) => p.level_id === lvl.id)
        .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    }

    return {
      levels: levelList,
      problemsByLevel,
      progress: Array.from(agg.values()),
    };
  }

  // ─── Scope helpers ─────────────────────────────────────────────────────

  async getProblemIdsForLevel(levelId: string): Promise<string[]> {
    const rows = await this.db
      .query<any>(
        `select id from prep.dsa_problems where level_id = $1::uuid and is_active = true`,
        [levelId],
      )
      .then((r) => r.rows);
    return rows.map((p: any) => p.id);
  }

  async getProblemIdsForChapter(chapterId: string): Promise<string[]> {
    const levels = await this.db
      .query<any>(
        `select id from prep.dsa_levels where chapter_id = $1::uuid and is_active = true`,
        [chapterId],
      )
      .then((r) => r.rows);
    const levelIds = levels.map((l: any) => l.id);
    if (!levelIds.length) return [];
    const problems = await this.db
      .query<any>(
        `select id from prep.dsa_problems where level_id = any($1::uuid[]) and is_active = true`,
        [levelIds],
      )
      .then((r) => r.rows);
    return problems.map((p: any) => p.id);
  }

  async getProblemIdsForCourse(courseId: string): Promise<string[]> {
    const chapters = await this.db
      .query<any>(
        `select id from prep.dsa_chapters where course_id = $1::uuid and is_active = true`,
        [courseId],
      )
      .then((r) => r.rows);
    const chapterIds = chapters.map((c: any) => c.id);
    if (!chapterIds.length) return [];
    const levels = await this.db
      .query<any>(
        `select id from prep.dsa_levels where chapter_id = any($1::uuid[]) and is_active = true`,
        [chapterIds],
      )
      .then((r) => r.rows);
    const levelIds = levels.map((l: any) => l.id);
    if (!levelIds.length) return [];
    const problems = await this.db
      .query<any>(
        `select id from prep.dsa_problems where level_id = any($1::uuid[]) and is_active = true`,
        [levelIds],
      )
      .then((r) => r.rows);
    return problems.map((p: any) => p.id);
  }

  // ─── Write progress ───────────────────────────────────────────────────────

  async recordAttempt(
    studentId: string,
    problemId: string,
    languageId: string,
  ) {
    const existing = await this.getProblemProgress(
      studentId,
      problemId,
      languageId,
    );

    const now = new Date().toISOString();

    if (!existing.first_attempted_at) {
      try {
        await this.db.query(
          `insert into prep.dsa_student_problem_progress
             (student_id, problem_id, language_id, status, attempt_count, best_score, first_attempted_at, last_attempted_at)
           values ($1::uuid,$2::uuid,$3::uuid,'attempted',1,0,$4,$4)
           on conflict (student_id, problem_id, language_id) do update
             set attempt_count = prep.dsa_student_problem_progress.attempt_count + 1,
                 last_attempted_at = excluded.last_attempted_at`,
          [studentId, problemId, languageId, now],
        );
      } catch (e) {
        throw new BadRequestException((e as Error).message);
      }
    } else {
      const newStatus = existing.status === 'solved' ? 'solved' : 'attempted';
      await this.db.query(
        `update prep.dsa_student_problem_progress
            set status = $1, attempt_count = $2, last_attempted_at = $3
          where student_id = $4::uuid and problem_id = $5::uuid and language_id = $6::uuid`,
        [
          newStatus,
          (existing.attempt_count ?? 0) + 1,
          now,
          studentId,
          problemId,
          languageId,
        ],
      );
    }
  }

  async markSolved(
    studentId: string,
    problemId: string,
    languageId: string,
    score: number,
  ): Promise<{ isFirstSolve: boolean }> {
    const existing = await this.getProblemProgress(
      studentId,
      problemId,
      languageId,
    );
    const now = new Date().toISOString();
    const isFirstSolve = existing.status !== 'solved';

    if (!existing.first_attempted_at) {
      await this.db.query(
        `insert into prep.dsa_student_problem_progress
           (student_id, problem_id, language_id, status, attempt_count, best_score,
            first_attempted_at, first_solved_at, last_attempted_at)
         values ($1::uuid,$2::uuid,$3::uuid,'solved',$4,$5,$6,$7,$6)
         on conflict (student_id, problem_id, language_id) do update
           set status = 'solved',
               attempt_count = prep.dsa_student_problem_progress.attempt_count + 1,
               best_score = greatest(prep.dsa_student_problem_progress.best_score, excluded.best_score),
               first_solved_at = coalesce(prep.dsa_student_problem_progress.first_solved_at, excluded.first_solved_at),
               last_attempted_at = excluded.last_attempted_at`,
        [
          studentId,
          problemId,
          languageId,
          (existing.attempt_count ?? 0) + 1,
          Math.max(existing.best_score ?? 0, score),
          now,
          isFirstSolve ? now : existing.first_solved_at ?? now,
        ],
      );
    } else {
      await this.db.query(
        `update prep.dsa_student_problem_progress
            set status = 'solved',
                language_id = $3::uuid,
                attempt_count = $4,
                last_attempted_at = $5,
                best_score = $6${isFirstSolve ? ', first_solved_at = $5' : ''}
          where student_id = $1::uuid and problem_id = $2::uuid and language_id = $3::uuid`,
        [
          studentId,
          problemId,
          languageId,
          (existing.attempt_count ?? 0) + 1,
          now,
          Math.max(existing.best_score ?? 0, score),
        ],
      );
    }

    return { isFirstSolve };
  }

  // ─── Insights ────────────────────────────────────────────────────────────

  async assertViewerCanAccessStudent(viewer: any, studentId: string) {
    const student = await this.db.maybeOne<any>(
      `select a.id, a.full_name,
              m.legacy_role as role, m.institution_id, m.persona
         from core.accounts a
         left join core.institution_memberships m
           on m.account_id = a.id and m.status = 'active'
        where a.id = $1::uuid
        limit 1`,
      [studentId],
    );
    if (!student) throw new NotFoundException('Student not found');

    const viewerUser = viewer as AuthUser | undefined;
    if (viewerUser && typeof viewerUser === 'object' && 'id' in viewerUser) {
      if (isPlatformAdminUser(viewerUser)) {
        return {
          id: student.id,
          full_name: student.full_name,
          role: student.role,
          institution_id: student.institution_id,
        };
      }
      const viewerInstitution =
        (viewerUser as any).institutionId ?? (viewer as any).institution_id;
      if (!viewerInstitution || student.institution_id !== viewerInstitution) {
        throw new ForbiddenException(
          'You can only view DSA progress for students in your institution.',
        );
      }
      return {
        id: student.id,
        full_name: student.full_name,
        role: student.role,
        institution_id: student.institution_id,
      };
    }

    // Legacy shape { role, institution_id }
    if (viewer?.role === 'super_admin') {
      return {
        id: student.id,
        full_name: student.full_name,
        role: student.role,
        institution_id: student.institution_id,
      };
    }
    if (!viewer?.institution_id || student.institution_id !== viewer.institution_id) {
      throw new ForbiddenException(
        'You can only view DSA progress for students in your institution.',
      );
    }
    return {
      id: student.id,
      full_name: student.full_name,
      role: student.role,
      institution_id: student.institution_id,
    };
  }

  async getLeaderboard(institutionId: string, limit = 20) {
    const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
    const students = await this.db
      .query<any>(
        `select a.id, a.full_name
           from core.accounts a
           join core.institution_memberships m
             on m.account_id = a.id and m.status = 'active'
          where m.institution_id = $1::uuid
            and (m.legacy_role = 'student' or m.persona = 'student')`,
        [institutionId],
      )
      .then((r) => r.rows);
    const studentIds = students.map((s: any) => s.id);
    if (!studentIds.length) return [];
    const rows = await this.db
      .query<any>(
        `select student_id, problem_id, status, best_score
           from prep.dsa_student_problem_progress
          where student_id = any($1::uuid[])`,
        [studentIds],
      )
      .then((r) => r.rows);

    const byStudent = new Map<string, Map<string, { solved: boolean; best: number }>>();
    for (const r of rows ?? []) {
      if (!byStudent.has(r.student_id)) byStudent.set(r.student_id, new Map());
      const probs = byStudent.get(r.student_id)!;
      const cur = probs.get(r.problem_id) ?? { solved: false, best: 0 };
      if (r.status === 'solved') cur.solved = true;
      cur.best = Math.max(cur.best, r.best_score ?? 0);
      probs.set(r.problem_id, cur);
    }
    const nameById = new Map(students.map((s: any) => [s.id, s.full_name]));
    return Array.from(byStudent.entries())
      .map(([studentId, probs]) => {
        let total_points = 0;
        let problems_solved = 0;
        for (const p of probs.values()) {
          if (p.solved) {
            problems_solved++;
            total_points += p.best;
          }
        }
        return {
          student_id: studentId,
          full_name: nameById.get(studentId) ?? null,
          total_points,
          problems_solved,
        };
      })
      .sort((a, b) => b.total_points - a.total_points || b.problems_solved - a.problems_solved)
      .slice(0, safeLimit);
  }
}
