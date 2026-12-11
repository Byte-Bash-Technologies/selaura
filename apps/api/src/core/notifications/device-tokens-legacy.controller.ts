import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DatabaseService } from '../../database/database.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { NotificationsService } from './notifications.service';
import {
  RegisterDeviceLegacyDto,
  UnregisterDeviceLegacyDto,
} from './dto/device-legacy.dto';

function assertNativeToken(token: string) {
  if (
    token.startsWith('ExpoPushToken') ||
    token.startsWith('ExponentPushToken')
  ) {
    throw new BadRequestException(
      'ExpoPushToken is not supported. Please use native device tokens.',
    );
  }
}

async function registerDeviceToken(
  notifications: NotificationsService,
  user: AuthUser,
  dto: RegisterDeviceLegacyDto,
) {
  assertNativeToken(dto.token);
  await notifications.registerPushToken(user, {
    token: dto.token,
    platform: dto.platform,
    deviceId: dto.deviceId,
  });
  return { registered: true };
}

/**
 * Edumind compat: POST /device-tokens. (Current Edumind returns 410 Gone
 * here, but Selaura keeps it functional for older app builds per the merge
 * spec, mapping onto NotificationsService.registerPushToken.)
 */
@ApiTags('device-tokens')
@ApiBearerAuth()
@Controller('device-tokens')
export class DeviceTokensLegacyController {
  constructor(private readonly notifications: NotificationsService) {}

  @Post()
  register(@CurrentUser() user: AuthUser, @Body() dto: RegisterDeviceLegacyDto) {
    return registerDeviceToken(this.notifications, user, dto);
  }
}

/**
 * Edumind compat aliases under /notifications: GET sync, POST/DELETE
 * devices. Registered before NotificationsController in the module so
 * DELETE /notifications/devices wins over DELETE /notifications/:id.
 */
@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsLegacyController {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly db: DatabaseService,
  ) {}

  @Get('sync')
  async sync(
    @CurrentUser() user: AuthUser,
    @Query('since') since?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedLimit = Math.max(1, Math.min(200, Number(limit) || 50));
    const [listed, unread] = await Promise.all([
      this.notifications.list(user, { page: 1, limit: parsedLimit }),
      this.notifications.unreadCount(user),
    ]);
    let rows = listed.data as Array<Record<string, any>>;
    if (since) {
      const sinceTime = new Date(since).getTime();
      if (!Number.isNaN(sinceTime)) {
        rows = rows.filter(
          (row) =>
            new Date(row.created_at as string).getTime() > sinceTime,
        );
      }
    }
    const last = rows[rows.length - 1];
    const cursor =
      last?.created_at instanceof Date
        ? last.created_at.toISOString()
        : last?.created_at
          ? `${last.created_at}`
          : new Date().toISOString();
    return {
      notifications: rows,
      unreadCount: unread.unreadCount,
      cursor,
      hasMore: listed.meta.page < listed.meta.totalPages,
    };
  }

  @Post()
  async createLegacy(
    @CurrentUser() user: AuthUser,
    @Body()
    dto: {
      institution_id?: string;
      institutionId?: string;
      user_id?: string;
      userId?: string;
      accountId?: string;
      subject_id?: string;
      subjectId?: string;
      type?: string;
      title?: string;
      body?: string | null;
      reference_id?: string | null;
      referenceId?: string | null;
      reference_type?: string | null;
    },
  ): Promise<any> {
    const accountId = dto.user_id ?? dto.userId ?? dto.accountId;
    if (!accountId || !dto.title) {
      throw new BadRequestException('user_id and title are required');
    }
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return this.notifications.create({
      institutionId: dto.institution_id ?? dto.institutionId ?? user.institutionId,
      accountId,
      type: dto.type ?? 'general',
      title: dto.title,
      body: dto.body ?? null,
      data: dto.subject_id ?? dto.subjectId ? { subject_id: dto.subject_id ?? dto.subjectId } : {},
      referenceType: dto.reference_type ?? null,
      referenceId:
        dto.reference_id && uuid.test(dto.reference_id)
          ? dto.reference_id
          : dto.referenceId && uuid.test(dto.referenceId)
            ? dto.referenceId
            : null,
    });
  }

  @Post('devices')
  registerDevice(
    @CurrentUser() user: AuthUser,
    @Body() dto: RegisterDeviceLegacyDto,
  ) {
    return registerDeviceToken(this.notifications, user, dto);
  }

  @Delete('devices')
  async unregisterDevice(
    @CurrentUser() user: AuthUser,
    @Body() dto: UnregisterDeviceLegacyDto,
    @Query('token') queryToken?: string,
    @Query('deviceId') queryDeviceId?: string,
  ) {
    const token = dto?.token ?? queryToken;
    const deviceId = dto?.deviceId ?? queryDeviceId;
    if (!token && !deviceId) {
      throw new BadRequestException('Must provide token or deviceId');
    }
    if (token) {
      await this.notifications.unregisterPushToken(user, token);
    } else {
      await this.db.query(
        `update core.push_tokens set is_active = false
          where account_id = $1 and device_id = $2`,
        [user.accountId, deviceId],
      );
    }
    return { unregistered: true };
  }
}
