import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DsaCourseService } from '../services/dsa-course.service';
import { DsaProblemService } from '../services/dsa-problem.service';
import { CreateChapterDto } from '../dto/create-chapter.dto';
import { UpdateChapterDto } from '../dto/update-chapter.dto';
import { CreateLevelDto } from '../dto/create-level.dto';
import { UpdateLevelDto } from '../dto/update-level.dto';
import { CreateProblemDto } from '../dto/create-problem.dto';
import { UpdateProblemDto } from '../dto/update-problem.dto';
import { ReorderDto } from '../dto/reorder.dto';
import {
  CreateProblemExampleDto,
  CreateTestCaseDto,
  SetLanguageContentDto,
  CreateProblemHintDto,
  UpdateProblemExampleDto,
  UpdateTestCaseDto,
  UpdateProblemHintDto,
  CreateTagDto,
  UpdateTagDto,
} from '../dto/problem-content.dto';
import {
  CreateCourseDto,
  CreateLanguageDto,
  UpdateCourseDto,
  UpdateLanguageDto,
} from '../dto/course-language.dto';
import { CurrentUser } from '../../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../../common/interfaces/auth-user.interface';
import {
  isInstitutionAdminUser,
  isTeacherUser,
} from '../../../../common/utils/legacy-role';

@ApiTags('DSA - Admin')
@ApiBearerAuth()
@Controller('dsa/admin')
export class DsaAdminController {
  constructor(
    private readonly courseService: DsaCourseService,
    private readonly problemService: DsaProblemService,
  ) {}

  private assertAdminLike(user: AuthUser) {
    if (!isTeacherUser(user) && !isInstitutionAdminUser(user)) {
      throw new ForbiddenException('Admin access required');
    }
  }

  @Get('courses')
  @ApiOperation({
    summary:
      '[Admin] Full curriculum tree (courses → chapters → levels → problems)',
  })
  listCoursesAdmin(@CurrentUser() user: AuthUser) {
    this.assertAdminLike(user);
    return this.courseService.listCurriculumAdmin();
  }

  @Post('courses')
  @ApiOperation({ summary: '[Admin] Create a course' })
  createCourse(@CurrentUser() user: AuthUser, @Body() dto: CreateCourseDto) {
    this.assertAdminLike(user);
    return this.courseService.createCourse(dto);
  }

  @Patch('courses/:id')
  @ApiOperation({ summary: '[Admin] Update a course / archive' })
  updateCourse(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateCourseDto) {
    this.assertAdminLike(user);
    return this.courseService.updateCourse(id, dto);
  }

  @Get('languages')
  @ApiOperation({ summary: '[Admin] List all languages (including inactive)' })
  listLanguagesAdmin(@CurrentUser() user: AuthUser) {
    this.assertAdminLike(user);
    return this.courseService.listLanguagesAdmin();
  }

  @Post('languages')
  @ApiOperation({ summary: '[Admin] Create a programming language' })
  createLanguage(@CurrentUser() user: AuthUser, @Body() dto: CreateLanguageDto) {
    this.assertAdminLike(user);
    return this.courseService.createLanguage(dto);
  }

  @Patch('languages/:id')
  @ApiOperation({ summary: '[Admin] Update a language / toggle active' })
  updateLanguage(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateLanguageDto) {
    this.assertAdminLike(user);
    return this.courseService.updateLanguage(id, dto);
  }

  @Post('chapters')
  @ApiOperation({ summary: '[Admin] Create a new chapter' })
  createChapter(@CurrentUser() user: AuthUser, @Body() dto: CreateChapterDto) {
    this.assertAdminLike(user);
    return this.courseService.createChapter(dto);
  }

  @Patch('chapters/:id')
  @ApiOperation({ summary: '[Admin] Update/archive a chapter' })
  updateChapter(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateChapterDto) {
    this.assertAdminLike(user);
    return this.courseService.updateChapter(id, dto);
  }

  @Patch('chapters/reorder')
  @ApiOperation({
    summary: '[Admin] Reorder chapters — pass array of { id, sort_order }',
  })
  reorderChapters(@CurrentUser() user: AuthUser, @Body() dto: ReorderDto) {
    this.assertAdminLike(user);
    return this.courseService.reorderChapters(dto);
  }

