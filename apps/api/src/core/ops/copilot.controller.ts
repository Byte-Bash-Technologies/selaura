import { Body, Controller, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { OpsCopilotService, ChatQueryInput } from './copilot.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireCapabilities } from '../../common/decorators/require-capabilities.decorator';
import { CAPABILITIES } from '../../common/capabilities';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

/** Selaura-native AI copilot (`/ops/copilot/chat`, module `ops_copilot`). */
@ApiTags('ops')
@ApiBearerAuth()
@Controller('ops/copilot')
export class OpsCopilotController {
  constructor(private readonly service: OpsCopilotService) {}

  @Post('chat')
  @RequireCapabilities(CAPABILITIES.COPILOT_QUERY)
  chat(@Body() body: ChatQueryInput, @CurrentUser() user: AuthUser) {
    return this.service.processQuery(body, user);
  }
}

/** Legacy att-app-smce route alias: `POST /ai-reports/chat`. */
@ApiTags('ai-reports-legacy')
@ApiBearerAuth()
@Controller('ai-reports')
export class OpsCopilotLegacyController {
  constructor(private readonly service: OpsCopilotService) {}

  @Post('chat')
  @RequireCapabilities(CAPABILITIES.COPILOT_QUERY)
  chat(@Body() body: ChatQueryInput, @CurrentUser() user: AuthUser) {
    return this.service.processQuery(body, user);
  }
}
