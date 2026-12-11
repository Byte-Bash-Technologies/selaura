import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AptitudeService } from './aptitude.service';
import { CompleteNodeDto, StartPracticeDto, StartSpeedDto, SubmitAnswerDto, SubmitPracticeDto, SubmitTimedAttemptDto } from './dto/aptitude.dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import { assertStudent } from '../../../common/utils/legacy-role';

@ApiTags('Aptitude')
@ApiBearerAuth()
@Controller('aptitude')
export class AptitudeController {
  constructor(private readonly aptitudeService: AptitudeService) {}

  /** Aptitude is only available to students who belong to an institution. */
  private assertInstitutionStudent(user: AuthUser) {
    assertStudent(user);
    if (!user?.institutionId) {
      throw new ForbiddenException(
        'Aptitude practice is only available to students within an institution.',
      );
    }
  }

  // ─── Catalogue ────────────────────────────────────────────────────────────

  @Get('units')
  @ApiOperation({ summary: '[Student] List active aptitude units' })
  getUnits(@CurrentUser() user: AuthUser) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.getUnits();
  }

  @Get('overview/me')
  @ApiOperation({
    summary: '[Student] Aptitude stats plus per-unit progress for the feed',
  })
  getOverview(@CurrentUser() user: AuthUser) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.getOverview(user.id);
  }

  // ─── Unit & node detail ──────────────────────────────────────────────────

  @Get('units/:unitId')
  @ApiOperation({ summary: '[Student] Unit detail with sequential node states' })
  getUnitDetail(
    @Param('unitId', ParseUUIDPipe) unitId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.getUnitDetail(unitId, user.id);
  }

  @Get('nodes/:nodeId')
  @ApiOperation({
    summary: '[Student] Node concept cards, questions and my attempts',
  })
  getNodeDetail(
    @Param('nodeId', ParseUUIDPipe) nodeId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.getNodeDetail(nodeId, user.id);
  }

  // ─── Attempts & completion ───────────────────────────────────────────────

  @Post('nodes/:nodeId/submit')
  @ApiOperation({
    summary:
      '[Student] Submit an answer. Unlimited retries; answer revealed after 2 wrong attempts.',
  })
  submitAnswer(
    @Param('nodeId', ParseUUIDPipe) nodeId: string,
    @Body() dto: SubmitAnswerDto,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.submitAnswer(
      user.id,
      nodeId,
      dto.question_id,
      dto.answer,
    );
  }

  @Post('nodes/:nodeId/complete')
  @ApiOperation({
    summary:
      '[Student] Complete a node once every question has been answered correctly',
  })
  completeNode(
    @Param('nodeId', ParseUUIDPipe) nodeId: string,
    @Body() dto: CompleteNodeDto,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.completeNode(
      user.id,
      user.institutionId ?? null,
      nodeId,
      dto.tz_offset_minutes ?? 0,
    );
  }

  // ─── Progress & leaderboard ──────────────────────────────────────────────

  // ─── Practice arena & speed modes ──────────────────────────────────────

  @Post('practice/start')
  @ApiOperation({ summary: '[Student] Start a practice session' })
  startPractice(@Body() dto: StartPracticeDto, @CurrentUser() user: AuthUser) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.startPractice(user.id, user.institutionId!, dto);
  }

  @Post('practice/:sessionId/submit')
  @ApiOperation({ summary: '[Student] Submit a practice session' })
  submitPractice(
    @Param('sessionId', ParseUUIDPipe) sessionId: string,
    @Body() dto: SubmitPracticeDto,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.submitPractice(user.id, sessionId, dto.answers);
  }

  @Post('speed/start')
  @ApiOperation({ summary: '[Student] Start a speed and accuracy mode' })
  startSpeed(@Body() dto: StartSpeedDto, @CurrentUser() user: AuthUser) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.startSpeed(user.id, user.institutionId!, dto.mode, dto.unit_id);
  }

  @Post('speed/:runId/submit')
  @ApiOperation({ summary: '[Student] Submit a speed run' })
  submitSpeed(
    @Param('runId', ParseUUIDPipe) runId: string,
    @Body() dto: SubmitPracticeDto,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.submitSpeed(user.id, runId, dto.answers);
  }

  // ─── Mock tests & contests ─────────────────────────────────────────────

  @Get('mock-tests')
  @ApiOperation({ summary: '[Student] List published aptitude mock tests' })
  getMockTests(@CurrentUser() user: AuthUser) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.getMockTests(user.institutionId!);
  }

  @Post('mock-tests/:testId/start')
  @ApiOperation({ summary: '[Student] Start a mock test attempt' })
  startMockTest(
    @Param('testId', ParseUUIDPipe) testId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.startMockTest(user.id, user.institutionId!, testId);
  }

  @Post('mock-tests/:testId/submit')
  @ApiOperation({ summary: '[Student] Submit a mock test attempt' })
  submitMockTest(
    @Param('testId', ParseUUIDPipe) testId: string,
    @Body() dto: SubmitTimedAttemptDto,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.submitMockTest(
      user.id,
      user.institutionId!,
      testId,
      dto,
    );
  }

  @Get('contests')
  @ApiOperation({ summary: '[Student] List aptitude contests' })
  getContests(@CurrentUser() user: AuthUser) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.getContests(user.institutionId!, user.id);
  }

  @Get('contests/:contestId/leaderboard')
  @ApiOperation({ summary: '[Student] Aptitude contest leaderboard' })
  getContestLeaderboard(
    @Param('contestId', ParseUUIDPipe) contestId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.getContestLeaderboard(
      contestId,
      user.id,
      user.institutionId!,
    );
  }

  @Post('contests/:contestId/start')
  @ApiOperation({ summary: '[Student] Start an aptitude contest' })
  startContest(
    @Param('contestId', ParseUUIDPipe) contestId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.startContest(
      user.id,
      user.institutionId!,
      contestId,
    );
  }

  @Post('contests/:contestId/submit')
  @ApiOperation({ summary: '[Student] Submit an aptitude contest' })
  submitContest(
    @Param('contestId', ParseUUIDPipe) contestId: string,
    @Body() dto: SubmitPracticeDto,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.submitContest(user.id, contestId, dto.answers);
  }

  // ─── Mistakes, formulas & analytics ────────────────────────────────────

  @Get('mistakes')
  @ApiOperation({ summary: '[Student] List mistake-book questions' })
  getMistakes(@CurrentUser() user: AuthUser) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.getMistakes(user.id);
  }

  @Post('mistakes/:questionId/master')
  @ApiOperation({ summary: '[Student] Mark an aptitude mistake as mastered' })
  masterMistake(
    @Param('questionId', ParseUUIDPipe) questionId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.masterMistake(user.id, questionId);
  }

  @Get('formulas')
  @ApiOperation({ summary: '[Student] List formula and shortcut library entries' })
  getFormulas(@CurrentUser() user: AuthUser) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.getFormulas(user.id);
  }

  @Post('formulas/:shortcutId/save')
  @ApiOperation({ summary: '[Student] Save a formula or shortcut' })
  saveFormula(
    @Param('shortcutId', ParseUUIDPipe) shortcutId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.saveFormula(user.id, shortcutId);
  }

  @Delete('formulas/:shortcutId/save')
  @ApiOperation({ summary: '[Student] Remove a saved formula or shortcut' })
  unsaveFormula(
    @Param('shortcutId', ParseUUIDPipe) shortcutId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.unsaveFormula(user.id, shortcutId);
  }

  @Get('analytics/me')
  @ApiOperation({ summary: '[Student] Aptitude performance analytics' })
  getAnalytics(@CurrentUser() user: AuthUser) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.getAnalytics(user.id);
  }

  @Get('progress/:unitId')
  @ApiOperation({ summary: '[Student] Per-node progress for one unit' })
  getProgress(
    @Param('unitId', ParseUUIDPipe) unitId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.getProgress(unitId, user.id);
  }

  @Get('leaderboard/:unitId')
  @ApiOperation({
    summary: '[Student] Institution-scoped unit leaderboard',
  })
  getLeaderboard(
    @Param('unitId', ParseUUIDPipe) unitId: string,
    @CurrentUser() user: AuthUser,
  ) {
    this.assertInstitutionStudent(user);
    return this.aptitudeService.getLeaderboard(
      unitId,
      user.id,
      user.institutionId!,
    );
  }
}
