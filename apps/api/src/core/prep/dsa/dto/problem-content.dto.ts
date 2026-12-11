import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

// DTO for adding an example to a problem
export class CreateProblemExampleDto {
  @ApiPropertyOptional({ example: '5' })
  @IsString()
  @IsOptional()
  input?: string;

  @ApiProperty({ example: 'Hello World' })
  @IsString()
  @IsNotEmpty()
  expected_output: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  explanation?: string;

  @ApiPropertyOptional({ default: 1000 })
  @IsNumber()
  @IsOptional()
  sort_order?: number;
}

// DTO for adding a test case
export class CreateTestCaseDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  input?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  expected_output: string;

  @ApiPropertyOptional({
    default: true,
    description: 'Hidden from students if true',
  })
  @IsBoolean()
  @IsOptional()
  is_hidden?: boolean;

  @ApiPropertyOptional({ default: 1000 })
  @IsNumber()
  @IsOptional()
  sort_order?: number;

  @ApiPropertyOptional({ default: 1 })
  @IsNumber()
  @IsOptional()
  weight?: number;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}

// DTO for setting language-specific content (starter code, solution, hints)
export class SetLanguageContentDto {
  @ApiProperty({ description: 'UUID of the language' })
  @IsUUID('loose')
  language_id: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  starter_code?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  solution_code?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  language_hint?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  editor_template?: string;

  @ApiPropertyOptional({
    description:
      'Points awarded for solving in this language. NULL = use the problem default points.',
  })
  @IsNumber()
  @IsOptional()
  points?: number;
}

// DTO for creating a problem hint
export class CreateProblemHintDto {
  @ApiProperty({ example: 'Think about the % operator' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  content: string;

  @ApiPropertyOptional({ default: 1000 })
  @IsNumber()
  @IsOptional()
  sort_order?: number;

  @ApiPropertyOptional({ default: 0 })
  @IsNumber()
  @IsOptional()
  penalty_points?: number;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}

// ─── Update DTOs (all fields optional) ─────────────────────────────────────

export class UpdateProblemExampleDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  input?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  expected_output?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  explanation?: string;

  @ApiPropertyOptional()
  @IsNumber()
  @IsOptional()
  sort_order?: number;
}

export class UpdateTestCaseDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  input?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  expected_output?: string;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  is_hidden?: boolean;

  @ApiPropertyOptional()
  @IsNumber()
  @IsOptional()
  sort_order?: number;

  @ApiPropertyOptional()
  @IsNumber()
  @IsOptional()
  weight?: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}

export class UpdateProblemHintDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  title?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  content?: string;

  @ApiPropertyOptional()
  @IsNumber()
  @IsOptional()
  sort_order?: number;

  @ApiPropertyOptional()
  @IsNumber()
  @IsOptional()
  penalty_points?: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}

// DTO for creating / updating a tag
export class CreateTagDto {
  @ApiProperty({ example: 'Math' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  slug?: string;
}

export class UpdateTagDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  slug?: string;
}
