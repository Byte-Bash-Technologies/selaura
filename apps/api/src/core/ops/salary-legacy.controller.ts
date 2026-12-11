import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { OpsSalaryService, SalaryEntryInput } from './salary.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireCapabilities } from '../../common/decorators/require-capabilities.decorator';
import { CAPABILITIES } from '../../common/capabilities';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

/**
 * Legacy att-app-smce salary routes (`/salary-cycles/*`) delegating to the
 * Selaura Ops salary service, so existing SMCE clients keep working.
 */
@ApiTags('salary-legacy')
@ApiBearerAuth()
@Controller('salary-cycles')
export class OpsSalaryLegacyController {
  constructor(private readonly service: OpsSalaryService) {}

  @Post()
  @RequireCapabilities(CAPABILITIES.PAYROLL_CYCLE_MANAGE)
  createCycle(
    @CurrentUser() user: AuthUser,
    @Body()
    dto: {
      month: string;
      title?: string;
      departmentId?: string;
      departmentIds?: string[];
    },
  ) {
    if (dto.departmentIds?.length) {
      return this.service.createCyclesBulk(
        {
          institutionId: user.institutionId!,
          month: dto.month,
          departmentIds: dto.departmentIds,
          title: dto.title,
          createdBy: user.id,
        },
        user,
      );
    }
    return this.service.createCycle({
      institutionId: user.institutionId!,
      departmentId: dto.departmentId,
      month: dto.month,
      title: dto.title || 'Salary cycle',
      createdBy: user.id,
    });
  }

  @Get()
  findAllCycles(
    @CurrentUser() user: AuthUser,
    @Query()
    query: {
      departmentId?: string;
      status?: 'DRAFT' | 'PUBLISHED' | 'LOCKED';
      month?: string;
      page?: number;
      limit?: number;
    },
  ) {
    return this.service.findAllCycles({
      institutionId: user.institutionId!,
      ...query,
    });
  }

  @Get('me/history')
  @RequireCapabilities(CAPABILITIES.PAYROLL_SLIP_VIEW_OWN)
  myHistory(@CurrentUser() user: AuthUser) {
    return this.service.myHistory(user);
  }

  @Get('entries/last')
  @RequireCapabilities(CAPABILITIES.PAYROLL_ENTRY_EDIT)
  getLastEntry(
    @CurrentUser() user: AuthUser,
    @Query('userId') userId?: string,
    @Query('accountId') accountId?: string,
  ) {
    return this.service.getLastEntry(
      accountId || userId || '',
      user.institutionId!,
    );
  }

  @Get('roster')
  @RequireCapabilities(CAPABILITIES.PAYROLL_CYCLE_MANAGE)
  departmentRoster(
    @CurrentUser() user: AuthUser,
    @Query('departmentId') departmentId: string,
  ) {
    return this.service.departmentRoster(departmentId, user);
  }

  @Get(':id')
  findOneCycle(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.findOneCycle(id, user.institutionId!);
  }

  @Patch(':id')
  @RequireCapabilities(CAPABILITIES.PAYROLL_CYCLE_MANAGE)
  updateCycle(
    @Param('id') id: string,
    @Body()
    dto: {
      title?: string;
      departmentId?: string;
      status?: 'DRAFT' | 'PUBLISHED' | 'LOCKED';
      month?: string;
    },
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.updateCycle(id, dto, user);
  }

  @Post(':id/entries')
  @RequireCapabilities(CAPABILITIES.PAYROLL_ENTRY_EDIT)
  createEntry(
    @Param('id') cycleId: string,
    @Body() dto: SalaryEntryInput,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.upsertEntry(cycleId, dto, user);
  }

  @Post(':id/publish-entries')
  @RequireCapabilities(CAPABILITIES.PAYROLL_CYCLE_MANAGE)
  @HttpCode(HttpStatus.OK)
  publishEntries(
    @Param('id') cycleId: string,
    @Body() dto: { entryUserIds?: string[] },
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.publishEntries(cycleId, dto.entryUserIds || [], user);
  }

  @Post(':id/import')
  @RequireCapabilities(CAPABILITIES.PAYROLL_ENTRY_EDIT)
  @HttpCode(HttpStatus.OK)
  importEntries(
    @Param('id') cycleId: string,
    @Body() dto: { entries: SalaryEntryInput[] },
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.importEntries(cycleId, dto.entries, user);
  }

  @Get(':id/entries')
  listEntries(@Param('id') cycleId: string, @CurrentUser() user: AuthUser) {
    return this.service.listEntriesForCycle(cycleId, user);
  }

  @Get(':id/my-slip')
  @RequireCapabilities(CAPABILITIES.PAYROLL_SLIP_VIEW_OWN)
  mySlip(@Param('id') cycleId: string, @CurrentUser() user: AuthUser) {
    return this.service.mySlip(cycleId, user);
  }

  @Post(':id/approve')
  @RequireCapabilities(CAPABILITIES.PAYROLL_SLIP_APPROVE_OWN)
  @HttpCode(HttpStatus.OK)
  approveMine(@Param('id') cycleId: string, @CurrentUser() user: AuthUser) {
    return this.service.approveMine(cycleId, user);
  }

  @Delete(':id/entries/:userId')
  @RequireCapabilities(CAPABILITIES.PAYROLL_ENTRY_EDIT)
  removeCycleEntry(
    @Param('id') cycleId: string,
    @Param('userId') userId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.removeEntryByUser(cycleId, userId, user);
  }

  @Delete(':id')
  @RequireCapabilities(CAPABILITIES.PAYROLL_CYCLE_MANAGE)
  removeCycle(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.removeCycle(id, user.institutionId!);
  }

  @Get(':id/print-data')
  @RequireCapabilities(CAPABILITIES.PAYROLL_EXPORT)
  printData(@Param('id') cycleId: string, @CurrentUser() user: AuthUser) {
    return this.service.printData(cycleId, user);
  }
}
