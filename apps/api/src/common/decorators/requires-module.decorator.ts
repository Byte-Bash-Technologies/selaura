import { SetMetadata } from '@nestjs/common';
import { REQUIRED_MODULE_KEY } from './metadata-keys';

export const RequiresModule = (moduleKey: string) =>
  SetMetadata(REQUIRED_MODULE_KEY, moduleKey);
