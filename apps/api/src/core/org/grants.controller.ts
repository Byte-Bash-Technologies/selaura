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
import { GrantsService } from './grants.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireCapabilities } from '../../common/decorators/require-capabilities.decorator';
import { CAPABILITIES } from '../../common/capabilities';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import {
  CreateCreatorPermissionDto,
  SetPermissionGrantsDto,
  UpdateCreatorPermissionDto,
} from './dto/org.dto';

@ApiTags('org')
@ApiBearerAuth()
@Controller('org')
export class GrantsController {
  constructor(private readonly grants: GrantsService) {}

  // ─── Catalogue / effective permissions ───────────────────────────────────

  @Get('permissions/catalog')
  catalog() {
    return this.grants.catalog();
  }

  @Get('permissions/me')
  myPermissions(@CurrentUser() user: AuthUser) {
    return this.grants.myPermissions(user);
  }

  // ─── Creator permissions ─────────────────────────────────────────────────

  @Get('creator-permissions')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  listCreatorPermissions(@CurrentUser() user: AuthUser) {
    return this.grants.listCreatorPermissions(user);
  }

  @Post('creator-permissions')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  upsertCreatorPermission(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateCreatorPermissionDto,
  ) {
    return this.grants.upsertCreatorPermission(user, dto);
  }

  @Patch('creator-permissions/:id')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  updateCreatorPermission(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateCreatorPermissionDto,
  ) {
    return this.grants.updateCreatorPermission(user, id, dto);
  }

  @Delete('creator-permissions/:id')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  revokeCreatorPermission(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.grants.revokeCreatorPermission(user, id);
  }

  // ─── Member permission grants ────────────────────────────────────────────

  @Get('permissions/users/:accountId')
  listUserGrants(
    @CurrentUser() user: AuthUser,
    @Param('accountId') accountId: string,
  ) {
    return this.grants.listUserGrants(user, accountId);
  }

  @Put('permissions/users/:accountId')
  setUserGrants(
    @CurrentUser() user: AuthUser,
    @Param('accountId') accountId: string,
    @Body() dto: SetPermissionGrantsDto,
  ) {
    return this.grants.setUserGrants(user, accountId, dto.permissionNames);
  }

  // ─── Designation permission grants ───────────────────────────────────────

  @Get('permissions/designations/:designationId')
  listDesignationGrants(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
  ) {
    return this.grants.listDesignationGrants(user, designationId);
  }

  @Put('permissions/designations/:designationId')
  setDesignationGrants(
    @CurrentUser() user: AuthUser,
    @Param('designationId') designationId: string,
    @Body() dto: SetPermissionGrantsDto,
  ) {
    return this.grants.setDesignationGrants(
      user,
      designationId,
      dto.permissionNames,
    );
  }
}

/** Legacy att-app-smce route alias: `/creator-permissions/*`. */
@ApiTags('creator-permissions-legacy')
@ApiBearerAuth()
@Controller('creator-permissions')
export class CreatorPermissionsLegacyController {
  constructor(private readonly grants: GrantsService) {}

  @Get()
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  list(@CurrentUser() user: AuthUser) {
    return this.grants.listCreatorPermissions(user);
  }

  @Post()
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  upsert(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateCreatorPermissionDto,
  ) {
    return this.grants.upsertCreatorPermission(user, dto);
  }

  @Patch(':id')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateCreatorPermissionDto,
  ) {
    return this.grants.updateCreatorPermission(user, id, dto);
  }

  @Delete(':id')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  revoke(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.grants.revokeCreatorPermission(user, id);
  }
}
