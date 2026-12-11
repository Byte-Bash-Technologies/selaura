import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { OpsReportsService } from './reports.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireCapabilities } from '../../common/decorators/require-capabilities.decorator';
import { CAPABILITIES } from '../../common/capabilities';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

/** Selaura-native attendance reports (`/ops/reports/*`). */
@ApiTags('ops')
@ApiBearerAuth()
@Controller('ops/reports')
export class OpsReportsController {
  constructor(private readonly service: OpsReportsService) {}

  @Get('attendance')
  @RequireCapabilities(CAPABILITIES.ATTENDANCE_REPORT_VIEW)
  getAttendanceReport(
    @CurrentUser() user: AuthUser,
    @Query('agendaId') agendaId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.service.getAttendanceReport(user.institutionId!, {
      agendaId,
      startDate,
      endDate,
      departmentId,
    });
  }

  @Get('attendance/export')
  @RequireCapabilities(CAPABILITIES.ATTENDANCE_REPORT_EXPORT)
  async exportAttendance(
    @CurrentUser() user: AuthUser,
    @Query('agendaId') agendaId: string | undefined,
    @Res() res: Response,
  ) {
    const csv = await this.service.exportAttendanceCsv(
      user.institutionId!,
      agendaId,
    );
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="attendance-report-${Date.now()}.csv"`,
    );
    res.send(csv);
  }
}

/** Legacy att-app-smce route alias: `/reports/*`. */
@ApiTags('reports-legacy')
@ApiBearerAuth()
@Controller('reports')
export class OpsReportsLegacyController {
  constructor(private readonly service: OpsReportsService) {}

  @Get('attendance')
  @RequireCapabilities(CAPABILITIES.ATTENDANCE_REPORT_VIEW)
  getAttendanceReport(
    @CurrentUser() user: AuthUser,
    @Query('agendaId') agendaId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.service.getAttendanceReport(user.institutionId!, {
      agendaId,
      startDate,
      endDate,
      departmentId,
    });
  }

  @Get('attendance/export')
  @RequireCapabilities(CAPABILITIES.ATTENDANCE_REPORT_EXPORT)
  async exportAttendance(
    @CurrentUser() user: AuthUser,
    @Query('agendaId') agendaId: string | undefined,
    @Res() res: Response,
  ) {
    const csv = await this.service.exportAttendanceCsv(
      user.institutionId!,
      agendaId,
    );
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="attendance-report-${Date.now()}.csv"`,
    );
    res.send(csv);
  }
}
