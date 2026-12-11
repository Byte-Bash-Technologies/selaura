import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import { FeedbackQuestionsDto, SubmitFeedbackDto } from './dto/feedback.dto';
import { FeedbackService } from './feedback.service';

@ApiTags('Faculty feedback')
@ApiBearerAuth()
@Controller('feedback')
export class FeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @Get('institution')
  @ApiOperation({ summary: '[Institution] Feedback template and class status' })
  getInstitutionOverview(@CurrentUser() user: AuthUser) {
    return this.feedback.getInstitutionOverview(user);
  }

  @Put('institution/template')
  @ApiOperation({
    summary: '[Institution] Update the master feedback template',
  })
  updateTemplate(@CurrentUser() user: AuthUser, @Body() dto: FeedbackQuestionsDto) {
    return this.feedback.updateTemplate(user, dto.questions);
  }

  @Get('institution/classes/:subjectId/editor')
  @ApiOperation({ summary: '[Institution] Load a class-specific form editor' })
  getClassEditor(
    @CurrentUser() user: AuthUser,
    @Param('subjectId') subjectId: string,
  ) {
    return this.feedback.getClassEditor(user, subjectId);
  }

  @Post('institution/classes/:subjectId/publish')
  @ApiOperation({
    summary: '[Institution] Publish a new class-specific snapshot',
  })
  publishClassForm(
    @CurrentUser() user: AuthUser,
    @Param('subjectId') subjectId: string,
    @Body() dto: FeedbackQuestionsDto,
  ) {
    return this.feedback.publishClassForm(user, subjectId, dto.questions);
  }

  @Get('institution/analytics')
  @ApiOperation({ summary: '[Institution] Aggregate class and staff feedback' })
  getAnalytics(
    @CurrentUser() user: AuthUser,
    @Query('subjectId') subjectId?: string,
    @Query('teacherId') teacherId?: string,
  ) {
    return this.feedback.getAnalytics(user, subjectId, teacherId);
  }

  @Get('institution/forms/:formId/responses')
  @ApiOperation({ summary: '[Institution] View individual feedback responses' })
  getIndividualResponses(
    @CurrentUser() user: AuthUser,
    @Param('formId') formId: string,
  ) {
    return this.feedback.getIndividualResponses(user, formId);
  }

  @Get('student/classes/:subjectId')
  @ApiOperation({
    summary: '[Student] Get the active feedback form for my class',
  })
  getStudentForm(
    @CurrentUser() user: AuthUser,
    @Param('subjectId') subjectId: string,
  ) {
    return this.feedback.getStudentForm(user, subjectId);
  }

  @Post('student/classes/:subjectId')
  @ApiOperation({
    summary: '[Student] Submit feedback once for the active form',
  })
  submitStudentForm(
    @CurrentUser() user: AuthUser,
    @Param('subjectId') subjectId: string,
    @Body() dto: SubmitFeedbackDto,
  ) {
    return this.feedback.submitStudentForm(user, subjectId, dto.answers);
  }
}
