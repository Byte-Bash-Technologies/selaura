import { Controller, Get, Post, Delete, Body, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PeopleService } from '../services/people.service';
import { AddCoTeacherDto, AddStudentDto, RemoveStudentsDto } from '../dto/people.dto';
import { CurrentUser } from '../../../../common/decorators/current-user.decorator';
import { AuthUser } from '../../../../common/interfaces/auth-user.interface';
import { assertTeacher, assertStudent } from '../../../../common/utils/legacy-role';

@ApiTags('classes/people')
@ApiBearerAuth()
@Controller('classes')
export class PeopleController {
  constructor(private readonly peopleService: PeopleService) {}

  @Get(':classId/people')
  async getClassMembers(@Param('classId') classId: string) {
    return this.peopleService.getClassMembers(classId);
  }

  @Post(':classId/teachers')
  async addCoTeacher(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @Body() dto: AddCoTeacherDto) {
    assertTeacher(user);
    return this.peopleService.addCoTeacher(user.id, classId, dto.email);
  }

  @Delete(':classId/teachers/:teacherId')
  async removeCoTeacher(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @Param('teacherId') teacherId: string) {
    assertTeacher(user);
    return this.peopleService.removeCoTeacher(user.id, classId, teacherId);
  }

  @Post(':classId/invite-students')
  async inviteStudents(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @Body() dto: AddStudentDto) {
    assertTeacher(user);
    return this.peopleService.inviteStudents(user.id, classId, [dto.email]);
  }

  @Delete(':classId/students')
  async removeStudents(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @Body() dto: RemoveStudentsDto) {
    assertTeacher(user);
    return this.peopleService.removeStudents(user.id, classId, dto.student_ids);
  }

  @Delete(':classId/students/:studentId')
  async removeStudent(@CurrentUser() user: AuthUser, @Param('classId') classId: string, @Param('studentId') studentId: string) {
    assertTeacher(user);
    return this.peopleService.removeStudent(user.id, classId, studentId);
  }

  @Get(':classId/class-code')
  async getClassCode(@CurrentUser() user: AuthUser, @Param('classId') classId: string) {
    assertTeacher(user);
    const code = await this.peopleService.getClassCode(classId);
    // Mobile/web clients read `data.code || data.class_code`; the transform
    // interceptor preserves `class_code` snake_case (see interceptor).
    return { code, class_code: code };
  }

  @Post(':classId/class-code/reset')
  async resetClassCode(@CurrentUser() user: AuthUser, @Param('classId') classId: string) {
    if (!user.isPlatformAdmin) assertTeacher(user);
    const code = await this.peopleService.resetClassCode(
      user.id,
      user.isPlatformAdmin,
      classId,
    );
    return { code, class_code: code };
  }

  @Post('join-by-code')
  async joinClassByCode(@CurrentUser() user: AuthUser, @Body() body: { class_code: string }) {
    assertStudent(user);
    return this.peopleService.joinClassByCode(user.id, body.class_code);
  }
}
