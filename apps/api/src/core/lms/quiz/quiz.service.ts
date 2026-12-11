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
} from '../../../common/utils/legacy-role';
import { AiService } from '../ai/ai.service';
import {
  GenerateQuizDto,
  CreateQuizDto,
  UpdateQuizDto,
  JoinContestDto,
  SubmitAnswerDto,
} from './dto/quiz.dto';

@Injectable()
export class QuizService {
  private readonly logger = new Logger(QuizService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly ai: AiService,
  ) {}

  private async insertQuestions(quizId: string, questions: any[]) {
    for (const q of questions) {
      let question: any;
      try {
        question = await this.db.one<any>(
          `insert into lms.quiz_questions
             (quiz_id, question_text, question_type, position, points, explanation)
           values ($1::uuid,$2,$3,$4,$5,$6)
           returning *`,
          [
            quizId,
            q.questionText ?? q.question,
            q.questionType ?? 'mcq',
            q.position,
            q.points,
            q.explanation ?? null,
          ],
        );
      } catch (err) {
        throw new InternalServerErrorException((err as Error).message);
      }
      const options = q.options ?? [];
      for (const opt of options) {
        try {
          await this.db.query(
            `insert into lms.quiz_question_options
               (question_id, option_text, position, is_correct)
             values ($1::uuid,$2,$3,$4)`,
            [
              question.id,
              typeof opt === 'string' ? opt : opt.optionText ?? opt.option_text,
              typeof opt === 'string' ? options.indexOf(opt) + 1 : opt.position,
              typeof opt === 'string' ? false : opt.isCorrect ?? opt.is_correct ?? false,
            ],
          );
        } catch (err) {
          throw new InternalServerErrorException((err as Error).message);
        }
      }
    }
  }

  async generateQuiz(user: AuthUser, dto: GenerateQuizDto) {
    assertTeacher(user);
    const teacherId = user.id;
    const aiQuestions = await this.ai.generateQuizQuestions(
      dto.topic,
      dto.subject,
      dto.count,
      dto.difficulty,
    );

    let quiz: any;
    try {
      quiz = await this.db.one<any>(
        `insert into lms.quizzes (teacher_id, subject_id, title, topic, difficulty, status)
         values ($1::uuid,$2::uuid,$3,$4,$5,'draft')
         returning *`,
        [teacherId, dto.subjectId || null, dto.title, dto.topic, dto.difficulty],
      );
    } catch (err) {
      throw new InternalServerErrorException((err as Error).message);
    }

    const normalized = aiQuestions.map((q, i) => ({
      question: q.question,
      questionText: q.question,
      position: i + 1,
      points: q.points,
      explanation: q.explanation,
      options: q.options.map((optText, optIdx) => ({
        optionText: optText,
        position: optIdx + 1,
        isCorrect: optIdx === q.correctOption,
      })),
    }));
    await this.insertQuestions(quiz.id, normalized);

    return this.getQuiz(quiz.id, user);
  }

  async createQuiz(user: AuthUser, dto: CreateQuizDto) {
    assertTeacher(user);
    const teacherId = user.id;
    let quiz: any;
    try {
      quiz = await this.db.one<any>(
        `insert into lms.quizzes (teacher_id, subject_id, title, topic, description, difficulty, status)
         values ($1::uuid,$2::uuid,$3,$4,$5,$6,'ready')
         returning *`,
        [
          teacherId,
          dto.subjectId || null,
          dto.title,
          dto.topic ?? null,
          dto.description ?? null,
          dto.difficulty,
        ],
      );
    } catch (err) {
      throw new InternalServerErrorException((err as Error).message);
    }

    await this.insertQuestions(quiz.id, dto.questions as any[]);

    return this.getQuiz(quiz.id, user);
  }

