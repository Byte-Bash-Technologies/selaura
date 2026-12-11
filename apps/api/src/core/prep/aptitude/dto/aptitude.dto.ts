import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

// ─── Request DTOs ────────────────────────────────────────────────────────────

export class SubmitAnswerDto {
  @ApiProperty({ description: 'UUID of the question being answered' })
  @IsUUID('loose')
  question_id: string;

  @ApiProperty({ description: "The student's submitted answer" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  answer: string;
}

export class CompleteNodeDto {
  @ApiPropertyOptional({
    description:
      'Client timezone offset in minutes from UTC (e.g. 330 for IST). Used to compute the daily streak.',
    default: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(-840)
  @Max(840)
  tz_offset_minutes?: number;
}

// ─── Response DTOs (documentation only) ─────────────────────────────────────

export class AptitudeUnitSummaryDto {
  @ApiProperty() id: string;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty() description: string;
  @ApiProperty() category: string;
  @ApiProperty() difficulty: string;
  @ApiProperty() estimated_minutes: number;
  @ApiProperty() emoji: string;
  @ApiProperty() accent_color: string;
  @ApiProperty() total_nodes: number;
  @ApiPropertyOptional() nodes_completed?: number;
  @ApiPropertyOptional() progress_pct?: number;
  @ApiPropertyOptional() xp_earned?: number;
  @ApiPropertyOptional() is_completed?: boolean;
}

export class AptitudeStatsDto {
  @ApiProperty() total_xp: number;
  @ApiProperty() nodes_completed: number;
  @ApiProperty() current_streak: number;
  @ApiProperty() longest_streak: number;
}

export class AptitudeNodeSummaryDto {
  @ApiProperty() id: string;
  @ApiProperty() unit_id: string;
  @ApiProperty() node_number: number;
  @ApiProperty() title: string;
  @ApiProperty() concept: string;
  @ApiProperty() total_cards: number;
  @ApiProperty() total_questions: number;
  @ApiProperty() state: 'locked' | 'available' | 'in_progress' | 'completed';
  @ApiPropertyOptional() xp_earned?: number;
  @ApiPropertyOptional() is_perfect?: boolean;
  @ApiPropertyOptional() completed_at?: string | null;
}

export class AptitudeQuestionStudentDto {
  @ApiProperty() id: string;
  @ApiProperty() question_type: string;
  @ApiProperty() question_text: string;
  @ApiPropertyOptional() options?: string[] | null;
  @ApiPropertyOptional() hint?: string | null;
  @ApiProperty() visual_type: string;
  @ApiProperty() visual_config: Record<string, unknown>;
  @ApiProperty() sort_order: number;
  @ApiProperty() difficulty_level: number;
  @ApiPropertyOptional() my_progress?: {
    attempts: number;
    is_correct: boolean;
    ever_failed: boolean;
    answer_given: string | null;
    xp_earned: number;
  };
  @ApiPropertyOptional({
    description: 'Present only when the answer may be revealed.',
  })
  correct_answer?: string | null;
}

export class SubmitAnswerResponseDto {
  @ApiProperty() is_correct: boolean;
  @ApiPropertyOptional() correct_answer: string | null;
  @ApiPropertyOptional() hint: string | null;
  @ApiProperty() xp_earned: number;
  @ApiProperty() attempts: number;
  @ApiProperty() can_retry: boolean;
  @ApiProperty() ever_failed: boolean;
}

export class CompleteNodeResponseDto {
  @ApiProperty() success: boolean;
  @ApiProperty() already_completed: boolean;
  @ApiProperty() xp_earned: number;
  @ApiProperty() base_xp: number;
  @ApiProperty() bonus_xp: number;
  @ApiProperty() streak_multiplier: number;
  @ApiProperty() is_perfect: boolean;
  @ApiProperty() streak_days: number;
  @ApiProperty() total_xp: number;
  @ApiPropertyOptional() next_node_id?: string | null;
  @ApiPropertyOptional() unit_progress?: Record<string, unknown>;
}

export class AptitudeLeaderboardEntryDto {
  @ApiProperty() rank: number;
  @ApiProperty() user_id: string;
  @ApiProperty() display_name: string;
  @ApiProperty() avatar_no: number;
  @ApiProperty() total_xp: number;
  @ApiProperty() nodes_completed: number;
  @ApiProperty() is_me: boolean;
}

export class StartPracticeDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID('loose') unit_id?: string;
  @ApiPropertyOptional({ enum: ['topic', 'difficulty', 'random', 'mistakes', 'untimed', 'timed', 'adaptive'] })
  @IsOptional() @IsString() mode?: 'topic' | 'difficulty' | 'random' | 'mistakes' | 'untimed' | 'timed' | 'adaptive';
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(5) difficulty_level?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) question_count?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(10) time_limit_seconds?: number;
}

export class PracticeAnswerDto {
  @ApiProperty() @IsUUID('loose') question_id: string;
  @ApiProperty() @IsString() @MaxLength(500) answer: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) time_taken_ms?: number;
}

export class SubmitPracticeDto {
  @ApiProperty({ type: [PracticeAnswerDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PracticeAnswerDto)
  answers: PracticeAnswerDto[];
}

export class SubmitTimedAttemptDto {
  @ApiProperty({ type: [PracticeAnswerDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PracticeAnswerDto)
  answers: PracticeAnswerDto[];
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) time_taken_seconds?: number;
}

export class StartSpeedDto {
  @ApiProperty({ enum: ['60_second_sprint', '3_minute_blitz', '5_question_round', 'survival', 'perfect_run'] })
  @IsString() mode: '60_second_sprint' | '3_minute_blitz' | '5_question_round' | 'survival' | 'perfect_run';
  @ApiPropertyOptional() @IsOptional() @IsUUID('loose') unit_id?: string;
}
