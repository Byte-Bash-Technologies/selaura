import { Module } from '@nestjs/common';
import { OpsAgendasController } from './agendas.controller';
import { OpsAgendasLegacyController } from './agendas-legacy.controller';
import { OpsAttendanceController, OpsAttendanceLegacyController } from './attendance.controller';
import { OpsAttendanceSessionsController } from './attendance-sessions.controller';
import { OpsSalaryController } from './salary.controller';
import { OpsSalaryLegacyController } from './salary-legacy.controller';
import { OpsExamDutyController } from './exam-duty.controller';
import { OpsReportsController, OpsReportsLegacyController } from './reports.controller';
import { OpsCopilotController, OpsCopilotLegacyController } from './copilot.controller';
import { OpsAgendasService } from './agendas.service';
import { OpsAttendanceService } from './attendance.service';
import { OpsAttendanceSessionsService } from './attendance-sessions.service';
import { OpsSalaryService } from './salary.service';
import { OpsExamDutyService } from './exam-duty.service';
import { OpsReportsService } from './reports.service';
import { OpsCopilotService } from './copilot.service';
import { OpenRouterService } from './openrouter.service';
import { DutyAllocatorService } from './duty-allocator.service';

@Module({
  controllers: [
    OpsAgendasController,
    OpsAgendasLegacyController,
    OpsAttendanceController,
    OpsAttendanceLegacyController,
    OpsAttendanceSessionsController,
    OpsSalaryController,
    OpsSalaryLegacyController,
    OpsExamDutyController,
    OpsReportsController,
    OpsReportsLegacyController,
    OpsCopilotController,
    OpsCopilotLegacyController,
  ],
  providers: [
    OpsAgendasService,
    OpsAttendanceService,
    OpsAttendanceSessionsService,
    OpsSalaryService,
    OpsExamDutyService,
    OpsReportsService,
    OpsCopilotService,
    OpenRouterService,
    DutyAllocatorService,
  ],
  exports: [OpsAgendasService, OpsAttendanceService, OpsSalaryService],
})
export class OpsModule {}