  async getTeacherQuizzes(user: AuthUser) {
    assertTeacher(user);
    const rows = await this.db
      .query<any>(
        `select q.*,
                (select count(*)::int from lms.quiz_questions qq where qq.quiz_id = q.id) as quiz_questions_count,
                coalesce((select jsonb_agg(jsonb_build_object('count', c)) from (select count(*) as c from lms.quiz_questions qq where qq.quiz_id = q.id) c), '[]'::jsonb) as quiz_questions
           from lms.quizzes q
          where q.teacher_id = $1::uuid
          order by q.created_at desc`,
        [user.id],
      )
      .then((r) => r.rows);
    // Legacy shape: quiz_questions(count) embed. The aggregated json above
    // approximates the PostgREST embed [{count}]; keep count column too.
    return rows.map((row) => ({
      ...row,
      quiz_questions: [{ count: row.quiz_questions_count ?? 0 }],
    }));
  }

  async getQuiz(id: string, user: AuthUser) {
    assertTeacher(user);
    const quiz = await this.db.maybeOne<any>(
      `select * from lms.quizzes where id = $1::uuid and teacher_id = $2::uuid`,
      [id, user.id],
    );
    if (!quiz) throw new NotFoundException('Quiz not found or unauthorized');

    const questions = await this.db
      .query<any>(
        `select * from lms.quiz_questions where quiz_id = $1::uuid order by position asc`,
        [id],
      )
      .then((r) => r.rows);

    const enriched: any[] = [];
    for (const q of questions) {
      const options = await this.db
        .query<any>(
          `select * from lms.quiz_question_options where question_id = $1::uuid order by position asc`,
          [q.id],
        )
        .then((r) => r.rows);
      enriched.push({ ...q, quiz_question_options: options });
    }

    return { ...quiz, quiz_questions: enriched };
  }

  async updateQuiz(user: AuthUser, id: string, dto: UpdateQuizDto) {
    assertTeacher(user);
    const teacherId = user.id;
    const quiz = await this.db.maybeOne<any>(
      `select id from lms.quizzes where id = $1::uuid and teacher_id = $2::uuid`,
      [id, teacherId],
    );
    if (!quiz) throw new NotFoundException('Quiz not found or unauthorized');

    const sets: string[] = [];
    const params: unknown[] = [];
    if (dto.title !== undefined) { params.push(dto.title); sets.push(`title = $${params.length}`); }
    if (dto.topic !== undefined) { params.push(dto.topic); sets.push(`topic = $${params.length}`); }
    if (dto.description !== undefined) { params.push(dto.description); sets.push(`description = $${params.length}`); }
    if (dto.difficulty !== undefined) { params.push(dto.difficulty); sets.push(`difficulty = $${params.length}`); }
    if (dto.status !== undefined) { params.push(dto.status); sets.push(`status = $${params.length}`); }
    sets.push(`updated_at = now()`);
    params.push(id);
    try {
      await this.db.query(
        `update lms.quizzes set ${sets.join(', ')} where id = $${params.length}::uuid`,
        params,
      );
    } catch (err) {
      throw new InternalServerErrorException((err as Error).message);
    }

    if (dto.questions) {
      const oldQuestions = await this.db
        .query<{ id: string }>(
          `select id from lms.quiz_questions where quiz_id = $1::uuid`,
          [id],
        )
        .then((r) => r.rows);
      if (oldQuestions.length > 0) {
        await this.db.query(
          `delete from lms.quiz_question_options where question_id = any($1::uuid[])`,
          [oldQuestions.map((q) => q.id)],
        );
      }
      await this.db.query(`delete from lms.quiz_questions where quiz_id = $1::uuid`, [id]);
      await this.insertQuestions(id, dto.questions as any[]);
    }

    return this.getQuiz(id, user);
  }

  async deleteQuiz(user: AuthUser, id: string) {
    assertTeacher(user);
    const teacherId = user.id;
    const activeContests = await this.db
      .query<any>(
        `select id from lms.quiz_contests where quiz_id = $1::uuid and status = any($2::text[])`,
        [id, ['waiting', 'active']],
      )
      .then((r) => r.rows);

    if (activeContests.length > 0) {
      throw new BadRequestException('Cannot delete quiz with active contests');
    }

    const oldQuestions = await this.db
      .query<{ id: string }>(
        `select id from lms.quiz_questions where quiz_id = $1::uuid`,
        [id],
      )
      .then((r) => r.rows);
    if (oldQuestions.length > 0) {
      await this.db.query(
        `delete from lms.quiz_question_options where question_id = any($1::uuid[])`,
        [oldQuestions.map((q) => q.id)],
      );
    }
    await this.db.query(`delete from lms.quiz_questions where quiz_id = $1::uuid`, [id]);

    try {
      await this.db.query(
        `delete from lms.quizzes where id = $1::uuid and teacher_id = $2::uuid`,
        [id, teacherId],
      );
    } catch (err) {
      throw new InternalServerErrorException((err as Error).message);
    }
    return { success: true };
  }

