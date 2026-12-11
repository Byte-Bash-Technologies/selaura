import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class FeedbackQuestionDto {
  @IsString()
  @Matches(/^[a-z0-9_:-]+$/)
  @MaxLength(80)
  id!: string;

  @IsString()
  @MaxLength(100)
  section!: string;

  @IsString()
  @MaxLength(500)
  prompt!: string;

  @IsIn(['choice', 'text', 'number'])
  type!: 'choice' | 'text' | 'number';

  @IsOptional()
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(12)
  @IsString({ each: true })
  options?: string[];

  @IsOptional()
  @IsBoolean()
  required?: boolean;

  @IsOptional()
  @IsBoolean()
  scored?: boolean;
}

export class FeedbackQuestionsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => FeedbackQuestionDto)
  questions!: FeedbackQuestionDto[];
}

export class SubmitFeedbackDto {
  @IsObject()
  answers!: Record<string, string | number>;
}
