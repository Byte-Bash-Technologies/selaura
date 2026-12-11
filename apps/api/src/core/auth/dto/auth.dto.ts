import {
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsPhoneNumber,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const MODULE_KEYS = [
  'lms',
  'prep',
  'ops_events',
  'ops_exam_duty',
  'ops_payroll',
  'ops_copilot',
] as const;

export class LoginDto {
  @ApiProperty({ example: 'principal@college.edu' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'SecurePassword123' })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiPropertyOptional({ enum: ['selaura-student', 'selaura-staff', 'selaura-console'] })
  @IsOptional()
  @IsIn(['selaura-student', 'selaura-staff', 'selaura-console'])
  app?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  deviceId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  deviceName?: string;
}

export class RefreshTokenDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  refreshToken?: string;

  /** Legacy Edumind/mobile alias (`refresh_token`). */
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  refresh_token?: string;
}

export class RegisterDto {
  @ApiProperty({ example: 'jane@college.edu' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'SecurePassword123' })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiPropertyOptional({ example: 'Jane Smith' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  fullName?: string;

  @ApiPropertyOptional({ example: '+919876543210' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phoneNumber?: string;
}

export class RegisterOrganizationDto {
  @ApiProperty({ example: 'Stella Mary College of Engineering' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  organizationName: string;

  @ApiPropertyOptional({ example: 'smce' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  slug?: string;

  @ApiProperty({ example: 'John' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  firstName: string;

  @ApiProperty({ example: 'Doe' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  lastName: string;

  @ApiProperty({ example: 'principal@college.edu' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'SecurePassword123' })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiPropertyOptional({ example: '+919876543210' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: 'Asia/Kolkata' })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiPropertyOptional({
    description:
      'SaaS modules to adopt at provisioning time. Defaults to lms + prep.',
    example: ['lms', 'prep'],
  })
  @IsOptional()
  @IsArray()
  @IsIn(MODULE_KEYS, { each: true })
  modules?: string[];

  @ApiPropertyOptional({
    description: 'Plan code from core.saas_plans (default: selaura_core)',
    example: 'selaura_core',
  })
  @IsOptional()
  @IsString()
  planCode?: string;

  @ApiPropertyOptional({
    description: 'Branding / address / documentPrefix settings JSON',
  })
  @IsOptional()
  @IsObject()
  settings?: Record<string, any>;

  @ApiPropertyOptional({ enum: ['selaura-student', 'selaura-staff', 'selaura-console'] })
  @IsOptional()
  @IsIn(['selaura-student', 'selaura-staff', 'selaura-console'])
  app?: string;
}

export class JoinOrganizationDto {
  @ApiProperty({ example: 'A1B2C3D4' })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({ example: 'Jane' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  firstName: string;

  @ApiProperty({ example: 'Smith' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  lastName: string;

  @ApiProperty({ example: 'dean@college.edu' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({
    description:
      'Required only when joining without an authenticated session (new account).',
    example: 'SecurePassword123',
  })
  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @ApiPropertyOptional({ example: '+919876543210' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: 'DEAN001' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  barcodeValue?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  designationId?: string;

  @ApiPropertyOptional({ example: 'FACULTY' })
  @IsOptional()
  @IsString()
  designationCode?: string;

  @ApiPropertyOptional({ enum: ['TEACHING_STAFF', 'NON_TEACHING_STAFF', 'STUDENT'] })
  @IsOptional()
  @IsIn(['TEACHING_STAFF', 'NON_TEACHING_STAFF', 'STUDENT'])
  category?: string;

  @ApiPropertyOptional({ description: 'Students only (1-10)' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  yearOfStudy?: number;

  @ApiPropertyOptional({ enum: ['selaura-student', 'selaura-staff', 'selaura-console'] })
  @IsOptional()
  @IsIn(['selaura-student', 'selaura-staff', 'selaura-console'])
  app?: string;
}

export class SwitchInstitutionDto {
  @ApiProperty()
  @IsUUID()
  institutionId: string;
}

export class UpdateProfileDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phoneNumber?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 15 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(15)
  avatarNo?: number;
}
