import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { SyllabusVersionService } from './syllabus-version.service';
import {
  CreateTopicDto,
  CreateUnitDto,
  ReorderDto,
  UpdateTopicDto,
  UpdateUnitDto,
  UseExistingSyllabusDto,
} from './dto/syllabus-version.dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import type { SyllabusUploadFile } from '../teacher/utils/syllabus-file.util';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

@ApiTags('Syllabus Versions')
@ApiBearerAuth()
@Controller('teacher')
export class SyllabusVersionController {
  constructor(private readonly syllabusVersions: SyllabusVersionService) {}

  @Get('syllabi/lookup')
  @ApiOperation({
    summary: 'Step 2: Lookup existing approved syllabus by Course ID',
  })
  lookup(
    @CurrentUser() user: AuthUser,
    @Query('courseId') courseId: string,
    @Query('subjectName') subjectName: string,
  ) {
    return this.syllabusVersions.lookupByCourseId(user, courseId, subjectName);
  }

  @Get('classes/:subjectId/syllabus-versions')
  @ApiOperation({ summary: 'List all syllabus versions for a class' })
  listVersions(
    @Param('subjectId') subjectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.syllabusVersions.listVersionsForSubject(user, subjectId);
  }

  @Get('syllabus-versions/:versionId')
  @ApiOperation({ summary: 'Get draft/review syllabus with units and topics' })
  getVersion(@Param('versionId') versionId: string, @CurrentUser() user: AuthUser) {
    return this.syllabusVersions.getVersionFull(user, versionId);
  }

  @Get('subjects/:subjectId/syllabus')
  @ApiOperation({
    summary: 'Get latest approved syllabus with units/topics for a subject',
  })
  getSubjectSyllabus(
    @Param('subjectId') subjectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.syllabusVersions.getLatestApprovedSyllabus(user, subjectId);
  }

  @Post('classes/:subjectId/syllabus/extract')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('syllabus', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  @ApiOperation({
    summary: 'Step 3–5: Upload syllabus → AI draft (not published)',
  })
  extract(
    @Param('subjectId') subjectId: string,
    @UploadedFile() file: SyllabusUploadFile,
    @CurrentUser() user: AuthUser,
    @Query('courseId') courseId?: string,
    @Query('subjectName') subjectName?: string,
  ) {
    return this.syllabusVersions.extractToDraft(
      user,
      subjectId,
      file,
      courseId,
      subjectName,
    );
  }

  @Post('classes/:subjectId/syllabus/use-existing')
  @ApiOperation({ summary: 'Clone an approved syllabus into a new draft' })
  useExisting(
    @Param('subjectId') subjectId: string,
    @Body() dto: UseExistingSyllabusDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.syllabusVersions.cloneToDraft(
      user,
      subjectId,
      dto.sourceVersionId,
    );
  }

  @Post('syllabus-versions/:versionId/approve-all')
  @ApiOperation({ summary: 'Approve all topics in draft' })
  approveAll(@Param('versionId') versionId: string, @CurrentUser() user: AuthUser) {
    return this.syllabusVersions.approveAllTopics(user, versionId);
  }

  @Post('syllabus-versions/:versionId/publish')
  @ApiOperation({ summary: 'Publish approved syllabus as new version' })
  publish(
    @Param('versionId') versionId: string,
    @CurrentUser() user: AuthUser,
    @Query('acknowledgeWarnings') acknowledgeWarnings?: string,
  ) {
    return this.syllabusVersions.publish(
      user,
      versionId,
      acknowledgeWarnings === 'true',
    );
  }

  @Get('syllabus-versions/:versionId/compare/:otherVersionId')
  @ApiOperation({ summary: 'Compare two syllabus versions' })
  compare(
    @Param('versionId') versionId: string,
    @Param('otherVersionId') otherVersionId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.syllabusVersions.compareVersions(user, versionId, otherVersionId);
  }

  @Patch('syllabus-versions/:versionId/units/:unitId')
  updateUnit(
    @Param('versionId') versionId: string,
    @Param('unitId') unitId: string,
    @Body() dto: UpdateUnitDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.syllabusVersions.updateUnit(
      user,
      versionId,
      unitId,
      dto.name!,
    );
  }

  @Post('syllabus-versions/:versionId/units')
  createUnit(
    @Param('versionId') versionId: string,
    @Body() dto: CreateUnitDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.syllabusVersions.createUnit(user, versionId, dto.name);
  }

  @Delete('syllabus-versions/:versionId')
  deleteVersion(
    @Param('versionId') versionId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.syllabusVersions.deleteVersion(user, versionId);
  }

  @Delete('syllabus-versions/:versionId/units/:unitId')
  deleteUnit(
    @Param('versionId') versionId: string,
    @Param('unitId') unitId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.syllabusVersions.deleteUnit(user, versionId, unitId);
  }

  @Patch('syllabus-versions/:versionId/topics/:topicId')
  updateTopic(
    @Param('versionId') versionId: string,
    @Param('topicId') topicId: string,
    @Body() dto: UpdateTopicDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.syllabusVersions.updateTopic(user, versionId, topicId, dto);
  }

  @Post('syllabus-versions/:versionId/units/:unitId/topics')
  createTopic(
    @Param('versionId') versionId: string,
    @Param('unitId') unitId: string,
    @Body() dto: CreateTopicDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.syllabusVersions.createTopic(
      user,
      versionId,
      unitId,
      dto.name,
      dto.parentTopicId,
    );
  }

  @Delete('syllabus-versions/:versionId/topics/:topicId')
  deleteTopic(
    @Param('versionId') versionId: string,
    @Param('topicId') topicId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.syllabusVersions.deleteTopic(user, versionId, topicId);
  }

  @Put('syllabus-versions/:versionId/reorder-units')
  reorderUnits(
    @Param('versionId') versionId: string,
    @Body() dto: ReorderDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.syllabusVersions.reorderUnits(user, versionId, dto.orderedIds);
  }

  @Put('syllabus-versions/:versionId/units/:unitId/reorder-topics')
  reorderTopics(
    @Param('versionId') versionId: string,
    @Param('unitId') unitId: string,
    @Body() dto: ReorderDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.syllabusVersions.reorderTopics(
      user,
      versionId,
      unitId,
      dto.orderedIds,
    );
  }
}
