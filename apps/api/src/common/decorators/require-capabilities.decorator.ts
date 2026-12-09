import { SetMetadata } from '@nestjs/common';
import { REQUIRED_CAPABILITIES_KEY } from './metadata-keys';

export const RequireCapabilities = (...capabilities: string[]) =>
  SetMetadata(REQUIRED_CAPABILITIES_KEY, capabilities);
