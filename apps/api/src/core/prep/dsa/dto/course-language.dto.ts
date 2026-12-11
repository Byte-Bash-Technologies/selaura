import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateLanguageDto {
  @ApiProperty({ example: 'Python' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ example: 'python' })
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiPropertyOptional({ example: '3.12' })
  @IsString()
  @IsOptional()
  version?: string;

  @ApiPropertyOptional({
    example: 'python',
    description: 'Piston/Docker language id',
  })
  @IsString()
  @IsOptional()
  execution_language?: string;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}

export class UpdateLanguageDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  version?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  execution_language?: string;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}

export class CreateCourseDto {
  @ApiProperty({ example: 'Python DSA' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({ example: 'python-dsa' })
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;

  @ApiPropertyOptional({
    description: 'Language UUIDs to associate with this course',
    type: [String],
  })
  @IsUUID('loose', { each: true })
  @IsOptional()
  language_ids?: string[];
}

export class UpdateCourseDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  title?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;

  @ApiPropertyOptional({
    description:
      'Language UUIDs to associate with this course (replaces existing)',
    type: [String],
  })
  @IsUUID('loose', { each: true })
  @IsOptional()
  language_ids?: string[];
}
