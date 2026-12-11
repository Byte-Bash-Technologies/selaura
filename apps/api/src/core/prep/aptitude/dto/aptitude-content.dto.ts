import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateAptitudeUnitDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(120) title: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) slug?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) description?: string;
  @ApiPropertyOptional({ default: 'Arithmetic' }) @IsOptional() @IsString() category?: string;
  @ApiPropertyOptional({ enum: ['beginner', 'intermediate', 'advanced'] }) @IsOptional() @IsString() difficulty?: string;
  @ApiPropertyOptional({ default: 20 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) estimated_minutes?: number;
  @ApiPropertyOptional({ default: '🧠' }) @IsOptional() @IsString() emoji?: string;
  @ApiPropertyOptional({ default: '#1E8C81' }) @IsOptional() @IsString() accent_color?: string;
  @ApiPropertyOptional({ default: 1000 }) @IsOptional() @Type(() => Number) @IsNumber() sort_order?: number;
  @ApiPropertyOptional({ default: true }) @IsOptional() @IsBoolean() is_active?: boolean;
}

export class UpdateAptitudeUnitDto extends PartialType(CreateAptitudeUnitDto) {}

export class CreateAptitudeNodeDto {
  @ApiProperty() @IsUUID('loose') unit_id: string;
  @ApiProperty() @Type(() => Number) @IsInt() @Min(1) @Max(20) node_number: number;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(160) title: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(800) concept?: string;
  @ApiPropertyOptional({ default: 1000 }) @IsOptional() @Type(() => Number) @IsNumber() sort_order?: number;
  @ApiPropertyOptional({ default: true }) @IsOptional() @IsBoolean() is_active?: boolean;
}

export class UpdateAptitudeNodeDto extends PartialType(CreateAptitudeNodeDto) {}

export class CreateAptitudeCardDto {
  @ApiProperty() @IsUUID('loose') node_id: string;
  @ApiPropertyOptional({ enum: ['concept', 'formula', 'example', 'visual', 'summary'] }) @IsOptional() @IsString() card_type?: string;
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(160) title: string;
  @ApiPropertyOptional() @IsOptional() @IsString() body?: string;
  @ApiPropertyOptional({ enum: ['none', 'coin', 'dice', 'playing_cards', 'spinner', 'bar', 'pie'] }) @IsOptional() @IsString() visual_type?: string;
  @ApiPropertyOptional() @IsOptional() visual_config?: Record<string, unknown>;
  @ApiPropertyOptional({ default: 1000 }) @IsOptional() @Type(() => Number) @IsNumber() sort_order?: number;
}

export class UpdateAptitudeCardDto extends PartialType(CreateAptitudeCardDto) {}

export class CreateAptitudeQuestionDto {
  @ApiProperty() @IsUUID('loose') node_id: string;
  @ApiProperty({ enum: ['multiple_choice', 'fill_in_the_blank', 'true_false'] }) @IsString() question_type: string;
  @ApiProperty() @IsString() @IsNotEmpty() question_text: string;
  @ApiPropertyOptional() @IsOptional() options?: any;
  @ApiProperty() @IsString() @IsNotEmpty() correct_answer: string;
  @ApiPropertyOptional() @IsOptional() accepted_answers?: any;
  @ApiPropertyOptional() @IsOptional() @IsString() hint?: string;
  @ApiPropertyOptional({ enum: ['none', 'coin', 'dice', 'playing_cards', 'spinner', 'bar', 'pie'] }) @IsOptional() @IsString() visual_type?: string;
  @ApiPropertyOptional() @IsOptional() visual_config?: Record<string, unknown>;
  @ApiPropertyOptional({ default: 1000 }) @IsOptional() @Type(() => Number) @IsNumber() sort_order?: number;
  @ApiPropertyOptional({ default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(5) difficulty_level?: number;
  @ApiPropertyOptional({ default: true }) @IsOptional() @IsBoolean() is_active?: boolean;
}

export class UpdateAptitudeQuestionDto extends PartialType(CreateAptitudeQuestionDto) {}
