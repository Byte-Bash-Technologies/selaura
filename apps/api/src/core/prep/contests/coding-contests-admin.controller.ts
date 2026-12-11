import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CodingContestsService } from './coding-contests.service';
import {
  CreateCodingContestDto,
  UpdateCodingContestDto,
} from './dto/coding-contest.dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import { assertAdminLike } from '../../../common/utils/legacy-role';

@ApiTags('Coding Contests - Admin')
@ApiBearerAuth()
@Controller('coding-contests/admin')
export class CodingContestsAdminController {
  constructor(private readonly contestsService: CodingContestsService) {}

  @Get('contests')
  @ApiOperation({ summary: '[Super Admin] List coding contests' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['draft', 'upcoming', 'live', 'completed'],
  })
  @ApiQuery({ name: 'institutionId', required: false })
  listContests(
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('institutionId') institutionId?: string,
  ) {
    assertAdminLike(user);
    return this.contestsService.listAdminContests({
      search,
      status,
      institutionId,
    });
  }

  @Get('contests/:id')
  @ApiOperation({
    summary: '[Super Admin] Coding contest detail with selected problems',
  })
  getContest(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    assertAdminLike(user);
    return this.contestsService.getAdminContest(id);
  }

  @Post('contests')
  @ApiOperation({ summary: '[Super Admin] Create a coding contest' })
  createContest(
    @Body() dto: CreateCodingContestDto,
    @CurrentUser() user: AuthUser,
  ) {
    assertAdminLike(user);
    return this.contestsService.createAdminContest(dto, user.id);
  }

  @Patch('contests/:id')
  @ApiOperation({
    summary:
      '[Super Admin] Update a coding contest (problem list locks after participants join)',
  })
  updateContest(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCodingContestDto,
  ) {
    assertAdminLike(user);
    return this.contestsService.updateAdminContest(id, dto);
  }

  @Delete('contests/:id')
  @ApiOperation({ summary: '[Super Admin] Delete a coding contest' })
  deleteContest(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    assertAdminLike(user);
    return this.contestsService.deleteAdminContest(id);
  }

  @Get('problems')
  @ApiOperation({
    summary: '[Super Admin] DSA problem bank grouped for contest selection',
  })
  listProblems(@CurrentUser() user: AuthUser) {
    assertAdminLike(user);
    return this.contestsService.listProblemBank();
  }
}
