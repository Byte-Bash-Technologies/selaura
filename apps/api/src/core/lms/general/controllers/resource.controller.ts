import { Controller, Get, Post, Put, Delete, Body, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ResourceService } from '../services/resource.service';
import { ExamTopicService } from '../services/exam-topic.service';
import { ExamTopicSource } from '../dto/exam-mode.dto';
import { CreateResourceDto, UpdateResourceDto } from '../dto/resource.dto';
import { StarContentDto } from '../dto/star-content.dto';
import { CurrentUser } from '../../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../../common/interfaces/auth-user.interface';
import { assertTeacher } from '../../../../common/utils/legacy-role';

@ApiTags('general/resources')
@ApiBearerAuth()
@Controller('general/resources')
export class ResourceController {
  constructor(private readonly resourceService: ResourceService, private readonly examTopicService: ExamTopicService) {}

  @Post()
  async createResource(@CurrentUser() user: AuthUser, @Body() dto: CreateResourceDto) {
    assertTeacher(user);
    return this.resourceService.createResource(user.id, dto);
  }

  @Get(':classId')
  async getResourcesByClass(@Param('classId') classId: string) {
    return this.resourceService.getResourcesByClass(classId);
  }

  @Get(':classId/type/:type')
  async getResourcesByType(@Param('classId') classId: string, @Param('type') type: string) {
    return this.resourceService.getResourcesByType(classId, type);
  }

  @Get(':classId/pinned')
  async getPinnedResources(@Param('classId') classId: string) {
    return this.resourceService.getPinnedResources(classId);
  }

  @Get(':classId/search')
  async searchResources(@Param('classId') classId: string, @Query('q') query: string) {
    return this.resourceService.searchResources(classId, query);
  }

  @Put(':resourceId')
  async updateResource(@CurrentUser() user: AuthUser, @Param('resourceId') resourceId: string, @Body() dto: UpdateResourceDto) {
    assertTeacher(user);
    return this.resourceService.updateResource(user.id, resourceId, dto);
  }

  @Delete(':resourceId')
  async deleteResource(@CurrentUser() user: AuthUser, @Param('resourceId') resourceId: string) {
    assertTeacher(user);
    return this.resourceService.deleteResource(user.id, resourceId);
  }

  @Put(':resourceId/pin')
  async pinResource(@CurrentUser() user: AuthUser, @Param('resourceId') resourceId: string) {
    assertTeacher(user);
    return this.resourceService.pinResource(user.id, resourceId);
  }

  @Put(':resourceId/unpin')
  async unpinResource(@CurrentUser() user: AuthUser, @Param('resourceId') resourceId: string) {
    assertTeacher(user);
    return this.resourceService.unpinResource(user.id, resourceId);
  }

  @Post(':resourceId/star')
  async starResource(@CurrentUser() user: AuthUser, @Param('resourceId') resourceId: string, @Body() body: StarContentDto) {
    assertTeacher(user);
    return this.examTopicService.starToImportantTopics(user.id, body.class_id, ExamTopicSource.RESOURCE, resourceId, body.title, body.unit);
  }

  @Post(':resourceId/download')
  async downloadResource(@Param('resourceId') resourceId: string) {
    return this.resourceService.downloadResource(resourceId);
  }
}
