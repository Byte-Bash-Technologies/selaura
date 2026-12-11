import {
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Body,
  Delete,
} from '@nestjs/common';
import { TeacherService } from './teacher.service';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CreateClassDto, UpdateClassDto } from './dto/teacher.dto';

@ApiTags('Teacher')
@ApiBearerAuth()
@Controller('teacher')
export class TeacherController {
  constructor(private readonly teacherService: TeacherService) {}

  @Post('join')
  @ApiOperation({ summary: '[Teacher] Join as teacher via access code' })
  teacherJoin(@CurrentUser() user: AuthUser, @Body() body: { token: string }) {
    return this.teacherService.teacherJoin(user, body.token);
  }

  @Post('classes')
  @ApiOperation({
    summary: '[Teacher] Create a subject/class and assign to self',
  })
  createClass(@CurrentUser() user: AuthUser, @Body() dto: CreateClassDto) {
    return this.teacherService.createClass(user, dto);
  }

  @Get('subjects')
  @ApiOperation({ summary: '[Teacher] List my classes' })
  getSubjects(@CurrentUser() user: AuthUser) {
    return this.teacherService.getMySubjects(user);
  }

  @Get('dashboard')
  @ApiOperation({ summary: '[Teacher] Dashboard stats' })
  getDashboard(@CurrentUser() user: AuthUser) {
    return this.teacherService.getDashboard(user);
  }

  @Get('classes/:subjectId/overview')
  @ApiOperation({
    summary: '[Teacher] Class overview with assignments, assessments, students',
  })
  getClassOverview(
    @Param('subjectId') subjectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.teacherService.getClassOverview(user, subjectId);
  }

  @Get('classes/:subjectId/edit')
  @ApiOperation({ summary: '[Teacher] Get class edit data' })
  getClassForEdit(
    @Param('subjectId') subjectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.teacherService.getClassForEdit(user, subjectId);
  }

  @Patch('classes/:subjectId')
  @ApiOperation({ summary: '[Teacher] Update class details' })
  updateClass(
    @Param('subjectId') subjectId: string,
    @Body() dto: UpdateClassDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.teacherService.updateClass(user, subjectId, dto);
  }

  @Delete('classes/:subjectId')
  @ApiOperation({ summary: '[Teacher] Delete a class' })
  deleteClass(@Param('subjectId') subjectId: string, @CurrentUser() user: AuthUser) {
    return this.teacherService.deleteClass(user, subjectId);
  }
}