  private async generateUniqueCode(): Promise<string> {
    for (let attempt = 0; attempt < 10; attempt++) {
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      const data = await this.db.maybeOne<any>(
        `select id from lms.quiz_contests where contest_code = $1 and status = 'waiting' limit 1`,
        [code],
      );
      if (!data) return code;
    }
    throw new InternalServerErrorException(
      'Could not generate unique contest code',
    );
  }

  async createContest(user: AuthUser, quizId: string) {
    assertTeacher(user);
    const teacherId = user.id;
    // Verify the quiz belongs to the teacher (legacy did not check, but
    // tenant scoping via teacher_id is required by Selaura conventions).
    const quiz = await this.db.maybeOne<any>(
      `select id from lms.quizzes where id = $1::uuid and teacher_id = $2::uuid`,
      [quizId, teacherId],
    );
    if (!quiz) throw new NotFoundException('Quiz not found or unauthorized');

    const code = await this.generateUniqueCode();
    let contest: any;
    try {
      contest = await this.db.one<any>(
        `insert into lms.quiz_contests (quiz_id, teacher_id, contest_code, status)
         values ($1::uuid,$2::uuid,$3,'waiting')
         returning *`,
        [quizId, teacherId, code],
      );
    } catch (err) {
      throw new InternalServerErrorException((err as Error).message);
    }
    const quizRow = await this.db.maybeOne<any>(
      `select * from lms.quizzes where id = $1::uuid`,
      [quizId],
    );
    return { ...contest, quizzes: quizRow };
  }

  async getContest(contestId: string) {
    const contest = await this.db.maybeOne<any>(
      `select * from lms.quiz_contests where id = $1::uuid`,
      [contestId],
    );
    if (!contest) throw new NotFoundException('Contest not found');
    const quiz = contest.quiz_id
      ? await this.db.maybeOne<any>(
          `select * from lms.quizzes where id = $1::uuid`,
          [contest.quiz_id],
        )
      : null;
    return { ...contest, quizzes: quiz };
  }

  async joinContest(user: AuthUser, dto: JoinContestDto) {
    assertStudent(user);
    const studentId = user.id;
    const contest = await this.db.maybeOne<any>(
      `select * from lms.quiz_contests where contest_code = $1 and status = 'waiting'`,
      [dto.contestCode],
    );
    if (!contest) {
      throw new NotFoundException('Active contest with this code not found');
    }

    try {
      const data = await this.db.one<any>(
        `insert into lms.quiz_contest_participants (contest_id, student_id)
         values ($1::uuid,$2::uuid)
         returning *`,
        [contest.id, studentId],
      );
      const participant = await this.enrichParticipant(data);
      return { contest, participant };
    } catch (err: any) {
      if (err?.code === '23505') {
        const existing = await this.db.maybeOne<any>(
          `select * from lms.quiz_contest_participants
            where contest_id = $1::uuid and student_id = $2::uuid`,
          [contest.id, studentId],
        );
        const participant = existing ? await this.enrichParticipant(existing) : existing;
        return { contest, participant };
      }
      throw new InternalServerErrorException(err?.message ?? 'Failed to join contest');
    }
  }

  private async enrichParticipant(row: any) {
    if (!row) return row;
    const user = await this.db.maybeOne<any>(
      `select full_name from core.accounts where id = $1::uuid`,
      [row.student_id],
    );
    return {
      ...row,
      users: user ? { full_name: user.full_name } : null,
    };
  }

