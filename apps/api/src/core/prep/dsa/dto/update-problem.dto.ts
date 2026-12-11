import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class UpdateProblemDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  title?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiPropertyOptional({ description: 'Move to a different level' })
  @IsUUID('loose')
  @IsOptional()
  level_id?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  short_description?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  problem_statement?: string;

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
    enum: ['beginner', 'easy', 'intermediate', 'advanced', 'challenge'],
  })
  @IsString()
  @IsOptional()
  difficulty?: string;

  @ApiPropertyOptional()
  @IsNumber()
  @IsOptional()
  points?: number;

  @ApiPropertyOptional()
  @IsNumber()
  @IsOptional()
  sort_order?: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  is_published?: boolean;
}
