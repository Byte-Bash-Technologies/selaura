import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ExamPrepService } from './exam-prep.service';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import {
  BookmarkDto,
  CreateTimetableDto,
  GenerateTasksDto,
  PreferenceDto,
  RescheduleDto,
  TaskCompleteDto,
  UpdateTaskDto,
} from './dto/exam-prep.dto';

/**
 * Contract implemented from the mobile-student examPrepService
 * (these endpoints existed in neither legacy backend; the app fell back
 * to AsyncStorage). Response shapes match what dataService.ts reads.
 */
@ApiTags('exam-prep')
@ApiBearerAuth()
@Controller('exam-prep')
export class ExamPrepController {
  constructor(private readonly service: ExamPrepService) {}

  // ── Staff ───────────────────────────────────────────────────────────────

  @Get('class/:classId/timetables')
  listTimetables(@CurrentUser() user: AuthUser, @Param('classId') classId: string) {
    return this.service.listTimetables(user, classId);
  }

  @Post('timetables')
  createTimetable(@CurrentUser() user: AuthUser, @Body() dto: CreateTimetableDto) {
    return this.service.createTimetable(user, dto);
  }

  @Get('timetables/:timetableId')
  getTimetable(@CurrentUser() user: AuthUser, @Param('timetableId') timetableId: string) {
    return this.service.getTimetable(user, timetableId);
  }

  @Post('timetables/:timetableId/generate-tasks')
  generateTasks(
    @CurrentUser() user: AuthUser,
    @Param('timetableId') timetableId: string,
    @Body() dto: GenerateTasksDto,
  ) {
    return this.service.generateTasks(user, timetableId, dto);
  }

  @Post('timetables/:timetableId/publish')
  publishTimetable(@CurrentUser() user: AuthUser, @Param('timetableId') timetableId: string) {
    return this.service.publishTimetable(user, timetableId);
  }

  @Patch('tasks/:taskId')
  updateTask(
    @CurrentUser() user: AuthUser,
    @Param('taskId') taskId: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.service.updateTask(user, taskId, dto);
  }

  @Delete('tasks/:taskId')
  deleteTask(@CurrentUser() user: AuthUser, @Param('taskId') taskId: string) {
    return this.service.deleteTask(user, taskId);
  }

  // ── Student ─────────────────────────────────────────────────────────────

  @Get('student/dashboard')
  studentDashboard(@CurrentUser() user: AuthUser) {
    return this.service.getStudentDashboard(user);
  }

  @Get('student/timetables/:timetableId/tasks')
  studentTasks(@CurrentUser() user: AuthUser, @Param('timetableId') timetableId: string) {
    return this.service.getStudentTasks(user, timetableId);
  }

  @Post('student/timetables/:timetableId/preference')
  updatePreference(
    @CurrentUser() user: AuthUser,
    @Param('timetableId') timetableId: string,
    @Body() dto: PreferenceDto,
  ) {
    return this.service.updatePreference(user, timetableId, dto);
  }

  @Post('student/timetables/:timetableId/bookmark')
  bookmark(
    @CurrentUser() user: AuthUser,
    @Param('timetableId') timetableId: string,
    @Body() dto: BookmarkDto,
  ) {
    return this.service.toggleBookmark(user, timetableId, dto);
  }

  @Post('student/tasks/:taskId/complete')
  completeTask(
    @CurrentUser() user: AuthUser,
    @Param('taskId') taskId: string,
    @Body() dto: TaskCompleteDto,
  ) {
    return this.service.completeTask(user, taskId, dto);
  }

  @Post('student/tasks/:taskId/revision-complete')
  completeTaskRevision(@CurrentUser() user: AuthUser, @Param('taskId') taskId: string) {
    return this.service.completeTaskRevision(user, taskId);
  }

  @Post('student/tasks/:taskId/reschedule')
  rescheduleTask(
    @CurrentUser() user: AuthUser,
    @Param('taskId') taskId: string,
    @Body() dto: RescheduleDto,
  ) {
    return this.service.rescheduleTask(user, taskId, dto);
  }
}
