import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { SyllabusService } from './syllabus.service';
import { UploadSyllabusDto, MarkTopicCoveredDto } from './dto/syllabus.dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

@ApiTags('Syllabus')
@ApiBearerAuth()
@Controller('syllabus')
export class SyllabusController {
  constructor(private readonly syllabusService: SyllabusService) {}

  @Post()
  @ApiOperation({ summary: 'Upload syllabus and trigger async AI parse' })
  upload(@Body() dto: UploadSyllabusDto, @CurrentUser() user: AuthUser) {
    return this.syllabusService.uploadAndParse(
      user,
      dto.subjectId,
      dto.rawContent,
      dto.fileUrl,
    );
  }

  @Get(':subjectId')
  @ApiOperation({ summary: 'Get parsed syllabus for subject' })
  getForSubject(
    @Param('subjectId') subjectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.syllabusService.getForTeacher(user, subjectId);
  }

  @Patch(':id/topic-covered')
  @ApiOperation({ summary: 'Mark a topic as covered in the syllabus' })
  markCovered(
    @Param('id') id: string,
    @Body() dto: MarkTopicCoveredDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.syllabusService.markTopicCovered(
      user,
      id,
      dto.unitId,
      dto.topicId,
    );
  }
}
