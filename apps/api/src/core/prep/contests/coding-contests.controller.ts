import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CodingContestsService } from './coding-contests.service';
import { RunCodeDto } from '../dsa/dto/run-code.dto';
import { SubmitCodeDto } from '../dsa/dto/submit-code.dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import { assertStudent } from '../../../common/utils/legacy-role';

@ApiTags('Coding Contests')
@ApiBearerAuth()
@Controller('coding-contests')
export class CodingContestsController {
  constructor(private readonly contestsService: CodingContestsService) {}

  @Get()
  @ApiOperation({ summary: '[Student] List published coding contests' })
  listContests(@CurrentUser() user: AuthUser) {
    assertStudent(user);
    return this.contestsService.listStudentContests(
      user.institutionId,
      user.id,
    );
  }

  @Get(':contestId')
  @ApiOperation({ summary: '[Student] Coding contest detail' })
  getContest(
    @Param('contestId', ParseUUIDPipe) contestId: string,
    @CurrentUser() user: AuthUser,
  ) {
    assertStudent(user);
    return this.contestsService.getStudentContest(
      contestId,
      user.institutionId,
      user.id,
    );
  }

  @Post(':contestId/join')
  @ApiOperation({ summary: '[Student] Join a live coding contest' })
  joinContest(
    @Param('contestId', ParseUUIDPipe) contestId: string,
    @CurrentUser() user: AuthUser,
  ) {
    assertStudent(user);
    return this.contestsService.joinContest(
      contestId,
      user.id,
      user.institutionId,
    );
  }

  @Post(':contestId/problems/:problemId/run')
  @ApiOperation({ summary: '[Student] Run code against sample tests in a contest' })
  runCode(
    @Param('contestId', ParseUUIDPipe) contestId: string,
    @Param('problemId', ParseUUIDPipe) problemId: string,
    @Body() dto: RunCodeDto,
    @CurrentUser() user: AuthUser,
  ) {
    assertStudent(user);
    return this.contestsService.runContestProblem(
      contestId,
      problemId,
      user.id,
      dto,
    );
  }

  @Post(':contestId/problems/:problemId/submit')
  @ApiOperation({ summary: '[Student] Submit a contest solution to the judge' })
  submitCode(
    @Param('contestId', ParseUUIDPipe) contestId: string,
    @Param('problemId', ParseUUIDPipe) problemId: string,
    @Body() dto: SubmitCodeDto,
    @CurrentUser() user: AuthUser,
  ) {
    assertStudent(user);
    return this.contestsService.submitContestProblem(
      contestId,
      problemId,
      user.id,
      dto,
    );
  }

  @Get(':contestId/leaderboard')
  @ApiOperation({ summary: '[Student] Coding contest leaderboard' })
  leaderboard(
    @Param('contestId', ParseUUIDPipe) contestId: string,
    @CurrentUser() user: AuthUser,
  ) {
    assertStudent(user);
    return this.contestsService.getLeaderboard(
      contestId,
      user.id,
      user.institutionId,
    );
  }

  @Get(':contestId/submissions/me')
  @ApiOperation({ summary: '[Student] My contest submissions' })
  mySubmissions(
    @Param('contestId', ParseUUIDPipe) contestId: string,
    @CurrentUser() user: AuthUser,
  ) {
    assertStudent(user);
    return this.contestsService.getMySubmissions(contestId, user.id);
  }
}
