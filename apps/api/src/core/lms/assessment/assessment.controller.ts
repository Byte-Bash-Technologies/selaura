import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { AssessmentService } from './assessment.service';
import {
  GenerateAssessmentDto,
  UpdateFlashcardsDto,
  PublishAssessmentDto,
  SubmitResponseDto,
  CreateTopicAssessmentDto,
  EditQuestionDto,
  ScheduleAssessmentDto,
  AskDoubtDto,
  UpdateAssessmentDto,
} from './dto/assessment.dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

@ApiTags('Assessments')
@ApiBearerAuth()
@Controller('assessments')
export class AssessmentController {
  constructor(private readonly assessmentService: AssessmentService) {}

  // ─── Teacher: Legacy Routes (kept for compatibility) ──────────────────────

  @Post('generate')
  @ApiOperation({ summary: '[Teacher] Legacy: AI-generate flashcard draft' })
  generate(@Body() dto: GenerateAssessmentDto, @CurrentUser() user: AuthUser) {
    return this.assessmentService.generateDraft(
      user,
      dto.subjectId,
      dto.subjectName,
      dto.unitId,
      dto.topicName,
      dto.count,
    );
  }

  @Patch(':id/flashcards')
  @ApiOperation({
    summary: '[Teacher] Legacy: Edit flashcards before publishing',
  })
  updateFlashcards(
    @Param('id') id: string,
    @Body() dto: UpdateFlashcardsDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assessmentService.updateFlashcards(user, id, dto.flashcards);
  }

  @Post(':id/publish')
  @ApiOperation({ summary: '[Teacher] Legacy: Publish assessment to students' })
  publishLegacy(
    @Param('id') id: string,
    @Body() dto: PublishAssessmentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assessmentService.publish(user, id, dto.section);
  }

  @Get('teacher')
  @ApiOperation({ summary: '[Teacher] List all my assessments' })
  myAssessments(@CurrentUser() user: AuthUser) {
    return this.assessmentService.getTeacherAssessments(user);
  }

  @Get('subject/:subjectId')
  @ApiOperation({
    summary: '[Teacher/Admin/Institution] List all assessments for a subject',
  })
  subjectAssessments(
    @Param('subjectId') subjectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assessmentService.getSubjectAssessments(user, subjectId);
  }

  // ─── Teacher: New Topic-Based Assessment Flow ─────────────────────────────

  @Post('create-topic')
  @ApiOperation({
    summary:
      '[Teacher] Create assessment with AI-generated questions from a topic',
  })
  createTopicAssessment(
    @Body() dto: CreateTopicAssessmentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assessmentService.createTopicAssessment(
      user,
      dto.subjectId,
      dto.subjectName,
      dto.unitId,
      dto.unitName,
      dto.topicName,
      dto.count ?? 10,
      dto.difficulty ?? 'mixed',
      dto.assessmentName,
      dto.durationMinutes ?? 30,
    );
  }

  @Get(':id/detail')
  @ApiOperation({ summary: '[Teacher] Get full assessment detail for review' })
  getDetail(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assessmentService.getAssessmentDetail(user, id);
  }

  @Patch(':id/questions/:questionId/approve')
  @ApiOperation({ summary: '[Teacher] Approve a single question' })
  approveQuestion(
    @Param('id') id: string,
    @Param('questionId') questionId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assessmentService.approveQuestion(user, id, questionId);
  }

  @Delete(':id/questions/:questionId')
  @ApiOperation({ summary: '[Teacher] Reject/remove a question' })
  rejectQuestion(
    @Param('id') id: string,
    @Param('questionId') questionId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assessmentService.rejectQuestion(user, id, questionId);
  }

  @Post(':id/questions/:questionId/regen')
  @ApiOperation({ summary: '[Teacher] Regenerate a single question via AI' })
  regenQuestion(
    @Param('id') id: string,
    @Param('questionId') questionId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assessmentService.regenQuestion(user, id, questionId);
  }

  @Patch(':id/questions/:questionId/edit')
  @ApiOperation({ summary: '[Teacher] Edit a question content' })
  editQuestion(
    @Param('id') id: string,
    @Param('questionId') questionId: string,
    @Body() dto: EditQuestionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assessmentService.editQuestion(user, id, questionId, dto);
  }

  @Patch(':id/summary')
  @ApiOperation({ summary: '[Teacher] Edit + approve the study summary' })
  updateSummary(
    @Param('id') id: string,
    @Body() body: any,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assessmentService.updateSummary(user, id, body);
  }

