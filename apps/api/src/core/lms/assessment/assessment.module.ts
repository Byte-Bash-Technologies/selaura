import { Module } from '@nestjs/common';
import { AssessmentController } from './assessment.controller';
import { AssessmentService } from './assessment.service';
import { AiModule } from '../ai/ai.module';
import { NotificationsModule } from '../../notifications/notifications.module';

@Module({
  imports: [AiModule, NotificationsModule],
  controllers: [AssessmentController],
  providers: [AssessmentService],
  exports: [AssessmentService],
})
export class AssessmentModule {}