  async startContest(user: AuthUser, contestId: string) {
    assertTeacher(user);
    const teacherId = user.id;
    const contest = await this.db.maybeOne<any>(
      `select id from lms.quiz_contests where id = $1::uuid and teacher_id = $2::uuid`,
      [contestId, teacherId],
    );
    if (!contest) throw new ForbiddenException('Not authorized');

    const data = await this.db.one<any>(
      `update lms.quiz_contests set status = 'active', current_question = 1, started_at = now()
        where id = $1::uuid returning *`,
      [contestId],
    );
    return data;
  }

  async getCurrentQuestion(contestId: string, participantId?: string) {
    const contest = await this.db.maybeOne<any>(
      `select quiz_id, current_question, status from lms.quiz_contests where id = $1::uuid`,
      [contestId],
    );
    if (!contest) throw new NotFoundException('Contest not found');
    if (contest.status !== 'active')
      throw new BadRequestException('Contest is not active');
    if (!contest.current_question)
      throw new BadRequestException('No current question');

    const question = await this.db.maybeOne<any>(
      `select * from lms.quiz_questions
        where quiz_id = $1::uuid and position = $2`,
      [contest.quiz_id, contest.current_question],
    );
    if (!question) throw new NotFoundException('Question not found');

    const options = await this.db
      .query<any>(
        `select id, option_text, position from lms.quiz_question_options
          where question_id = $1::uuid order by position asc`,
        [question.id],
      )
      .then((r) => r.rows);

    return { ...question, quiz_question_options: options };
  }

  async getContestParticipant(contestId: string, studentId: string) {
    const data = await this.db.maybeOne<any>(
      `select * from lms.quiz_contest_participants
        where contest_id = $1::uuid and student_id = $2::uuid`,
      [contestId, studentId],
    );
    if (!data) return null;
    return this.enrichParticipant(data);
  }

  async getContestParticipants(contestId: string) {
    const rows = await this.db
      .query<any>(
        `select * from lms.quiz_contest_participants
          where contest_id = $1::uuid order by joined_at asc`,
        [contestId],
      )
      .then((r) => r.rows);
    const enriched: any[] = [];
    for (const row of rows) enriched.push(await this.enrichParticipant(row));
    return enriched;
  }

  async getContestParticipantCount(contestId: string) {
    const row = await this.db.one<{ count: number }>(
      `select count(*)::int as count from lms.quiz_contest_participants where contest_id = $1::uuid`,
      [contestId],
    );
    return row.count || 0;
  }

  async getCurrentQuestionForClient(contestId: string) {
    const contest = await this.db.maybeOne<any>(
      `select quiz_id, current_question, status from lms.quiz_contests where id = $1::uuid`,
      [contestId],
    );
    if (!contest) throw new NotFoundException('Contest not found');
    if (contest.status !== 'active')
      throw new BadRequestException('Contest is not active');
    if (!contest.current_question)
      throw new BadRequestException('No current question');

    const question = await this.db.maybeOne<any>(
      `select id, question_text, position, points from lms.quiz_questions
        where quiz_id = $1::uuid and position = $2`,
      [contest.quiz_id, contest.current_question],
    );
    if (!question) throw new NotFoundException('Question not found');

    const options = await this.db
      .query<any>(
        `select id, option_text, position from lms.quiz_question_options
          where question_id = $1::uuid order by position asc`,
        [question.id],
      )
      .then((r) => r.rows);

    const countRow = await this.db.one<{ count: number }>(
      `select count(*)::int as count from lms.quiz_questions where quiz_id = $1::uuid`,
      [contest.quiz_id],
    );

    return {
      id: question.id,
      question_text: question.question_text,
      question_number: question.position,
      total_questions: countRow.count || 0,
      points: question.points,
      timer: 20,
      options: (options || []).map((o) => ({
        id: o.id,
        option_text: o.option_text,
        position: o.position,
      })),
    };
  }

