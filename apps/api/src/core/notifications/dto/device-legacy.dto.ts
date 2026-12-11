import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Edumind RegisterDeviceTokenDto (POST /device-tokens, POST /notifications/devices). */
export class RegisterDeviceLegacyDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  token: string;

  @ApiProperty({ enum: ['android', 'ios'] })
  @IsString()
  @IsNotEmpty()
  @IsIn(['android', 'ios'])
  platform: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  deviceId?: string;
}

/** Edumind UnregisterDeviceTokenDto (DELETE /notifications/devices). */
export class UnregisterDeviceLegacyDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  token?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  deviceId?: string;
}
