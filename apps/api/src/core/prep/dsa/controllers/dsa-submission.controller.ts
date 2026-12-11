import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { DsaSubmissionService } from '../services/dsa-submission.service';
import { DsaProgressService } from '../services/dsa-progress.service';
import { RunCodeDto } from '../dto/run-code.dto';
import { SubmitCodeDto } from '../dto/submit-code.dto';
import { CurrentUser } from '../../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../../common/interfaces/auth-user.interface';
import { assertStudent } from '../../../../common/utils/legacy-role';

@ApiTags('DSA - Submissions')
@ApiBearerAuth()
@Controller('dsa')
export class DsaSubmissionController {
  constructor(
    private readonly submissionService: DsaSubmissionService,
    private readonly progressService: DsaProgressService,
  ) {}

  private assertInstitutionStudent(user: AuthUser) {
    assertStudent(user);
    if (!user?.institutionId) {
      throw new ForbiddenException(
        'DSA practice is only available to students within an institution.',
      );
    }
  }

  @Post('problems/:problemId/run')
  @ApiOperation({
    summary:
      '[Student] Run code against sample/public test cases. Does NOT award points.',
  })
  runCode(
    @Param('problemId') problemId: string,
    @Body() dto: RunCodeDto,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.submissionService.runCode(user.id, problemId, dto);
  }

  @Post('problems/:problemId/submit')
  @ApiOperation({
    summary:
      '[Student] Submit code against all test cases. Awards points on first solve.',
  })
  submitCode(
    @Param('problemId') problemId: string,
    @Body() dto: SubmitCodeDto,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.submissionService.submitCode(user.id, problemId, dto);
  }

  @Get('progress/me')
  @ApiOperation({ summary: '[Student] My full problem progress' })
  @ApiQuery({ name: 'languageId', required: false })
  @ApiQuery({ name: 'courseId', required: false })
  @ApiQuery({ name: 'chapterId', required: false })
  @ApiQuery({ name: 'levelId', required: false })
  getMyProgress(
    @CurrentUser() user: AuthUser,
    @Query('languageId') languageId?: string,
    @Query('courseId') courseId?: string,
    @Query('chapterId') chapterId?: string,
    @Query('levelId') levelId?: string,
    @Query('course_id') courseIdSnake?: string,
    @Query('chapter_id') chapterIdSnake?: string,
    @Query('level_id') levelIdSnake?: string,
  ) {
    this.assertInstitutionStudent(user);
    return this.progressService.getMyProgress(user.id, languageId, {
      courseId: courseId ?? courseIdSnake,
      chapterId: chapterId ?? chapterIdSnake,
      levelId: levelId ?? levelIdSnake,
    });
  }

  @Get('progress/me/summary')
  @ApiOperation({
    summary:
      '[Student] My DSA totals — overall points plus the best single language',
  })
  getMySummary(@CurrentUser() user: AuthUser) {
    this.assertInstitutionStudent(user);
    return this.progressService.getMySummary(user.id);
  }

  @Get('overview/me')
  @ApiOperation({
    summary:
      '[Student] Bulk DSA curriculum overview — courses + chapter progress + summary in one call',
  })
  getOverview(@CurrentUser() user: AuthUser) {
    this.assertInstitutionStudent(user);
    return this.progressService.getOverview(user.id);
  }

  @Get('chapters/:chapterId/curriculum/me')
  @ApiOperation({
    summary:
      '[Student] Chapter curriculum — levels + problems + progress in one call',
  })
  getChapterCurriculum(
    @Param('chapterId') chapterId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.progressService.getChapterCurriculum(user.id, chapterId);
  }

  @Get('courses/:courseId/progress/me')
  @ApiOperation({
    summary: '[Student] Chapter-level progress summary for a course',
  })
  getChapterProgress(
    @Param('courseId') courseId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.progressService.getChapterProgress(user.id, courseId);
  }

  @Get('submissions/me')
  @ApiOperation({ summary: '[Student] My submission history (paginated)' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  getMySubmissions(
    @CurrentUser() user: AuthUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    this.assertInstitutionStudent(user);
    return this.submissionService.getMySubmissions(
      user.id,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
  }

  @Get('problems/:problemId/submissions')
  @ApiOperation({ summary: '[Student] My submissions for a specific problem' })
  getProblemSubmissions(
    @Param('problemId') problemId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.submissionService.getProblemSubmissions(user.id, problemId);
  }
}
