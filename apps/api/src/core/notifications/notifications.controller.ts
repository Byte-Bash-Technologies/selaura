import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireCapabilities } from '../../common/decorators/require-capabilities.decorator';
import { CAPABILITIES } from '../../common/capabilities';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import {
  RegisterPushTokenDto,
  SendNotificationDto,
  UnregisterPushTokenDto,
} from './dto/notifications.dto';

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: any) {
    return this.notifications.list(user, query);
  }

  @Get('unread-count')
  unreadCount(@CurrentUser() user: AuthUser) {
    return this.notifications.unreadCount(user);
  }

  @Post('read-all')
  markAllRead(@CurrentUser() user: AuthUser) {
    return this.notifications.markAllRead(user);
  }

  /** Legacy Edumind alias (PATCH instead of POST). */
  @Patch('read-all')
  markAllReadLegacy(@CurrentUser() user: AuthUser) {
    return this.notifications.markAllRead(user);
  }

  // Static push-token routes must be declared before ':notificationId' so
  // Express does not treat "push-tokens" as a notification id.
  @Get('push-tokens')
  listPushTokens(@CurrentUser() user: AuthUser) {
    return this.notifications.listPushTokens(user);
  }

  @Post('push-tokens')
  registerPushToken(
    @CurrentUser() user: AuthUser,
    @Body() dto: RegisterPushTokenDto,
  ) {
    return this.notifications.registerPushToken(user, dto);
  }

  @Delete('push-tokens')
  unregisterPushToken(
    @CurrentUser() user: AuthUser,
    @Body() dto: UnregisterPushTokenDto,
  ) {
    return this.notifications.unregisterPushToken(user, dto.token);
  }

  @Post('send')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  send(@CurrentUser() user: AuthUser, @Body() dto: SendNotificationDto) {
    return this.notifications.send(user, dto);
  }

  @Patch(':notificationId/read')
  markRead(
    @CurrentUser() user: AuthUser,
    @Param('notificationId', new ParseUUIDPipe()) notificationId: string,
  ) {
    return this.notifications.markRead(user, notificationId);
  }

  @Delete(':notificationId')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('notificationId', new ParseUUIDPipe()) notificationId: string,
  ) {
    return this.notifications.remove(user, notificationId);
  }
}
