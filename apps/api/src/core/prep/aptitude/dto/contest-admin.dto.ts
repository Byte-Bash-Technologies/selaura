import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class AptitudeContestQuestionDto {
  @ApiProperty({ description: 'Existing aptitude question UUID' })
  @IsUUID('loose')
  question_id: string;

  @ApiPropertyOptional({ default: 1, description: 'Marks for this question' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  marks?: number;

  @ApiPropertyOptional({ default: 1000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  sort_order?: number;
}

export class CreateAptitudeContestDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description:
      'Institution UUID, or omit / null for a contest visible to every institution',
  })
  @IsOptional()
  @IsUUID('loose')
  institution_id?: string | null;

  @ApiProperty({ description: 'ISO date-time when the contest opens' })
  @IsDateString()
  starts_at: string;

  @ApiProperty({ description: 'ISO date-time when the contest closes' })
  @IsDateString()
  ends_at: string;

  @ApiPropertyOptional({ default: 1800 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(60)
  duration_seconds?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  is_published?: boolean;

  @ApiProperty({ type: [AptitudeContestQuestionDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AptitudeContestQuestionDto)
  questions: AptitudeContestQuestionDto[];
}

export class UpdateAptitudeContestDto extends PartialType(
  CreateAptitudeContestDto,
) {}