  @Patch(':id/study-flashcards')
  @ApiOperation({ summary: '[Teacher] Edit the study flashcards (Q&A)' })
  updateStudyFlashcards(
    @Param('id') id: string,
    @Body() body: any,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assessmentService.updateStudyFlashcards(
      user,
      id,
      body?.study_flashcards ?? body?.studyFlashcards ?? body?.flashcards ?? body,
    );
  }

  @Post(':id/approve-all')
  @ApiOperation({ summary: '[Teacher] Approve all draft questions at once' })
  approveAll(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assessmentService.approveAllQuestions(user, id);
  }

  @Post(':id/schedule')
  @ApiOperation({ summary: '[Teacher] Publish now or schedule for later' })
  scheduleOrPublish(
    @Param('id') id: string,
    @Body() dto: ScheduleAssessmentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assessmentService.publishAssessment(
      user,
      id,
      dto.scheduledAt,
      dto.section ?? 'all',
    );
  }

  @Post(':id/reschedule')
  @ApiOperation({
    summary:
      '[Teacher] Change scheduled time for a scheduled/published assessment',
  })
  reschedule(
    @Param('id') id: string,
    @Body('scheduledAt') scheduledAt: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assessmentService.rescheduleAssessment(user, id, scheduledAt);
  }

  @Post(':id/unpublish')
  @ApiOperation({
    summary: '[Teacher] Revert a scheduled/published assessment back to draft',
  })
  unpublish(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assessmentService.unpublishAssessment(user, id);
  }

  @Get('cron-status')
  @ApiOperation({ summary: 'Check if the auto-publish cron job is running' })
  cronStatus() {
    return this.assessmentService.getCronStatus();
  }

  @Get(':id/analytics')
  @ApiOperation({
    summary:
      '[Teacher/Admin] Assessment analytics — scores, completion, missed questions',
  })
  getAnalytics(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assessmentService.getAnalytics(user, id);
  }

  @Get(':id/analytics/summary')
  @ApiOperation({
    summary:
      '[Teacher/Admin] Cheap analytics change-detection for polling clients',
  })
  getAnalyticsSummary(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assessmentService.getAnalyticsSummary(user, id);
  }

  @Delete(':id')
  @ApiOperation({ summary: '[Teacher] Delete an entire assessment' })
  deleteAssessment(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assessmentService.deleteAssessment(user, id);
  }

  @Post(':id/duplicate')
  @ApiOperation({ summary: '[Teacher] Duplicate an assessment as a draft' })
  duplicateAssessment(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assessmentService.duplicateAssessment(user, id);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: '[Teacher] Update assessment status (legacy alias)' })
  updateAssessmentStatus(
    @Param('id') id: string,
    @Body() body: { status: 'draft' | 'published' | 'scheduled' | 'closed' },
    @CurrentUser() user: AuthUser,
  ) {
    return this.assessmentService.updateAssessment(user, id, { status: body.status });
  }

  @Patch(':id')
  @ApiOperation({ summary: '[Teacher] Update assessment metadata' })
  updateAssessment(
    @Param('id') id: string,
    @Body() dto: UpdateAssessmentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assessmentService.updateAssessment(user, id, dto);
  }

  // ─── Student Routes ───────────────────────────────────────────────────────

  @Get('student')
  @ApiOperation({
    summary: '[Student] Get published assessments for my enrolled subjects',
  })
  studentAssessments(@CurrentUser() user: AuthUser) {
    return this.assessmentService.getStudentAssessments(user);
  }

  @Get(':id/student-detail')
  @ApiOperation({ summary: '[Student] Get a single published assessment' })
  studentDetail(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assessmentService.getStudentAssessment(user, id);
  }

  @Get(':id/topic-overview')
  @ApiOperation({
    summary: '[Student] Get AI-generated topic overview before starting',
  })
  topicOverview(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assessmentService.getTopicOverview(user, id);
  }

  @Post(':id/doubt')
  @ApiOperation({
    summary: '[Student] Ask a topic-related doubt (AI restricted to topic)',
  })
  askDoubt(
    @Param('id') id: string,
    @Body() dto: AskDoubtDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assessmentService.answerDoubt(user, id, dto.question);
  }

  @Post(':id/respond')
  @ApiOperation({ summary: '[Student] Submit answers for auto-evaluation' })
  respond(
    @Param('id') id: string,
    @Body() dto: SubmitResponseDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assessmentService.submitResponse(
      user,
      id,
      dto.answers,
      dto.timezone_offset ?? 0,
    );
  }
}
