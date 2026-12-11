import { forwardRef, Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { PlatformController } from './platform.controller';
import { PlatformService } from './platform.service';
import { SuperAdminLegacyModule } from './super-admin-legacy.module';

@Module({
  imports: [AuditModule, forwardRef(() => SuperAdminLegacyModule)],
  controllers: [PlatformController],
  providers: [PlatformService],
  exports: [PlatformService],
})
export class PlatformModule {}
