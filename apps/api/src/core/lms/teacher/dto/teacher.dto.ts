import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Payload accepted by `POST /teacher/classes`.
 *
 * A class and a subject are the same record after migration 056, so the
 * teacher supplies both the display class name and the academic subject name.
 */
export class CreateClassDto {
  @ApiProperty({
    example: 'B.Sc Computer Science — Section A',
    required: false,
  })
  @IsOptional()
  @IsString()
  className?: string;

  @ApiProperty({ example: 'Operating Systems', required: false })
  @IsOptional()
  @IsString()
  subjectName?: string;

  @ApiProperty({ example: 'CS2203', required: false })
  @IsOptional()
  @IsString()
  subjectCode?: string;

  @ApiProperty({ example: '2nd Year', required: false })
  @IsOptional()
  @IsString()
  year?: string;

  @ApiProperty({ example: 4, required: false })
  @IsOptional()
  @Transform(({ value }) =>
    value === '' || value === null ? undefined : Number(value),
  )
  @IsInt()
  @Min(1)
  @Max(12)
  semester?: number;

  @ApiProperty({ example: 'A', required: false })
  @IsOptional()
  @IsString()
  section?: string;

  @ApiProperty({ example: 'CS2203-2026', required: false })
  @IsOptional()
  @IsString()
  courseId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;
}

/** Payload accepted by `PATCH /teacher/classes/:subjectId`. */
export class UpdateClassDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  className?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  subjectName?: string;

  @ApiProperty({ example: '2nd Year', required: false })
  @IsOptional()
  @IsString()
  year?: string;

  @ApiProperty({ example: 4, required: false })
  @IsOptional()
  @Transform(({ value }) =>
    value === '' || value === null ? undefined : Number(value),
  )
  @IsInt()
  @Min(1)
  @Max(12)
  semester?: number;

  @ApiProperty({ example: 'A', required: false })
  @IsOptional()
  @IsString()
  section?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  courseId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  avatar_url?: string;
}
