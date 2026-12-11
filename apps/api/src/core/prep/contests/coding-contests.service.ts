import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service';
import { DsaSubmissionService } from '../dsa/services/dsa-submission.service';
import { DsaProblemService } from '../dsa/services/dsa-problem.service';
import { CodeExecutionService } from '../dsa/services/code-execution.service';
import { RunCodeDto } from '../dsa/dto/run-code.dto';
import { SubmitCodeDto } from '../dsa/dto/submit-code.dto';
import {
  CreateCodingContestDto,
  UpdateCodingContestDto,
} from './dto/coding-contest.dto';

type ContestStatus = 'draft' | 'upcoming' | 'live' | 'completed';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

@Injectable()
export class CodingContestsService {
  private readonly logger = new Logger(CodingContestsService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly submissionService: DsaSubmissionService,
    private readonly problemService: DsaProblemService,
    private readonly codeExecution: CodeExecutionService,
  ) {}

  private contestStatus(contest: any): ContestStatus {
    if (!contest?.is_published) return 'draft';
    const now = Date.now();
    const startsAt = contest.starts_at ? new Date(contest.starts_at).getTime() : null;
    const endsAt = contest.ends_at ? new Date(contest.ends_at).getTime() : null;
    if (startsAt && now < startsAt) return 'upcoming';
    if (endsAt && now > endsAt) return 'completed';
    return 'live';
  }

  private effectiveDeadline(contest: any, participant: any): string | null {
    if (!participant?.deadline_at) return contest?.ends_at ?? null;
    const participantEnd = new Date(participant.deadline_at).getTime();
    const contestEnd = contest?.ends_at
      ? new Date(contest.ends_at).getTime()
      : Infinity;
    return new Date(Math.min(participantEnd, contestEnd)).toISOString();
  }

