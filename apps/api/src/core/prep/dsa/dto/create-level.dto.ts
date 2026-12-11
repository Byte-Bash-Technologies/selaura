import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';

export class CreateLevelDto {
  @ApiProperty({ example: 'Output Basics' })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({
    example: 'beginner',
    enum: ['beginner', 'easy', 'intermediate', 'advanced', 'challenge'],
  })
  @IsString()
  @IsOptional()
  difficulty?: string;

  @ApiProperty({ description: 'Parent chapter UUID' })
  @IsUUID('loose')
  chapter_id: string;

  @ApiPropertyOptional({ default: 1000 })
  @IsNumber()
  @IsOptional()
  sort_order?: number;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}
