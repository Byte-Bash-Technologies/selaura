import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class RunCodeDto {
  @ApiProperty({ description: 'UUID of the language to use' })
  @IsUUID('loose')
  language_id: string;

  @ApiProperty({ description: 'Source code to run' })
  @IsString()
  @IsNotEmpty()
  source_code: string;

  @ApiPropertyOptional({ description: 'Custom stdin input for the run' })
  @IsString()
  @IsOptional()
  custom_input?: string;
}
