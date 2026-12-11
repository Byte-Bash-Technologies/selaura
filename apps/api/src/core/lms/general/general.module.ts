import { Module } from '@nestjs/common';
import { NotificationsModule } from '../../notifications/notifications.module';
import { ClassBridgeModule } from './class-bridge.module';
import { StreamService } from './services/stream.service';
import { StreamController } from './controllers/stream.controller';
import { PeopleService } from './services/people.service';
import { PeopleController } from './controllers/people.controller';
import { ResourceService } from './services/resource.service';
import { ResourceController } from './controllers/resource.controller';
import { CalendarService } from './services/calendar.service';
import { CalendarController } from './controllers/calendar.controller';
import { ExamSpaceService } from './services/exam-space.service';
import { ExamSpaceController } from './controllers/exam-space.controller';
import { ExamTopicService } from './services/exam-topic.service';
import { ExamTopicController } from './controllers/exam-topic.controller';
import { ExamResourceService } from './services/exam-resource.service';
import { ExamResourceController } from './controllers/exam-resource.controller';
import { ExamChecklistService } from './services/exam-checklist.service';
import { ExamChecklistController } from './controllers/exam-checklist.controller';
import { ChatService } from './services/chat.service';
import { ChatController } from './controllers/chat.controller';
import { DocsFeedbackService } from './services/docs-feedback.service';
import { DocsFeedbackController } from './controllers/docs-feedback.controller';

@Module({
  imports: [NotificationsModule, ClassBridgeModule],
  providers: [
    StreamService,
    PeopleService,
    ResourceService,
    CalendarService,
    ExamSpaceService,
    ExamTopicService,
    ExamResourceService,
    ExamChecklistService,
    ChatService,
    DocsFeedbackService,
  ],
  controllers: [
    StreamController,
    PeopleController,
    ResourceController,
    CalendarController,
    ExamSpaceController,
    ExamTopicController,
    ExamResourceController,
    ExamChecklistController,
    ChatController,
    DocsFeedbackController,
  ],
  exports: [
    ClassBridgeModule,
    StreamService,
    PeopleService,
    ResourceService,
    CalendarService,
    ExamSpaceService,
    ExamTopicService,
    ExamResourceService,
    ExamChecklistService,
    ChatService,
    DocsFeedbackService,
  ],
})
export class GeneralModule {}
