import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { StructureService } from './structure.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireCapabilities } from '../../common/decorators/require-capabilities.decorator';
import { CAPABILITIES } from '../../common/capabilities';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import {
  AddCommitteeMemberDto,
  AddDesignationMemberDto,
  CreateCohortDto,
  CreateCommitteeDto,
  CreateDepartmentDto,
  CreateDesignationDto,
  DeleteDesignationDto,
  SetCommitteeHeadDto,
  UpdateCohortDto,
  UpdateCommitteeDto,
  UpdateCommitteeMemberDto,
  UpdateDepartmentDto,
  UpdateDesignationDto,
  UpdateDesignationMemberDto,
} from './dto/org.dto';

@ApiTags('org')
@ApiBearerAuth()
@Controller('org')
export class StructureController {
  constructor(private readonly structure: StructureService) {}

  // ─── Departments ─────────────────────────────────────────────────────────

  @Get('departments')
  listDepartments(@CurrentUser() user: AuthUser) {
    return this.structure.listDepartments(user);
  }

  @Post('departments')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  createDepartment(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateDepartmentDto,
  ) {
    return this.structure.createDepartment(user, dto);
  }

  @Patch('departments/:departmentId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  updateDepartment(
    @CurrentUser() user: AuthUser,
    @Param('departmentId') departmentId: string,
    @Body() dto: UpdateDepartmentDto,
  ) {
    return this.structure.updateDepartment(user, departmentId, dto);
  }

  @Delete('departments/:departmentId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  removeDepartment(
    @CurrentUser() user: AuthUser,
    @Param('departmentId') departmentId: string,
  ) {
    return this.structure.removeDepartment(user, departmentId);
  }

  @Get('departments/:departmentId/members')
  departmentMembers(
    @CurrentUser() user: AuthUser,
    @Param('departmentId') departmentId: string,
  ) {
    return this.structure.getDepartmentMembers(user, departmentId);
  }

  // ─── Cohorts ─────────────────────────────────────────────────────────────

  @Get('cohorts')
  listCohorts(@CurrentUser() user: AuthUser, @Query() query: any) {
    return this.structure.listCohorts(user, query);
  }

  @Post('cohorts')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  createCohort(@CurrentUser() user: AuthUser, @Body() dto: CreateCohortDto) {
    return this.structure.createCohort(user, dto);
  }

  @Patch('cohorts/:cohortId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  updateCohort(
    @CurrentUser() user: AuthUser,
    @Param('cohortId') cohortId: string,
    @Body() dto: UpdateCohortDto,
  ) {
    return this.structure.updateCohort(user, cohortId, dto);
  }

  @Delete('cohorts/:cohortId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  removeCohort(
    @CurrentUser() user: AuthUser,
    @Param('cohortId') cohortId: string,
  ) {
    return this.structure.removeCohort(user, cohortId);
  }

  // ─── Designations / portfolios ───────────────────────────────────────────

  @Get('designations')
  listDesignations(@CurrentUser() user: AuthUser) {
    return this.structure.listDesignations(user);
  }

  @Post('designations')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  createDesignation(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateDesignationDto,
  ) {
    return this.structure.createDesignation(user, dto);
  }

  @Patch('designations/:designationId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  updateDesignation(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
    @Body() dto: UpdateDesignationDto,
  ) {
    return this.structure.updateDesignation(user, designationId, dto);
  }

  @Delete('designations/:designationId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  removeDesignation(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
    @Body() dto: DeleteDesignationDto,
  ) {
    return this.structure.removeDesignation(
      user,
      designationId,
      dto.reassignToDesignationId,
    );
  }

  @Get('designations/:designationId/members')
  designationMembers(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
  ) {
    return this.structure.listDesignationMembers(user, designationId);
  }

  @Post('designations/:designationId/members')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  addDesignationMember(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
    @Body() dto: AddDesignationMemberDto,
  ) {
    return this.structure.addDesignationMember(user, designationId, dto);
  }

  @Patch('designations/:designationId/members/:accountId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  updateDesignationMember(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
    @Param('accountId') accountId: string,
    @Body() dto: UpdateDesignationMemberDto,
  ) {
    return this.structure.updateDesignationMember(
      user,
      designationId,
      accountId,
      dto,
    );
  }

  @Delete('designations/:designationId/members/:accountId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  removeDesignationMember(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
    @Param('accountId') accountId: string,
  ) {
    return this.structure.removeDesignationMember(
      user,
      designationId,
      accountId,
    );
  }

  // ─── Committees ──────────────────────────────────────────────────────────

  @Get('committees')
  listCommittees(@CurrentUser() user: AuthUser) {
    return this.structure.listCommittees(user);
  }

  @Post('committees')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  createCommittee(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateCommitteeDto,
  ) {
    return this.structure.createCommittee(user, dto);
  }

  @Patch('committees/:committeeId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  updateCommittee(
    @CurrentUser() user: AuthUser,
    @Param('committeeId') committeeId: string,
    @Body() dto: UpdateCommitteeDto,
  ) {
    return this.structure.updateCommittee(user, committeeId, dto);
  }

  @Delete('committees/:committeeId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  removeCommittee(
    @CurrentUser() user: AuthUser,
    @Param('committeeId') committeeId: string,
  ) {
    return this.structure.removeCommittee(user, committeeId);
  }

  @Patch('committees/:committeeId/head')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  setCommitteeHead(
    @CurrentUser() user: AuthUser,
    @Param('committeeId') committeeId: string,
    @Body() dto: SetCommitteeHeadDto,
  ) {
    return this.structure.setCommitteeHead(
      user,
      committeeId,
      dto.accountId ?? null,
    );
  }

  @Get('committees/:committeeId/members')
  committeeMembers(
    @CurrentUser() user: AuthUser,
    @Param('committeeId') committeeId: string,
  ) {
    return this.structure.listCommitteeMembers(user, committeeId);
  }

  @Post('committees/:committeeId/members')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  addCommitteeMember(
    @CurrentUser() user: AuthUser,
    @Param('committeeId') committeeId: string,
    @Body() dto: AddCommitteeMemberDto,
  ) {
    return this.structure.addCommitteeMember(user, committeeId, dto);
  }

  @Patch('committees/:committeeId/members/:accountId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  updateCommitteeMember(
    @CurrentUser() user: AuthUser,
    @Param('committeeId') committeeId: string,
    @Param('accountId') accountId: string,
    @Body() dto: UpdateCommitteeMemberDto,
  ) {
    return this.structure.updateCommitteeMember(
      user,
      committeeId,
      accountId,
      dto,
    );
  }

  @Put('committees/:committeeId/members/order')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  reorderCommitteeMembers(
    @CurrentUser() user: AuthUser,
    @Param('committeeId') committeeId: string,
    @Body()
    dto: { orderedAccountIds?: string[]; orderedUserIds?: string[] },
  ) {
    return this.structure.reorderCommitteeMembers(
      user,
      committeeId,
      dto.orderedAccountIds || dto.orderedUserIds || [],
    );
  }

  @Delete('committees/:committeeId/members/:accountId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  removeCommitteeMember(
    @CurrentUser() user: AuthUser,
    @Param('committeeId') committeeId: string,
    @Param('accountId') accountId: string,
  ) {
    return this.structure.removeCommitteeMember(
      user,
      committeeId,
      accountId,
    );
  }
}
