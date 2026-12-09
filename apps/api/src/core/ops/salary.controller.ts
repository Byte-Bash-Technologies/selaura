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
import { OpsSalaryService } from './salary.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

@ApiTags('ops')
@ApiBearerAuth()
@Controller('ops/salary')
export class OpsSalaryController {
  constructor(private readonly service: OpsSalaryService) {}

  @Post('cycles')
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
  updateCycle(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: {
      title?: string;
      departmentId?: string;
      status?: 'DRAFT' | 'PUBLISHED' | 'LOCKED';
    },
  ) {
    return this.service.updateCycle(id, dto, user.institutionId!);
  }

  @Delete('cycles/:id')
  removeCycle(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.removeCycle(id, user.institutionId!);
  }

  @Post('cycles/:cycleId/entries')
  createEntry(
    @CurrentUser() user: AuthUser,
    @Param('cycleId') cycleId: string,
    @Body() dto: {
      accountId: string;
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
    });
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

  @Get('entries/:id')
  findOneEntry(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.findOneEntry(id, user.institutionId!);
  }

  @Patch('entries/:id')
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
  removeEntry(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.removeEntry(id, user.institutionId!);
  }
}
