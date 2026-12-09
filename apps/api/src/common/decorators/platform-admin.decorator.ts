import { SetMetadata } from '@nestjs/common';
import { PLATFORM_ADMIN_KEY } from './metadata-keys';

export const PlatformAdminOnly = () => SetMetadata(PLATFORM_ADMIN_KEY, true);
