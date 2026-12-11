import {
  IsString,
  IsUUID,
  IsEnum,
  IsOptional,
  IsArray,
  IsBoolean,
  IsNumber,
} from 'class-validator';

export enum PostType {
  ANNOUNCEMENT = 'ANNOUNCEMENT',
  STUDY_MATERIAL = 'STUDY_MATERIAL',
  REMINDER = 'REMINDER',
  POLL = 'POLL',
  QUESTION_OF_DAY = 'QUESTION_OF_DAY',
}

export class CreatePostDto {
  @IsUUID()
  class_id: string;

  @IsEnum(PostType)
  type: PostType;

  @IsString()
  title: string;

  @IsString()
  content: string;

  @IsBoolean()
  @IsOptional()
  allow_comments?: boolean = true;

  @IsArray()
  @IsOptional()
  poll_options?: string[]; // For POLL type

  @IsOptional()
  scheduled_at?: Date;

  @IsUUID()
  @IsOptional()
  unit_id?: string;

  @IsOptional()
  due_date?: Date;

  @IsString()
  @IsOptional()
  semester?: string;

  @IsString()
  @IsOptional()
  section?: string;
}

export class UpdatePostDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  content?: string;

  @IsBoolean()
  @IsOptional()
  allow_comments?: boolean;

  @IsBoolean()
  @IsOptional()
  is_pinned?: boolean;
}

export class CreateCommentDto {
  @IsString()
  content: string;

  @IsUUID()
  @IsOptional()
  parent_comment_id?: string;
}

export class CreateReactionDto {
  @IsString()
  reaction_type: string; // emoji
}

export class PostVoteDto {
  @IsUUID()
  poll_option_id: string;
}

export class AttachmentDto {
  @IsString()
  file_url: string;

  @IsString()
  file_name: string;

  @IsString()
  file_type: string;

  @IsOptional()
  @IsNumber()
  file_size?: number;
}
