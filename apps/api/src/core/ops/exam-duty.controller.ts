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
import { OpsExamDutyService } from './exam-duty.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

@ApiTags('ops')
@ApiBearerAuth()
@Controller('ops/exam-duty')
export class OpsExamDutyController {
  constructor(private readonly service: OpsExamDutyService) {}

  @Post('schedules')
  createSchedule(
    @CurrentUser() user: AuthUser,
    @Body() dto: {
      departmentId?: string;
      title: string;
      examDate: string;
      startTime: string;
      endTime: string;
      semester?: number;
      isPublished?: boolean;
    },
  ) {
    return this.service.createSchedule({
      institutionId: user.institutionId!,
      departmentId: dto.departmentId,
      title: dto.title,
      examDate: dto.examDate,
      startTime: dto.startTime,
      endTime: dto.endTime,
      semester: dto.semester,
      isPublished: dto.isPublished,
    });
  }

  @Get('schedules')
  findAllSchedules(
    @CurrentUser() user: AuthUser,
    @Query() query: {
      departmentId?: string;
      isPublished?: boolean;
      page?: number;
      limit?: number;
    },
  ) {
    return this.service.findAllSchedules({
      institutionId: user.institutionId!,
      ...query,
    });
  }

  @Get('schedules/:id')
  findOneSchedule(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.findOneSchedule(id, user.institutionId!);
  }

  @Patch('schedules/:id')
  updateSchedule(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: {
      title?: string;
      departmentId?: string;
      examDate?: string;
      startTime?: string;
      endTime?: string;
      semester?: number;
      isPublished?: boolean;
    },
  ) {
    return this.service.updateSchedule(id, dto, user.institutionId!);
  }

  @Delete('schedules/:id')
  removeSchedule(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.removeSchedule(id, user.institutionId!);
  }

  @Post('allotments')
  createAllotment(
    @CurrentUser() user: AuthUser,
    @Body() dto: {
      scheduleId: string;
      hallId: string;
      accountId: string;
      dutyRole: 'CHIEF' | 'INVIGILATOR' | 'RELIEF';
      status?: 'ALLOTTED' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED';
      allottedBy?: string;
    },
  ) {
    return this.service.createAllotment({
      institutionId: user.institutionId!,
      scheduleId: dto.scheduleId,
      hallId: dto.hallId,
      accountId: dto.accountId,
      dutyRole: dto.dutyRole,
      status: dto.status,
      allottedBy: dto.allottedBy,
    });
  }

  @Get('allotments')
  findAllAllotments(
    @CurrentUser() user: AuthUser,
    @Query() query: {
      scheduleId?: string;
      accountId?: string;
      dutyRole?: 'CHIEF' | 'INVIGILATOR' | 'RELIEF';
      status?: 'ALLOTTED' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED';
      page?: number;
      limit?: number;
    },
  ) {
    return this.service.findAllAllotments({
      institutionId: user.institutionId!,
      ...query,
    });
  }

  @Get('allotments/:id')
  findOneAllotment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.findOneAllotment(id, user.institutionId!);
  }

  @Patch('allotments/:id')
  updateAllotment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: {
      dutyRole?: 'CHIEF' | 'INVIGILATOR' | 'RELIEF';
      status?: 'ALLOTTED' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED';
      allottedBy?: string;
    },
  ) {
    return this.service.updateAllotment(id, dto, user.institutionId!);
  }

  @Delete('allotments/:id')
  removeAllotment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.removeAllotment(id, user.institutionId!);
  }
}
