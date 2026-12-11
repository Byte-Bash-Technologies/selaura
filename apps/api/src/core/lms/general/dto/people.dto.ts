import {
  IsString,
  IsUUID,
  IsOptional,
  IsEmail,
  IsArray,
  ArrayNotEmpty,
} from 'class-validator';

export class AddCoTeacherDto {
  @IsEmail()
  email: string;

  @IsString()
  @IsOptional()
  full_name?: string;
}

export class RemoveTeacherDto {
  @IsUUID()
  teacher_id: string;
}

export class TransferOwnershipDto {
  @IsUUID()
  new_owner_id: string;
}

export class AddStudentDto {
  @IsEmail()
  email: string;

  @IsString()
  @IsOptional()
  full_name?: string;

  @IsString()
  @IsOptional()
  roll_number?: string;
}

export class ImportStudentsDto {
  @IsString()
  csv_data: string; // CSV content as string
}

export class RemoveStudentDto {
  @IsUUID()
  student_id: string;
}

export class RemoveStudentsDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  student_ids: string[];
}

export class GrantExtensionDto {
  @IsUUID()
  student_id: string;

  @IsString()
  extension_days: number;

  @IsString()
  @IsOptional()
  reason?: string;
}