  @Post('levels')
  @ApiOperation({ summary: '[Admin] Create a new level inside a chapter' })
  createLevel(@CurrentUser() user: AuthUser, @Body() dto: CreateLevelDto) {
    this.assertAdminLike(user);
    return this.courseService.createLevel(dto);
  }

  @Patch('levels/:id')
  @ApiOperation({ summary: '[Admin] Update/disable a level' })
  updateLevel(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateLevelDto) {
    this.assertAdminLike(user);
    return this.courseService.updateLevel(id, dto);
  }

  @Patch('levels/reorder')
  @ApiOperation({ summary: '[Admin] Reorder levels within a chapter' })
  reorderLevels(@CurrentUser() user: AuthUser, @Body() dto: ReorderDto) {
    this.assertAdminLike(user);
    return this.courseService.reorderLevels(dto);
  }

  @Post('problems')
  @ApiOperation({ summary: '[Admin] Create a new problem (draft by default)' })
  createProblem(@Body() dto: CreateProblemDto, @CurrentUser() user: AuthUser) {
    this.assertAdminLike(user);
    return this.problemService.createProblem(dto, user.id);
  }

  @Patch('problems/:id')
  @ApiOperation({
    summary: '[Admin] Update problem content / move to another level',
  })
  updateProblem(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateProblemDto) {
    this.assertAdminLike(user);
    return this.problemService.updateProblem(id, dto);
  }

  @Patch('problems/:id/publish')
  @ApiOperation({
    summary: '[Admin] Publish a problem (makes it visible to students)',
  })
  publishProblem(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    this.assertAdminLike(user);
    return this.problemService.publishProblem(id);
  }

  @Patch('problems/:id/published')
  @ApiOperation({ summary: '[Admin] Set publish state (publish / unpublish)' })
  setPublished(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { is_published: boolean },
  ) {
    this.assertAdminLike(user);
    return this.problemService.setPublished(id, body.is_published === true);
  }

  @Delete('problems/:id')
  @ApiOperation({
    summary:
      '[Admin] Delete a problem (cascades examples, test cases, content)',
  })
  deleteProblem(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    this.assertAdminLike(user);
    return this.problemService.deleteProblem(id);
  }

  @Patch('problems/reorder')
  @ApiOperation({
    summary:
      '[Admin] Reorder problems within a level — supports inserting between existing problems',
  })
  reorderProblems(@CurrentUser() user: AuthUser, @Body() dto: ReorderDto) {
    this.assertAdminLike(user);
    return this.problemService.reorderProblems(dto);
  }

  @Post('problems/:id/examples')
  @ApiOperation({ summary: '[Admin] Add an example to a problem' })
  addExample(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CreateProblemExampleDto) {
    this.assertAdminLike(user);
    return this.problemService.addExample(id, dto);
  }

  @Patch('problems/:id/examples/:exampleId')
  @ApiOperation({ summary: '[Admin] Update an example (fields optional)' })
  updateExample(
    @CurrentUser() user: AuthUser,
    @Param('exampleId') exampleId: string,
    @Body() dto: UpdateProblemExampleDto,
  ) {
    this.assertAdminLike(user);
    return this.problemService.updateExample(exampleId, dto);
  }

  @Delete('problems/:id/examples/:exampleId')
  @ApiOperation({ summary: '[Admin] Delete an example' })
  deleteExample(@CurrentUser() user: AuthUser, @Param('exampleId') exampleId: string) {
    this.assertAdminLike(user);
    return this.problemService.deleteExample(exampleId);
  }

  @Post('problems/:id/test-cases')
  @ApiOperation({
    summary:
      '[Admin] Add a test case (is_hidden=true by default). NEVER returned to students.',
  })
  addTestCase(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CreateTestCaseDto) {
    this.assertAdminLike(user);
    return this.problemService.addTestCase(id, dto);
  }

