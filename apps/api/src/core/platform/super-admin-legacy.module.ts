import { forwardRef, Module } from '@nestjs/common';
import { PlatformModule } from './platform.module';
import { SuperAdminLegacyController } from './super-admin-legacy.controller';
import { SuperAdminLegacyService } from './super-admin-legacy.service';

@Module({
  imports: [forwardRef(() => PlatformModule)],
  controllers: [SuperAdminLegacyController],
  providers: [SuperAdminLegacyService],
  exports: [SuperAdminLegacyService],
})
export class SuperAdminLegacyModule {}
