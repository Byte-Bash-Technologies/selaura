import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuditService } from './audit.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireCapabilities } from '../../common/decorators/require-capabilities.decorator';
import { CAPABILITIES } from '../../common/capabilities';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

@ApiTags('org')
@ApiBearerAuth()
@Controller('org/audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  list(@CurrentUser() user: AuthUser, @Query() query: any) {
    return this.audit.list(user, query);
  }
}
