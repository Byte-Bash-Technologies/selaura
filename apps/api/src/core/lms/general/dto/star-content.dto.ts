import { IsString, IsUUID } from 'class-validator';

export class StarContentDto {
  @IsUUID()
  class_id: string;

  @IsString()
  title: string;

  @IsString()
  unit: string;
}
