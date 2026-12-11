import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InstitutionsService } from './institutions.service';
import { StructureService } from './structure.service';
import { MembersService } from './members.service';
import { InvitationsService } from './invitations.service';
import { GrantsService } from './grants.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireCapabilities } from '../../common/decorators/require-capabilities.decorator';
import { CAPABILITIES } from '../../common/capabilities';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

/**
 * Legacy att-app-smce institution-admin routes (`/institutions/me/*`)
 * delegating to the Selaura org services, so existing SMCE organisation
 * screens keep working. The deprecated `/me/roles` trio aliases designations
 * exactly as SMCE's own post-018 migration did.
 */
@ApiTags('institutions-legacy')
@ApiBearerAuth()
@Controller('institutions')
export class InstitutionsLegacyController {
  constructor(
    private readonly institutions: InstitutionsService,
    private readonly structure: StructureService,
    private readonly members: MembersService,
    private readonly invitations: InvitationsService,
    private readonly grants: GrantsService,
  ) {}

  private async resolveMembership(user: AuthUser, memberId: string) {
    return this.members.resolveMembershipId(user.institutionId!, memberId);
  }

  private async resolveAccountId(user: AuthUser, memberId: string) {
    const membershipId = await this.resolveMembership(user, memberId);
    const row = await this.members.getMembershipRow(
      user.institutionId!,
      membershipId,
    );
    return row.account_id as string;
  }

  // ─── My institution ──────────────────────────────────────────────────────

  @Get('me')
  getMine(@CurrentUser() user: AuthUser) {
    return this.institutions.getMine(user);
  }

  @Patch('me')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  updateMine(@CurrentUser() user: AuthUser, @Body() dto: any) {
    return this.institutions.updateMine(user, dto);
  }

  @Get('me/overview')
  overview(@CurrentUser() user: AuthUser) {
    return this.institutions.overview(user);
  }

  @Get('me/invite')
  async getInvite(@CurrentUser() user: AuthUser) {
    const mine: any = await this.institutions.getMine(user);
    return {
      inviteCode: mine.inviteCode ?? mine.invite_code ?? null,
      inviteEnabled: mine.inviteEnabled ?? mine.invite_enabled ?? true,
    };
  }

  @Post('me/invite/regenerate')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  regenerateInvite(@CurrentUser() user: AuthUser) {
    return this.institutions.regenerateInviteCode(user);
  }

  @Patch('me/invite')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  updateInvite(
    @CurrentUser() user: AuthUser,
    @Body() dto: { enabled?: boolean; inviteEnabled?: boolean },
  ) {
    return this.institutions.updateInviteSettings(user, {
      inviteEnabled: dto.enabled ?? dto.inviteEnabled,
    });
  }

  // ─── Departments ─────────────────────────────────────────────────────────

  @Get('me/departments')
  listDepartments(@CurrentUser() user: AuthUser) {
    return this.structure.listDepartments(user);
  }

  @Post('me/departments')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  createDepartment(@CurrentUser() user: AuthUser, @Body() dto: any) {
    return this.structure.createDepartment(user, dto);
  }

  @Patch('me/departments/:departmentId/head')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  setDepartmentHead(
    @CurrentUser() user: AuthUser,
    @Param('departmentId') departmentId: string,
    @Body() dto: { userId?: string; accountId?: string },
  ) {
    return this.structure.updateDepartment(user, departmentId, {
      headAccountId: dto.userId || dto.accountId,
    } as any);
  }

  @Patch('me/departments/:departmentId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  updateDepartment(
    @CurrentUser() user: AuthUser,
    @Param('departmentId') departmentId: string,
    @Body() dto: any,
  ) {
    return this.structure.updateDepartment(user, departmentId, dto);
  }

  @Delete('me/departments/:departmentId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  removeDepartment(
    @CurrentUser() user: AuthUser,
    @Param('departmentId') departmentId: string,
  ) {
    return this.structure.removeDepartment(user, departmentId);
  }

  @Get('me/departments/:departmentId/members')
  departmentMembers(
    @CurrentUser() user: AuthUser,
    @Param('departmentId') departmentId: string,
  ) {
    return this.structure.getDepartmentMembers(user, departmentId);
  }

