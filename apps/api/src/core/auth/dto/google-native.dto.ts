import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GoogleNativeDto {
  @ApiProperty({
    description:
      'Google ID token from native sign-in (@react-native-google-signin)',
  })
  @IsString()
  @MinLength(10)
  id_token: string;

  @ApiPropertyOptional({
    description:
      "The user's declared role. Required the first time a Google account signs " +
      'in. Omitted when the account already has a profile, in which case the ' +
      'stored role always wins and this field is ignored.',
    enum: ['student', 'teacher'],
  })
  @IsOptional()
  @IsIn(['student', 'teacher'])
  role_intent?: 'student' | 'teacher';

  @ApiPropertyOptional({
    description:
      'Department access code. Required when role_intent is "teacher"; ignored ' +
      'for students. This is the code an HOD shares via the teacher invite link.',
  })
  @IsOptional()
  @IsString()
  @MinLength(4)
  staff_code?: string;
}

export class GoogleProbeDto {
  @ApiProperty({
    description:
      'Google ID token. Verified only to read the account email; this endpoint ' +
      'is a UX hint that never writes anything.',
  })
  @IsString()
  @MinLength(10)
  id_token: string;
}
