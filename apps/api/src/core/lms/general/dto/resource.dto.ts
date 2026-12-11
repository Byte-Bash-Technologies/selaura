import {
  IsString,
  IsUUID,
  IsOptional,
  IsBoolean,
  IsNumber,
} from 'class-validator';

export class CreateResourceDto {
  @IsUUID()
  class_id: string;

  @IsString()
  title: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  file_url: string;

  @IsString()
  file_name: string;

  @IsString()
  @IsOptional()
  storage_path?: string;

  @IsString()
  @IsOptional()
  mime_type?: string;

  @IsNumber()
  @IsOptional()
  file_size?: number;

  @IsString()
  @IsOptional()
  type?: string; // syllabus, timetable, zoom_link, lab_manual, faq, semester_calendar, etc

  @IsBoolean()
  @IsOptional()
  is_pinned?: boolean = false;
}

export class UpdateResourceDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsBoolean()
  @IsOptional()
  is_pinned?: boolean;
}

export class SearchResourceDto {
  @IsString()
  query: string;

  @IsString()
  @IsOptional()
  type?: string;
}
