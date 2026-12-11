import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { InstitutionService } from './institution.service';
import { CreateDepartmentDto, AssignHodDto } from './dto/institution.dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import {
  institutionIdOf,
  isPlatformAdminUser,
} from '../../../common/utils/legacy-role';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

@ApiTags('Institution')
@ApiBearerAuth()
@Controller('institution')
export class InstitutionController {
  constructor(private readonly institutionService: InstitutionService) {}

  /**
   * Platform admins can operate on any institution by passing
   * ?institutionId=. Everyone else is scoped to their active institution.
   * HOD department scoping is enforced in the service.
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

  @Get('dashboard')
  @ApiOperation({ summary: '[Institution] Overview stats' })
  dashboard(
    @CurrentUser() user: AuthUser,
    @Query('timeFilter') timeFilter?: string,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.institutionService.getDashboard(
      user,
      this.targetInstitution(user, institutionId),
      timeFilter,
    );
  }

  @Get('departments')
  @ApiOperation({ summary: '[Institution] List departments' })
  listDepts(
    @CurrentUser() user: AuthUser,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.institutionService.listDepartments(
      user,
      this.targetInstitution(user, institutionId),
    );
  }

  @Get('subjects')
  @ApiOperation({ summary: '[Institution] List subjects' })
  listSubjects(
    @CurrentUser() user: AuthUser,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.institutionService.listSubjects(
      user,
      this.targetInstitution(user, institutionId),
    );
  }

  @Post('departments')
  @ApiOperation({ summary: '[Institution] Create department' })
  createDept(
    @Body() dto: CreateDepartmentDto,
    @CurrentUser() user: AuthUser,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.institutionService.createDepartment(
      user,
      this.targetInstitution(user, institutionId),
      dto.name,
    );
  }

  @Post('departments/:id/hod')
  @ApiOperation({ summary: '[Institution] Assign HOD to department' })
  assignHod(
    @Param('id') deptId: string,
    @Body() dto: AssignHodDto,
    @CurrentUser() user: AuthUser,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.institutionService.assignHod(
      user,
      this.targetInstitution(user, institutionId),
      deptId,
      dto.userId,
    );
  }

  @Post('departments/hod/join')
  @ApiOperation({ summary: '[Institution] Join as HOD via access code' })
  hodJoin(
    @CurrentUser() user: AuthUser,
    @Body() body: { token: string; department_id: string },
  ) {
    return this.institutionService.hodJoin(
      user,
      body.department_id,
      body.token,
    );
  }

  @Get('hierarchy')
  @ApiOperation({ summary: '[Institution] Get structural hierarchy' })
  getHierarchy(
    @CurrentUser() user: AuthUser,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.institutionService.getHierarchy(
      user,
      this.targetInstitution(user, institutionId),
    );
  }

  @Get('users')
  @ApiOperation({ summary: '[Institution] Get list of staff/students' })
  getUsers(
    @CurrentUser() user: AuthUser,
    @Query('role') role?: string,
    @Query('departmentId') departmentId?: string,
    @Query('status') status?: string,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.institutionService.listUsers(
      user,
      this.targetInstitution(user, institutionId),
      role,
      departmentId,
      status,
    );
  }

  @Get('settings')
  @ApiOperation({
    summary:
      '[Institution] Get join/approval settings (allowed email domains)',
  })
  getSettings(
    @CurrentUser() user: AuthUser,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.institutionService.getInstitutionSettings(
      user,
      this.targetInstitution(user, institutionId),
    );
  }

  @Patch('settings')
  @ApiOperation({
    summary:
      '[Institution] Set allowed email domains that may join via invites',
  })
  updateSettings(
    @CurrentUser() user: AuthUser,
    @Body() body: { allowedEmailDomains?: string[] },
    @Query('institutionId') institutionId?: string,
  ) {
    return this.institutionService.updateInstitutionSettings(
      user,
      this.targetInstitution(user, institutionId),
      body.allowedEmailDomains || [],
    );
  }

  @Get('users/:userId')
  @ApiOperation({ summary: '[Institution] Get specific user profile' })
  getUserProfile(
    @CurrentUser() user: AuthUser,
    @Param('userId') userId: string,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.institutionService.getUserProfile(
      user,
      this.targetInstitution(user, institutionId),
      userId,
    );
  }

  @Get('analytics')
  @ApiOperation({ summary: '[Institution] Get analytics and AI insights' })
  getAnalytics(
    @CurrentUser() user: AuthUser,
    @Query('nodeType') nodeType?: string,
    @Query('nodeId') nodeId?: string,
    @Query('institutionId') institutionId?: string,
    @Query('timeFilter') timeFilter?: string,
  ) {
    return this.institutionService.getAnalytics(
      user,
      this.targetInstitution(user, institutionId),
      nodeType,
      nodeId,
      timeFilter,
    );
  }

  @Get('activity')
  @ApiOperation({ summary: '[Institution] Get recent activity feed' })
  getActivity(
    @CurrentUser() user: AuthUser,
    @Query('institutionId') institutionId?: string,
  ) {
    return this.institutionService.getActivity(
      user,
      this.targetInstitution(user, institutionId),
    );
  }
}
