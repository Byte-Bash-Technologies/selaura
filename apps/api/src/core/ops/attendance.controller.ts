import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  OpsAttendanceService,
} from './attendance.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireCapabilities } from '../../common/decorators/require-capabilities.decorator';
import { CAPABILITIES } from '../../common/capabilities';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

interface ScanBody {
  barcodeValue: string;
  deviceId?: string;
}

interface ManualBody {
  userId: string;
  notes?: string;
}

interface GrantScannerBody {
  userId: string;
}

/**
 * Selaura-native event attendance routes (ported from att-app-smce).
 * Scanning authority is enforced per-event inside the service (creator /
 * PRINCIPAL / authorised scanner), so scan & manual carry no global guard —
 * same design as SMCE.
 */
@ApiTags('ops')
@ApiBearerAuth()
@Controller('ops/agendas/:agendaId/attendance')
export class OpsAttendanceController {
  constructor(private readonly service: OpsAttendanceService) {}

  @Post('scan')
  @HttpCode(HttpStatus.OK)
  scan(
    @Param('agendaId') agendaId: string,
    @Body() body: ScanBody,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.scanAttendance(agendaId, body, user);
  }

  @Post('manual')
  @HttpCode(HttpStatus.OK)
  manual(
    @Param('agendaId') agendaId: string,
    @Body() body: ManualBody,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.manualAttendance(agendaId, body, user);
  }

  @Delete('manual/:userId')
  @HttpCode(HttpStatus.OK)
  unmark(
    @Param('agendaId') agendaId: string,
    @Param('userId') userId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.removeManualAttendance(agendaId, userId, user);
  }

  @Get('eligible')
  @RequireCapabilities(CAPABILITIES.ATTENDANCE_EVENT_MANUAL)
  eligible(
    @Param('agendaId') agendaId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.getEligibleParticipants(agendaId, user);
  }

  @Get()
  @RequireCapabilities(CAPABILITIES.ATTENDANCE_VIEW_OWN)
  list(@Param('agendaId') agendaId: string, @CurrentUser() user: AuthUser) {
    return this.service.getAttendance(agendaId, user);
  }

  @Get('summary')
  @RequireCapabilities(CAPABILITIES.ATTENDANCE_VIEW_OWN)
  summary(@Param('agendaId') agendaId: string, @CurrentUser() user: AuthUser) {
    return this.service.getAttendanceSummary(agendaId, user);
  }

  @Get('scan-grants')
  listScanGrants(
    @Param('agendaId') agendaId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.listScannerGrants(agendaId, user);
  }

  @Post('scan-grants')
  @HttpCode(HttpStatus.OK)
  grantScanner(
    @Param('agendaId') agendaId: string,
    @Body() body: GrantScannerBody,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.grantScanner(agendaId, body.userId, user);
  }

  @Delete('scan-grants/:userId')
  @HttpCode(HttpStatus.OK)
  revokeScanner(
    @Param('agendaId') agendaId: string,
    @Param('userId') userId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.revokeScanner(agendaId, userId, user);
  }
}

/** Legacy att-app-smce route alias: `/agendas/:agendaId/attendance/*`. */
@ApiTags('attendance-legacy')
@ApiBearerAuth()
@Controller('agendas/:agendaId/attendance')
export class OpsAttendanceLegacyController {
  constructor(private readonly service: OpsAttendanceService) {}

  @Post('scan')
  @HttpCode(HttpStatus.OK)
  scan(
    @Param('agendaId') agendaId: string,
    @Body() body: ScanBody,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.scanAttendance(agendaId, body, user);
  }

  @Post('manual')
  @HttpCode(HttpStatus.OK)
  manual(
    @Param('agendaId') agendaId: string,
    @Body() body: ManualBody,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.manualAttendance(agendaId, body, user);
  }

  @Delete('manual/:userId')
  @HttpCode(HttpStatus.OK)
  unmark(
    @Param('agendaId') agendaId: string,
    @Param('userId') userId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.removeManualAttendance(agendaId, userId, user);
  }

  @Get('eligible')
  @RequireCapabilities(CAPABILITIES.ATTENDANCE_EVENT_MANUAL)
  eligible(
    @Param('agendaId') agendaId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.getEligibleParticipants(agendaId, user);
  }

  @Get()
  @RequireCapabilities(CAPABILITIES.ATTENDANCE_VIEW_OWN)
  list(@Param('agendaId') agendaId: string, @CurrentUser() user: AuthUser) {
    return this.service.getAttendance(agendaId, user);
  }

  @Get('summary')
  @RequireCapabilities(CAPABILITIES.ATTENDANCE_VIEW_OWN)
  summary(@Param('agendaId') agendaId: string, @CurrentUser() user: AuthUser) {
    return this.service.getAttendanceSummary(agendaId, user);
  }

  @Get('scan-grants')
  listScanGrants(
    @Param('agendaId') agendaId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.listScannerGrants(agendaId, user);
  }

  @Post('scan-grants')
  @HttpCode(HttpStatus.OK)
  grantScanner(
    @Param('agendaId') agendaId: string,
    @Body() body: GrantScannerBody,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.grantScanner(agendaId, body.userId, user);
  }

  @Delete('scan-grants/:userId')
  @HttpCode(HttpStatus.OK)
  revokeScanner(
    @Param('agendaId') agendaId: string,
    @Param('userId') userId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.revokeScanner(agendaId, userId, user);
  }
}
