import { Controller, Get, Patch, Body, Param, ForbiddenException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ExamChecklistService } from '../services/exam-checklist.service';
import { CreateStudentProgressDto } from '../dto/exam-mode.dto';
import { CurrentUser } from '../../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../../common/interfaces/auth-user.interface';
import { assertTeacher, isStudentUser, isTeacherUser, isInstitutionAdminUser } from '../../../../common/utils/legacy-role';

@ApiTags('exam-checklist')
@ApiBearerAuth()
@Controller('exam-spaces/:examSpaceId/checklist')
export class ExamChecklistController {
  constructor(private readonly examChecklistService: ExamChecklistService) {}

  @Get('student/:studentId')
  async getStudentChecklist(@Param('examSpaceId') examSpaceId: string, @Param('studentId') studentId: string) {
    return this.examChecklistService.getStudentChecklist(examSpaceId, studentId);
  }

  @Patch('student/:studentId')
  async updateStudentProgress(@CurrentUser() user: AuthUser, @Param('examSpaceId') examSpaceId: string, @Param('studentId') studentId: string, @Body() dto: CreateStudentProgressDto) {
    if (!isStudentUser(user) && !isTeacherUser(user) && !isInstitutionAdminUser(user)) throw new ForbiddenException('Student or teacher access required');
    return this.examChecklistService.updateStudentProgress(user.id, examSpaceId, studentId, dto);
  }

  @Get()
  async getClassChecklist(@Param('examSpaceId') examSpaceId: string) {
    return this.examChecklistService.getClassChecklist(examSpaceId);
  }

  @Get('topic/:topicId/completion')
  async getTopicCompletion(@Param('examSpaceId') examSpaceId: string, @Param('topicId') topicId: string) {
    return this.examChecklistService.getTopicCompletion(examSpaceId, topicId);
  }

  @Patch('student/:studentId/reset')
  async resetStudentProgress(@CurrentUser() user: AuthUser, @Param('examSpaceId') examSpaceId: string, @Param('studentId') studentId: string) {
    assertTeacher(user);
    return this.examChecklistService.resetStudentProgress(user.id, examSpaceId, studentId);
  }

  @Get('bulk-progress')
  async getBulkStudentProgress(@Param('examSpaceId') examSpaceId: string, @Body() body: { student_ids: string[] }) {
    return this.examChecklistService.getBulkStudentProgress(examSpaceId, body.student_ids);
  }
}
