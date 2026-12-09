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
import { InvitationsService } from './invitations.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireCapabilities } from '../../common/decorators/require-capabilities.decorator';
import { CAPABILITIES } from '../../common/capabilities';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import {
  CreateInvitationDto,
  UpdateInvitationDto,
} from './dto/org.dto';

@ApiTags('org')
@ApiBearerAuth()
@Controller('org/invitations')
@RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.invitations.list(user);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateInvitationDto) {
    return this.invitations.create(user, dto);
  }

  @Patch(':invitationId')
  update(
    @CurrentUser() user: AuthUser,
    @Param('invitationId') invitationId: string,
    @Body() dto: UpdateInvitationDto,
  ) {
    return this.invitations.update(user, invitationId, dto);
  }

  @Delete(':invitationId')
  revoke(
    @CurrentUser() user: AuthUser,
    @Param('invitationId') invitationId: string,
  ) {
    return this.invitations.revoke(user, invitationId);
  }
}
