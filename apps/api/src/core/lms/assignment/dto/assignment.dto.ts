import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  IsNumber,
  IsArray,
  IsIn,
  IsBoolean,
  Min,
  Max,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { MaxWords } from './max-words.validator';

const ASSIGNMENT_STATUSES = [
  'draft',
  'approved',
  'scheduled',
  'active',
  'submission_closed',
  'archived',
] as const;
const ASSIGNMENT_TYPES = [
  'theory',
  'case_study',
  'research',
  'file_upload',
  'project',
] as const;
const DIFFICULTIES = ['easy', 'medium', 'hard', 'mixed'] as const;
const SUBMISSION_STATUSES = ['graded', 'returned_for_resubmission'] as const;

export class CreateAssignmentDto {
  @ApiProperty()
  @IsUUID()
  subjectId!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  unitId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  topicId?: string;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  unitIds?: string[];

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  topicIds?: string[];

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxWords(10, { message: 'title must not exceed 10 words' })
  title!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxWords(1000, { message: 'description must not exceed 1000 words' })
  description?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  instructions?: string;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  learningOutcomes?: string[];

  @ApiProperty({ type: [Object], required: false })
  @IsOptional()
  @IsArray()
  questions?: any[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  lateSubmissionDeadline?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  schedulePublishDate?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(1, { message: 'totalMarks must be at least 1' })
  @Max(1000, { message: 'totalMarks must not exceed 1000' })
  totalMarks?: number;

  @ApiProperty({ example: 'medium', required: false })
  @IsOptional()
  @IsIn(DIFFICULTIES)
  difficulty?: string;

  @ApiProperty({ example: 'theory', required: false })
  @IsOptional()
  @IsIn(ASSIGNMENT_TYPES)
  assignmentType?: string;

  @ApiProperty({ example: 'draft', required: false })
  @IsOptional()
  @IsIn(ASSIGNMENT_STATUSES)
  status?: string;

  @ApiProperty({ example: 3, required: false })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(3)
  maxAttempts?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  section?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  originalAssignmentId?: string;
}

export class GenerateAssignmentDto {
  @ApiProperty()
  @IsUUID()
  subjectId!: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  unitIds!: string[];

  @ApiProperty({ type: [String] })
  @IsArray()
  topicIds!: string[];

  @ApiProperty({ example: 'theory' })
  @IsString()
  @IsNotEmpty()
  @IsIn(ASSIGNMENT_TYPES)
  assignmentType!: string;

  @ApiProperty({ example: 'medium' })
  @IsString()
  @IsNotEmpty()
  @IsIn(DIFFICULTIES)
  difficulty!: string;

  @ApiProperty({ example: 5 })
  @IsNumber()
  @Min(1)
  @Max(20)
  count!: number;
}

export class UpdateAssignmentDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  unitId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  topicId?: string;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  unitIds?: string[];

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  topicIds?: string[];

  @ApiProperty({ example: 3, required: false })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(3)
  maxAttempts?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  section?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxWords(10, { message: 'title must not exceed 10 words' })
  title?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxWords(1000, { message: 'description must not exceed 1000 words' })
  description?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  instructions?: string;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  learningOutcomes?: string[];

  @ApiProperty({ type: [Object], required: false })
  @IsOptional()
  @IsArray()
  questions?: any[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  lateSubmissionDeadline?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  schedulePublishDate?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(1, { message: 'totalMarks must be at least 1' })
  @Max(1000, { message: 'totalMarks must not exceed 1000' })
  totalMarks?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsIn(DIFFICULTIES)
  difficulty?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsIn(ASSIGNMENT_STATUSES)
  status?: string;
}

export class GradeSubmissionDto {
  @ApiProperty({ example: 95 })
  @IsNumber()
  @Min(0, { message: 'score must be non-negative' })
  score!: number;

  @ApiProperty({ example: 'A+', required: false })
  @IsOptional()
  @IsString()
  grade?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  comment?: string;

  @ApiProperty({ example: 'graded' })
  @IsString()
  @IsOptional()
  @IsIn(SUBMISSION_STATUSES)
  status?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsArray()
  aiEvaluation?: any;
}

export class CreateAssignmentAttachmentDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  file_url!: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  storage_path?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  file_name!: string;

  @ApiProperty({ example: 'application/pdf' })
  @IsString()
  @IsNotEmpty()
  file_type!: string;

  @ApiProperty({ example: 1048576 })
  @IsNumber()
  @Min(1)
  @Max(52428800, { message: 'file_size must not exceed 50MB' })
  file_size!: number;

  @ApiProperty({ required: false, description: 'Notify students about the new reference material (default true)' })
  @IsOptional()
  @IsBoolean()
  notify?: boolean;
}

export class SubmitAssignmentDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  fileUrl?: string;

  @ApiProperty({ type: [Object], required: false })
  @IsOptional()
  @IsArray()
  files?: Array<{
    name: string;
    size: number;
    type: string;
    url: string;
    storage_path?: string;
    storagePath?: string;
  }>;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  textContent?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  attemptNumber?: number;
}
