import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { DatabaseModule } from './database/database.module';
import { SupabaseModule } from './supabase/supabase.module';
import { RbacModule } from './core/rbac/rbac.module';
import { AuthModule } from './core/auth/auth.module';
import { AuditModule } from './core/audit/audit.module';
import { OrgModule } from './core/org/org.module';
import { PlatformModule } from './core/platform/platform.module';
import { NotificationsModule } from './core/notifications/notifications.module';
import { StorageModule } from './core/storage/storage.module';
import { HealthModule } from './health/health.module';
import { OpsModule } from './core/ops/ops.module';
import { LmsModule } from './core/lms/lms.module';
import { PrepModule } from './core/prep/prep.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { CapabilitiesGuard } from './common/guards/capabilities.guard';
import { ModuleGuard } from './common/guards/module.guard';
import { PlatformAdminGuard } from './common/guards/platform-admin.guard';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env', '../../../.env'],
    }),
    DatabaseModule,
    SupabaseModule,
    RbacModule,
    AuthModule,
    AuditModule,
    OrgModule,
    PlatformModule,
    NotificationsModule,
    StorageModule,
    HealthModule,
    OpsModule,
    LmsModule,
    PrepModule,
  ],
  providers: [
    // Order matters: authenticate, then capability, entitlement and
    // platform-admin checks.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: CapabilitiesGuard },
    { provide: APP_GUARD, useClass: ModuleGuard },
    { provide: APP_GUARD, useClass: PlatformAdminGuard },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
