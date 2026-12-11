import { Module } from '@nestjs/common';
import { DsaModule } from '../dsa/dsa.module';
import { CodingContestsService } from './coding-contests.service';
import { CodingContestsAdminController } from './coding-contests-admin.controller';
import { CodingContestsController } from './coding-contests.controller';

@Module({
  imports: [DsaModule],
  controllers: [CodingContestsAdminController, CodingContestsController],
  providers: [CodingContestsService],
  exports: [CodingContestsService],
})
export class ContestsModule {}
