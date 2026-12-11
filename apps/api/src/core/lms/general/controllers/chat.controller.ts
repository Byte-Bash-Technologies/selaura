import { Controller, Get, Post, Body, Param, Query, Patch, Delete, UseInterceptors, UploadedFile } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { SyllabusUploadFile } from '../../teacher/utils/syllabus-file.util';
import { ChatService } from '../services/chat.service';
import { SendMessageDto, ReactToMessageDto, CreateChatPollDto, EditMessageDto, PinMessageDto } from '../dto/chat.dto';
import { CurrentUser } from '../../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../../common/interfaces/auth-user.interface';
import { assertTeacher } from '../../../../common/utils/legacy-role';

@ApiTags('general/chat')
@ApiBearerAuth()
@Controller('general/chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get(':classId/messages')
  getMessages(@Param('classId') classId: string, @Query('limit') limit?: number, @Query('before') before?: string) {
    return this.chatService.getMessages(classId, limit, before);
  }

  @Get(':classId/messages/sync')
  syncMessages(@Param('classId') classId: string, @Query('since') since?: string, @Query('limit') limit?: number) {
    return this.chatService.getMessagesSince(classId, since, limit);
  }

  @Post(':classId/presence')
  touchPresence(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @Body() body: { userName?: string; isTyping?: boolean }) {
    return this.chatService.touchPresence(user.id, classId, body?.userName || user.fullName || 'Someone', !!body?.isTyping);
  }

  @Post(':classId/presence/leave')
  clearPresence(@CurrentUser() user: AuthUser, @Param('classId') classId: string) {
    return this.chatService.clearPresence(user.id, classId);
  }

  @Get(':classId/presence')
  getPresence(@CurrentUser() user: AuthUser, @Param('classId') classId: string) {
    return this.chatService.getPresence(user.id, classId);
  }

  @Post('polls/:pollId/close')
  closePoll(@CurrentUser() user: AuthUser, @Param('pollId') pollId: string) {
    return this.chatService.closePoll(user.id, pollId);
  }

  @Post(':classId/messages')
  sendMessage(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @Body() dto: SendMessageDto) {
    return this.chatService.sendMessage(user.id, classId, dto);
  }

  @Post('messages/:messageId/react')
  reactToMessage(@CurrentUser() user: AuthUser, @Param('messageId') messageId: string, @Body() dto: ReactToMessageDto) {
    return this.chatService.reactToMessage(user.id, messageId, dto);
  }

  @Post(':classId/polls')
  createPoll(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @Body() dto: CreateChatPollDto) {
    assertTeacher(user);
    return this.chatService.createPoll(user.id, classId, dto);
  }

  @Post('polls/:pollOptionId/vote')
  votePoll(@CurrentUser() user: AuthUser, @Param('pollOptionId') pollOptionId: string) {
    return this.chatService.votePoll(user.id, pollOptionId);
  }

  @Get(':classId/messages/stars')
  getStarredMessages(@CurrentUser() user: AuthUser, @Param('classId') classId: string) {
    return this.chatService.getStarredMessageIds(user.id, classId);
  }

  @Post(':classId/messages/:messageId/star')
  toggleStar(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @Param('messageId') messageId: string) {
    return this.chatService.toggleStar(user.id, classId, messageId);
  }

  @Delete('messages/:messageId')
  deleteMessage(@CurrentUser() user: AuthUser, @Param('messageId') messageId: string) {
    return this.chatService.deleteMessage(user.id, messageId);
  }

  @Patch(':classId/messages/:messageId/pin')
  pinMessage(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @Param('messageId') messageId: string, @Body() dto: PinMessageDto) {
    return this.chatService.pinMessage(user.id, classId, messageId, dto.isPinned, dto.pinned_until);
  }

  @Post(':classId/messages/attach')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } }))
  uploadAttachment(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @UploadedFile() file: SyllabusUploadFile, @Body() body: any) {
    return this.chatService.uploadAttachment(user.id, classId, file, body);
  }

  @Patch('messages/:messageId')
  editMessage(@CurrentUser() user: AuthUser, @Param('messageId') messageId: string, @Body() dto: EditMessageDto) {
    return this.chatService.editMessage(user.id, messageId, dto);
  }

  @Post(':classId/messages/forward/:messageId')
  forwardMessage(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @Param('messageId') messageId: string) {
    return this.chatService.forwardMessage(user.id, classId, messageId);
  }

  @Get(':classId/messages/search')
  searchMessages(@Param('classId') classId: string, @Query('query') query: string, @Query('limit') limit?: number, @Query('cursor') cursor?: string) {
    return this.chatService.searchMessages(classId, { query, limit, cursor });
  }

  @Post(':classId/messages/:messageId/read')
  markAsRead(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @Param('messageId') messageId: string) {
    return this.chatService.markAsRead(user.id, classId, messageId);
  }

  @Post(':classId/read-all')
  markAllRead(@CurrentUser() user: AuthUser, @Param('classId') classId: string) {
    return this.chatService.markAllRead(user.id, classId);
  }

  @Get(':classId/messages/:messageId/readers')
  getMessageReaders(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @Param('messageId') messageId: string) {
    return this.chatService.getMessageReaders(user.id, classId, messageId);
  }

  @Get(':classId/unread')
  getUnreadCount(@CurrentUser() user: AuthUser, @Param('classId') classId: string) {
    return this.chatService.getUnreadCount(user.id, classId);
  }
}
