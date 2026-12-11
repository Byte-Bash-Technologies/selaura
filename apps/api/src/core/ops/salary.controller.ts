import {
  Body,
  Controller,
  Delete,
  Get,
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

@ApiTags('ops')
@ApiBearerAuth()
@Controller('ops/salary')
export class OpsSalaryController {
  constructor(private readonly service: OpsSalaryService) {}

  @Post('cycles')
  @RequireCapabilities(CAPABILITIES.PAYROLL_CYCLE_MANAGE)
  createCycle(
    @CurrentUser() user: AuthUser,
    @Body() dto: {
      departmentId?: string;
      month: string; // YYYY-MM-01
      title: string;
      status?: 'DRAFT' | 'PUBLISHED' | 'LOCKED';
    },
  ) {
    return this.service.createCycle({
      institutionId: user.institutionId!,
      departmentId: dto.departmentId,
      month: dto.month,
      title: dto.title,
      status: dto.status,
      createdBy: user.id,
    });
  }

  @Get('cycles')
  findAllCycles(
    @CurrentUser() user: AuthUser,
    @Query() query: {
      departmentId?: string;
      status?: 'DRAFT' | 'PUBLISHED' | 'LOCKED';
      page?: number;
      limit?: number;
    },
  ) {
    return this.service.findAllCycles({
      institutionId: user.institutionId!,
      ...query,
    });
  }

  @Get('cycles/:id')
  findOneCycle(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.findOneCycle(id, user.institutionId!);
  }

  @Patch('cycles/:id')
  @RequireCapabilities(CAPABILITIES.PAYROLL_CYCLE_MANAGE)
  updateCycle(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: {
      title?: string;
      departmentId?: string;
      status?: 'DRAFT' | 'PUBLISHED' | 'LOCKED';
      month?: string;
    },
  ) {
    return this.service.updateCycle(id, dto, user);
  }

  @Delete('cycles/:id')
  @RequireCapabilities(CAPABILITIES.PAYROLL_CYCLE_MANAGE)
  removeCycle(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.removeCycle(id, user.institutionId!);
  }

  @Post('cycles/:cycleId/entries')
  @RequireCapabilities(CAPABILITIES.PAYROLL_ENTRY_EDIT)
  createEntry(
    @CurrentUser() user: AuthUser,
    @Param('cycleId') cycleId: string,
    @Body() dto: {
      accountId?: string;
      userId?: string;
      designationSnapshot?: string;
      bankAccountNo?: string;
      scaleOfPay?: string;
      basicPay?: number;
      da?: number;
      hra?: number;
      ma?: number;
      totalSalary?: number;
      pf?: number;
      otherDeduction?: number;
      pTax?: number;
      specialPay?: number;
      netSalary?: number;
      status?: 'PENDING' | 'APPROVED';
      approvedAt?: string;
      approvedBy?: string;
    },
  ) {
    return this.service.createEntry({
      institutionId: user.institutionId!,
      cycleId: cycleId,
      accountId: dto.accountId,
      userId: dto.userId,
      designationSnapshot: dto.designationSnapshot,
      bankAccountNo: dto.bankAccountNo,
      scaleOfPay: dto.scaleOfPay,
      basicPay: dto.basicPay,
      da: dto.da,
      hra: dto.hra,
      ma: dto.ma,
      totalSalary: dto.totalSalary,
      pf: dto.pf,
      otherDeduction: dto.otherDeduction,
      pTax: dto.pTax,
      specialPay: dto.specialPay,
      netSalary: dto.netSalary,
      status: dto.status,
      approvedAt: dto.approvedAt,
      approvedBy: dto.approvedBy,
    }, user);
  }

  @Get('entries')
  findAllEntries(
    @CurrentUser() user: AuthUser,
    @Query() query: {
      cycleId?: string;
      accountId?: string;
      status?: 'PENDING' | 'APPROVED';
      page?: number;
      limit?: number;
    },
  ) {
    return this.service.findAllEntries({
      institutionId: user.institutionId!,
      ...query,
    });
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

  @Get('entries/:id')
  findOneEntry(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.findOneEntry(id, user.institutionId!);
  }

  @Patch('entries/:id')
  @RequireCapabilities(CAPABILITIES.PAYROLL_ENTRY_EDIT)
  updateEntry(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: {
      designationSnapshot?: string;
      bankAccountNo?: string;
      scaleOfPay?: string;
      basicPay?: number;
      da?: number;
      hra?: number;
      ma?: number;
      totalSalary?: number;
      pf?: number;
      otherDeduction?: number;
      pTax?: number;
      specialPay?: number;
      netSalary?: number;
      status?: 'PENDING' | 'APPROVED';
      approvedAt?: string;
      approvedBy?: string;
    },
  ) {
    return this.service.updateEntry(id, dto, user.institutionId!);
  }

  @Delete('entries/:id')
  @RequireCapabilities(CAPABILITIES.PAYROLL_ENTRY_EDIT)
  removeEntry(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.removeEntry(id, user.institutionId!);
  }

  // ─── Bulk cycles / roster / self-service (ported from SMCE) ──────────────

  @Post('cycles/bulk')
  @RequireCapabilities(CAPABILITIES.PAYROLL_CYCLE_MANAGE)
  createCyclesBulk(
    @CurrentUser() user: AuthUser,
    @Body()
    dto: {
      month: string;
      departmentIds: string[];
      title?: string;
    },
  ) {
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

  @Get('roster')
  @RequireCapabilities(CAPABILITIES.PAYROLL_CYCLE_MANAGE)
  departmentRoster(
    @CurrentUser() user: AuthUser,
    @Query('departmentId') departmentId: string,
  ) {
    return this.service.departmentRoster(departmentId, user);
  }

  @Get('me/history')
  @RequireCapabilities(CAPABILITIES.PAYROLL_SLIP_VIEW_OWN)
  myHistory(@CurrentUser() user: AuthUser) {
    return this.service.myHistory(user);
  }

  @Get('cycles/:cycleId/entries')
  listCycleEntries(
    @CurrentUser() user: AuthUser,
    @Param('cycleId') cycleId: string,
  ) {
    return this.service.listEntriesForCycle(cycleId, user);
  }

  @Post('cycles/:cycleId/publish-entries')
  @RequireCapabilities(CAPABILITIES.PAYROLL_CYCLE_MANAGE)
  publishEntries(
    @CurrentUser() user: AuthUser,
    @Param('cycleId') cycleId: string,
    @Body() dto: { entryUserIds?: string[]; accountIds?: string[] },
  ) {
    return this.service.publishEntries(
      cycleId,
      dto.entryUserIds || dto.accountIds || [],
      user,
    );
  }

  @Post('cycles/:cycleId/import')
  @RequireCapabilities(CAPABILITIES.PAYROLL_ENTRY_EDIT)
  importEntries(
    @CurrentUser() user: AuthUser,
    @Param('cycleId') cycleId: string,
    @Body() dto: { entries: SalaryEntryInput[] },
  ) {
    return this.service.importEntries(cycleId, dto.entries, user);
  }

  @Delete('cycles/:cycleId/entries/:userId')
  @RequireCapabilities(CAPABILITIES.PAYROLL_ENTRY_EDIT)
  removeCycleEntry(
    @CurrentUser() user: AuthUser,
    @Param('cycleId') cycleId: string,
    @Param('userId') userId: string,
  ) {
    return this.service.removeEntryByUser(cycleId, userId, user);
  }

  @Get('cycles/:cycleId/my-slip')
  @RequireCapabilities(CAPABILITIES.PAYROLL_SLIP_VIEW_OWN)
  mySlip(
    @CurrentUser() user: AuthUser,
    @Param('cycleId') cycleId: string,
  ) {
    return this.service.mySlip(cycleId, user);
  }

  @Post('cycles/:cycleId/approve')
  @RequireCapabilities(CAPABILITIES.PAYROLL_SLIP_APPROVE_OWN)
  approveMine(
    @CurrentUser() user: AuthUser,
    @Param('cycleId') cycleId: string,
  ) {
    return this.service.approveMine(cycleId, user);
  }

  @Get('cycles/:cycleId/print-data')
  @RequireCapabilities(CAPABILITIES.PAYROLL_EXPORT)
  printData(
    @CurrentUser() user: AuthUser,
    @Param('cycleId') cycleId: string,
  ) {
    return this.service.printData(cycleId, user);
  }
}
