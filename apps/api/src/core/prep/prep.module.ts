import { Module } from '@nestjs/common';
import { AptitudeModule } from './aptitude/aptitude.module';
import { DsaModule } from './dsa/dsa.module';
import { ContestsModule } from './contests/contests.module';
import { ProgressionModule } from './progression/progression.module';

/**
 * Prep feature area ported from edumind-pro backend (aptitude, DSA, coding
 * contests, progression/achievements). Services use raw SQL against the
 * `prep` schema.
 */
@Module({
  imports: [AptitudeModule, DsaModule, ContestsModule, ProgressionModule],
})
export class PrepModule {}
