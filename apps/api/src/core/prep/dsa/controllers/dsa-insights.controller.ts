import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { DsaProgressService } from '../services/dsa-progress.service';
import { DsaSubmissionService } from '../services/dsa-submission.service';
import { CurrentUser } from '../../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../../common/interfaces/auth-user.interface';
import {
  isInstitutionAdminUser,
  isPlatformAdminUser,
  isTeacherUser,
} from '../../../../common/utils/legacy-role';

@ApiTags('DSA - Insights')
@ApiBearerAuth()
@Controller('dsa/insights')
export class DsaInsightsController {
  constructor(
    private readonly progressService: DsaProgressService,
    private readonly submissionService: DsaSubmissionService,
  ) {}

  private assertStaff(user: AuthUser) {
    if (!isTeacherUser(user) && !isInstitutionAdminUser(user)) {
      throw new ForbiddenException('Teacher or admin access required');
    }
  }

  private assertInstitutionScope(user: AuthUser) {
    this.assertStaff(user);
    if (!isPlatformAdminUser(user) && !user?.institutionId) {
      throw new ForbiddenException(
        'DSA insights are only available within an institution.',
      );
    }
  }

  @Get('leaderboard')
  @ApiOperation({
    summary:
      '[Insights] Top students by DSA points in my institution (or ?institutionId for super-admin)',
  })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'institutionId', required: false })
  getLeaderboard(
    @CurrentUser() user: AuthUser,
    @Query('limit') limit?: string,
    @Query('institutionId') institutionId?: string,
  ) {
    this.assertInstitutionScope(user);
    const scope =
      isPlatformAdminUser(user) && institutionId
        ? institutionId
        : user.institutionId;
    if (!scope) throw new ForbiddenException('Missing institution scope.');
    return this.progressService.getLeaderboard(
      scope,
      limit ? Number(limit) : 20,
    );
  }

  @Get('students/:studentId/summary')
  @ApiOperation({ summary: '[Insights] DSA totals for one student' })
  async getStudentSummary(
    @Param('studentId') studentId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionScope(user);
    await this.progressService.assertViewerCanAccessStudent(user, studentId);
    return this.progressService.getMySummary(studentId);
  }

  @Get('students/:studentId/progress')
  @ApiOperation({ summary: '[Insights] Problem progress rows for one student' })
  @ApiQuery({ name: 'languageId', required: false })
  @ApiQuery({ name: 'courseId', required: false })
  @ApiQuery({ name: 'chapterId', required: false })
  @ApiQuery({ name: 'levelId', required: false })
  async getStudentProgress(
    @Param('studentId') studentId: string,
    @CurrentUser() user: AuthUser,
    @Query('languageId') languageId?: string,
    @Query('courseId') courseId?: string,
    @Query('chapterId') chapterId?: string,
    @Query('levelId') levelId?: string,
  ) {
    this.assertInstitutionScope(user);
    await this.progressService.assertViewerCanAccessStudent(user, studentId);
    return this.progressService.getMyProgress(studentId, languageId, {
      courseId,
      chapterId,
      levelId,
    });
  }

  @Get('students/:studentId/chapters/:courseId')
  @ApiOperation({
    summary: '[Insights] Chapter-level progress for one student',
  })
  async getStudentChapterProgress(
    @Param('studentId') studentId: string,
    @Param('courseId') courseId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionScope(user);
    await this.progressService.assertViewerCanAccessStudent(user, studentId);
    return this.progressService.getChapterProgress(studentId, courseId);
  }

  @Get('students/:studentId/submissions')
  @ApiOperation({ summary: '[Insights] Submission history for one student' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  async getStudentSubmissions(
    @Param('studentId') studentId: string,
    @CurrentUser() user: AuthUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    this.assertInstitutionScope(user);
    await this.progressService.assertViewerCanAccessStudent(user, studentId);
    return this.submissionService.getMySubmissions(
      studentId,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
  }
}
