import { Module } from '@nestjs/common';
import { AptitudeService } from './aptitude.service';
import { AptitudeController } from './aptitude.controller';
import { AptitudeAdminController } from './aptitude-admin.controller';

@Module({
  controllers: [AptitudeController, AptitudeAdminController],
  providers: [AptitudeService],
  exports: [AptitudeService],
})
export class AptitudeModule {}
