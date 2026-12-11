import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { DsaCourseService } from '../services/dsa-course.service';

@ApiTags('DSA - Courses')
@ApiBearerAuth()
@Controller('dsa')
export class DsaCourseController {
  constructor(private readonly courseService: DsaCourseService) {}

  @Get('courses')
  @ApiOperation({ summary: 'List all active DSA courses' })
  listCourses() {
    return this.courseService.listCourses();
  }

  @Get('languages')
  @ApiOperation({ summary: 'List all supported programming languages' })
  listLanguages() {
    return this.courseService.listLanguages();
  }

  @Get('courses/:courseId/chapters')
  @ApiOperation({
    summary: 'List chapters for a course (ordered by sort_order)',
  })
  listChapters(@Param('courseId') courseId: string) {
    return this.courseService.listChapters(courseId);
  }

  @Get('chapters/:chapterId')
  @ApiOperation({ summary: 'Get chapter detail' })
  getChapter(@Param('chapterId') chapterId: string) {
    return this.courseService.getChapter(chapterId);
  }

  @Get('chapters/:chapterId/levels')
  @ApiOperation({ summary: 'List levels in a chapter (ordered by sort_order)' })
  listLevels(@Param('chapterId') chapterId: string) {
    return this.courseService.listLevels(chapterId);
  }
}
