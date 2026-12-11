import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateProblemDto {
  @ApiProperty({ example: 'Hello World' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({ example: 'hello-world' })
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiProperty({ description: 'Parent level UUID' })
  @IsUUID('loose')
  level_id: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  short_description?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  problem_statement: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  input_format?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  output_format?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  constraints?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  explanation?: string;

  @ApiPropertyOptional({
    example: 'easy',
    enum: ['beginner', 'easy', 'intermediate', 'advanced', 'challenge'],
  })
  @IsString()
  @IsOptional()
  difficulty?: string;

  @ApiPropertyOptional({ default: 10 })
  @IsNumber()
  @IsOptional()
  points?: number;

  @ApiPropertyOptional({ default: 1000 })
  @IsNumber()
  @IsOptional()
  sort_order?: number;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  is_published?: boolean;
}
