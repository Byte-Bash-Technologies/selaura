import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsUUID, IsNumber, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class ReorderItem {
  @ApiProperty({ description: 'UUID of the entity being reordered' })
  @IsUUID('loose')
  id: string;

  @ApiProperty({ description: 'New sort_order value' })
  @IsNumber()
  sort_order: number;
}

export class ReorderDto {
  @ApiProperty({
    description: 'Array of { id, sort_order } pairs',
    type: [ReorderItem],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReorderItem)
  items: ReorderItem[];
}