  private assertShape(dto: any, existing?: any) {
    const startsAt = dto.starts_at ?? existing?.starts_at;
    const endsAt = dto.ends_at ?? existing?.ends_at;
    if (!startsAt || !endsAt) {
      throw new BadRequestException('Contest start and end times are required.');
    }
    if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
      throw new BadRequestException('Contest end time must be after the start time.');
    }
    return { startsAt, endsAt };
  }

  private async normalizeProblems(problems: any[]) {
    if (!Array.isArray(problems) || problems.length === 0) {
      throw new BadRequestException('Select at least one DSA problem.');
    }
    const seen = new Set<string>();
    for (const item of problems) {
      if (!item?.problem_id) {
        throw new BadRequestException('Every contest problem needs a problem_id.');
      }
      if (seen.has(item.problem_id)) {
        throw new BadRequestException('A problem can only appear once in a contest.');
      }
      seen.add(item.problem_id);
    }
    const ids = Array.from(seen);
    const data = await this.db
      .query<any>(
        `select id, points, is_active, is_published
           from prep.dsa_problems where id = any($1::uuid[])`,
        [ids],
      )
      .then((r) => r.rows);

    const problemMap = new Map(
      data.map((problem: any) => [problem.id, problem]),
    );
    const invalid = ids.filter((id) => {
      const problem: any = problemMap.get(id);
      return !problem || !problem.is_active || !problem.is_published;
    });
    if (invalid.length) {
      throw new BadRequestException(
        'Some selected problems are missing, inactive or unpublished.',
      );
    }

    return problems.map((item, index) => {
      const problem: any = problemMap.get(item.problem_id);
      return {
        problem_id: item.problem_id,
        points:
          item.points !== undefined
            ? Math.max(0, Math.trunc(Number(item.points)))
            : Number(problem.points ?? 10),
        sort_order: Number(item.sort_order ?? (index + 1) * 1000),
      };
    });
  }

  private async replaceProblems(contestId: string, rows: any[]) {
    await this.db.query(
      `delete from prep.coding_contest_problems where contest_id = $1::uuid`,
      [contestId],
    );
    for (const row of rows) {
      await this.db.query(
        `insert into prep.coding_contest_problems (contest_id, problem_id, points, sort_order)
         values ($1::uuid,$2::uuid,$3,$4)`,
        [contestId, row.problem_id, row.points, row.sort_order],
      );
    }
  }

  // ─── Admin ──────────────────────────────────────────────────────────────

  async listAdminContests(filters: {
    search?: string;
    status?: string;
    institutionId?: string;
  }) {
    const where: string[] = [];
    const params: unknown[] = [];
    if (filters.institutionId) {
      params.push(filters.institutionId);
      where.push(`institution_id = $${params.length}::uuid`);
    }
    if (filters.search) {
      params.push(`%${filters.search}%`);
      where.push(`title ilike $${params.length}`);
    }
    const contests = await this.db
      .query<any>(
        `select * from prep.coding_contests
          ${where.length ? `where ${where.join(' and ')}` : ''}
          order by starts_at desc`,
        params,
      )
      .then((r) => r.rows);

    const ids = contests.map((contest: any) => contest.id);
    let problemRows: any[] = [];
    let participantRows: any[] = [];
    if (ids.length) {
      [problemRows, participantRows] = await Promise.all([
        this.db
          .query<any>(
            `select contest_id, points from prep.coding_contest_problems where contest_id = any($1::uuid[])`,
            [ids],
          )
          .then((r) => r.rows),
        this.db
          .query<any>(
            `select contest_id, status from prep.coding_contest_participants where contest_id = any($1::uuid[])`,
            [ids],
          )
          .then((r) => r.rows),
      ]);
    }

    const problemCount = new Map<string, number>();
    const maxScore = new Map<string, number>();
    for (const row of problemRows) {
      problemCount.set(row.contest_id, (problemCount.get(row.contest_id) ?? 0) + 1);
      maxScore.set(row.contest_id, (maxScore.get(row.contest_id) ?? 0) + Number(row.points ?? 0));
    }
    const participantCount = new Map<string, number>();
    for (const row of participantRows) {
      participantCount.set(
        row.contest_id,
        (participantCount.get(row.contest_id) ?? 0) + 1,
      );
    }

    const rows = contests
      .map((contest: any) => ({
        ...contest,
        status: this.contestStatus(contest),
        problem_count: problemCount.get(contest.id) ?? 0,
        max_score: maxScore.get(contest.id) ?? 0,
        participant_count: participantCount.get(contest.id) ?? 0,
      }))
      .filter((contest: any) =>
        filters.status ? contest.status === filters.status : true,
      );

    return { contests: rows };
  }

  async getAdminContest(contestId: string) {
    const contest = await this.db.maybeOne<any>(
      `select * from prep.coding_contests where id = $1::uuid limit 1`,
      [contestId],
    );
    if (!contest) throw new NotFoundException('Contest not found');

    const links = await this.db
      .query<any>(
        `select problem_id, points, sort_order
           from prep.coding_contest_problems
          where contest_id = $1::uuid order by sort_order asc`,
        [contestId],
      )
      .then((r) => r.rows);
    const ids = links.map((link: any) => link.problem_id);
    let problemMap = new Map<string, any>();
    if (ids.length) {
      const problems = await this.db
        .query<any>(
          `select id, title, slug, short_description, difficulty, points, is_active, is_published, level_id
             from prep.dsa_problems where id = any($1::uuid[])`,
          [ids],
        )
        .then((r) => r.rows);
      problemMap = new Map(problems.map((problem: any) => [problem.id, problem]));
    }

    const questions = links
      .map((link: any) => {
        const problem: any = problemMap.get(link.problem_id);
        if (!problem) return null;
        return {
          ...problem,
          contest_points: Number(link.points ?? 0),
          sort_order: link.sort_order,
        };
      })
      .filter(Boolean);

    const rows = await this.db
      .query<any>(
        `select status, total_score, solved_count
           from prep.coding_contest_participants where contest_id = $1::uuid`,
        [contestId],
      )
      .then((r) => r.rows);

    return {
      contest: {
        ...contest,
        status: this.contestStatus(contest),
        problem_count: questions.length,
        max_score: questions.reduce(
          (sum: number, item: any) => sum + Number(item.contest_points ?? 0),
          0,
        ),
        participant_count: rows.length,
        average_score: rows.length
          ? rows.reduce(
              (sum: number, row: any) => sum + Number(row.total_score ?? 0),
              0,
            ) / rows.length
          : 0,
      },
      problems: questions,
    };
  }

  async createAdminContest(dto: CreateCodingContestDto, userId: string) {
    const { startsAt, endsAt } = this.assertShape(dto);
    const problems = await this.normalizeProblems(dto.problems);

    let contest: any;
    try {
      contest = await this.db.one<any>(
        `insert into prep.coding_contests
           (title, slug, description, institution_id, starts_at, ends_at,
            duration_seconds, is_published, created_by)
         values ($1,$2,$3,$4::uuid,$5,$6,$7,$8,$9::uuid)
         returning *`,
        [
          dto.title,
          `${slugify(dto.title) || 'contest'}-${Date.now().toString(36)}`,
          dto.description ?? null,
          dto.institution_id ?? null,
          startsAt,
          endsAt,
          Number(dto.duration_seconds ?? 7200),
          !!dto.is_published,
          userId,
        ],
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }

    await this.replaceProblems(contest.id, problems);
    return this.getAdminContest(contest.id);
  }

  async updateAdminContest(contestId: string, dto: UpdateCodingContestDto) {
    const existing = await this.db.maybeOne<any>(
      `select * from prep.coding_contests where id = $1::uuid limit 1`,
      [contestId],
    );
    if (!existing) throw new NotFoundException('Contest not found');

    const { startsAt, endsAt } = this.assertShape(dto, existing);
    const patch: any = {
      starts_at: startsAt,
      ends_at: endsAt,
      updated_at: new Date().toISOString(),
    };
    if (dto.title !== undefined) patch.title = dto.title;
    if (dto.description !== undefined) patch.description = dto.description;
    if (dto.institution_id !== undefined) {
      patch.institution_id = dto.institution_id ?? null;
    }
    if (dto.duration_seconds !== undefined) {
      patch.duration_seconds = Number(dto.duration_seconds);
    }
    if (dto.is_published !== undefined) patch.is_published = !!dto.is_published;

    if (dto.problems !== undefined) {
      const cnt = await this.db.one<any>(
        `select count(*)::text as count from prep.coding_contest_participants where contest_id = $1::uuid`,
        [contestId],
      );
      if (Number(cnt.count ?? 0) > 0) {
        throw new BadRequestException(
          'Problems are locked because students have already joined this contest.',
        );
      }
      const problems = await this.normalizeProblems(dto.problems);
      await this.replaceProblems(contestId, problems);
    }

    const cols = Object.keys(patch);
    const sets = cols.map((c, i) => `${c} = $${i + 2}`);
    try {
      await this.db.query(
        `update prep.coding_contests set ${sets.join(', ')} where id = $1::uuid`,
        [contestId, ...cols.map((c) => patch[c])],
      );
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
    return this.getAdminContest(contestId);
  }

  async deleteAdminContest(contestId: string) {
    const existing = await this.db.maybeOne<any>(
      `select id from prep.coding_contests where id = $1::uuid limit 1`,
      [contestId],
    );
    if (!existing) throw new NotFoundException('Contest not found');
    const cnt = await this.db.one<any>(
      `select count(*)::text as count from prep.coding_contest_participants where contest_id = $1::uuid`,
      [contestId],
    );
    if (Number(cnt.count ?? 0) > 0) {
      throw new BadRequestException(
        'This contest has participants and cannot be deleted. Unpublish it instead.',
      );
    }
    await this.db.query(`delete from prep.coding_contests where id = $1::uuid`, [
      contestId,
    ]);
    return { id: contestId, deleted: true };
  }

  async listProblemBank() {
    const [courses, chapters, levels, problems] = await Promise.all([
      this.db
        .query<any>(
          `select id, title, slug from prep.dsa_courses order by created_at asc`,
        )
        .then((r) => r.rows),
      this.db
        .query<any>(
          `select id, course_id, title, sort_order from prep.dsa_chapters order by sort_order asc`,
        )
        .then((r) => r.rows),
      this.db
        .query<any>(
          `select id, chapter_id, title, sort_order from prep.dsa_levels order by sort_order asc`,
        )
        .then((r) => r.rows),
      this.db
        .query<any>(
          `select id, title, slug, short_description, difficulty, points, sort_order, is_active, is_published, level_id
             from prep.dsa_problems
            where is_active = true and is_published = true
            order by sort_order asc`,
        )
        .then((r) => r.rows),
    ]);

    return {
      courses: courses.map((course: any) => ({
        ...course,
        chapters: chapters
          .filter((chapter: any) => chapter.course_id === course.id)
          .map((chapter: any) => ({
            ...chapter,
            levels: levels
              .filter((level: any) => level.chapter_id === chapter.id)
              .map((level: any) => ({
                ...level,
                problems: problems.filter(
                  (problem: any) => problem.level_id === level.id,
                ),
              })),
          })),
      })),
    };
  }

  // ─── Student ────────────────────────────────────────────────────────────

  private async loadContest(contestId: string) {
    const contest = await this.db.maybeOne<any>(
      `select * from prep.coding_contests
        where id = $1::uuid and is_published = true limit 1`,
      [contestId],
    );
    if (!contest) throw new NotFoundException('Contest not found');
    return contest;
  }

  private assertAccess(contest: any, institutionId: string | null) {
    if (
      contest.institution_id &&
      contest.institution_id !== institutionId
    ) {
      throw new NotFoundException('Contest not found');
    }
  }

  async listStudentContests(institutionId: string | null, userId: string) {
    const contests = institutionId
      ? await this.db
          .query<any>(
            `select * from prep.coding_contests
              where is_published = true
                and (institution_id is null or institution_id = $1::uuid)
              order by starts_at asc`,
            [institutionId],
          )
          .then((r) => r.rows)
      : await this.db
          .query<any>(
            `select * from prep.coding_contests
              where is_published = true and institution_id is null
              order by starts_at asc`,
          )
          .then((r) => r.rows);

    const ids = contests.map((contest: any) => contest.id);
    let problemRows: any[] = [];
    let participantRows: any[] = [];
    if (ids.length) {
      [problemRows, participantRows] = await Promise.all([
        this.db
          .query<any>(
            `select contest_id, points from prep.coding_contest_problems where contest_id = any($1::uuid[])`,
            [ids],
          )
          .then((r) => r.rows),
        this.db
          .query<any>(
            `select contest_id, status, total_score, solved_count, joined_at, deadline_at, last_accepted_at
               from prep.coding_contest_participants
              where user_id = $1::uuid and contest_id = any($2::uuid[])`,
            [userId, ids],
          )
          .then((r) => r.rows),
      ]);
    }
    const problemCount = new Map<string, number>();
    const maxScore = new Map<string, number>();
    for (const row of problemRows) {
      problemCount.set(row.contest_id, (problemCount.get(row.contest_id) ?? 0) + 1);
      maxScore.set(row.contest_id, (maxScore.get(row.contest_id) ?? 0) + Number(row.points ?? 0));
    }
    const participantMap = new Map(
      participantRows.map((row: any) => [row.contest_id, row]),
    );

    return {
      contests: contests.map((contest: any) => {
        const status = this.contestStatus(contest);
        const participant: any = participantMap.get(contest.id) ?? null;
        return {
          ...contest,
          status,
          problem_count: problemCount.get(contest.id) ?? 0,
          max_score: maxScore.get(contest.id) ?? 0,
          my_participant: participant,
          can_join: status === 'live' && !participant,
        };
      }),
    };
  }

  async getStudentContest(
    contestId: string,
    institutionId: string | null,
    userId: string,
  ) {
    const contest = await this.loadContest(contestId);
    this.assertAccess(contest, institutionId);
    const status = this.contestStatus(contest);

    const links = await this.db
      .query<any>(
        `select problem_id, points, sort_order
           from prep.coding_contest_problems
          where contest_id = $1::uuid order by sort_order asc`,
        [contestId],
      )
      .then((r) => r.rows);
    const ids = links.map((link: any) => link.problem_id);
    let problemMap = new Map<string, any>();
    if (ids.length) {
      const problems = await this.db
        .query<any>(
          `select id, title, slug, short_description, difficulty, points, level_id
             from prep.dsa_problems where id = any($1::uuid[])`,
          [ids],
        )
        .then((r) => r.rows);
      problemMap = new Map(problems.map((problem: any) => [problem.id, problem]));
    }

    const participant = await this.db.maybeOne<any>(
      `select * from prep.coding_contest_participants
        where contest_id = $1::uuid and user_id = $2::uuid limit 1`,
      [contestId, userId],
    );

    let solved = new Set<string>();
    let awardedByProblem = new Map<string, number>();
    if (participant) {
      const submissions = await this.db
        .query<any>(
          `select problem_id, is_accepted, contest_points
             from prep.coding_contest_submissions
            where contest_id = $1::uuid and user_id = $2::uuid`,
          [contestId, userId],
        )
        .then((r) => r.rows);
      const acceptedRows = submissions.filter((row: any) => row.is_accepted);
      solved = new Set(acceptedRows.map((row: any) => row.problem_id));
      awardedByProblem = new Map(
        acceptedRows.map((row: any) => [row.problem_id, Number(row.contest_points ?? 0)]),
      );
    }

    const problems = links
      .map((link: any) => {
        const problem: any = problemMap.get(link.problem_id);
        if (!problem) return null;
        return {
          ...problem,
          contest_points: Number(link.points ?? 0),
          sort_order: link.sort_order,
          solved: solved.has(link.problem_id),
          points_awarded: awardedByProblem.get(link.problem_id) ?? 0,
        };
      })
      .filter(Boolean);

    const deadlineAt = participant
      ? this.effectiveDeadline(contest, participant)
      : null;

    return {
      contest: {
        ...contest,
        status,
        problem_count: problems.length,
        max_score: problems.reduce(
          (sum: number, item: any) => sum + Number(item.contest_points ?? 0),
          0,
        ),
        can_join: status === 'live' && !participant,
      },
      problems,
      participant: participant
        ? {
            ...participant,
            deadline_at: deadlineAt,
            remaining_seconds: deadlineAt
              ? Math.max(
                  0,
                  Math.floor((new Date(deadlineAt).getTime() - Date.now()) / 1000),
                )
              : 0,
          }
        : null,
    };
  }

  async joinContest(
    contestId: string,
    userId: string,
    institutionId: string | null,
  ) {
    const contest = await this.loadContest(contestId);
    this.assertAccess(contest, institutionId);
    const status = this.contestStatus(contest);
    if (status === 'upcoming') {
      throw new BadRequestException('This contest has not started yet.');
    }
    if (status === 'completed' || status === 'draft') {
      throw new BadRequestException('This contest has already ended.');
    }

    const existing = await this.db.maybeOne<any>(
      `select * from prep.coding_contest_participants
        where contest_id = $1::uuid and user_id = $2::uuid limit 1`,
      [contestId, userId],
    );
    if (existing) {
      return this.getStudentContest(contestId, institutionId, userId);
    }

    const deadline = new Date(
      Math.min(
        Date.now() + Number(contest.duration_seconds ?? 7200) * 1000,
        new Date(contest.ends_at).getTime(),
      ),
    ).toISOString();

    try {
      await this.db.query(
        `insert into prep.coding_contest_participants
           (contest_id, user_id, institution_id, status, deadline_at)
         values ($1::uuid,$2::uuid,$3::uuid,'in_progress',$4)`,
        [contestId, userId, institutionId ?? null, deadline],
      );
    } catch (e: any) {
      if (e.code !== '23505') {
        throw new BadRequestException(e.message);
      }
    }
    return this.getStudentContest(contestId, institutionId, userId);
  }

  private async requireActiveParticipant(contestId: string, userId: string) {
    const contest = await this.loadContest(contestId);
    const participant = await this.db.maybeOne<any>(
      `select * from prep.coding_contest_participants
        where contest_id = $1::uuid and user_id = $2::uuid limit 1`,
      [contestId, userId],
    );
    if (!participant) {
      throw new BadRequestException('Join the contest before submitting code.');
    }
    const deadlineAt = this.effectiveDeadline(contest, participant);
    if (!deadlineAt || Date.now() > new Date(deadlineAt).getTime() + 30_000) {
      throw new BadRequestException('Your contest time has ended.');
    }
    return { contest, participant, deadlineAt };
  }

  private async requireContestProblem(contestId: string, problemId: string) {
    const link = await this.db.maybeOne<any>(
      `select problem_id, points, sort_order
         from prep.coding_contest_problems
        where contest_id = $1::uuid and problem_id = $2::uuid limit 1`,
      [contestId, problemId],
    );
    if (!link) {
      throw new NotFoundException('Problem is not part of this contest.');
    }
    return link;
  }

  async runContestProblem(
    contestId: string,
    problemId: string,
    userId: string,
    dto: RunCodeDto,
  ) {
    await this.requireActiveParticipant(contestId, userId);
    await this.requireContestProblem(contestId, problemId);

    const language = await this.db.maybeOne<any>(
      `select slug, version, execution_language
         from prep.dsa_languages where id = $1::uuid limit 1`,
      [dto.language_id],
    );
    if (!language) throw new BadRequestException('Language not found');
    const mapped = this.codeExecution.mapLanguageToPiston(
      language.execution_language ?? language.slug,
      language.version,
    );

    if (dto.custom_input !== undefined) {
      const result = await this.codeExecution.execute({
        language: mapped.language,
        version: mapped.version,
        sourceCode: dto.source_code,
        stdin: dto.custom_input,
      });
      return {
        mode: 'custom',
        stdout: result.stdout,
        stderr: result.stderr || result.compile_output,
        exit_code: result.exitCode,
      };
    }

    const testCases = await this.problemService.getPublicTestCases(problemId);
    if (!testCases.length) {
      const result = await this.codeExecution.execute({
        language: mapped.language,
        version: mapped.version,
        sourceCode: dto.source_code,
        stdin: '',
      });
      return {
        mode: 'custom',
        stdout: result.stdout,
        stderr: result.stderr || result.compile_output || null,
        exit_code: result.exitCode,
        message:
          result.exitCode !== 0
            ? 'Your code produced an error. Check the output and try again.'
            : null,
      };
    }

    const results: any[] = [];
    for (const testCase of testCases) {
      const result = await this.codeExecution.execute({
        language: mapped.language,
        version: mapped.version,
        sourceCode: dto.source_code,
        stdin: testCase.input ?? '',
      });
      const actual = result.stdout.trimEnd();
      const expected = testCase.expected_output.trimEnd();
      results.push({
        test_case_id: testCase.id,
        input: testCase.input,
        expected,
        actual,
        passed: actual === expected,
        stderr: result.stderr || result.compile_output || null,
      });
    }

    return {
      mode: 'sample',
      results,
      passed: results.filter((item) => item.passed).length,
      total: results.length,
    };
  }

  async submitContestProblem(
    contestId: string,
    problemId: string,
    userId: string,
    dto: SubmitCodeDto,
  ) {
    const { participant } = await this.requireActiveParticipant(
      contestId,
      userId,
    );
    const link = await this.requireContestProblem(contestId, problemId);
    const contestPoints = Number(link.points ?? 0);

    const result: any = await this.submissionService.submitCode(
      userId,
      problemId,
      dto,
    );
    const accepted = result.status === 'accepted';

    const priorAccepted = await this.db.maybeOne<any>(
      `select id from prep.coding_contest_submissions
        where contest_id = $1::uuid and problem_id = $2::uuid
          and user_id = $3::uuid and is_accepted = true
        limit 1`,
      [contestId, problemId, userId],
    );

    const alreadySolved = !!priorAccepted;
    let awarded = accepted && !alreadySolved ? contestPoints : 0;
    let alreadySolvedFinal = alreadySolved;
    const submittedAt = new Date().toISOString();

    const insertRow = async (points: number, isAccepted: boolean) => {
      await this.db.query(
        `insert into prep.coding_contest_submissions
           (contest_id, problem_id, user_id, language_id, source_code, status,
            passed_test_cases, total_test_cases, score, contest_points, is_accepted,
            dsa_submission_id, submitted_at)
         values ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5,$6,$7,$8,$9,$10,$11,$12::uuid,$13)`,
        [
          contestId,
          problemId,
          userId,
          dto.language_id,
          dto.source_code,
          result.status,
          result.passed_test_cases ?? 0,
          result.total_test_cases ?? 0,
          result.score ?? 0,
          points,
          isAccepted,
          result.submission_id ?? null,
          submittedAt,
        ],
      );
    };

    try {
      await insertRow(awarded, accepted);
    } catch (e: any) {
      if (e.code === '23505') {
        awarded = 0;
        alreadySolvedFinal = true;
        try {
          await insertRow(0, false);
        } catch (retryError: any) {
          throw new BadRequestException(retryError.message);
        }
      } else {
        throw new BadRequestException(e.message);
      }
    }

    let totalScore = Number(participant.total_score ?? 0);
    let solvedCount = Number(participant.solved_count ?? 0);
    if (awarded > 0) {
      totalScore += awarded;
      solvedCount += 1;
      await this.db.query(
        `update prep.coding_contest_participants
            set total_score = $1, solved_count = $2, last_accepted_at = $3
          where id = $4::uuid`,
        [totalScore, solvedCount, submittedAt, participant.id],
      );
    }

    return {
      ...result,
      contest_id: contestId,
      problem_id: problemId,
      contest_points_awarded: awarded,
      contest_total_score: totalScore,
      contest_solved_count: solvedCount,
      already_solved: alreadySolvedFinal,
    };
  }

  async getLeaderboard(
    contestId: string,
    userId: string,
    institutionId: string | null,
  ) {
    const contest = await this.loadContest(contestId);
    this.assertAccess(contest, institutionId);

    const rows = await this.db
      .query<any>(
        `select id, user_id, status, total_score, solved_count, joined_at, last_accepted_at, submitted_at
           from prep.coding_contest_participants
          where contest_id = $1::uuid
          order by total_score desc, solved_count desc, last_accepted_at asc nulls last, joined_at asc`,
        [contestId],
      )
      .then((r) => r.rows);

    const userIds = Array.from(new Set(rows.map((row: any) => row.user_id)));
    let nameById = new Map<string, string>();
    if (userIds.length) {
      const users = await this.db
        .query<any>(
          `select id, full_name from core.accounts where id = any($1::uuid[])`,
          [userIds],
        )
        .then((r) => r.rows);
      nameById = new Map(
        users.map((user: any) => [user.id, user.full_name]),
      );
    }

    const countRes = await this.db.one<any>(
      `select count(*)::text as count from prep.coding_contest_problems where contest_id = $1::uuid`,
      [contestId],
    );
    const pointsRows = await this.db
      .query<any>(
        `select points from prep.coding_contest_problems where contest_id = $1::uuid`,
        [contestId],
      )
      .then((r) => r.rows);

    const entries = rows.map((row: any, index: number) => ({
      rank: index + 1,
      user_id: row.user_id,
      display_name: nameById.get(row.user_id) ?? 'Student',
      total_score: Number(row.total_score ?? 0),
      solved_count: Number(row.solved_count ?? 0),
      last_accepted_at: row.last_accepted_at,
      status: row.status,
      is_me: row.user_id === userId,
    }));

    return {
      contest_id: contestId,
      title: contest.title,
      problem_count: Number(countRes.count ?? 0),
      max_score: pointsRows.reduce(
        (sum: number, row: any) => sum + Number(row.points ?? 0),
        0,
      ),
      entries,
      me: entries.find((entry) => entry.is_me) ?? null,
    };
  }

  async getMySubmissions(contestId: string, userId: string) {
    await this.loadContest(contestId);
    const data = await this.db
      .query<any>(
        `select id, problem_id, language_id, status, passed_test_cases, total_test_cases, score, contest_points, is_accepted, submitted_at
           from prep.coding_contest_submissions
          where contest_id = $1::uuid and user_id = $2::uuid
          order by submitted_at desc`,
        [contestId, userId],
      )
      .then((r) => r.rows);
    return { submissions: data };
  }
}
