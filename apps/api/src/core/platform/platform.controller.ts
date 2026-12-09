import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PlatformService } from './platform.service';
import { PlatformAdminOnly } from '../../common/decorators/platform-admin.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import {
  CreatePlanDto,
  CreateTenantDto,
  RecordUsageDto,
  SetEntitlementsDto,
  UpdatePlanDto,
  UpdateTenantDto,
  UpsertSubscriptionDto,
} from './dto/platform.dto';

@ApiTags('platform')
@ApiBearerAuth()
@PlatformAdminOnly()
@Controller('platform')
export class PlatformController {
  constructor(private readonly platform: PlatformService) {}

  @Get('stats')
  stats() {
    return this.platform.stats();
  }

  // ─── Tenants ─────────────────────────────────────────────────────────────

  @Get('tenants')
  listTenants(@Query() query: any) {
    return this.platform.listTenants(query);
  }

  @Post('tenants')
  createTenant(@CurrentUser() actor: AuthUser, @Body() dto: CreateTenantDto) {
    return this.platform.createTenant(actor, dto);
  }

  @Get('tenants/:tenantId')
  getTenant(@Param('tenantId') tenantId: string) {
    return this.platform.getTenant(tenantId);
  }

  @Patch('tenants/:tenantId')
  updateTenant(
    @CurrentUser() actor: AuthUser,
    @Param('tenantId') tenantId: string,
    @Body() dto: UpdateTenantDto,
  ) {
    return this.platform.updateTenant(actor, tenantId, dto);
  }

  @Delete('tenants/:tenantId')
  deactivateTenant(
    @CurrentUser() actor: AuthUser,
    @Param('tenantId') tenantId: string,
  ) {
    return this.platform.deactivateTenant(actor, tenantId);
  }

  // ─── Entitlements ────────────────────────────────────────────────────────

  @Get('tenants/:tenantId/entitlements')
  listEntitlements(@Param('tenantId') tenantId: string) {
    return this.platform.listEntitlements(tenantId);
  }

  @Put('tenants/:tenantId/entitlements')
  setEntitlements(
    @CurrentUser() actor: AuthUser,
    @Param('tenantId') tenantId: string,
    @Body() dto: SetEntitlementsDto,
  ) {
    return this.platform.setEntitlements(actor, tenantId, dto.modules);
  }

  // ─── Subscription ────────────────────────────────────────────────────────

  @Patch('tenants/:tenantId/subscription')
  upsertSubscription(
    @CurrentUser() actor: AuthUser,
    @Param('tenantId') tenantId: string,
    @Body() dto: UpsertSubscriptionDto,
  ) {
    return this.platform.upsertSubscription(actor, tenantId, dto);
  }

  // ─── Usage meters ────────────────────────────────────────────────────────

  @Get('usage')
  listUsage(@Query() query: any) {
    return this.platform.listUsage(query);
  }

  @Post('tenants/:tenantId/usage')
  recordUsage(
    @CurrentUser() actor: AuthUser,
    @Param('tenantId') tenantId: string,
    @Body() dto: RecordUsageDto,
  ) {
    return this.platform.recordUsage(actor, tenantId, dto);
  }

  @Post('tenants/:tenantId/usage/sync-seats')
  syncSeats(
    @CurrentUser() actor: AuthUser,
    @Param('tenantId') tenantId: string,
  ) {
    return this.platform.syncSeats(actor, tenantId);
  }

  // ─── Plans ───────────────────────────────────────────────────────────────

  @Get('plans')
  listPlans(@Query() query: any) {
    return this.platform.listPlans(query);
  }

  @Post('plans')
  createPlan(@CurrentUser() actor: AuthUser, @Body() dto: CreatePlanDto) {
    return this.platform.createPlan(actor, dto);
  }

  @Get('plans/:planId')
  getPlan(@Param('planId') planId: string) {
    return this.platform.getPlan(planId);
  }

  @Patch('plans/:planId')
  updatePlan(
    @CurrentUser() actor: AuthUser,
    @Param('planId') planId: string,
    @Body() dto: UpdatePlanDto,
  ) {
    return this.platform.updatePlan(actor, planId, dto);
  }
}
