import { Injectable, Logger } from '@nestjs/common';

export interface CodeExecutionRequest {
  language: string; // e.g. 'java', 'python', 'c', 'cpp', 'javascript'
  version: string; // e.g. '17', '3.12'
  sourceCode: string;
  stdin?: string;
}

export interface CodeExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  executionTimeMs?: number;
  memoryKb?: number;
  compile_output?: string;
}

/**
 * CodeExecutionService — language-agnostic abstraction over any code execution
 * provider: self-hosted Docker API, Piston, Judge0, Kubernetes workers, etc.
 *
 * Priority:
 *   1. CODE_EXECUTION_URL  → your self-hosted Docker runner (set this in .env)
 *   2. PISTON_API_URL      → custom Piston instance
 *   3. https://emkc.org/api/v2/piston  → public Piston (fallback/dev)
 *
 * Switching provider = only this class needs to change.
 */
@Injectable()
export class CodeExecutionService {
  private readonly logger = new Logger(CodeExecutionService.name);

  private readonly executionApiUrl: string;
  /** true when using the self-hosted Docker runner (CODE_EXECUTION_URL is set) */
  private readonly useDockerApi: boolean;

  constructor() {
    if (process.env.CODE_EXECUTION_URL) {
      this.executionApiUrl = process.env.CODE_EXECUTION_URL;
      this.useDockerApi = true;
      this.logger.log(
        `Code execution: self-hosted Docker API @ ${this.executionApiUrl}`,
      );
    } else {
      this.executionApiUrl =
        process.env.PISTON_API_URL ?? 'https://emkc.org/api/v2/piston';
      this.useDockerApi = false;
      this.logger.log(`Code execution: Piston @ ${this.executionApiUrl}`);
    }
  }

  /**
   * Execute code with the configured provider.
   * Returns raw stdout/stderr — no business logic applied here.
   */
  async execute(req: CodeExecutionRequest): Promise<CodeExecutionResult> {
    this.logger.debug(
      `[${this.useDockerApi ? 'Docker' : 'Piston'}] ${req.language}@${req.version} stdin="${(req.stdin ?? '').substring(0, 60)}"`,
    );

    return this.useDockerApi
      ? this.executeViaDockerApi(req)
      : this.executeViaPiston(req);
  }

  // ─── Self-hosted Docker runner ────────────────────────────────────────────
  /**
   * Calls your Docker-based execution API.
   * Expected request body: { language, version, source_code, stdin }
   * Expected response:     { stdout, stderr, exit_code, execution_time_ms?, memory_kb? }
   *
   * Adjust the request/response mapping below if your Docker API uses a
   * different schema — this is the only place that needs changing.
   */
  private async executeViaDockerApi(
    req: CodeExecutionRequest,
  ): Promise<CodeExecutionResult> {
    try {
      const res = await fetch(`${this.executionApiUrl}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          language: req.language,
          version: req.version,
          source_code: req.sourceCode,
          stdin: req.stdin ?? '',
        }),
        signal: AbortSignal.timeout(25_000),
      });

      if (!res.ok) {
        const errText = await res.text();
        this.logger.error(`Docker API error ${res.status}: ${errText}`);
        return {
          stdout: '',
          stderr: `Execution service error: ${res.status}`,
          exitCode: -1,
        };
      }

      const data = await res.json();

      return {
        stdout: data.stdout ?? '',
        stderr: data.stderr ?? '',
        exitCode: data.exit_code ?? data.exitCode ?? 0,
        executionTimeMs: data.execution_time_ms ?? data.executionTimeMs,
        memoryKb: data.memory_kb ?? data.memoryKb,
        compile_output: data.compile_output ?? data.compile_error ?? undefined,
      };
    } catch (err: any) {
      this.logger.error(`Docker API threw: ${err.message}`);
      return {
        stdout: '',
        stderr: `Internal execution error: ${err.message}`,
        exitCode: -1,
      };
    }
  }

  // ─── Piston runner ────────────────────────────────────────────────────────
  private async executeViaPiston(
    req: CodeExecutionRequest,
  ): Promise<CodeExecutionResult> {
    try {
      const body = {
        language: req.language,
        version: req.version,
        files: [{ content: req.sourceCode }],
        stdin: req.stdin ?? '',
        compile_timeout: 10000,
        run_timeout: 3000,
        compile_memory_limit: -1,
        run_memory_limit: -1,
      };

      const res = await fetch(`${this.executionApiUrl}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20_000),
      });

      if (!res.ok) {
        const errText = await res.text();
        this.logger.error(`Piston error ${res.status}: ${errText}`);
        return {
          stdout: '',
          stderr: `Execution service error: ${res.status}`,
          exitCode: -1,
        };
      }

      const data = await res.json();
      const run = data?.run ?? {};
      const compile = data?.compile;

      return {
        stdout: run.stdout ?? '',
        stderr: run.stderr ?? '',
        exitCode: run.code ?? 0,
        compile_output: compile?.stderr ?? compile?.stdout ?? undefined,
      };
    } catch (err: any) {
      this.logger.error(`Piston threw: ${err.message}`);
      return {
        stdout: '',
        stderr: `Internal execution error: ${err.message}`,
        exitCode: -1,
      };
    }
  }

  // ─── Language mapping ─────────────────────────────────────────────────────
  /**
   * Maps our internal language slug → provider-specific identifier.
   * This is the only place to update when adding new languages.
   */
  mapLanguageToPiston(
    slug: string,
    version: string,
  ): { language: string; version: string } {
    const map: Record<string, { language: string; version: string }> = {
      java: { language: 'java', version: version || '15.0.2' },
      python: { language: 'python', version: version || '3.10.0' },
      c: { language: 'c', version: version || '10.2.0' },
      cpp: { language: 'c++', version: version || '10.2.0' },
      javascript: { language: 'javascript', version: version || '18.15.0' },
      typescript: { language: 'typescript', version: version || '5.0.3' },
    };

    return map[slug.toLowerCase()] ?? { language: slug, version };
  }
}
