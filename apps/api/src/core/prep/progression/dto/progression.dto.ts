import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class StudyActionDto {
  @ApiProperty({ description: 'Assessment (module) id the student studied' })
  @IsUUID()
  assessment_id: string;

  @ApiPropertyOptional({
    description:
      'Student timezone offset in minutes ahead of UTC (0 = UTC). ' +
      'Used to compute the student-local day for streak / daily-challenge ' +
      'boundaries instead of the server timezone.',
    default: 0,
    minimum: -840,
    maximum: 840,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(-840)
  @Max(840)
  timezone_offset?: number;
}

export enum LeaderboardScope {
  INSTITUTION = 'institution',
  DEPARTMENT = 'department',
  CLASS = 'class',
}

export enum LeaderboardPeriod {
  WEEKLY = 'weekly',
  MONTHLY = 'monthly',
  ALL = 'all',
}

export class LeaderboardQueryDto {
  @ApiPropertyOptional({
    enum: LeaderboardScope,
    default: LeaderboardScope.INSTITUTION,
  })
  @IsOptional()
  @IsEnum(LeaderboardScope)
  scope?: LeaderboardScope;

  @ApiPropertyOptional({
    description:
      'department id (scope=department) or subject/class id (scope=class)',
  })
  @IsOptional()
  @IsUUID()
  scopeId?: string;

  @ApiPropertyOptional({
    enum: LeaderboardPeriod,
    default: LeaderboardPeriod.ALL,
  })
  @IsOptional()
  @IsEnum(LeaderboardPeriod)
  period?: LeaderboardPeriod;

  @ApiPropertyOptional({ default: 50, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}

export class CreateDailyChallengeDto {
  @ApiProperty()
  @IsString()
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ default: 80 })
  @IsOptional()
  @IsInt()
  @Min(0)
  xp_reward?: number;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @IsInt()
  @Min(0)
  coins_reward?: number;
}
