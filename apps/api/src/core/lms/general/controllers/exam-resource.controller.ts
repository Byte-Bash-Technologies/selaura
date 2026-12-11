import { Controller, Get, Post, Put, Delete, Body, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ExamResourceService } from '../services/exam-resource.service';
import { CreateExamResourceDto } from '../dto/exam-mode.dto';
import { CurrentUser } from '../../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../../common/interfaces/auth-user.interface';
import { assertTeacher } from '../../../../common/utils/legacy-role';

@ApiTags('exam-resources')
@ApiBearerAuth()
@Controller('exam-spaces/:examSpaceId/resources')
export class ExamResourceController {
  constructor(private readonly examResourceService: ExamResourceService) {}

  @Post()
  async createExamResource(@CurrentUser() user: AuthUser, @Param('examSpaceId') examSpaceId: string, @Body() dto: CreateExamResourceDto) {
    assertTeacher(user);
    return this.examResourceService.createExamResource(user.id, { ...dto, exam_space_id: examSpaceId });
  }

  @Get()
  async getExamResources(@Param('examSpaceId') examSpaceId: string) {
    return this.examResourceService.getExamResources(examSpaceId);
  }

  @Get('type/:type')
  async getExamResourcesByType(@Param('examSpaceId') examSpaceId: string, @Param('type') type: string) {
    return this.examResourceService.getExamResourcesByType(examSpaceId, type);
  }

  @Delete(':resourceId')
  async deleteExamResource(@CurrentUser() user: AuthUser, @Param('resourceId') resourceId: string) {
    assertTeacher(user);
    return this.examResourceService.deleteExamResource(user.id, resourceId);
  }

  @Put(':resourceId')
  async updateExamResource(@CurrentUser() user: AuthUser, @Param('resourceId') resourceId: string, @Body() body: { title?: string; description?: string }) {
    assertTeacher(user);
    return this.examResourceService.updateExamResource(user.id, resourceId, body.title, body.description);
  }

  @Get('referenced')
  async getReferencedAssignmentsAndAssessments(@Param('examSpaceId') examSpaceId: string) {
    return this.examResourceService.getReferencedAssignmentsAndAssessments(examSpaceId);
  }
}
