import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  Query,
} from '@nestjs/common';
import { QuizService } from './quiz.service';
import {
  GenerateQuizDto,
  CreateQuizDto,
  UpdateQuizDto,
  JoinContestDto,
  SubmitAnswerDto,
} from './dto/quiz.dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

@ApiTags('Quiz')
@ApiBearerAuth()
@Controller('quiz')
export class QuizController {
  constructor(private readonly quizService: QuizService) {}

  @Post('generate')
  @ApiOperation({ summary: '[Teacher] Generate an AI quiz' })
  generate(@Body() dto: GenerateQuizDto, @CurrentUser() user: AuthUser) {
    return this.quizService.generateQuiz(user, dto);
  }

  @Get('contests/teacher')
  @ApiOperation({ summary: '[Teacher] List teacher contests' })
  getTeacherContests(@CurrentUser() user: AuthUser) {
    return this.quizService.getTeacherContests(user);
  }

  @Get('history/student')
  @ApiOperation({ summary: '[Student] Student quiz history' })
  getStudentHistory(@CurrentUser() user: AuthUser) {
    return this.quizService.getStudentQuizHistory(user);
  }

  @Post('contest/join')
  @ApiOperation({ summary: '[Student] Join contest' })
  joinContest(@Body() dto: JoinContestDto, @CurrentUser() user: AuthUser) {
    return this.quizService.joinContest(user, dto);
  }

  @Get('contest/:contestId/leaderboard')
  @ApiOperation({ summary: 'Get leaderboard' })
  getLeaderboard(@Param('contestId') contestId: string) {
    return this.quizService.getLeaderboard(contestId);
  }

  @Get('contest/:contestId/answers')
  @ApiOperation({ summary: '[Teacher] Answers submitted since a cursor' })
  getAnswersSince(
    @Param('contestId') contestId: string,
    @Query('since') since?: string,
    @Query('limit') limit?: number,
    @Query('questionId') questionId?: string,
  ) {
    return this.quizService.getAnswersSince(contestId, since, limit, questionId);
  }

  @Get('contest/:contestId/participants')
  @ApiOperation({
    summary: '[Teacher/Student] Get contest participants (polling fallback)',
  })
  getContestParticipants(@Param('contestId') contestId: string) {
    return this.quizService.getContestParticipants(contestId).then((participants) => ({ participants }));
  }

  @Get('contest/:contestId/results')
  @ApiOperation({ summary: '[Teacher] Full results' })
  getResults(@Param('contestId') contestId: string, @CurrentUser() user: AuthUser) {
    return this.quizService.getContestResults(user, contestId);
  }

  @Get('contest/:contestId')
  @ApiOperation({ summary: '[Teacher/Student] Get contest' })
  getContest(@Param('contestId') contestId: string) {
    return this.quizService.getContest(contestId);
  }

  @Get('contest/:contestId/current-question')
  @ApiOperation({ summary: '[Teacher/Student] Get current question (polling fallback)' })
  getCurrentQuestion(@Param('contestId') contestId: string) {
    return this.quizService.getCurrentQuestionForClient(contestId);
  }

  @Post('contest/:contestId/start')
  @ApiOperation({ summary: '[Teacher] Start contest' })
  startContest(
    @Param('contestId') contestId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.quizService.startContest(user, contestId);
  }

  @Post('contest/:contestId/answer')
  @ApiOperation({ summary: '[Student] Submit answer' })
  submitAnswer(
    @Param('contestId') contestId: string,
    @Body() dto: SubmitAnswerDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.quizService.submitAnswer(user, { ...dto, contestId });
  }

  @Post('contest/:contestId/next')
  @ApiOperation({ summary: '[Teacher] Next question' })
  nextQuestion(
    @Param('contestId') contestId: string,
    @CurrentUser() user: AuthUser,
  ) {
    return this.quizService.nextQuestion(user, contestId);
  }

  @Post('contest/:contestId/end')
  @ApiOperation({ summary: '[Teacher] End contest' })
  endContest(@Param('contestId') contestId: string, @CurrentUser() user: AuthUser) {
    return this.quizService.endContest(user, contestId);
  }

  @Get()
  @ApiOperation({ summary: '[Teacher] List teacher quizzes' })
  getTeacherQuizzes(@CurrentUser() user: AuthUser) {
    return this.quizService.getTeacherQuizzes(user);
  }

  @Post()
  @ApiOperation({ summary: '[Teacher] Create manual quiz' })
  create(@Body() dto: CreateQuizDto, @CurrentUser() user: AuthUser) {
    return this.quizService.createQuiz(user, dto);
  }

  @Post(':quizId/contest')
  @ApiOperation({ summary: '[Teacher] Create contest from quiz' })
  createContest(@Param('quizId') quizId: string, @CurrentUser() user: AuthUser) {
    return this.quizService.createContest(user, quizId);
  }

  @Get(':id')
  @ApiOperation({ summary: '[Teacher] Get quiz detail' })
  getQuizDetail(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.quizService.getQuiz(id, user);
  }

  @Patch(':id')
  @ApiOperation({ summary: '[Teacher] Update quiz' })
  updateQuiz(
    @Param('id') id: string,
    @Body() dto: UpdateQuizDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.quizService.updateQuiz(user, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: '[Teacher] Delete quiz' })
  deleteQuiz(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.quizService.deleteQuiz(user, id);
  }
}
