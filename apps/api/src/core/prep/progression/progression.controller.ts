import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ProgressionService } from './progression.service';
import { StudyActionDto, LeaderboardQueryDto } from './dto/progression.dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import {
  assertStudent,
  isInstitutionAdminUser,
  isTeacherUser,
} from '../../../common/utils/legacy-role';

@ApiTags('Progression')
@ApiBearerAuth()
@Controller('progression')
export class ProgressionController {
  constructor(private readonly progressionService: ProgressionService) {}

  private assertTeacherLike(user: AuthUser) {
    if (!isTeacherUser(user) && !isInstitutionAdminUser(user)) {
      throw new ForbiddenException('Teacher access required');
    }
  }

  @Get('me')
  @ApiOperation({
    summary: '[Student] My stats, level, achievements and daily challenge',
  })
  me(@CurrentUser() user: AuthUser, @Query('tz_offset') tzOffset?: string) {
    assertStudent(user);
    return this.progressionService.getMyStats(
      user.id,
      user.institutionId ?? undefined,
      Number(tzOffset) || 0,
    );
  }

  @Get('user/:userId')
  @ApiOperation({
    summary: "[Teacher/Admin] View a student's progression stats and level",
  })
  getStudentStats(
    @CurrentUser() user: AuthUser,
    @Param('userId') userId: string,
    @Query('tz_offset') tzOffset?: string,
  ) {
    this.assertTeacherLike(user);
    return this.progressionService.getStudentStats(
      user,
      userId,
      Number(tzOffset) || 0,
    );
  }

  @Get('achievements')
  @ApiOperation({ summary: '[Student] Achievement catalog + earned status' })
  achievements(@CurrentUser() user: AuthUser) {
    assertStudent(user);
    return this.progressionService.getAchievements(user.id);
  }

  @Post('study/summary')
  @ApiOperation({
    summary: '[Student] Mark AI summary as read (+XP, once per module)',
  })
  markSummaryRead(@Body() dto: StudyActionDto, @CurrentUser() user: AuthUser) {
    assertStudent(user);
    return this.progressionService.markSummaryRead(
      user.id,
      user.institutionId ?? '',
      dto.assessment_id,
      dto.timezone_offset ?? 0,
    );
  }

  @Post('study/flashcards')
  @ApiOperation({
    summary: '[Student] Mark flashcards as practiced (+XP, once per module)',
  })
  markFlashcardsCompleted(
    @Body() dto: StudyActionDto,
    @CurrentUser() user: AuthUser,
  ) {
    assertStudent(user);
    return this.progressionService.markFlashcardsCompleted(
      user.id,
      user.institutionId ?? '',
      dto.assessment_id,
      dto.timezone_offset ?? 0,
    );
  }

  @Get('leaderboard')
  @ApiOperation({
    summary: '[Student] Leaderboard scoped by institution/department/class',
  })
  leaderboard(@Query() query: LeaderboardQueryDto, @CurrentUser() user: AuthUser) {
    assertStudent(user);
    return this.progressionService.getLeaderboard(
      user.id,
      user.institutionId ?? '',
      {
        scope: query.scope ?? 'institution',
        scopeId: query.scopeId,
        period: query.period ?? 'all',
        limit: query.limit ?? 50,
      },
    );
  }

  @Get('teacher/class/:classId/overview')
  @ApiOperation({
    summary:
      '[Teacher] Per-class engagement overview: streaks, XP, at-risk students',
  })
  teacherClassOverview(
    @Param('classId') classId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertTeacherLike(user);
    return this.progressionService.getTeacherClassOverview(user.id, classId);
  }
}
