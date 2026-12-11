import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class SubmitCodeDto {
  @ApiProperty({ description: 'UUID of the language used' })
  @IsUUID('loose')
  language_id: string;

  @ApiProperty({ description: 'Full source code submitted' })
  @IsString()
  @IsNotEmpty()
  source_code: string;

  @ApiPropertyOptional({
    description:
      'Student-local timezone offset in minutes ahead of UTC (streak day boundary)',
  })
  @IsInt()
  @IsOptional()
  timezone_offset_minutes?: number;
}
