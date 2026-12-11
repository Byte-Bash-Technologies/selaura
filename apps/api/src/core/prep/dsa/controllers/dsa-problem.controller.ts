import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { DsaProblemService } from '../services/dsa-problem.service';

@ApiTags('DSA - Problems')
@ApiBearerAuth()
@Controller('dsa')
export class DsaProblemController {
  constructor(private readonly problemService: DsaProblemService) {}

  @Get('levels/:levelId/problems')
  @ApiOperation({
    summary: 'List published problems in a level (ordered by sort_order)',
  })
  listProblems(@Param('levelId') levelId: string) {
    return this.problemService.listProblems(levelId);
  }

  @Get('problems/:problemId')
  @ApiOperation({
    summary: 'Get problem detail (no hidden test cases, no solution code)',
  })
  getProblem(@Param('problemId') problemId: string) {
    return this.problemService.getProblem(problemId, false);
  }

  @Get('problems/:problemId/language-content')
  @ApiOperation({
    summary: 'Get language-specific starter code for this problem',
  })
  @ApiQuery({ name: 'language_id', required: true })
  getLanguageContent(
    @Param('problemId') problemId: string,
    @Query('language_id') languageId: string,
  ) {
    return this.problemService.getLanguageContent(problemId, languageId);
  }

  @Get('tags')
  @ApiOperation({ summary: 'List all DSA tags' })
  listTags() {
    return this.problemService.listTags();
  }
}
