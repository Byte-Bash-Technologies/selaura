import { Controller, Get, Post, Put, Delete, Body, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ExamSpaceService } from '../services/exam-space.service';
import { ExamTopicService } from '../services/exam-topic.service';
import { ExamTopicSource, CreateExamSpaceDto, UpdateExamSpaceDto } from '../dto/exam-mode.dto';
import { CurrentUser } from '../../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../../common/interfaces/auth-user.interface';
import { assertTeacher } from '../../../../common/utils/legacy-role';

@ApiTags('exam-spaces')
@ApiBearerAuth()
@Controller('exam-spaces')
export class ExamSpaceController {
  constructor(private readonly examSpaceService: ExamSpaceService, private readonly examTopicService: ExamTopicService) {}

  @Post()
  async createExamSpace(@CurrentUser() user: AuthUser, @Body() dto: CreateExamSpaceDto) {
    assertTeacher(user);
    return this.examSpaceService.createExamSpace(user.id, dto);
  }

  @Get('class/:classId')
  async getExamSpacesByClass(@Param('classId') classId: string) {
    return this.examSpaceService.getExamSpacesByClass(classId);
  }

  @Get(':examSpaceId')
  async getExamSpaceDetail(@Param('examSpaceId') examSpaceId: string) {
    return this.examSpaceService.getExamSpaceDetail(examSpaceId);
  }

  @Put(':examSpaceId')
  async updateExamSpace(@CurrentUser() user: AuthUser, @Param('examSpaceId') examSpaceId: string, @Body() dto: UpdateExamSpaceDto) {
    assertTeacher(user);
    return this.examSpaceService.updateExamSpace(user.id, examSpaceId, dto);
  }

  @Delete(':examSpaceId')
  async deleteExamSpace(@CurrentUser() user: AuthUser, @Param('examSpaceId') examSpaceId: string) {
    assertTeacher(user);
    return this.examSpaceService.deleteExamSpace(user.id, examSpaceId);
  }

  @Put(':examSpaceId/archive')
  async archiveExamSpace(@CurrentUser() user: AuthUser, @Param('examSpaceId') examSpaceId: string) {
    assertTeacher(user);
    return this.examSpaceService.archiveExamSpace(user.id, examSpaceId);
  }

  @Put(':examSpaceId/unarchive')
  async unarchiveExamSpace(@CurrentUser() user: AuthUser, @Param('examSpaceId') examSpaceId: string) {
    assertTeacher(user);
    return this.examSpaceService.unarchiveExamSpace(user.id, examSpaceId);
  }

  @Get('class/:classId/archived')
  async getArchivedExamSpaces(@Param('classId') classId: string) {
    return this.examSpaceService.getArchivedExamSpaces(classId);
  }

  @Post('important/:classId/topics')
  async addTopicToImportant(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @Body() body: { title: string; unit: string; attachments?: any[] }) {
    assertTeacher(user);
    return this.examTopicService.starToImportantTopics(user.id, classId, ExamTopicSource.MANUAL, null, body.title, body.unit, body.attachments);
  }
}
