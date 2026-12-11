import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { InstitutionService } from './institution.service';
import { Public } from '../../../common/decorators/public.decorator';

@ApiTags('Public Institution')
@Public()
@Controller('public/institutions')
export class PublicInstitutionController {
  constructor(private readonly institutionService: InstitutionService) {}

  @Get(':id')
  @ApiOperation({ summary: 'Get public institution details' })
  getInstitution(@Param('id') id: string) {
    return this.institutionService.getPublicInstitution(id);
  }

  @Get(':institutionId/departments')
  @ApiOperation({ summary: 'List public departments for HOD registration' })
  listDepartments(@Param('institutionId') institutionId: string) {
    return this.institutionService.listPublicDepartments(institutionId);
  }

  @Get(':institutionId/departments/:departmentId')
  @ApiOperation({
    summary: 'Get department details for teacher invite registration',
  })
  getDepartment(
    @Param('institutionId') institutionId: string,
    @Param('departmentId') departmentId: string,
  ) {
    return this.institutionService.getPublicDepartment(
      institutionId,
      departmentId,
    );
  }

  @Get('subjects/:subjectId')
  @ApiOperation({
    summary: 'Get subject details for student invite registration',
  })
  getSubject(@Param('subjectId') subjectId: string) {
    return this.institutionService.getPublicSubject(subjectId);
  }

  @Get('classes/login-code/:code')
  @ApiOperation({
    summary: 'Get subject details by code for student registration',
  })
  getSubjectByCode(@Param('code') code: string) {
    return this.institutionService.getPublicSubjectByCode(code);
  }

  @Get('departments/resolve-code/:code')
  @ApiOperation({
    summary: 'Resolve department access code for HOD/Teacher registration',
  })
  resolveDepartmentCode(@Param('code') code: string) {
    return this.institutionService.resolveDepartmentCode(code);
  }
}
