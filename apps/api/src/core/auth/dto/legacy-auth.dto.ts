import {
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Edumind `POST /auth/join-department` body (kept snake_case for compat). */
export class JoinDepartmentDto {
  @ApiProperty({ description: 'Department/teacher access code' })
  @IsString()
  access_code: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  accessCode?: string;
}

/** Edumind `POST /auth/reset-password-request` body. Always answered generically. */
export class ResetPasswordRequestDto {
  @ApiProperty({ example: 'jane@college.edu' })
  @IsEmail()
  email: string;
}

/**
 * Edumind `PATCH /auth/users/:userId` body. Snake_case names are canonical
 * (legacy clients); camelCase aliases are accepted for Selaura clients.
 * Fields without a Selaura column (address, bio, date_of_birth, gender/sex,
 * semester, year, year_section, birthday) are accepted and ignored.
 */
export class UpdateUserProfileLegacyDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  full_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  fullName?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 15 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(15)
  avatar_no?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(15)
  avatarNo?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  password?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone_number?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  phoneNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  date_of_birth?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  dateOfBirth?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  birthday?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  gender?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  sex?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  bio?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  register_number?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  registerNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  roll_number?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  rollNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  year_section?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  yearSection?: string;

  @ApiPropertyOptional()
  @IsOptional()
  semester?: unknown;

  @ApiPropertyOptional()
  @IsOptional()
  year?: unknown;

  @ApiPropertyOptional({ enum: ['super_admin', 'institution', 'admin', 'teacher', 'student'] })
  @IsOptional()
  @IsIn(['super_admin', 'institution', 'admin', 'teacher', 'student'])
  legacy_role?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['super_admin', 'institution', 'admin', 'teacher', 'student'])
  role?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  department_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  departmentId?: string;
}
