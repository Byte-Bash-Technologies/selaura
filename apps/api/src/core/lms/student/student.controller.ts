import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Query,
  Body,
} from '@nestjs/common';
import { StudentService } from './student.service';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

@ApiTags('Student')
@ApiBearerAuth()
@Controller('student')
export class StudentController {
  constructor(private readonly studentService: StudentService) {}

  @Get('departments')
  @ApiOperation({ summary: '[Student] Departments in my institution' })
  getMyDepartments(@CurrentUser() user: AuthUser) {
    return this.studentService.getMyDepartments(user);
  }

  @Patch('department')
  @ApiOperation({ summary: '[Student] Pick my department' })
  setMyDepartment(
    @CurrentUser() user: AuthUser,
    @Body() body: { departmentId: string },
  ) {
    return this.studentService.setMyDepartment(user, body.departmentId);
  }

  @Get('enrollments')
  @ApiOperation({
    summary:
      '[Student] List my enrolled subjects (pass ?page&limit for a paginated envelope)',
  })
  getEnrollments(
    @CurrentUser() user: AuthUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedPage = page !== undefined ? Number(page) : undefined;
    const parsedLimit = limit !== undefined ? Number(limit) : undefined;
    return this.studentService.getMyEnrollments(
      user,
      Number.isFinite(parsedPage) ? (parsedPage as number) : undefined,
      Number.isFinite(parsedLimit) ? (parsedLimit as number) : undefined,
    );
  }

  @Get('dashboard')
  @ApiOperation({ summary: '[Student] Dashboard stats' })
  getDashboard(@CurrentUser() user: AuthUser) {
    return this.studentService.getDashboard(user);
  }

  @Get('grades')
  @ApiOperation({ summary: '[Student] My graded submissions' })
  getGrades(@CurrentUser() user: AuthUser) {
    return this.studentService.getMyGrades(user);
  }

  @Get('classes/:subjectId/overview')
  @ApiOperation({
    summary:
      '[Student] Class overview with teacher info, student count, assignments, assessments',
  })
  getClassOverview(
    @Param('subjectId') subjectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.studentService.getClassOverview(user, subjectId);
  }

  @Get('classes/:subjectId/syllabus')
  @ApiOperation({
    summary: '[Student] Get latest approved syllabus for a class',
  })
  getClassSyllabus(
    @Param('subjectId') subjectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.studentService.getClassSyllabus(user, subjectId);
  }

  @Post('enroll/:subjectId')
  @ApiOperation({
    summary: '[Student] Self-enroll in a subject via invite link',
  })
  enroll(
    @CurrentUser() user: AuthUser,
    @Param('subjectId') subjectId: string,
    @Query('section') section?: string,
  ) {
    return this.studentService.enrolInSubject(user, subjectId, section);
  }
}
