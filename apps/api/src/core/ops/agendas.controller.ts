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
import { OpsAgendasService } from './agendas.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

@ApiTags('ops')
@ApiBearerAuth()
@Controller('ops/agendas')
export class OpsAgendasController {
  constructor(private readonly service: OpsAgendasService) {}

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: {
      title: string;
      description?: string;
      agendaDate: string;
      startTime: string;
      endTime: string;
      venue?: string;
      agendaType: string;
      departmentId?: string;
      committeeId?: string;
      targets?: { targetType: string; targetId?: string; yearOfStudy?: number }[];
      committeeEventId?: string;
    },
  ) {
    return this.service.create({
      institutionId: user.institutionId!,
      title: dto.title,
      description: dto.description,
      agendaDate: dto.agendaDate,
      startTime: dto.startTime,
      endTime: dto.endTime,
      venue: dto.venue,
      agendaType: dto.agendaType,
      departmentId: dto.departmentId,
      committeeId: dto.committeeId,
      targets: dto.targets,
      committeeEventId: dto.committeeEventId,
    });
  }

  @Get()
  findAll(
    @CurrentUser() user: AuthUser,
    @Query() query: {
      status?: string;
      agendaType?: string;
      period?: 'today' | 'upcoming' | 'past';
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
      title?: string;
      description?: string;
      agendaDate?: string;
      startTime?: string;
      endTime?: string;
      venue?: string;
      agendaType?: string;
      departmentId?: string;
      committeeId?: string;
      committeeEventId?: string;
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

  @Patch(':id/publish')
  publish(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.publish(id, user.institutionId!);
  }

  @Get(':id/targets')
  listTargets(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ) {
    return this.service.listTargets(id, user.institutionId!);
  }

  @Patch(':id/targets')
  upsertTarget(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: {
      targetType: string;
      targetId?: string;
      yearOfStudy?: number;
    },
  ) {
    return this.service.upsertTarget(id, dto, user.institutionId!);
  }

  @Delete(':id/targets')
  removeTarget(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: {
      targetType: string;
      targetId: string;
    },
  ) {
    return this.service.removeTarget(id, dto.targetType, dto.targetId, user.institutionId!);
  }
}
