import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CalendarService } from '../services/calendar.service';
import { CurrentUser } from '../../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../../common/interfaces/auth-user.interface';
import { assertTeacher } from '../../../../common/utils/legacy-role';

@ApiTags('general/calendar')
@ApiBearerAuth()
@Controller('general/calendar')
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  @Post(':classId/events')
  async createEvent(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @Body() body: { title: string; description?: string; date: string; type?: string }) {
    assertTeacher(user);
    return this.calendarService.createEvent(user.id, classId, body);
  }

  @Get(':classId')
  async getClassCalendar(@Param('classId') classId: string, @Query('from') fromDate?: string, @Query('to') toDate?: string) {
    return this.calendarService.getClassCalendar(classId, fromDate ? new Date(fromDate) : undefined, toDate ? new Date(toDate) : undefined);
  }

  @Get(':classId/event/:sourceType/:sourceId')
  async getEventDetails(@Param('sourceType') sourceType: string, @Param('sourceId') sourceId: string) {
    return this.calendarService.getEventDetails(sourceType, sourceId);
  }

  @Get(':classId/deadlines')
  async getUpcomingDeadlines(@Param('classId') classId: string, @Query('days') days = 7) {
    return this.calendarService.getUpcomingDeadlines(classId, days);
  }

  @Get(':classId/date')
  async getEventsByDate(@Param('classId') classId: string, @Query('date') date: string) {
    return this.calendarService.getEventsByDate(classId, new Date(date));
  }
}