  async submitAnswer(user: AuthUser, dto: SubmitAnswerDto & { contestId: string }) {
    assertStudent(user);
    const studentId = user.id;
    const contest = await this.db.maybeOne<any>(
      `select quiz_id, current_question, status from lms.quiz_contests where id = $1::uuid`,
      [dto.contestId],
    );
    if (!contest || contest.status !== 'active')
      throw new BadRequestException('Contest is not active');

    const participant = await this.db.maybeOne<any>(
      `select id, score, correct_answers, wrong_answers from lms.quiz_contest_participants
        where contest_id = $1::uuid and student_id = $2::uuid`,
      [dto.contestId, studentId],
    );
    if (!participant)
      throw new ForbiddenException('Not a participant in this contest');

    const question = await this.db.maybeOne<any>(
      `select id, position, points from lms.quiz_questions where id = $1::uuid`,
      [dto.questionId],
    );
    if (!question) throw new NotFoundException('Question not found');
    if (question.position !== contest.current_question) {
      throw new BadRequestException('Can only answer the current question');
    }

    const option = await this.db.maybeOne<any>(
      `select id, is_correct from lms.quiz_question_options
        where id = $1::uuid and question_id = $2::uuid`,
      [dto.selectedOptionId, dto.questionId],
    );
    if (!option) throw new BadRequestException('Invalid option selected');

    const pointsAwarded = option.is_correct ? question.points : 0;

    try {
      await this.db.query(
        `insert into lms.quiz_answers
           (contest_id, participant_id, question_id, selected_option_id, is_correct, points_awarded, response_time_ms)
         values ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5,$6,$7)`,
        [
          dto.contestId,
          participant.id,
          dto.questionId,
          dto.selectedOptionId,
          option.is_correct,
          pointsAwarded,
          dto.responseTimeMs || 0,
        ],
      );
    } catch (err: any) {
      if (err?.code === '23505')
        throw new BadRequestException(
          'Answer already submitted for this question',
        );
      throw new InternalServerErrorException(err?.message ?? 'Failed to submit answer');
    }

    await this.db.query(
      `update lms.quiz_contest_participants set
         score = $2, correct_answers = $3, wrong_answers = $4
       where id = $1::uuid`,
      [
        participant.id,
        participant.score + pointsAwarded,
        participant.correct_answers + (option.is_correct ? 1 : 0),
        participant.wrong_answers + (!option.is_correct ? 1 : 0),
      ],
    );

    return { isCorrect: option.is_correct, pointsAwarded };
  }

  async nextQuestion(user: AuthUser, contestId: string) {
    assertTeacher(user);
    const contest = await this.db.maybeOne<any>(
      `select id, current_question from lms.quiz_contests
        where id = $1::uuid and teacher_id = $2::uuid`,
      [contestId, user.id],
    );
    if (!contest) throw new ForbiddenException('Not authorized');

    const data = await this.db.one<any>(
      `update lms.quiz_contests set current_question = $2 where id = $1::uuid returning *`,
      [contestId, (contest.current_question || 0) + 1],
    );
    return data;
  }

  async endContest(user: AuthUser, contestId: string) {
    assertTeacher(user);
    const contest = await this.db.maybeOne<any>(
      `select id from lms.quiz_contests where id = $1::uuid and teacher_id = $2::uuid`,
      [contestId, user.id],
    );
    if (!contest) throw new ForbiddenException('Not authorized');

    const data = await this.db.one<any>(
      `update lms.quiz_contests set status = 'completed', ended_at = now()
        where id = $1::uuid returning *`,
      [contestId],
    );

    const participants = await this.db
      .query<any>(
        `select id, score from lms.quiz_contest_participants
          where contest_id = $1::uuid order by score desc`,
        [contestId],
      )
      .then((r) => r.rows);

    for (let i = 0; i < participants.length; i++) {
      await this.db.query(
        `update lms.quiz_contest_participants set rank = $2, completed_at = now() where id = $1::uuid`,
        [participants[i].id, i + 1],
      );
    }

    return data;
  }

  async getLeaderboard(contestId: string) {
    const rows = await this.db
      .query<any>(
        `select p.id, p.score, p.rank, p.student_id,
                jsonb_build_object('full_name', a.full_name) as users
           from lms.quiz_contest_participants p
           left join core.accounts a on a.id = p.student_id
          where p.contest_id = $1::uuid
          order by p.score desc`,
        [contestId],
      )
      .then((r) => r.rows);
    return rows.map((row) => {
      const { student_id: _sid, ...rest } = row;
      return rest;
    });
  }

