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
import { OpsAttendanceSessionsService } from './attendance-sessions.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

@ApiTags('ops')
@ApiBearerAuth()
@Controller('ops/attendance-sessions')
export class OpsAttendanceSessionsController {
  constructor(private readonly service: OpsAttendanceSessionsService) {}

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: {
      sessionType: 'EVENT' | 'CLASS_SESSION';
      agendaId?: string;
      subjectId?: string;
      sessionDate: string;
      startTime: string;
      endTime: string;
      status?: 'OPEN' | 'CLOSED' | 'CANCELLED';
    },
  ) {
    return this.service.create({
      institutionId: user.institutionId!,
      sessionType: dto.sessionType,
      agendaId: dto.agendaId,
      subjectId: dto.subjectId,
      sessionDate: dto.sessionDate,
      startTime: dto.startTime,
      endTime: dto.endTime,
      status: dto.status,
    });
  }

  @Get()
  findAll(
    @CurrentUser() user: AuthUser,
    @Query() query: {
      sessionType?: 'EVENT' | 'CLASS_SESSION';
      agendaId?: string;
      status?: 'OPEN' | 'CLOSED' | 'CANCELLED';
      page?: number;
      limit?: number;
    },
  ) {
    return this.service.findAll({
      institutionId: user.institutionId!,
      ...query,
    });
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.findOne(id, user.institutionId!);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: {
      status?: 'OPEN' | 'CLOSED' | 'CANCELLED';
      sessionDate?: string;
      startTime?: string;
      endTime?: string;
    },
  ) {
    return this.service.update(id, dto, user.institutionId!);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.remove(id, user.institutionId!);
  }
}
