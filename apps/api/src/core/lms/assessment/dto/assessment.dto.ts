import {
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

// ─── Existing DTOs (kept for compatibility) ───────────────────────────────────

export class GenerateAssessmentDto {
  @ApiProperty()
  @IsUUID()
  subjectId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  subjectName: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  unitId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  topicName: string;

  @ApiProperty({ default: 7, minimum: 3, maximum: 20 })
  @IsOptional()
  @IsInt()
  @Min(3)
  @Max(20)
  count?: number;
}

export class FlashcardDto {
  @ApiProperty()
  @IsString()
  id: string;

  @ApiProperty()
  @IsString()
  question: string;

  @ApiProperty()
  @IsString()
  answer: string;
}

export class UpdateFlashcardsDto {
  @ApiProperty({ type: [FlashcardDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FlashcardDto)
  flashcards: FlashcardDto[];
}

export class PublishAssessmentDto {
  @ApiProperty({ example: 'A1' })
  @IsString()
  section: string;
}

export class AnswerDto {
  @ApiProperty()
  @IsString()
  flashcard_id: string;

  @ApiProperty()
  @IsString()
  student_answer: string;
}

export class SubmitResponseDto {
  @ApiProperty({ type: [AnswerDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AnswerDto)
  answers: AnswerDto[];

  @ApiProperty({
    required: false,
    description:
      'Student timezone offset in minutes ahead of UTC. Used to compute the ' +
      'student-local day for streak / daily-challenge boundaries.',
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

// ─── New Enhanced Assessment DTOs ─────────────────────────────────────────────

export class CreateTopicAssessmentDto {
  @ApiProperty()
  @IsUUID()
  subjectId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  subjectName: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  unitId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  unitName: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  topicName: string;

  @ApiProperty({ default: 10, minimum: 5, maximum: 20 })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(20)
  count?: number;

  @ApiProperty({ enum: ['easy', 'medium', 'hard', 'mixed'], default: 'mixed' })
  @IsOptional()
  @IsEnum(['easy', 'medium', 'hard', 'mixed'])
  difficulty?: 'easy' | 'medium' | 'hard' | 'mixed';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  assessmentName?: string;

  @ApiProperty({ required: false, default: 30 })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(180)
  durationMinutes?: number;
}

export class UpdateAssessmentDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  topicName?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(180)
  durationMinutes?: number;

  @ApiProperty({
    required: false,
    enum: ['draft', 'published', 'scheduled', 'closed'],
  })
  @IsOptional()
  @IsEnum(['draft', 'published', 'scheduled', 'closed'])
  status?: 'draft' | 'published' | 'scheduled' | 'closed';
}

export class EditQuestionDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  question: string;

  @ApiProperty()
  @IsArray()
  @IsString({ each: true })
  options: string[];

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  answer: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  explanation?: string;
}

export class ScheduleAssessmentDto {
  @ApiProperty({
    required: false,
    description: 'ISO date string for scheduling. Null means publish now.',
  })
  @IsOptional()
  @IsString()
  scheduledAt?: string;

  @ApiProperty({ example: 'A1', required: false })
  @IsOptional()
  @IsString()
  section?: string;
}

export class AskDoubtDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  question: string;
}

export class GetTopicOverviewDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  topicName?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  subjectName?: string;
}
