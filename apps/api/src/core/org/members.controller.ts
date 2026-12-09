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
import { MembersService } from './members.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireCapabilities } from '../../common/decorators/require-capabilities.decorator';
import { CAPABILITIES } from '../../common/capabilities';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import {
  AddMemberCommitteeDto,
  AddMemberDesignationDto,
  CreateMemberDto,
  DecideMembershipDto,
  UpdateMemberDto,
  UpsertStaffHrDto,
} from './dto/org.dto';

@ApiTags('org')
@ApiBearerAuth()
@Controller('org/members')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: any) {
    return this.members.list(user, query);
  }

  @Post()
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateMemberDto) {
    return this.members.create(user, dto);
  }

  @Get(':membershipId')
  get(@CurrentUser() user: AuthUser, @Param('membershipId') membershipId: string) {
    return this.members.get(user, membershipId);
  }

  @Patch(':membershipId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  update(
    @CurrentUser() user: AuthUser,
    @Param('membershipId') membershipId: string,
    @Body() dto: UpdateMemberDto,
  ) {
    return this.members.update(user, membershipId, dto);
  }

  @Delete(':membershipId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('membershipId') membershipId: string,
  ) {
    return this.members.remove(user, membershipId);
  }

  @Post(':membershipId/decide')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  decide(
    @CurrentUser() user: AuthUser,
    @Param('membershipId') membershipId: string,
    @Body() dto: DecideMembershipDto,
  ) {
    return this.members.decide(user, membershipId, dto);
  }

  @Get(':membershipId/roles')
  roles(
    @CurrentUser() user: AuthUser,
    @Param('membershipId') membershipId: string,
  ) {
    return this.members.listRoles(user, membershipId);
  }

  @Post(':membershipId/roles')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  addRole(
    @CurrentUser() user: AuthUser,
    @Param('membershipId') membershipId: string,
    @Body() dto: AddMemberDesignationDto,
  ) {
    return this.members.addDesignation(user, membershipId, dto);
  }

  @Delete(':membershipId/roles/:designationId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  removeRole(
    @CurrentUser() user: AuthUser,
    @Param('membershipId') membershipId: string,
    @Param('designationId') designationId: string,
  ) {
    return this.members.removeDesignation(user, membershipId, designationId);
  }

  @Post(':membershipId/committees')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  addCommittee(
    @CurrentUser() user: AuthUser,
    @Param('membershipId') membershipId: string,
    @Body() dto: AddMemberCommitteeDto,
  ) {
    return this.members.addCommittee(user, membershipId, dto);
  }

  @Delete(':membershipId/committees/:committeeId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  removeCommittee(
    @CurrentUser() user: AuthUser,
    @Param('membershipId') membershipId: string,
    @Param('committeeId') committeeId: string,
  ) {
    return this.members.removeCommittee(user, membershipId, committeeId);
  }

  @Get(':membershipId/hr-profile')
  getHrProfile(
    @CurrentUser() user: AuthUser,
    @Param('membershipId') membershipId: string,
  ) {
    return this.members.getHrProfile(user, membershipId);
  }

  @Put(':membershipId/hr-profile')
  @RequireCapabilities(CAPABILITIES.STAFF_PII_EDIT)
  upsertHrProfile(
    @CurrentUser() user: AuthUser,
    @Param('membershipId') membershipId: string,
    @Body() dto: UpsertStaffHrDto,
  ) {
    return this.members.upsertHrProfile(user, membershipId, dto);
  }
}

/** Legacy `/org/users` aliases used by the SMCE console. */
@ApiTags('org')
@ApiBearerAuth()
@Controller('org/users')
export class UsersAliasController {
  constructor(private readonly members: MembersService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: any) {
    return this.members.list(user, query);
  }

  @Get(':membershipId')
  get(@CurrentUser() user: AuthUser, @Param('membershipId') membershipId: string) {
    return this.members.get(user, membershipId);
  }

  @Patch(':membershipId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  update(
    @CurrentUser() user: AuthUser,
    @Param('membershipId') membershipId: string,
    @Body() dto: UpdateMemberDto,
  ) {
    return this.members.update(user, membershipId, dto);
  }

  @Delete(':membershipId')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('membershipId') membershipId: string,
  ) {
    return this.members.remove(user, membershipId);
  }

  @Post(':membershipId/approve')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  approve(
    @CurrentUser() user: AuthUser,
    @Param('membershipId') membershipId: string,
    @Body() dto: DecideMembershipDto,
  ) {
    return this.members.decide(user, membershipId, dto);
  }
}
