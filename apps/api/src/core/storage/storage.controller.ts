import {
  Body,
  Controller,
  Delete,
  Get,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { StorageService } from './storage.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireCapabilities } from '../../common/decorators/require-capabilities.decorator';
import { CAPABILITIES } from '../../common/capabilities';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import {
  EnsureBucketsDto,
  ListObjectsDto,
  PublicUrlDto,
  SignedDownloadDto,
  SignedUploadDto,
  StorageObjectDto,
} from './dto/storage.dto';

@ApiTags('storage')
@ApiBearerAuth()
@Controller('storage')
export class StorageController {
  constructor(private readonly storage: StorageService) {}

  @Get('buckets')
  listBuckets() {
    return this.storage.listBuckets();
  }

  @Post('buckets/ensure')
  @RequireCapabilities(CAPABILITIES.ORG_USERS_MANAGE)
  ensureBuckets(@CurrentUser() user: AuthUser, @Body() dto: EnsureBucketsDto) {
    return this.storage.ensureBuckets(user, dto);
  }

  @Post('signed-download')
  signedDownload(
    @CurrentUser() user: AuthUser,
    @Body() dto: SignedDownloadDto,
  ) {
    return this.storage.signedDownload(user, dto);
  }

  @Post('signed-upload')
  signedUpload(@CurrentUser() user: AuthUser, @Body() dto: SignedUploadDto) {
    return this.storage.signedUpload(user, dto);
  }

  @Get('public-url')
  publicUrl(@CurrentUser() user: AuthUser, @Query() dto: PublicUrlDto) {
    return this.storage.publicUrl(user, dto.bucket, dto.path);
  }

  @Get('objects')
  listObjects(@CurrentUser() user: AuthUser, @Query() dto: ListObjectsDto) {
    return this.storage.listObjects(user, dto);
  }

  @Post('objects/exists')
  objectExists(@CurrentUser() user: AuthUser, @Body() dto: StorageObjectDto) {
    return this.storage.objectExists(user, dto.bucket, dto.path);
  }

  @Delete('objects')
  removeObject(@CurrentUser() user: AuthUser, @Body() dto: StorageObjectDto) {
    return this.storage.removeObject(user, dto.bucket, dto.path);
  }

  // Alias for clients/proxies that drop DELETE request bodies.
  @Post('objects/remove')
  removeObjectViaPost(
    @CurrentUser() user: AuthUser,
    @Body() dto: StorageObjectDto,
  ) {
    return this.storage.removeObject(user, dto.bucket, dto.path);
  }
}
