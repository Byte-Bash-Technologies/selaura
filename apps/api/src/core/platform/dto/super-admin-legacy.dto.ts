import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  IsDateString,
  Matches,
} from 'class-validator';

export class UpdateInstitutionStatusDto {
  @ApiProperty({ enum: ['pending', 'verified', 'rejected'] })
  @IsIn(['pending', 'verified', 'rejected'])
  status: 'pending' | 'verified' | 'rejected';
}

export class UpdateInstitutionSubscriptionDto {
  @ApiPropertyOptional({
    enum: ['active', 'inactive', 'trial'],
    description: 'Set to active/inactive/trial',
  })
  @IsIn(['active', 'inactive', 'trial'])
  @IsOptional()
  subscription_status?: 'active' | 'inactive' | 'trial';

  @ApiPropertyOptional({
    description: 'ISO date when the subscription expires (e.g. 2027-01-31)',
  })
  @IsDateString()
  @IsOptional()
  subscription_end_date?: string;
}

export class CreateInstitutionDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ default: 'pending' })
  @IsIn(['pending', 'verified', 'rejected'])
  @IsOptional()
  status?: 'pending' | 'verified' | 'rejected';

  @ApiPropertyOptional({ default: 'inactive' })
  @IsString()
  @IsOptional()
  subscription_status?: string;
}

export class UpdateUserDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  full_name?: string;

  @ApiPropertyOptional({
    enum: ['super_admin', 'institution', 'admin', 'teacher', 'student'],
  })
  @IsIn(['super_admin', 'institution', 'admin', 'teacher', 'student'])
  @IsOptional()
  role?: string;

  @ApiPropertyOptional()
  @IsUUID('loose')
  @IsOptional()
  institution_id?: string;

  @ApiPropertyOptional()
  @IsUUID('loose')
  @IsOptional()
  department_id?: string | null;

  @ApiPropertyOptional({ description: 'Set a new password for the user' })
  @IsString()
  @IsOptional()
  @Matches(/^.{8,}$/, { message: 'Password must be at least 8 characters' })
  password?: string;

  @ApiPropertyOptional()
  @IsEmail()
  @IsOptional()
  email?: string;
}

export class QueryUsersDto {
  @ApiPropertyOptional({ description: 'Filter by role' })
  @IsOptional()
  @IsString()
  role?: string;

  @ApiPropertyOptional({ description: 'Filter by institution' })
  @IsOptional()
  @IsUUID('loose')
  institutionId?: string;

  @ApiPropertyOptional({ description: 'Search by name or email' })
  @IsOptional()
  @IsString()
  search?: string;
}

export class CreateDepartmentDto {
  @ApiProperty()
  @IsUUID('loose')
  institution_id: string;

  @ApiProperty()
  @IsString()
  name: string;
}

export class UpdateDepartmentDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional()
  @IsUUID('loose')
  @IsOptional()
  hod_id?: string | null;
}

export class CreateSubjectDto {
  @ApiProperty()
  @IsUUID('loose')
  institution_id: string;

  @ApiProperty()
  @IsUUID('loose')
  department_id: string;

  @ApiProperty()
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  code?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  year?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  class_name?: string;

  @ApiPropertyOptional({ description: 'Numeric semester (1-8)' })
  @IsOptional()
  semester?: number;
}

export class UpdateSubjectDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  code?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  year?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  class_name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  semester?: number;

  @ApiPropertyOptional()
  @IsUUID('loose')
  @IsOptional()
  department_id?: string;
}
