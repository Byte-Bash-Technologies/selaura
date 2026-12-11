import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DocsFeedbackDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  articleTitle: string;

  @ApiProperty()
  @IsBoolean()
  isHelpful: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  comments?: string;
}
