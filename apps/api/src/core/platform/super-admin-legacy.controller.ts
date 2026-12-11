import {
  Body,
  BadRequestException,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SuperAdminLegacyService } from './super-admin-legacy.service';
import {
  CreateDepartmentDto,
  CreateInstitutionDto,
  CreateSubjectDto,
  UpdateDepartmentDto,
  UpdateInstitutionStatusDto,
  UpdateInstitutionSubscriptionDto,
  UpdateSubjectDto,
  UpdateUserDto,
} from './dto/super-admin-legacy.dto';
import { PlatformAdminOnly } from '../../common/decorators/platform-admin.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

@ApiTags('Super Admin')
@ApiBearerAuth()
@PlatformAdminOnly()
@Controller('super-admin')
export class SuperAdminLegacyController {
  constructor(private readonly service: SuperAdminLegacyService) {}

  @Get('stats')
  @ApiOperation({ summary: '[Super Admin] Global platform stats' })
  getStats() {
    return this.service.getStats();
  }

  // ─── Institutions ─────────────────────────────────────────────────────────

  @Get('institutions')
  @ApiOperation({ summary: '[Super Admin] List all institutions with counts' })
  listInstitutions() {
    return this.service.listInstitutions();
  }

  @Post('institutions')
  @ApiOperation({ summary: '[Super Admin] Create an institution' })
  createInstitution(
    @CurrentUser() actor: AuthUser,
    @Body() dto: CreateInstitutionDto,
  ) {
    return this.service.createInstitution(actor, dto);
  }

  @Get('institutions/:id')
  @ApiOperation({ summary: '[Super Admin] Institution detail + stats' })
  getInstitution(@Param('id') id: string) {
    return this.service.getInstitution(id);
  }

  @Patch('institutions/:id/status')
  @ApiOperation({
    summary: '[Super Admin] Approve / reject / reset institution',
  })
  updateInstitutionStatus(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateInstitutionStatusDto,
  ) {
    return this.service.updateInstitutionStatus(actor, id, dto);
  }

  @Patch('institutions/:id/subscription')
  @ApiOperation({ summary: '[Super Admin] Manage subscription status' })
  updateSubscription(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateInstitutionSubscriptionDto,
  ) {
    return this.service.updateInstitutionSubscription(actor, id, dto);
  }

  @Delete('institutions/:id')
  @ApiOperation({
    summary: '[Super Admin] Delete an institution (full cleanup)',
  })
  deleteInstitution(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.service.deleteInstitution(actor, id);
  }

  // ─── Users ────────────────────────────────────────────────────────────────

  @Get('users')
  @ApiOperation({ summary: '[Super Admin] List users across all institutions' })
  listUsers(
    @Query('role') role?: string,
    @Query('institutionId') institutionId?: string,
    @Query('search') search?: string,
  ) {
    return this.service.listUsers({ role, institutionId, search });
  }

  @Get('users/:id')
  @ApiOperation({ summary: '[Super Admin] Get user detail' })
  getUser(@Param('id') id: string) {
    return this.service.getUser(id);
  }

  @Patch('users/:id')
  @ApiOperation({
    summary: '[Super Admin] Update user (role, institution, dept, password)',
  })
  updateUser(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.service.updateUser(actor, id, dto);
  }

  @Delete('users/:id')
  @ApiOperation({ summary: '[Super Admin] Delete a user account' })
  deleteUser(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.service.deleteUser(actor, id);
  }

  @Post('users/:id/reset-password')
  @ApiOperation({ summary: '[Super Admin] Reset a user password' })
  resetPassword(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() body: { password: string },
  ) {
    if (!body.password || body.password.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters');
    }
    return this.service.resetUserPassword(actor, id, body.password);
  }

  // ─── Departments ──────────────────────────────────────────────────────────

  @Get('departments')
  @ApiOperation({
    summary: '[Super Admin] List departments (optionally by institution)',
  })
  listDepartments(
    @Query('institutionId') institutionId?: string,
    @Query('search') search?: string,
  ) {
    return this.service.listDepartments({ institutionId, search });
  }

  @Post('departments')
  @ApiOperation({ summary: '[Super Admin] Create a department' })
  createDepartment(
    @CurrentUser() actor: AuthUser,
    @Body() dto: CreateDepartmentDto,
  ) {
    return this.service.createDepartment(actor, dto);
  }

  @Patch('departments/:id')
  @ApiOperation({
    summary: '[Super Admin] Update department (rename / assign HOD)',
  })
  updateDepartment(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateDepartmentDto,
  ) {
    return this.service.updateDepartment(actor, id, dto);
  }

  @Delete('departments/:id')
  @ApiOperation({ summary: '[Super Admin] Delete an empty department' })
  deleteDepartment(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.service.deleteDepartment(actor, id);
  }

  // ─── Subjects ─────────────────────────────────────────────────────────────

  @Get('subjects')
  @ApiOperation({
    summary: '[Super Admin] List subjects (optionally filtered)',
  })
  listSubjects(
    @Query('institutionId') institutionId?: string,
    @Query('departmentId') departmentId?: string,
    @Query('search') search?: string,
  ) {
    return this.service.listSubjects({ institutionId, departmentId, search });
  }

  @Post('subjects')
  @ApiOperation({ summary: '[Super Admin] Create a subject' })
  createSubject(
    @CurrentUser() actor: AuthUser,
    @Body() dto: CreateSubjectDto,
  ) {
    return this.service.createSubject(actor, dto);
  }

  @Patch('subjects/:id')
  @ApiOperation({ summary: '[Super Admin] Update a subject' })
  updateSubject(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateSubjectDto,
  ) {
    return this.service.updateSubject(actor, id, dto);
  }

  @Delete('subjects/:id')
  @ApiOperation({ summary: '[Super Admin] Delete a subject' })
  deleteSubject(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.service.deleteSubject(actor, id);
  }
}
