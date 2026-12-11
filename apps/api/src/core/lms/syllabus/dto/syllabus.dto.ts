import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UploadSyllabusDto {
  @ApiProperty()
  @IsUUID()
  subjectId: string;

  @ApiProperty({ description: 'Raw text content of the syllabus' })
  @IsString()
  @IsNotEmpty()
  rawContent: string;

  @ApiProperty({
    required: false,
    description: 'URL of uploaded file in Supabase Storage',
  })
  @IsOptional()
  @IsString()
  fileUrl?: string;
}

export class MarkTopicCoveredDto {
  @ApiProperty()
  @IsString()
  unitId: string;

  @ApiProperty()
  @IsString()
  topicId: string;
}
