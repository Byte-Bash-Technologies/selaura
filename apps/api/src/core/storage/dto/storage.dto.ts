import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SignedDownloadDto {
  @ApiProperty({ example: 'agendas' })
  @IsString()
  @IsNotEmpty()
  bucket: string;

  @ApiProperty({ example: '<institutionId>/agenda-123.pdf' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1024)
  path: string;

  @ApiPropertyOptional({ default: 900, minimum: 30, maximum: 604800 })
  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(604800)
  expiresInSeconds?: number;
}

export class SignedUploadDto {
  @ApiProperty({ example: 'agendas' })
  @IsString()
  @IsNotEmpty()
  bucket: string;

  @ApiProperty({ example: '<institutionId>/agenda-123.pdf' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1024)
  path: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  upsert?: boolean;
}

export class StorageObjectDto {
  @ApiProperty({ example: 'agendas' })
  @IsString()
  @IsNotEmpty()
  bucket: string;

  @ApiProperty({ example: '<institutionId>/agenda-123.pdf' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1024)
  path: string;
}

export class PublicUrlDto {
  @ApiProperty({ example: 'agendas' })
  @IsString()
  @IsNotEmpty()
  bucket: string;

  @ApiProperty({ example: '<institutionId>/agenda-123.pdf' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1024)
  path: string;
}

export class ListObjectsDto {
  @ApiProperty({ example: 'agendas' })
  @IsString()
  @IsNotEmpty()
  bucket: string;

  @ApiPropertyOptional({
    description:
      'Folder to list. Defaults to the caller institution prefix. Must stay inside it.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  prefix?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @ApiPropertyOptional({ default: 100, minimum: 1, maximum: 1000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  limit?: number;

  @ApiPropertyOptional({ default: 0, minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  offset?: number;

  @ApiPropertyOptional({
    enum: ['name', 'updated_at', 'created_at', 'last_accessed_at'],
  })
  @IsOptional()
  @IsIn(['name', 'updated_at', 'created_at', 'last_accessed_at'])
  sortBy?: 'name' | 'updated_at' | 'created_at' | 'last_accessed_at';
}

export class EnsureBucketsDto {
  @ApiPropertyOptional({
    type: [String],
    description: 'Allowlisted bucket names to create when missing. Defaults to all.',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  buckets?: string[];
}
