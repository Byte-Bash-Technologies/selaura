import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SignaturesService } from './signatures.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

/** Selaura-native member signature routes (`/org/users/:id/signature/*`). */
@ApiTags('org')
@ApiBearerAuth()
@Controller('org/users/:id/signature')
export class SignaturesController {
  constructor(private readonly signatures: SignaturesService) {}

  @Post('upload-url')
  @HttpCode(HttpStatus.OK)
  uploadUrl(
    @Param('id') id: string,
    @Body() body: { contentType: string },
    @CurrentUser() user: AuthUser,
  ) {
    return this.signatures.getSignatureUploadUrl(user, id, body.contentType);
  }

  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  confirm(
    @Param('id') id: string,
    @Body() body: { objectKey: string },
    @CurrentUser() user: AuthUser,
  ) {
    return this.signatures.confirmSignature(user, id, body.objectKey);
  }

  @Get()
  get(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.signatures.getSignatureUrl(user, id);
  }
}

/** Legacy att-app-smce route alias: `/users/:id/signature/*`. */
@ApiTags('users-legacy')
@ApiBearerAuth()
@Controller('users/:id/signature')
export class SignaturesLegacyController {
  constructor(private readonly signatures: SignaturesService) {}

  @Post('upload-url')
  @HttpCode(HttpStatus.OK)
  uploadUrl(
    @Param('id') id: string,
    @Body() body: { contentType: string },
    @CurrentUser() user: AuthUser,
  ) {
    return this.signatures.getSignatureUploadUrl(user, id, body.contentType);
  }

  @Post('confirm')
  @HttpCode(HttpStatus.OK)
  confirm(
    @Param('id') id: string,
    @Body() body: { objectKey: string },
    @CurrentUser() user: AuthUser,
  ) {
    return this.signatures.confirmSignature(user, id, body.objectKey);
  }

  @Get()
  get(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.signatures.getSignatureUrl(user, id);
  }
}
