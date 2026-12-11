import { Module } from '@nestjs/common';
import { ClassBridgeService } from './services/class-bridge.service';

/**
 * Shared class/subject resolution. Both the General section (chat, stream…)
 * and other consumers resolve a class id (including legacy
 * teacher_subjects ids) to the canonical `lms.subjects.id`.
 * DatabaseService is @Global, so no imports are needed here.
 */
@Module({
  providers: [ClassBridgeService],
  exports: [ClassBridgeService],
})
export class ClassBridgeModule {}
