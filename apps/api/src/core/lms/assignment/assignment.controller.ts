import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Delete,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { AssignmentService } from './assignment.service';
import type { AssignmentUploadFile } from './assignment.service';
import {
  CreateAssignmentAttachmentDto,
  CreateAssignmentDto,
  GradeSubmissionDto,
  SubmitAssignmentDto,
  GenerateAssignmentDto,
  UpdateAssignmentDto,
} from './dto/assignment.dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiConsumes,
} from '@nestjs/swagger';

@ApiTags('Assignments')
@ApiBearerAuth()
@Controller('assignments')
export class AssignmentController {
  constructor(private readonly assignmentService: AssignmentService) {}

  // ─── Shared Static Routes ────────────────────────────────────────────────

  @Get('teacher')
  @ApiOperation({ summary: '[Teacher] Get all assignments created by teacher' })
  getTeacherAssignments(@CurrentUser() user: AuthUser) {
    return this.assignmentService.getTeacherAssignments(user);
  }

  @Get('trash')
  @ApiOperation({ summary: '[Teacher] Get soft-deleted assignments in Trash' })
  getTrash(@CurrentUser() user: AuthUser) {
    return this.assignmentService.getTeacherTrash(user);
  }

  @Get('student')
  @ApiOperation({ summary: '[Student] Get my active assignments' })
  getMyAssignments(@CurrentUser() user: AuthUser) {
    return this.assignmentService.getStudentAssignments(user);
  }

  @Get('subject/:subjectId')
  @ApiOperation({
    summary: '[Teacher/Admin/Institution] Get all assignments for a subject',
  })
  getSubjectAssignments(
    @Param('subjectId') subjectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assignmentService.getSubjectAssignments(user, subjectId);
  }

  // ─── Teacher Action Routes ───────────────────────────────────────────────

  @Post()
  @ApiOperation({
    summary: '[Teacher] Create a new assignment (manual/hybrid)',
  })
  create(@Body() dto: CreateAssignmentDto, @CurrentUser() user: AuthUser) {
    return this.assignmentService.create(user, dto);
  }

  @Post('generate')
  @ApiOperation({ summary: '[Teacher] Generate a draft assignment using AI' })
  generate(@Body() dto: GenerateAssignmentDto, @CurrentUser() user: AuthUser) {
    return this.assignmentService.generateDraft(user, dto);
  }

  @Get('analytics/:subjectId')
  @ApiOperation({
    summary: '[Teacher] Fetch analytics dashboard data for assignments',
  })
  getAnalytics(
    @Param('subjectId') subjectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assignmentService.getAnalytics(user, subjectId);
  }

  @Get('ai-insights/:subjectId')
  @ApiOperation({
    summary: '[Teacher] Fetch AI synthesized insights for subject assignments',
  })
  getAIInsights(
    @Param('subjectId') subjectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assignmentService.getAIInsights(user, subjectId);
  }

  @Post(':id/upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 50 * 1024 * 1024 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: '[Student] Upload a file for an assignment submission (max 50MB)',
  })
  uploadFile(
    @Param('id') assignmentId: string,
    @UploadedFile() file: AssignmentUploadFile,
    @Body('attemptNumber') attemptNumber: string | number | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    if (!file) throw new BadRequestException('File is required');

    return this.assignmentService.uploadFile(
      file,
      assignmentId,
      user,
      attemptNumber ? Number(attemptNumber) : undefined,
    );
  }

  @Post(':id/attachments')
  @ApiOperation({
    summary: '[Teacher] Attach a reference file to an assignment',
  })
  addAttachment(
    @Param('id') assignmentId: string,
    @Body() dto: CreateAssignmentAttachmentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assignmentService.addAttachment(user, assignmentId, dto);
  }

  @Delete(':id/attachments/:attachmentId')
  @ApiOperation({
    summary: '[Teacher] Remove a reference attachment from an assignment',
  })
  removeAttachment(
    @Param('id') assignmentId: string,
    @Param('attachmentId') attachmentId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assignmentService.removeAttachment(
      user,
      assignmentId,
      attachmentId,
    );
  }

  @Delete(':id')
  @ApiOperation({ summary: '[Teacher] Soft delete an assignment (move to trash)' })
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assignmentService.removeAssignment(user, id);
  }

  @Post(':id/restore')
  @ApiOperation({ summary: '[Teacher] Restore a soft-deleted assignment from trash' })
  restore(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assignmentService.restoreAssignment(user, id);
  }

  // ─── Parameterized Routes (Must come after static routes) ────────────────

  @Get(':id')
  @ApiOperation({ summary: '[All] Get assignment by ID' })
  getAssignmentById(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assignmentService.getAssignmentById(id, user);
  }

  @Patch(':id')
  @ApiOperation({
    summary: '[Teacher] Update an assignment in place',
  })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateAssignmentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assignmentService.update(user, id, dto);
  }

  @Post(':id/publish')
  @ApiOperation({ summary: '[Teacher] Publish an assignment' })
  publish(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assignmentService.publish(user, id);
  }

  @Get(':id/submissions')
  @ApiOperation({
    summary: '[Teacher/Admin] View submissions for an assignment',
  })
  getSubmissions(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assignmentService.getSubmissionsForAssignment(
      user.id,
      id,
      user,
    );
  }

  @Get('submissions/:id')
  @ApiOperation({ summary: '[Teacher/Admin] View specific submission details' })
  getSubmissionById(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assignmentService.getSubmissionById(id, user);
  }

  @Patch('submissions/:id/grade')
  @ApiOperation({
    summary: '[Teacher] Grade a submission (can return for resubmission)',
  })
  grade(
    @Param('id') submissionId: string,
    @Body() dto: GradeSubmissionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assignmentService.gradeSubmission(user, submissionId, dto);
  }

  @Post('submissions/:id/ai-grade')
  @ApiOperation({
    summary:
      '[Teacher] Run AI-assisted grading check on student text submission',
  })
  aiGrade(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assignmentService.evaluateSubmissionWithAI(user, id);
  }

  @Get(':id/history')
  @ApiOperation({ summary: '[All] Get versioning history of assignment' })
  getHistory(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.assignmentService.getHistory(id, user);
  }

  @Post(':id/submit')
  @ApiOperation({ summary: '[Student] Submit an assignment' })
  submit(
    @Param('id') assignmentId: string,
    @Body() dto: SubmitAssignmentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.assignmentService.submitAssignment(user, assignmentId, dto);
  }

  @Get(':id/my-submission')
  @ApiOperation({ summary: '[Student] Fetch own submission for an assignment' })
  getMySubmission(@Param('id') assignmentId: string, @CurrentUser() user: AuthUser) {
    return this.assignmentService.getMySubmission(user, assignmentId);
  }

  @Delete(':id/my-submission')
  @ApiOperation({ summary: '[Student] Unsubmit an assignment' })
  unsubmit(@Param('id') assignmentId: string, @CurrentUser() user: AuthUser) {
    return this.assignmentService.unsubmitAssignment(user, assignmentId);
  }
}
