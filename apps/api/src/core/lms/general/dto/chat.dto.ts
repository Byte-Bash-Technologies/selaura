import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsUUID,
  IsBoolean,
} from 'class-validator';

export class SendMessageDto {
  @IsString()
  @IsNotEmpty()
  content: string;

  @IsEnum(['TEXT', 'IMAGE', 'FILE', 'POLL'])
  @IsOptional()
  message_type?: 'TEXT' | 'IMAGE' | 'FILE' | 'POLL';

  @IsUUID()
  @IsOptional()
  reply_to_id?: string;
}

export class ReactToMessageDto {
  @IsString()
  @IsNotEmpty()
  emoji: string;
}

export class CreateChatPollDto {
  @IsString()
  @IsNotEmpty()
  question: string;

  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  options: string[];

  @IsOptional()
  expires_at?: Date;
}

export class EditMessageDto {
  @IsString()
  @IsNotEmpty()
  content: string;
}

export class PinMessageDto {
  @IsBoolean()
  isPinned: boolean;

  @IsOptional()
  @IsString()
  pinned_until?: string | null;
}

export class SearchMessagesDto {
  @IsString()
  @IsNotEmpty()
  query: string;

  @IsOptional()
  limit?: number;

  @IsOptional()
  cursor?: string;
}
