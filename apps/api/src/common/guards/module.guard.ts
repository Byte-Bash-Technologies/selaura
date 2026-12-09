import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRED_MODULE_KEY } from '../decorators/metadata-keys';
import { AuthUser } from '../interfaces/auth-user.interface';

/** SaaS entitlement gate: @RequiresModule('ops_events') etc. */
@Injectable()
export class ModuleGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string>(
      REQUIRED_MODULE_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthUser | undefined;
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }
    if (user.isPlatformAdmin) return true;

    if (!user.institutionId) {
      throw new ForbiddenException({
        code: 'MODULE_NOT_ENABLED',
        message: `The ${required} module is not enabled for this account`,
        details: { module: required },
      });
    }

    if (!(user.enabledModules ?? []).includes(required)) {
      throw new ForbiddenException({
        code: 'MODULE_NOT_ENABLED',
        message: `The ${required} module is not enabled for this institution`,
        details: { module: required },
      });
    }
    return true;
  }
}