  @Patch('problems/:id/test-cases/:testCaseId')
  @ApiOperation({ summary: '[Admin] Update a test case (fields optional)' })
  updateTestCase(
    @CurrentUser() user: AuthUser,
    @Param('testCaseId') testCaseId: string,
    @Body() dto: UpdateTestCaseDto,
  ) {
    this.assertAdminLike(user);
    return this.problemService.updateTestCase(testCaseId, dto);
  }

  @Delete('problems/:id/test-cases/:testCaseId')
  @ApiOperation({ summary: '[Admin] Delete a test case' })
  deleteTestCase(@CurrentUser() user: AuthUser, @Param('testCaseId') testCaseId: string) {
    this.assertAdminLike(user);
    return this.problemService.deleteTestCase(testCaseId);
  }

  @Post('problems/:id/languages')
  @ApiOperation({
    summary:
      '[Admin] Set/update language-specific content (starter_code, solution_code, hints)',
  })
  setLanguageContent(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: SetLanguageContentDto,
  ) {
    this.assertAdminLike(user);
    return this.problemService.setLanguageContent(id, dto);
  }

  @Post('problems/:id/hints')
  @ApiOperation({ summary: '[Admin] Add an ordered hint to a problem' })
  addHint(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CreateProblemHintDto) {
    this.assertAdminLike(user);
    return this.problemService.addHint(id, dto);
  }

  @Patch('problems/:id/hints/:hintId')
  @ApiOperation({ summary: '[Admin] Update a hint (fields optional)' })
  updateHint(
    @CurrentUser() user: AuthUser,
    @Param('hintId') hintId: string,
    @Body() dto: UpdateProblemHintDto,
  ) {
    this.assertAdminLike(user);
    return this.problemService.updateHint(hintId, dto);
  }

  @Delete('problems/:id/hints/:hintId')
  @ApiOperation({ summary: '[Admin] Delete a hint' })
  deleteHint(@CurrentUser() user: AuthUser, @Param('hintId') hintId: string) {
    this.assertAdminLike(user);
    return this.problemService.deleteHint(hintId);
  }

  @Get('tags')
  @ApiOperation({ summary: '[Admin] List all DSA tags' })
  listTags(@CurrentUser() user: AuthUser) {
    this.assertAdminLike(user);
    return this.problemService.listTags();
  }

  @Post('tags')
  @ApiOperation({ summary: '[Admin] Create a DSA tag' })
  createTag(@CurrentUser() user: AuthUser, @Body() dto: CreateTagDto) {
    this.assertAdminLike(user);
    return this.problemService.createTag(dto);
  }

  @Patch('tags/:tagId')
  @ApiOperation({ summary: '[Admin] Update a tag' })
  updateTag(@CurrentUser() user: AuthUser, @Param('tagId') tagId: string, @Body() dto: UpdateTagDto) {
    this.assertAdminLike(user);
    return this.problemService.updateTag(tagId, dto);
  }

  @Delete('tags/:tagId')
  @ApiOperation({ summary: '[Admin] Delete a tag (removes from all problems)' })
  deleteTag(@CurrentUser() user: AuthUser, @Param('tagId') tagId: string) {
    this.assertAdminLike(user);
    return this.problemService.deleteTag(tagId);
  }

  @Post('problems/:id/tags/:tagId')
  @ApiOperation({ summary: '[Admin] Tag a problem' })
  addTag(@CurrentUser() user: AuthUser, @Param('id') id: string, @Param('tagId') tagId: string) {
    this.assertAdminLike(user);
    return this.problemService.addTag(id, tagId);
  }

  @Delete('problems/:id/tags/:tagId')
  @ApiOperation({ summary: '[Admin] Remove a tag from a problem' })
  removeTag(@CurrentUser() user: AuthUser, @Param('id') id: string, @Param('tagId') tagId: string) {
    this.assertAdminLike(user);
    return this.problemService.removeTag(id, tagId);
  }

  @Get('problems/:id')
  @ApiOperation({
    summary:
      '[Admin] Get full problem detail including solution and test cases (admin only)',
  })
  getProblemAdmin(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    this.assertAdminLike(user);
    return this.problemService.getProblem(id, true);
  }
}
