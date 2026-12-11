import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class CodingContestProblemDto {
  @ApiProperty({ description: 'Existing DSA problem UUID' })
  @IsUUID('loose')
  problem_id: string;

  @ApiPropertyOptional({
    default: 10,
    description: 'Points awarded for solving this problem in the contest',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  points?: number;

  @ApiPropertyOptional({ default: 1000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sort_order?: number;
}

export class CreateCodingContestDto {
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

  @ApiPropertyOptional({ default: 7200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(60)
  duration_seconds?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  is_published?: boolean;

  @ApiProperty({ type: [CodingContestProblemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CodingContestProblemDto)
  problems: CodingContestProblemDto[];
}

export class UpdateCodingContestDto extends PartialType(
  CreateCodingContestDto,
) {}
