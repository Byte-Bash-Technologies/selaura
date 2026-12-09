import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRED_CAPABILITIES_KEY } from '../decorators/metadata-keys';
import { AuthUser } from '../interfaces/auth-user.interface';

@Injectable()
export class CapabilitiesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(
      REQUIRED_CAPABILITIES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required || required.length === 0) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthUser | undefined;
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }
    if (user.isPlatformAdmin) return true;

    const granted = new Set(user.capabilities ?? []);
    const missing = required.filter((capability) => !granted.has(capability));
    if (missing.length > 0) {
      throw new ForbiddenException({
        code: 'CAPABILITY_DENIED',
        message: 'You do not have permission to perform this action',
        details: { required, missing },
      });
    }
    return true;
  }
}