  async getAnswersSince(
    contestId: string,
    since?: string,
    limitInput: any = 100,
    questionId?: string,
  ): Promise<{
    answers: any[];
    cursor: string;
    hasMore: boolean;
  }> {
    const limit = Math.max(1, Math.min(500, Number(limitInput) || 100));
    const cursor = new Date().toISOString();

    const params: unknown[] = [contestId];
    let where = `a.contest_id = $1::uuid`;
    if (questionId) {
      params.push(questionId);
      where += ` and a.question_id = $${params.length}::uuid`;
    }
    if (since) {
      params.push(since);
      where += ` and a.submitted_at > $${params.length}`;
    }
    params.push(limit + 1);

    const rows = await this.db
      .query<any>(
        `select a.*,
                jsonb_build_object('id', p.id, 'score', p.score, 'rank', p.rank,
                  'users', jsonb_build_object('full_name', acc.full_name)) as quiz_contest_participants
           from lms.quiz_answers a
           join lms.quiz_contest_participants p on p.id = a.participant_id
           left join core.accounts acc on acc.id = p.student_id
          where ${where}
          order by a.submitted_at asc
          limit $${params.length}`,
        params,
      )
      .then((r) => r.rows);

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    return {
      answers: page,
      cursor: hasMore
        ? new Date(new Date(page[page.length - 1].submitted_at).getTime() - 1).toISOString()
        : cursor,
      hasMore,
    };
  }

  async getContestResults(user: AuthUser, contestId: string) {
    assertTeacher(user);
    const contest = await this.getContest(contestId);
    if (contest.teacher_id !== user.id)
      throw new ForbiddenException('Not authorized');

    const leaderboard = await this.getLeaderboard(contestId);

    const answersRaw = await this.db
      .query<any>(
        `select a.*,
                jsonb_build_object('position', q.position) as quiz_questions,
                jsonb_build_object('users', jsonb_build_object('full_name', acc.full_name)) as quiz_contest_participants
           from lms.quiz_answers a
           left join lms.quiz_questions q on q.id = a.question_id
           left join lms.quiz_contest_participants p on p.id = a.participant_id
           left join core.accounts acc on acc.id = p.student_id
          where a.contest_id = $1::uuid`,
        [contestId],
      )
      .then((r) => r.rows);

    return { contest, leaderboard, answers: answersRaw };
  }

  async getStudentQuizHistory(user: AuthUser) {
    assertStudent(user);
    const rows = await this.db
      .query<any>(
        `select p.*,
                jsonb_build_object('id', c.id, 'quiz_id', c.quiz_id, 'teacher_id', c.teacher_id, 'contest_code', c.contest_code, 'status', c.status, 'current_question', c.current_question, 'started_at', c.started_at, 'ended_at', c.ended_at, 'created_at', c.created_at,
                  'quizzes', jsonb_build_object('title', q.title, 'subject_id', q.subject_id)) as quiz_contests
           from lms.quiz_contest_participants p
           join lms.quiz_contests c on c.id = p.contest_id
           left join lms.quizzes q on q.id = c.quiz_id
          where p.student_id = $1::uuid
          order by p.joined_at desc`,
        [user.id],
      )
      .then((r) => r.rows);
    return rows;
  }

  async getTeacherContests(user: AuthUser) {
    assertTeacher(user);
    const rows = await this.db
      .query<any>(
        `select c.*,
                jsonb_build_object('title', q.title, 'subject_id', q.subject_id) as quizzes,
                (select count(*)::int from lms.quiz_contest_participants p where p.contest_id = c.id) as participant_count
           from lms.quiz_contests c
           left join lms.quizzes q on q.id = c.quiz_id
          where c.teacher_id = $1::uuid
          order by c.created_at desc`,
        [user.id],
      )
      .then((r) => r.rows);
    return rows.map((row) => ({
      ...row,
      quiz_contest_participants: [{ count: row.participant_count ?? 0 }],
    }));
  }
}
