import {
  BadRequestException,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { DatabaseService } from '../../../../database/database.service';
import { DsaProblemService } from './dsa-problem.service';
import { DsaProgressService } from './dsa-progress.service';
import { CodeExecutionService } from './code-execution.service';
import { RunCodeDto } from '../dto/run-code.dto';
import { SubmitCodeDto } from '../dto/submit-code.dto';
import { ProgressionService } from '../../progression/progression.service';

type SubmissionStatus =
  | 'queued'
  | 'running'
  | 'accepted'
  | 'wrong_answer'
  | 'runtime_error'
  | 'compile_error'
  | 'time_limit_exceeded'
  | 'internal_error';

@Injectable()
export class DsaSubmissionService {
  private readonly logger = new Logger(DsaSubmissionService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly problemService: DsaProblemService,
    private readonly progressService: DsaProgressService,
    private readonly codeExecution: CodeExecutionService,
    @Optional() private readonly progressionService?: ProgressionService,
  ) {}

  private async resolveLanguage(languageId: string) {
    const data = await this.db.maybeOne<any>(
      `select slug, version, execution_language
         from prep.dsa_languages where id = $1::uuid limit 1`,
      [languageId],
    );
    if (!data) throw new BadRequestException('Language not found');
    return data;
  }

  private async createSubmission(payload: {
    studentId: string;
    problemId: string;
    languageId: string;
    sourceCode: string;
    status: SubmissionStatus;
    passedTestCases?: number;
    totalTestCases?: number;
    score?: number;
    executionTimeMs?: number;
    memoryKb?: number;
  }) {
    try {
      return await this.db.one<any>(
        `insert into prep.dsa_submissions
           (student_id, problem_id, language_id, source_code, status,
            passed_test_cases, total_test_cases, score, execution_time_ms, memory_kb, submitted_at)
         values ($1::uuid,$2::uuid,$3::uuid,$4,$5,$6,$7,$8,$9,$10,now())
         returning *`,
        [
          payload.studentId,
          payload.problemId,
          payload.languageId,
          payload.sourceCode,
          payload.status,
          payload.passedTestCases ?? 0,
          payload.totalTestCases ?? 0,
          payload.score ?? 0,
          payload.executionTimeMs ?? null,
          payload.memoryKb ?? null,
        ],
      );
    } catch (err: any) {
      this.logger.error('Failed to persist submission:', err.message);
      return null;
    }
  }

  async runCode(studentId: string, problemId: string, dto: RunCodeDto) {
    const lang = await this.resolveLanguage(dto.language_id);
    const mapped = this.codeExecution.mapLanguageToPiston(
      lang.execution_language ?? lang.slug,
      lang.version,
    );

    await this.progressService.recordAttempt(
      studentId,
      problemId,
      dto.language_id,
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
        stdin: dto.custom_input ?? '',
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

    const results: {
      test_case_id: string;
      input: string | null;
      expected: string;
      actual: string;
      passed: boolean;
      stderr: string | null;
    }[] = [];
    for (const tc of testCases) {
      const result = await this.codeExecution.execute({
        language: mapped.language,
        version: mapped.version,
        sourceCode: dto.source_code,
        stdin: tc.input ?? '',
      });

      const actualOutput = result.stdout.trimEnd();
      const expectedOutput = tc.expected_output.trimEnd();
      const passed = actualOutput === expectedOutput;

      results.push({
        test_case_id: tc.id,
        input: tc.input,
        expected: expectedOutput,
        actual: actualOutput,
        passed,
        stderr: result.stderr || result.compile_output || null,
      });
    }

    return {
      mode: 'sample',
      results,
      passed: results.filter((r) => r.passed).length,
      total: results.length,
    };
  }

  async submitCode(studentId: string, problemId: string, dto: SubmitCodeDto) {
    const problem = await this.problemService.getProblemForSubmit(problemId);

    if (!problem.is_active || !problem.is_published) {
      throw new BadRequestException(
        'This problem is not available for submission.',
      );
    }

    const lang = await this.resolveLanguage(dto.language_id);
    const mapped = this.codeExecution.mapLanguageToPiston(
      lang.execution_language ?? lang.slug,
      lang.version,
    );

    const langPoints = await this.problemService.getLanguagePoints(
      problemId,
      dto.language_id,
    );
    const points = langPoints ?? (problem.points ?? 10);

    const testCases = await this.problemService.getAllTestCases(problemId);

    if (!testCases.length) {
      throw new BadRequestException(
        'No test cases configured for this problem.',
      );
    }

    await this.progressService.recordAttempt(
      studentId,
      problemId,
      dto.language_id,
    );

    let passedCount = 0;
    let compileError: string | null = null;
    let runtimeError: string | null = null;
    const totalTestCases = testCases.length;
    const failedTestCases: {
      input: string | null;
      expected: string;
      actual: string | null;
      stderr: string | null;
      is_hidden: boolean;
    }[] = [];

    for (const tc of testCases) {
      const result = await this.codeExecution.execute({
        language: mapped.language,
        version: mapped.version,
        sourceCode: dto.source_code,
        stdin: tc.input ?? '',
      });

      if (result.compile_output && result.exitCode !== 0 && passedCount === 0) {
        compileError = result.compile_output;
        failedTestCases.push({
          input: tc.input ?? '',
          expected: tc.expected_output,
          actual: result.stdout,
          stderr: result.compile_output,
          is_hidden: tc.is_hidden ?? false,
        });
        break;
      }

      if (result.exitCode !== 0 && result.stderr) {
        runtimeError = result.stderr;
        failedTestCases.push({
          input: tc.input ?? '',
          expected: tc.expected_output,
          actual: result.stdout,
          stderr: result.stderr,
          is_hidden: tc.is_hidden ?? false,
        });
        break;
      }

      const actualOutput = result.stdout.trimEnd();
      const expectedOutput = tc.expected_output.trimEnd();
      if (actualOutput === expectedOutput) {
        passedCount++;
      } else {
        failedTestCases.push({
          input: tc.input ?? '',
          expected: expectedOutput,
          actual: actualOutput,
          stderr: result.stderr || result.compile_output || null,
          is_hidden: tc.is_hidden ?? false,
        });
      }
    }

    let status: SubmissionStatus;
    if (compileError) {
      status = 'compile_error';
    } else if (runtimeError) {
      status = 'runtime_error';
    } else if (passedCount === totalTestCases) {
      status = 'accepted';
    } else {
      status = 'wrong_answer';
    }

    const score =
      status === 'accepted'
        ? points
        : Math.floor((passedCount / totalTestCases) * points);

    const submission: any = await this.createSubmission({
      studentId,
      problemId,
      languageId: dto.language_id,
      sourceCode: dto.source_code,
      status,
      passedTestCases: passedCount,
      totalTestCases,
      score,
    });

    let isFirstSolve = false;
    if (status === 'accepted') {
      const result = await this.progressService.markSolved(
        studentId,
        problemId,
        dto.language_id,
        score,
      );
      isFirstSolve = result.isFirstSolve;
    }

    try {
      if (this.progressionService) {
        await this.progressionService.recordDsaActivity(
          studentId,
          dto.timezone_offset_minutes ?? 0,
        );
      }
    } catch (err: any) {
      this.logger.warn(
        `record_dsa_activity failed for ${studentId}: ${err.message}`,
      );
    }

    return {
      submission_id: submission?.id,
      status,
      passed_test_cases: passedCount,
      total_test_cases: totalTestCases,
      score,
      is_first_solve: isFirstSolve,
      points_earned: isFirstSolve ? points : 0,
      error_message: compileError ?? runtimeError ?? null,
      failed_test_cases: failedTestCases,
    };
  }

  async getMySubmissions(studentId: string, page = 1, limit = 20) {
    const from = (page - 1) * limit;
    const [rowsRes, countRes] = await Promise.all([
      this.db.query<any>(
        `select id, problem_id, language_id, status, passed_test_cases, total_test_cases, score, submitted_at
           from prep.dsa_submissions
          where student_id = $1::uuid
          order by submitted_at desc
          limit $2 offset $3`,
        [studentId, limit, from],
      ),
      this.db.one<any>(
        `select count(*)::text as count from prep.dsa_submissions where student_id = $1::uuid`,
        [studentId],
      ),
    ]);
    return {
      submissions: rowsRes.rows,
      total: Number(countRes.count),
      page,
      limit,
    };
  }

  async getProblemSubmissions(studentId: string, problemId: string) {
    return this.db
      .query<any>(
        `select id, language_id, status, passed_test_cases, total_test_cases, score, submitted_at
           from prep.dsa_submissions
          where student_id = $1::uuid and problem_id = $2::uuid
          order by submitted_at desc`,
        [studentId, problemId],
      )
      .then((r) => r.rows);
  }
}