  // ─── Designations ────────────────────────────────────────────────────────

  @Get('me/designations')
  listDesignations(@CurrentUser() user: AuthUser) {
    return this.structure.listDesignations(user);
  }

  @Post('me/designations')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  createDesignation(@CurrentUser() user: AuthUser, @Body() dto: any) {
    return this.structure.createDesignation(user, dto);
  }

  @Patch('me/designations/:designationId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  updateDesignation(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
    @Body() dto: any,
  ) {
    return this.structure.updateDesignation(user, designationId, dto);
  }

  @Delete('me/designations/:designationId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  removeDesignation(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
    @Body() dto: { reassignToDesignationId?: string },
  ) {
    return this.structure.removeDesignation(
      user,
      designationId,
      dto?.reassignToDesignationId,
    );
  }

  @Get('me/designations/:designationId/permissions')
  designationPermissions(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
  ) {
    return this.grants.listDesignationGrants(user, designationId);
  }

  @Get('me/designations/:designationId/members')
  designationMembers(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
  ) {
    return this.structure.listDesignationMembers(user, designationId);
  }

  @Post('me/designations/:designationId/members')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  addDesignationMember(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
    @Body() dto: { userId?: string; accountId?: string; role?: string },
  ) {
    return this.structure.addDesignationMember(user, designationId, {
      accountId: dto.accountId || dto.userId || '',
      role: dto.role,
    } as any);
  }

  @Patch('me/designations/:designationId/members/:userId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  updateDesignationMember(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
    @Param('userId') userId: string,
    @Body() dto: any,
  ) {
    return this.structure.updateDesignationMember(
      user,
      designationId,
      userId,
      dto,
    );
  }

  @Delete('me/designations/:designationId/members/:userId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  removeDesignationMember(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
    @Param('userId') userId: string,
  ) {
    return this.structure.removeDesignationMember(
      user,
      designationId,
      userId,
    );
  }

  // ─── Permission grants (SMCE paths) ──────────────────────────────────────

  @Get('me/members/:memberId/permission-grants')
  async memberGrants(
    @CurrentUser() user: AuthUser,
    @Param('memberId') memberId: string,
  ) {
    const accountId = await this.resolveAccountId(user, memberId);
    return this.grants.listUserGrants(user, accountId);
  }

  @Put('me/members/:memberId/permission-grants')
  async setMemberGrants(
    @CurrentUser() user: AuthUser,
    @Param('memberId') memberId: string,
    @Body() dto: { permissionNames?: string[]; permissions?: string[] },
  ) {
    const accountId = await this.resolveAccountId(user, memberId);
    return this.grants.setUserGrants(
      user,
      accountId,
      dto.permissionNames || dto.permissions || [],
    );
  }

  @Get('me/designations/:designationId/permission-grants')
  designationGrants(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
  ) {
    return this.grants.listDesignationGrants(user, designationId);
  }

  @Put('me/designations/:designationId/permission-grants')
  setDesignationGrants(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
    @Body() dto: { permissionNames?: string[]; permissions?: string[] },
  ) {
    return this.grants.setDesignationGrants(
      user,
      designationId,
      dto.permissionNames || dto.permissions || [],
    );
  }

  @Get('me/permissions')
  myPermissions(@CurrentUser() user: AuthUser) {
    return this.grants.myPermissions(user);
  }

  // ─── Custom roles (deprecated SMCE alias of designations) ────────────────

  @Get('me/roles')
  listRoles(@CurrentUser() user: AuthUser) {
    return this.structure.listDesignations(user);
  }

  @Post('me/roles')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  async createRole(
    @CurrentUser() user: AuthUser,
    @Body()
    dto: {
      code?: string;
      displayName?: string;
      name?: string;
      hierarchyLevel?: number;
      levelHierarchy?: number;
      permissions?: string[];
    },
  ) {
    const displayName = dto.displayName || dto.name || '';
    const code =
      dto.code ||
      displayName
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') ||
      'CUSTOM_ROLE';
    const created: any = await this.structure.createDesignation(user, {
      code,
      name: displayName,
      levelHierarchy: dto.hierarchyLevel ?? dto.levelHierarchy,
    } as any);
    if (dto.permissions?.length && created?.id) {
      await this.grants.setDesignationGrants(user, created.id, dto.permissions);
    }
    return created;
  }

