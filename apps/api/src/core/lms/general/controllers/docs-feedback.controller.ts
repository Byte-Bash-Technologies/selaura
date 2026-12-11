import { Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { DocsFeedbackService } from '../services/docs-feedback.service';
import { DocsFeedbackDto } from '../dto/docs-feedback.dto';
import { CurrentUser } from '../../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../../common/interfaces/auth-user.interface';

@ApiTags('General - Docs Feedback')
@ApiBearerAuth()
@Controller('general/docs-feedback')
export class DocsFeedbackController {
  constructor(private readonly docsFeedbackService: DocsFeedbackService) {}

  @Get()
  async getFeedback(@CurrentUser() user: AuthUser, @Req() req: any, @Query('articleTitle') articleTitle: string) {
    const token = req.headers.authorization?.split(' ')[1];
    return this.docsFeedbackService.getFeedback(token, user.id, articleTitle);
  }

  @Post()
  async submitFeedback(@CurrentUser() user: AuthUser, @Req() req: any, @Body() dto: DocsFeedbackDto) {
    const token = req.headers.authorization?.split(' ')[1];
    return this.docsFeedbackService.submitFeedback(token, user.id, dto);
  }
}
