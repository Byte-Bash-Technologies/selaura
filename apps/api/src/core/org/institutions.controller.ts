import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InstitutionsService } from './institutions.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireCapabilities } from '../../common/decorators/require-capabilities.decorator';
import { CAPABILITIES } from '../../common/capabilities';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import {
  UpdateInstitutionDto,
  UpdateInviteSettingsDto,
} from './dto/org.dto';

@ApiTags('org')
@ApiBearerAuth()
@Controller('org/institutions')
export class InstitutionsController {
  constructor(private readonly institutions: InstitutionsService) {}

  @Get('me')
  getMine(@CurrentUser() user: AuthUser) {
    return this.institutions.getMine(user);
  }

  @Get('me/overview')
  overview(@CurrentUser() user: AuthUser) {
    return this.institutions.overview(user);
  }

  @Patch('me')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  updateMine(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateInstitutionDto,
  ) {
    return this.institutions.updateMine(user, dto);
  }

  @Post('me/invite-code/regenerate')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  regenerateInviteCode(@CurrentUser() user: AuthUser) {
    return this.institutions.regenerateInviteCode(user);
  }

  @Patch('me/invite-settings')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  updateInviteSettings(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateInviteSettingsDto,
  ) {
    return this.institutions.updateInviteSettings(user, dto);
  }
}
