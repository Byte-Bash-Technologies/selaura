import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateExamDto {
  @ApiProperty()
  @IsUUID()
  subjectId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({ description: 'Array of question objects' })
  @IsArray()
  questions: any[];

  @ApiProperty({ minimum: 10 })
  @IsInt()
  @Min(10)
  durationMinutes: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  scheduledAt?: string;
}

export class UpdateExamStatusDto {
  @ApiProperty({ enum: ['scheduled', 'live', 'closed'] })
  @IsEnum(['scheduled', 'live', 'closed'])
  status: 'scheduled' | 'live' | 'closed';
}

export class LogIntegrityEventDto {
  @ApiProperty({ enum: ['blur', 'focus', 'visibility_hidden'] })
  @IsEnum(['blur', 'focus', 'visibility_hidden'])
  event: 'blur' | 'focus' | 'visibility_hidden';
}

export class SubmitExamDto {
  @ApiProperty()
  @IsArray()
  answers: any[];

  @ApiProperty({ required: false })
  @IsOptional()
  autoSubmitted?: boolean;
}
