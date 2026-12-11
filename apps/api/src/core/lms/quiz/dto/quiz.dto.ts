import {
  IsString,
  IsNumber,
  IsOptional,
  IsEnum,
  IsUUID,
  IsArray,
  ValidateNested,
  IsBoolean,
  Min,
  Max,
  IsInt,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GenerateQuizDto {
  @IsString() title: string;
  @IsString() topic: string;
  @IsString() subject: string;
  @IsOptional() @IsUUID() subjectId?: string;
  @IsInt() @Min(1) @Max(50) count: number;
  @IsEnum(['easy', 'medium', 'hard', 'mixed']) difficulty: string;
}

export class CreateQuizOptionDto {
  @IsOptional() @IsUUID() id?: string;
  @IsString() optionText: string;
  @IsBoolean() isCorrect: boolean;
  @IsInt() position: number;
}

export class CreateQuizQuestionDto {
  @IsOptional() @IsUUID() id?: string;
  @IsString() questionText: string;
  @IsOptional() @IsString() questionType?: string;
  @IsInt() position: number;
  @IsInt() @Min(1) points: number;
  @IsOptional() @IsString() explanation?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateQuizOptionDto)
  options: CreateQuizOptionDto[];
}

export class CreateQuizDto {
  @IsString() title: string;
  @IsOptional() @IsString() topic?: string;
  @IsOptional() @IsString() description?: string;
  @IsEnum(['easy', 'medium', 'hard', 'mixed']) difficulty: string;
  @IsOptional() @IsUUID() subjectId?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateQuizQuestionDto)
  questions: CreateQuizQuestionDto[];
}

export class UpdateQuizDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() topic?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional()
  @IsEnum(['easy', 'medium', 'hard', 'mixed'])
  difficulty?: string;
  @IsOptional() @IsEnum(['draft', 'ready', 'archived']) status?: string;
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateQuizQuestionDto)
  questions?: CreateQuizQuestionDto[];
}

export class CreateContestDto {
  @IsUUID() quizId: string;
}

export class JoinContestDto {
  @IsString() contestCode: string;
}

export class SubmitAnswerDto {
  @IsUUID() contestId: string;
  @IsUUID() questionId: string;
  @IsUUID() selectedOptionId: string;
  @IsOptional() @IsInt() responseTimeMs?: number;
}
