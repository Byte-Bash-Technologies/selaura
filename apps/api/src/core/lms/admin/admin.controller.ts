import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Query,
} from '@nestjs/common';
import { AdminService } from './admin.service';
import {
  AddTeacherDto,
  EnrolStudentDto,
  AssignTeacherSubjectDto,
  EnrolStudentSubjectDto,
  CreateAdminSubjectDto,
} from './dto/admin.dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import {
  institutionIdOf,
  isPlatformAdminUser,
} from '../../../common/utils/legacy-role';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

@ApiTags('Admin (HOD)')
@ApiBearerAuth()
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  /**
   * Platform admins operate on any institution via ?institutionId=;
   * everyone else is scoped to their active institution.
   */
  private targetInstitution(user: AuthUser, institutionId?: string): string {
    if (isPlatformAdminUser(user)) {
      if (!institutionId) {
        throw new BadRequestException(
          'institutionId query param is required for super admin access',
        );
      }
      return institutionId;
    }
    return institutionIdOf(user);
  }

  @Get('my-department')
  @ApiOperation({
    summary: '[HOD] Department you head (for teacher invite links)',
  })
  getMyDepartment(@CurrentUser() user: AuthUser) {
    return this.adminService.getMyDepartment(user);
  }

  @Post('teachers')
  @ApiOperation({ summary: '[Admin] Add a new teacher to the institution' })
  addTeacher(
    @Body() dto: AddTeacherDto,
    @CurrentUser() user: AuthUser,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.adminService.addTeacher(
      user,
      this.targetInstitution(user, institutionId),
      dto,
    );
  }

  @Post('students')
  @ApiOperation({ summary: '[Admin] Enrol a new student' })
  enrolStudent(
    @Body() dto: EnrolStudentDto,
    @CurrentUser() user: AuthUser,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.adminService.enrolStudent(
      user,
      this.targetInstitution(user, institutionId),
      dto,
    );
  }

  @Post('subjects')
  @ApiOperation({ summary: '[Admin] Create a subject within the institution' })
  createSubject(
    @Body() dto: CreateAdminSubjectDto,
    @CurrentUser() user: AuthUser,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.adminService.createSubject(
      user,
      this.targetInstitution(user, institutionId),
      dto,
    );
  }

  @Post('teacher-subjects')
  @ApiOperation({ summary: '[Admin] Assign teacher to a subject' })
  assignTeacher(
    @Body() dto: AssignTeacherSubjectDto,
    @CurrentUser() user: AuthUser,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.adminService.assignTeacherSubject(
      user,
      this.targetInstitution(user, institutionId),
      dto,
    );
  }

  @Post('student-enrollments')
  @ApiOperation({ summary: '[Admin] Enrol student in a subject' })
  enrolStudentSubject(
    @Body() dto: EnrolStudentSubjectDto,
    @CurrentUser() user: AuthUser,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.adminService.enrolStudentSubject(
      user,
      this.targetInstitution(user, institutionId),
      dto,
    );
  }

  @Get('logs')
  @ApiOperation({ summary: '[Admin] Activity logs' })
  getLogs(
    @CurrentUser() user: AuthUser,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.adminService.getActivityLogs(
      user,
      this.targetInstitution(user, institutionId),
    );
  }

  @Get('reports/assignments')
  @ApiOperation({ summary: '[Admin] Assignment submission report' })
  assignmentReport(
    @CurrentUser() user: AuthUser,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.adminService.getAssignmentReport(
      user,
      this.targetInstitution(user, institutionId),
    );
  }

  @Get('reports/assessments')
  @ApiOperation({ summary: '[Admin] Assessment score report' })
  assessmentReport(
    @CurrentUser() user: AuthUser,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.adminService.getAssessmentReport(
      user,
      this.targetInstitution(user, institutionId),
    );
  }

  @Get('users')
  @ApiOperation({
    summary: '[Admin] List all users, optionally filtered by role',
  })
  listUsers(
    @CurrentUser() user: AuthUser,
    @Query('role') role?: string,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.adminService.listUsers(
      user,
      this.targetInstitution(user, institutionId),
      role,
    );
  }
}
