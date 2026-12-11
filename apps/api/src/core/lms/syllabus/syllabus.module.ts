import { Module } from '@nestjs/common';
import { SyllabusController } from './syllabus.controller';
import { SyllabusService } from './syllabus.service';
import { SyllabusVersionController } from './syllabus-version.controller';
import { SyllabusVersionService } from './syllabus-version.service';
import { SyllabusStorageService } from './syllabus-storage.service';
import { AiModule } from '../ai/ai.module';

@Module({
  imports: [AiModule],
  controllers: [SyllabusController, SyllabusVersionController],
  providers: [SyllabusService, SyllabusVersionService, SyllabusStorageService],
  exports: [SyllabusService, SyllabusVersionService],
})
export class SyllabusModule {}