  @Delete('me/roles/:roleId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  deleteRole(
    @CurrentUser() user: AuthUser,
    @Param('roleId') roleId: string,
    @Body()
    body?: {
      reassignToDesignationId?: string;
      designationId?: string;
      roleId?: string;
    },
  ) {
    return this.structure.removeDesignation(
      user,
      roleId,
      body?.reassignToDesignationId || body?.designationId || body?.roleId,
    );
  }

  @Get('me/roles/:roleId/permissions')
  rolePermissions(
    @CurrentUser() user: AuthUser,
    @Param('roleId') roleId: string,
  ) {
    return this.grants.listDesignationGrants(user, roleId);
  }

  @Put('me/roles/:roleId/permissions')
  setRolePermissions(
    @CurrentUser() user: AuthUser,
    @Param('roleId') roleId: string,
    @Body() dto: { permissions?: string[]; permissionNames?: string[] },
  ) {
    return this.grants.setDesignationGrants(
      user,
      roleId,
      dto.permissions || dto.permissionNames || [],
    );
  }

  // ─── Invitations ─────────────────────────────────────────────────────────

  @Get('me/invitations')
  listInvitations(@CurrentUser() user: AuthUser) {
    return this.invitations.list(user);
  }

  @Post('me/invitations')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  createInvitation(@CurrentUser() user: AuthUser, @Body() dto: any) {
    return this.invitations.create(user, dto);
  }

  @Delete('me/invitations/:invitationId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  revokeInvitation(
    @CurrentUser() user: AuthUser,
    @Param('invitationId') invitationId: string,
  ) {
    return this.invitations.revoke(user, invitationId);
  }

  // ─── Members ─────────────────────────────────────────────────────────────

  @Post('me/members')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  createMember(@CurrentUser() user: AuthUser, @Body() dto: any) {
    return this.members.create(user, dto);
  }

  @Get('me/members/:memberId/roles')
  async memberRoles(
    @CurrentUser() user: AuthUser,
    @Param('memberId') memberId: string,
  ) {
    const membershipId = await this.resolveMembership(user, memberId);
    return this.members.listRoles(user, membershipId);
  }

  @Put('me/members/:memberId/roles')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  async updateMemberRoles(
    @CurrentUser() user: AuthUser,
    @Param('memberId') memberId: string,
    @Body()
    dto: {
      designationId?: string;
      primaryRoleId?: string;
      committeeIds?: string[];
      additionalRoleIds?: string[];
      designationMemberships?: { designationId: string; role?: string }[];
    },
  ) {
    const membershipId = await this.resolveMembership(user, memberId);
    const current: any = await this.members.listRoles(user, membershipId);

    const primaryId = dto.designationId || dto.primaryRoleId;
    if (primaryId) {
      await this.members.update(user, membershipId, {
        designationId: primaryId,
      } as any);
    }

    if (dto.designationMemberships) {
      const desired = new Set(
        dto.designationMemberships.map((d) => d.designationId),
      );
      for (const extra of current.extraDesignations ?? []) {
        if (!desired.has(extra.designation_id)) {
          await this.members.removeDesignation(
            user,
            membershipId,
            extra.designation_id,
          );
        }
      }
      for (const entry of dto.designationMemberships) {
        try {
          await this.members.addDesignation(user, membershipId, {
            designationId: entry.designationId,
            role: entry.role,
          } as any);
        } catch (e: any) {
          if (e?.code !== '23505') throw e;
        }
      }
    }

    const committeeIds = dto.committeeIds || dto.additionalRoleIds;
    if (committeeIds) {
      const desired = new Set(committeeIds);
      for (const c of current.committees ?? []) {
        if (!desired.has(c.committee_id)) {
          await this.members.removeCommittee(
            user,
            membershipId,
            c.committee_id,
          );
        }
      }
      for (const committeeId of committeeIds) {
        try {
          await this.members.addCommittee(user, membershipId, {
            committeeId,
          } as any);
        } catch (e: any) {
          if (e?.code !== '23505') throw e;
        }
      }
    }

    return this.members.listRoles(user, membershipId);
  }

