import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ExamService } from './exam.service';
import {
  CreateExamDto,
  UpdateExamStatusDto,
  LogIntegrityEventDto,
  SubmitExamDto,
} from './dto/exam.dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

@ApiTags('Exams')
@ApiBearerAuth()
@Controller('exams')
export class ExamController {
  constructor(private readonly examService: ExamService) {}

  // ─── Teacher Routes ───────────────────────────────────────────────────────

  @Post()
  @ApiOperation({ summary: '[Teacher] Create an exam' })
  create(@Body() dto: CreateExamDto, @CurrentUser() user: AuthUser) {
    return this.examService.create(user, dto);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: '[Teacher] Set exam status (live/closed)' })
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateExamStatusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.examService.updateStatus(user, id, dto.status);
  }

  @Get(':id/submissions')
  @ApiOperation({ summary: '[Teacher] Get all submissions for an exam' })
  getSubmissions(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.examService.getSubmissionsForExam(user, id);
  }

  // ─── Student Routes ───────────────────────────────────────────────────────

  @Post(':id/start')
  @ApiOperation({ summary: '[Student] Start exam, receive questions' })
  startExam(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.examService.startExam(user, id);
  }

  @Post('submissions/:id/integrity')
  @ApiOperation({ summary: '[Student] Log a tab-switch integrity event' })
  logIntegrity(
    @Param('id') submissionId: string,
    @Body() dto: LogIntegrityEventDto,
  ) {
    return this.examService.logIntegrityEvent(submissionId, dto.event);
  }

  @Post('submissions/:id/submit')
  @ApiOperation({ summary: '[Student] Submit exam answers' })
  submitExam(
    @Param('id') submissionId: string,
    @Body() dto: SubmitExamDto,
    @Query('auto') auto: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.examService.submitExam(
      user,
      submissionId,
      dto.answers,
      auto === 'true' || dto.autoSubmitted,
    );
  }
}
