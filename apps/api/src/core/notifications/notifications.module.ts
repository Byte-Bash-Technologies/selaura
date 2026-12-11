import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationsController } from './notifications.controller';
import {
  DeviceTokensLegacyController,
  NotificationsLegacyController,
} from './device-tokens-legacy.controller';
import { NotificationsGateway } from './notifications.gateway';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [AuthModule],
  // Legacy alias controllers first: DELETE /notifications/devices must win
  // over DELETE /notifications/:notificationId in the canonical controller.
  controllers: [
    DeviceTokensLegacyController,
    NotificationsLegacyController,
    NotificationsController,
  ],
  providers: [NotificationsGateway, NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
