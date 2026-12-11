import { Module } from '@nestjs/common';
import { StudentController } from './student.controller';
import { StudentService } from './student.service';
import { NotificationsModule } from '../../notifications/notifications.module';
import { SyllabusModule } from '../syllabus/syllabus.module';

@Module({
  imports: [NotificationsModule, SyllabusModule],
  controllers: [StudentController],
  providers: [StudentService],
  exports: [StudentService],
})
export class StudentModule {}
