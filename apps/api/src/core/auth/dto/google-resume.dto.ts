import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GoogleResumeDto {
  @ApiProperty({
    description:
      'Supabase access token from the resume_token query param of a ' +
      'ROLE_SELECTION_REQUIRED redirect. The first round trip already proved ' +
      'this identity; it is presented again so the role can be applied without ' +
      'sending the user back through Google.',
  })
  @IsString()
  @MinLength(10)
  access_token: string;

  @ApiPropertyOptional({
    description:
      'Refresh token from the same redirect, so the session handed back to ' +
      'the client can be renewed.',
  })
  @IsOptional()
  @IsString()
  refresh_token?: string;

  @ApiPropertyOptional({
    description: 'The role the user picked in the dialog.',
    enum: ['student', 'teacher'],
  })
  @IsOptional()
  @IsIn(['student', 'teacher'])
  role_intent?: 'student' | 'teacher';

  @ApiPropertyOptional({
    description:
      'Department access code. Required when role_intent is "teacher".',
  })
  @IsOptional()
  @IsString()
  @MinLength(4)
  staff_code?: string;
}
