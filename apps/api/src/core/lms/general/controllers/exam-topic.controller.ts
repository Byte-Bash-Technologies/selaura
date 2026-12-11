import { Controller, Get, Post, Put, Delete, Body, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ExamTopicService } from '../services/exam-topic.service';
import { CreateExamTopicDto, UpdateExamTopicDto, ExamTopicSource } from '../dto/exam-mode.dto';
import { CurrentUser } from '../../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../../common/interfaces/auth-user.interface';
import { assertTeacher } from '../../../../common/utils/legacy-role';

@ApiTags('exam-topics')
@ApiBearerAuth()
@Controller('exam-spaces/:examSpaceId/topics')
export class ExamTopicController {
  constructor(private readonly examTopicService: ExamTopicService) {}

  @Post()
  async createExamTopic(@CurrentUser() user: AuthUser, @Param('examSpaceId') examSpaceId: string, @Body() dto: CreateExamTopicDto) {
    assertTeacher(user);
    return this.examTopicService.createExamTopic(user.id, { ...dto, exam_space_id: examSpaceId });
  }

  @Get()
  async getExamTopics(@Param('examSpaceId') examSpaceId: string) {
    return this.examTopicService.getExamTopics(examSpaceId);
  }

  @Get('with-importance')
  async getTopicsWithImportance(@Param('examSpaceId') examSpaceId: string) {
    return this.examTopicService.getTopicsWithImportance(examSpaceId);
  }

  @Get('source/:sourceType')
  async getTopicsBySource(@Param('examSpaceId') examSpaceId: string, @Param('sourceType') sourceType: string) {
    return this.examTopicService.getTopicsBySource(examSpaceId, sourceType as ExamTopicSource);
  }

  @Put(':topicId')
  async updateExamTopic(@CurrentUser() user: AuthUser, @Param('topicId') topicId: string, @Body() dto: UpdateExamTopicDto) {
    assertTeacher(user);
    return this.examTopicService.updateExamTopic(user.id, topicId, dto);
  }

  @Delete(':topicId')
  async deleteExamTopic(@CurrentUser() user: AuthUser, @Param('topicId') topicId: string) {
    assertTeacher(user);
    return this.examTopicService.deleteExamTopic(user.id, topicId);
  }

  @Post('star')
  async starContent(@CurrentUser() user: AuthUser, @Param('examSpaceId') examSpaceId: string, @Body() body: { source_type: ExamTopicSource; source_id: string; title?: string }) {
    return this.examTopicService.starContent(user.id, examSpaceId, body.source_type, body.source_id, body.title);
  }

  @Put(':topicId/importance')
  async setTopicImportance(@CurrentUser() user: AuthUser, @Param('topicId') topicId: string, @Body() body: { importance: string }) {
    assertTeacher(user);
    return this.examTopicService.setTopicImportance(user.id, topicId, body.importance);
  }
}
