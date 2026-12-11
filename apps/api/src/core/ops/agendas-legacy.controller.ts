import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { OpsAgendasService } from './agendas.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireCapabilities } from '../../common/decorators/require-capabilities.decorator';
import { CAPABILITIES } from '../../common/capabilities';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

/**
 * Legacy att-app-smce agenda routes (`/agendas/*`) delegating to the Selaura
 * Ops agendas service, so existing SMCE clients keep working during cutover.
 */
@ApiTags('agendas-legacy')
@ApiBearerAuth()
@Controller('agendas')
export class OpsAgendasLegacyController {
  constructor(private readonly service: OpsAgendasService) {}

  @Post()
  @RequireCapabilities(CAPABILITIES.EVENTS_CREATE)
  create(
    @CurrentUser() user: AuthUser,
    @Body()
    dto: {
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
      createdBy: user.id,
    });
  }

  @Get()
  findAll(
    @CurrentUser() user: AuthUser,
    @Query()
    query: {
      status?: string;
      agendaType?: string;
      period?: 'today' | 'upcoming' | 'past';
      page?: number;
      limit?: number;
    },
  ) {
    return this.service.findAll({ institutionId: user.institutionId!, ...query });
  }

  @Get('committee-event-preview')
  @RequireCapabilities(CAPABILITIES.EVENTS_CREATE)
  previewCommitteeEvent(
    @CurrentUser() user: AuthUser,
    @Query('committeeId') committeeId: string,
    @Query('agendaDate') agendaDate: string,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.service.previewCommitteeEventId(
      user.institutionId!,
      committeeId,
      agendaDate,
      departmentId || null,
    );
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.findOne(id, user.institutionId!);
  }

  @Patch(':id')
  @RequireCapabilities(CAPABILITIES.EVENTS_EDIT)
  update(
    @Param('id') id: string,
    @Body()
    dto: {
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
      targets?: { targetType: string; targetId?: string; yearOfStudy?: number }[];
    },
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.update(id, dto, user.institutionId!);
  }

  @Post(':id/publish')
  @RequireCapabilities(CAPABILITIES.EVENTS_PUBLISH)
  @HttpCode(HttpStatus.OK)
  publish(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.publish(id, user.institutionId!);
  }

  @Get(':id/documents')
  listDocuments(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.listDocuments(id, user);
  }

  @Get(':id/documents/:docType')
  getDocument(
    @Param('id') id: string,
    @Param('docType') docType: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.getDocument(id, docType, user);
  }

  @Put(':id/documents/:docType')
  saveDocument(
    @Param('id') id: string,
    @Param('docType') docType: string,
    @Body() body: { content: unknown },
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.saveDocument(id, docType, body?.content, user);
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  markRead(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.markRead(id, user);
  }

  @Get(':id/read')
  getOwnRead(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.getOwnRead(id, user);
  }

  @Get(':id/reads')
  listReads(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.listReads(id, user);
  }

  @Delete(':id')
  @RequireCapabilities(CAPABILITIES.EVENTS_DELETE)
  remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.remove(id, user.institutionId!);
  }

  @Post(':id/pdf/upload-url')
  @RequireCapabilities(CAPABILITIES.EVENTS_CREATE)
  @HttpCode(HttpStatus.OK)
  generatePdfUploadUrl(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.generatePdfUploadUrl(id, user);
  }

  @Post(':id/pdf/confirm')
  @RequireCapabilities(CAPABILITIES.EVENTS_CREATE)
  @HttpCode(HttpStatus.OK)
  confirmPdfUpload(
    @Param('id') id: string,
    @Body()
    body: {
      pdfObjectKey: string;
      pdfOriginalName: string;
      pdfSize: number;
      pdfMimeType?: string;
    },
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.confirmPdfUpload(id, body, user);
  }

  @Get(':id/pdf')
  getPdf(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.service.getPdfSignedUrl(id, user);
  }
}
