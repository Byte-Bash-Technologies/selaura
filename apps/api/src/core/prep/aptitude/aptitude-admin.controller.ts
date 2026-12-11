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
import { AptitudeService } from './aptitude.service';
import {
  CreateAptitudeContestDto,
  UpdateAptitudeContestDto,
} from './dto/contest-admin.dto';
import {
  CreateAptitudeUnitDto,
  UpdateAptitudeUnitDto,
  CreateAptitudeNodeDto,
  UpdateAptitudeNodeDto,
  CreateAptitudeCardDto,
  UpdateAptitudeCardDto,
  CreateAptitudeQuestionDto,
  UpdateAptitudeQuestionDto,
} from './dto/aptitude-content.dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../common/interfaces/auth-user.interface';
import { assertAdminLike } from '../../../common/utils/legacy-role';

@ApiTags('Aptitude - Admin')
@ApiBearerAuth()
@Controller('aptitude/admin')
export class AptitudeAdminController {
  constructor(private readonly aptitudeService: AptitudeService) {}

  @Get('contests')
  @ApiOperation({ summary: '[Super Admin] List aptitude contests' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['draft', 'upcoming', 'live', 'completed', 'cancelled'],
  })
  @ApiQuery({ name: 'institutionId', required: false })
  listContests(
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('institutionId') institutionId?: string,
  ) {
    assertAdminLike(user);
    return this.aptitudeService.listAdminContests({
      search,
      status,
      institutionId,
    });
  }

  @Get('contests/:id')
  @ApiOperation({
    summary: '[Super Admin] Aptitude contest detail with selected questions',
  })
  getContest(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    assertAdminLike(user);
    return this.aptitudeService.getAdminContest(id);
  }

  @Post('contests')
  @ApiOperation({ summary: '[Super Admin] Create an aptitude contest' })
  createContest(
    @Body() dto: CreateAptitudeContestDto,
    @CurrentUser() user: AuthUser,
  ) {
    assertAdminLike(user);
    return this.aptitudeService.createAdminContest(dto, user.id);
  }

  @Patch('contests/:id')
  @ApiOperation({
    summary:
      '[Super Admin] Update an aptitude contest (question list locks after attempts)',
  })
  updateContest(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAptitudeContestDto,
  ) {
    assertAdminLike(user);
    return this.aptitudeService.updateAdminContest(id, dto);
  }

  @Delete('contests/:id')
  @ApiOperation({ summary: '[Super Admin] Delete an aptitude contest' })
  deleteContest(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    assertAdminLike(user);
    return this.aptitudeService.deleteAdminContest(id);
  }

  @Get('questions')
  @ApiOperation({
    summary: '[Super Admin] Browse the aptitude question bank',
  })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'unitId', required: false })
  @ApiQuery({ name: 'difficulty', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  listQuestions(
    @CurrentUser() user: AuthUser,
    @Query('search') search?: string,
    @Query('unitId') unitId?: string,
    @Query('difficulty') difficulty?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    assertAdminLike(user);
    return this.aptitudeService.listAdminQuestions({
      search,
      unitId,
      difficulty: difficulty ? Number(difficulty) : undefined,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 25,
    });
  }

  @Get('units')
  @ApiOperation({ summary: '[Super Admin] Aptitude units for contest filters' })
  listUnits(@CurrentUser() user: AuthUser) {
    assertAdminLike(user);
    return this.aptitudeService.listAdminUnits();
  }

  @Post('units')
  createUnit(@CurrentUser() user: AuthUser, @Body() dto: CreateAptitudeUnitDto) {
    assertAdminLike(user);
    return this.aptitudeService.createUnit(dto);
  }
  @Patch('units/:id')
  updateUnit(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAptitudeUnitDto) {
    assertAdminLike(user);
    return this.aptitudeService.updateUnit(id, dto);
  }
  @Delete('units/:id')
  deleteUnit(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    assertAdminLike(user);
    return this.aptitudeService.deleteUnit(id);
  }

  @Get('units/:unitId/nodes')
  listNodes(@CurrentUser() user: AuthUser, @Param('unitId', ParseUUIDPipe) unitId: string) {
    assertAdminLike(user);
    return this.aptitudeService.listNodes(unitId);
  }
  @Post('nodes')
  createNode(@CurrentUser() user: AuthUser, @Body() dto: CreateAptitudeNodeDto) {
    assertAdminLike(user);
    return this.aptitudeService.createNode(dto);
  }
  @Patch('nodes/:id')
  updateNode(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAptitudeNodeDto) {
    assertAdminLike(user);
    return this.aptitudeService.updateNode(id, dto);
  }
  @Delete('nodes/:id')
  deleteNode(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    assertAdminLike(user);
    return this.aptitudeService.deleteNode(id);
  }

  @Get('nodes/:nodeId/cards')
  listCards(@CurrentUser() user: AuthUser, @Param('nodeId', ParseUUIDPipe) nodeId: string) {
    assertAdminLike(user);
    return this.aptitudeService.listCards(nodeId);
  }
  @Post('cards')
  createCard(@CurrentUser() user: AuthUser, @Body() dto: CreateAptitudeCardDto) {
    assertAdminLike(user);
    return this.aptitudeService.createCard(dto);
  }
  @Patch('cards/:id')
  updateCard(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAptitudeCardDto) {
    assertAdminLike(user);
    return this.aptitudeService.updateCard(id, dto);
  }
  @Delete('cards/:id')
  deleteCard(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    assertAdminLike(user);
    return this.aptitudeService.deleteCard(id);
  }

  @Post('questions')
  createQuestion(@CurrentUser() user: AuthUser, @Body() dto: CreateAptitudeQuestionDto) {
    assertAdminLike(user);
    return this.aptitudeService.createQuestion(dto);
  }
  @Patch('questions/:id')
  updateQuestion(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAptitudeQuestionDto) {
    assertAdminLike(user);
    return this.aptitudeService.updateQuestion(id, dto);
  }
  @Delete('questions/:id')
  deleteQuestion(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    assertAdminLike(user);
    return this.aptitudeService.deleteQuestion(id);
  }
}
