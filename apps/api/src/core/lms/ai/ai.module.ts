import { Module } from '@nestjs/common';
import { AiService } from './ai.service';

/**
 * Ported from edumind-pro AiService (OpenRouter-backed AI helpers used by
 * assignment generation/grading, assessment + quiz generation and syllabus
 * parsing). Self-contained: ConfigService + fetch only.
 */
@Module({
  providers: [AiService],
  exports: [AiService],
})
export class AiModule {}
