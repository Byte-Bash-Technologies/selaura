import { Module } from '@nestjs/common';
import { ProgressionController } from './progression.controller';
import { ProgressionService } from './progression.service';
import { LevelService } from './level.service';
import { StreakService } from './streak.service';

@Module({
  controllers: [ProgressionController],
  providers: [ProgressionService, LevelService, StreakService],
  exports: [ProgressionService, LevelService, StreakService],
})
export class ProgressionModule {}
