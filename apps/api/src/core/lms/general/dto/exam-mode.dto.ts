import {
  IsString,
  IsUUID,
  IsOptional,
  IsBoolean,
  IsEnum,
  IsDateString,
  IsArray,
  ValidateNested,
  IsNumber,
} from 'class-validator';
import { Type } from 'class-transformer';

export enum ExamTopicSource {
  NOTE = 'NOTE',
  ASSIGNMENT = 'ASSIGNMENT',
  ASSESSMENT = 'ASSESSMENT',
  QUESTION = 'QUESTION',
  MANUAL = 'MANUAL',
  RESOURCE = 'RESOURCE',
}

export enum TopicWeightage {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  VERY_HIGH = 'VERY_HIGH',
}

export class CreateExamSpaceDto {
  @IsUUID()
  class_id: string;

  @IsString()
  title: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsDateString()
  exam_date: string;
}

export class UpdateExamSpaceDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsDateString()
  @IsOptional()
  exam_date?: string;

  @IsBoolean()
  @IsOptional()
  is_archived?: boolean;
}

export class ExamTopicAttachmentDto {
  @IsString()
  file_url: string;

  @IsString()
  file_name: string;

  @IsString()
  @IsOptional()
  file_type?: string;

  @IsNumber()
  @IsOptional()
  file_size?: number;
}

export class CreateExamTopicDto {
  @IsUUID()
  @IsOptional()
  exam_space_id?: string;

  @IsString()
  title: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(ExamTopicSource)
  source_type: ExamTopicSource;

  @IsUUID()
  @IsOptional()
  source_id?: string;

  @IsBoolean()
  @IsOptional()
  is_manual?: boolean = false;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExamTopicAttachmentDto)
  @IsOptional()
  attachments?: ExamTopicAttachmentDto[];
}

export class UpdateExamTopicDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(TopicWeightage)
  @IsOptional()
  importance?: TopicWeightage;
}

export class CreateExamResourceDto {
  @IsUUID()
  exam_space_id: string;

  @IsString()
  title: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  file_url?: string;

  @IsString()
  @IsOptional()
  type?: string;

  @IsArray()
  @IsOptional()
  attachments?: any[];
}

export class CreateStudentProgressDto {
  @IsUUID()
  exam_topic_id: string;

  @IsBoolean()
  completed: boolean;
}
