import { Module } from '@nestjs/common';
import { OpsAgendasController } from './agendas.controller';
import { OpsAttendanceSessionsController } from './attendance-sessions.controller';
import { OpsSalaryController } from './salary.controller';
import { OpsExamDutyController } from './exam-duty.controller';
import { OpsAgendasService } from './agendas.service';
import { OpsAttendanceSessionsService } from './attendance-sessions.service';
import { OpsSalaryService } from './salary.service';
import { OpsExamDutyService } from './exam-duty.service';

@Module({
  controllers: [
    OpsAgendasController,
    OpsAttendanceSessionsController,
    OpsSalaryController,
    OpsExamDutyController,
  ],
  providers: [
    OpsAgendasService,
    OpsAttendanceSessionsService,
    OpsSalaryService,
    OpsExamDutyService,
  ],
})
export class OpsModule {}
