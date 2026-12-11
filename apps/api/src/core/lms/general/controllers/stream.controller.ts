import { Controller, Get, Post, Put, Delete, Body, Param, Query, UploadedFile, UseInterceptors, BadRequestException } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { SyllabusUploadFile } from '../../teacher/utils/syllabus-file.util';
import { StreamService } from '../services/stream.service';
import { ExamTopicService } from '../services/exam-topic.service';
import { ExamTopicSource } from '../dto/exam-mode.dto';
import { CreatePostDto, UpdatePostDto, CreateCommentDto, CreateReactionDto, AttachmentDto } from '../dto/stream.dto';
import { StarContentDto } from '../dto/star-content.dto';
import { CurrentUser } from '../../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../../common/interfaces/auth-user.interface';
import { assertTeacher } from '../../../../common/utils/legacy-role';

@ApiTags('general/stream')
@ApiBearerAuth()
@Controller('general')
export class StreamController {
  constructor(private readonly streamService: StreamService, private readonly examTopicService: ExamTopicService) {}

  @Post('posts')
  async createPost(@CurrentUser() user: AuthUser, @Body() dto: CreatePostDto) {
    assertTeacher(user);
    return this.streamService.createPost(user.id, dto);
  }

  @Get('posts/:classId')
  async getPostsByClass(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @Query('page') page?: number, @Query('limit') limit?: number) {
    return this.streamService.getPostsByClass(user.id, classId, page, limit);
  }

  @Put('posts/:postId')
  async updatePost(@CurrentUser() user: AuthUser, @Param('postId') postId: string, @Body() dto: UpdatePostDto) {
    assertTeacher(user);
    return this.streamService.updatePost(user.id, postId, dto);
  }

  @Delete('posts/:postId')
  async deletePost(@CurrentUser() user: AuthUser, @Param('postId') postId: string) {
    assertTeacher(user);
    return this.streamService.deletePost(user.id, postId);
  }

  @Post('posts/:postId/star')
  async starPost(@CurrentUser() user: AuthUser, @Param('postId') postId: string, @Body() body: StarContentDto) {
    assertTeacher(user);
    return this.examTopicService.starToImportantTopics(user.id, body.class_id, ExamTopicSource.NOTE, postId, body.title, body.unit);
  }

  @Post('posts/:postId/comments')
  async createComment(@CurrentUser() user: AuthUser, @Param('postId') postId: string, @Body() dto: CreateCommentDto) {
    return this.streamService.createComment(user.id, postId, dto.content, dto.parent_comment_id);
  }

  @Get('posts/:postId/comments')
  async getComments(@CurrentUser() user: AuthUser, @Param('postId') postId: string) {
    return this.streamService.getComments(user.id, postId);
  }

  @Delete('comments/:commentId')
  async deleteComment(@CurrentUser() user: AuthUser, @Param('commentId') commentId: string) {
    return this.streamService.deleteComment(user.id, commentId);
  }

  /** Legacy mobile fallback: DELETE /general/posts/comments/:commentId */
  @Delete('posts/comments/:commentId')
  async deletePostCommentLegacy(
    @CurrentUser() user: AuthUser,
    @Param('commentId') commentId: string,
  ) {
    return this.streamService.deleteComment(user.id, commentId);
  }

  /** Legacy mobile alias: DELETE /general/posts/:postId/comments/:commentId */
  @Delete('posts/:postId/comments/:commentId')
  async deletePostComment(
    @CurrentUser() user: AuthUser,
    @Param('commentId') commentId: string,
  ) {
    return this.streamService.deleteComment(user.id, commentId);
  }

  @Post('posts/:postId/reactions')
  async addReaction(@CurrentUser() user: AuthUser, @Param('postId') postId: string, @Body() dto: CreateReactionDto) {
    return this.streamService.addReaction(user.id, postId, dto.reaction_type);
  }

  @Get('posts/:postId/reactions')
  async getReactions(@CurrentUser() user: AuthUser, @Param('postId') postId: string) {
    return this.streamService.getReactions(user.id, postId);
  }

  @Post('polls/:pollOptionId/vote')
  async votePoll(@CurrentUser() user: AuthUser, @Param('pollOptionId') pollOptionId: string) {
    return this.streamService.votePoll(user.id, pollOptionId);
  }

  @Post('posts/:postId/attachments')
  async addAttachment(@CurrentUser() user: AuthUser, @Param('postId') postId: string, @Body() dto: AttachmentDto) {
    assertTeacher(user);
    return this.streamService.addAttachment(user.id, postId, dto);
  }

  @Get('posts/:postId/poll-results')
  async getPollResults(@CurrentUser() user: AuthUser, @Param('postId') postId: string) {
    return this.streamService.getPollResults(user.id, postId);
  }

  @Delete('posts/attachments/:attachmentId')
  async removeAttachment(@CurrentUser() user: AuthUser, @Param('attachmentId') attachmentId: string) {
    assertTeacher(user);
    return this.streamService.removeAttachment(user.id, attachmentId);
  }

  @Post('upload')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } }))
  async uploadFile(@UploadedFile() file: SyllabusUploadFile) {
    if (!file) throw new BadRequestException('File is required');
    return this.streamService.uploadFile(file);
  }
}
