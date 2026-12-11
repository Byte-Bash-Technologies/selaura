import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsNotEmpty, IsInt, IsArray } from 'class-validator';

export class CreateTimetableDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  classId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  class_id?: string;

  @IsString()
  @IsNotEmpty()
  title: string;

  @IsString()
  examDate: string;

  @IsString()
  prepStartDate: string;

  @ApiPropertyOptional()
  @IsOptional()
  syllabusVersionId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  syllabus_version_id?: string | null;
}

export interface SyllabusUnitInput {
  id?: string;
  name?: string;
  topics?: Array<{ id?: string; name?: string; title?: string }>;
  learning_content?: any;
  learningContent?: any;
  quick_revision_data?: any;
  quickRevisionData?: any;
  quiz_data?: any;
  quizData?: any;
}

export class GenerateTasksDto {
  @IsArray()
  syllabusUnits: SyllabusUnitInput[];

  @IsString()
  examDate: string;

  @IsString()
  prepStartDate: string;
}

export class UpdateTaskDto {
  [key: string]: any;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  scheduledDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  scheduled_date?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  estimatedMinutes?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  estimated_minutes?: number;

  @ApiPropertyOptional()
  @IsOptional()
  sequenceOrder?: number;

  @ApiPropertyOptional()
  @IsOptional()
  nodeType?: string;

  @ApiPropertyOptional()
  @IsOptional()
  importance?: string;

  @ApiPropertyOptional()
  @IsOptional()
  marksWeightage?: number;
}

export class TaskCompleteDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  quiz_score?: number;

  @ApiPropertyOptional()
  @IsOptional()
  quizScore?: number;

  @ApiPropertyOptional()
  @IsOptional()
  quiz_total?: number;

  @ApiPropertyOptional()
  @IsOptional()
  quizTotal?: number;

  @ApiPropertyOptional()
  @IsOptional()
  xp_earned?: number;

  @ApiPropertyOptional()
  @IsOptional()
  xpEarned?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  timetableId?: string;
}

export class PreferenceDto {
  @IsString()
  @IsNotEmpty()
  path: string;
}

export class BookmarkDto {
  @IsString()
  @IsNotEmpty()
  topicId: string;
}

export class RescheduleDto {
  @IsString()
  @IsNotEmpty()
  newDate: string;
}