  @Patch('me/members/:memberId/role')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  async setMemberRole(
    @CurrentUser() user: AuthUser,
    @Param('memberId') memberId: string,
    @Body() dto: { roleId?: string; designationId?: string },
  ) {
    const membershipId = await this.resolveMembership(user, memberId);
    return this.members.update(user, membershipId, {
      designationId: dto.designationId || dto.roleId,
    } as any);
  }

  @Patch('me/members/:memberId/department')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  async setMemberDepartment(
    @CurrentUser() user: AuthUser,
    @Param('memberId') memberId: string,
    @Body() dto: { departmentId?: string },
  ) {
    const membershipId = await this.resolveMembership(user, memberId);
    return this.members.update(user, membershipId, {
      departmentId: dto.departmentId,
    } as any);
  }

  @Delete('me/members/:memberId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  async removeMember(
    @CurrentUser() user: AuthUser,
    @Param('memberId') memberId: string,
  ) {
    const membershipId = await this.resolveMembership(user, memberId);
    return this.members.remove(user, membershipId);
  }

  // ─── Committees ──────────────────────────────────────────────────────────

  @Get('me/committees')
  listCommittees(@CurrentUser() user: AuthUser) {
    return this.structure.listCommittees(user);
  }

  @Post('me/committees')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  createCommittee(@CurrentUser() user: AuthUser, @Body() dto: any) {
    return this.structure.createCommittee(user, dto);
  }

  @Patch('me/committees/:committeeId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  updateCommittee(
    @CurrentUser() user: AuthUser,
    @Param('committeeId') committeeId: string,
    @Body() dto: any,
  ) {
    return this.structure.updateCommittee(user, committeeId, dto);
  }

  @Patch('me/committees/:committeeId/head')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  setCommitteeHead(
    @CurrentUser() user: AuthUser,
    @Param('committeeId') committeeId: string,
    @Body() dto: { userId?: string; accountId?: string },
  ) {
    return this.structure.setCommitteeHead(
      user,
      committeeId,
      dto.accountId || dto.userId || null,
    );
  }

  @Delete('me/committees/:committeeId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  removeCommittee(
    @CurrentUser() user: AuthUser,
    @Param('committeeId') committeeId: string,
  ) {
    return this.structure.removeCommittee(user, committeeId);
  }

  @Get('me/committees/:committeeId/members')
  committeeMembers(
    @CurrentUser() user: AuthUser,
    @Param('committeeId') committeeId: string,
  ) {
    return this.structure.listCommitteeMembers(user, committeeId);
  }

  @Post('me/committees/:committeeId/members')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  addCommitteeMember(
    @CurrentUser() user: AuthUser,
    @Param('committeeId') committeeId: string,
    @Body() dto: { userId?: string; accountId?: string; role?: string },
  ) {
    return this.structure.addCommitteeMember(user, committeeId, {
      accountId: dto.accountId || dto.userId || '',
      role: dto.role,
    } as any);
  }

  @Patch('me/committees/:committeeId/members/:userId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  updateCommitteeMember(
    @CurrentUser() user: AuthUser,
    @Param('committeeId') committeeId: string,
    @Param('userId') userId: string,
    @Body() dto: any,
  ) {
    return this.structure.updateCommitteeMember(
      user,
      committeeId,
      userId,
      dto,
    );
  }

  @Delete('me/committees/:committeeId/members/:userId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  removeCommitteeMember(
    @CurrentUser() user: AuthUser,
    @Param('committeeId') committeeId: string,
    @Param('userId') userId: string,
  ) {
    return this.structure.removeCommitteeMember(user, committeeId, userId);
  }

  @Put('me/committees/:committeeId/members/order')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  reorderCommitteeMembers(
    @CurrentUser() user: AuthUser,
    @Param('committeeId') committeeId: string,
    @Body() dto: { orderedUserIds?: string[]; orderedAccountIds?: string[] },
  ) {
    return this.structure.reorderCommitteeMembers(
      user,
      committeeId,
      dto.orderedAccountIds || dto.orderedUserIds || [],
    );
  }
}
