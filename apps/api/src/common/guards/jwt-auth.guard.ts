import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthContextService } from '../../core/auth/auth-context.service';
import { IS_PUBLIC_KEY } from '../decorators/metadata-keys';

/**
 * Local JWKS/HS256 verification (no remote getUser per request), account
 * auto-provisioning, membership selection and the approval gate.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authContext: AuthContextService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const user = await this.authContext.resolveRequest(request);
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }
    request.user = user;

    const status = user.membershipStatus;
    if (status === 'pending' || status === 'rejected') {
      const path = String(request.originalUrl ?? request.url ?? '').split('?')[0];
      if (!this.isApprovalExempt(path)) {
        throw new ForbiddenException({
          code: status === 'pending' ? 'AWAITING_APPROVAL' : 'ACCOUNT_REJECTED',
          message:
            status === 'pending'
              ? 'Your institution membership is awaiting approval'
              : 'Your institution membership request was rejected',
        });
      }
    }
    return true;
  }

  private isApprovalExempt(path: string): boolean {
    const allowed = [
      '/auth/me',
      '/auth/switch-institution',
      '/auth/logout',
      '/auth/sessions',
      '/health',
      '/prep',
      '/notifications',
    ];
    return allowed.some((prefix) => path.includes(prefix));
  }
}
