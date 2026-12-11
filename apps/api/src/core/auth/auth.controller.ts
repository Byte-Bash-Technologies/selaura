import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AuthService, RequestMeta } from './auth.service';
import { AuthContextService } from './auth-context.service';
import {
  JoinOrganizationDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  RegisterOrganizationDto,
  SwitchInstitutionDto,
  UpdateProfileDto,
} from './dto/auth.dto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import {
  GoogleNativeDto,
  GoogleProbeDto,
} from './dto/google-native.dto';
import { GoogleResumeDto } from './dto/google-resume.dto';
import {
  JoinDepartmentDto,
  ResetPasswordRequestDto,
  UpdateUserProfileLegacyDto,
} from './dto/legacy-auth.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly authContext: AuthContextService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Email/password login via Supabase Auth' })
  login(@Body() dto: LoginDto, @Req() request: any) {
    return this.authService.login(dto, this.meta(request));
  }

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Create a global Selaura account (no institution)' })
  register(@Body() dto: RegisterDto, @Req() request: any) {
    return this.authService.register(dto, this.meta(request));
  }

  @Public()
  @Post('register-organization')
  @ApiOperation({
    summary: 'Provision an institution, owner membership and entitlements',
  })
  registerOrganization(
    @Body() dto: RegisterOrganizationDto,
    @Req() request: any,
  ) {
    return this.authService.registerOrganization(dto, this.meta(request));
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Rotate the Supabase refresh token' })
  refresh(@Body() dto: RefreshTokenDto) {
    const token = dto.refreshToken ?? dto.refresh_token;
    if (!token) {
      throw new BadRequestException('refreshToken is required');
    }
    return this.authService.refresh(token);
  }

  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(200)
  logout(@CurrentUser() user: AuthUser) {
    return this.authService.logout(user);
  }

  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Bootstrap contract: account, membership, capabilities' })
  me(@CurrentUser() user: AuthUser) {
    return this.authService.me(user);
  }

  @ApiBearerAuth()
  @Get('me/status')
  meStatus(@CurrentUser() user: AuthUser) {
    return this.authService.meStatus(user);
  }

  @ApiBearerAuth()
  @Patch('me')
  updateProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.authService.updateProfile(user, dto);
  }

  @ApiBearerAuth()
  @Post('switch-institution')
  @HttpCode(200)
  switchInstitution(
    @CurrentUser() user: AuthUser,
    @Body() dto: SwitchInstitutionDto,
  ) {
    return this.authService.switchInstitution(user, dto);
  }

  @ApiBearerAuth()
  @Get('sessions')
  listSessions(@CurrentUser() user: AuthUser) {
    return this.authService.listSessions(user);
  }

  @ApiBearerAuth()
  @Delete('sessions/:sessionId')
  revokeSession(
    @CurrentUser() user: AuthUser,
    @Param('sessionId') sessionId: string,
  ) {
    return this.authService.revokeSession(user, sessionId);
  }

  @ApiBearerAuth()
  @Delete('sessions')
  revokeAllSessions(@CurrentUser() user: AuthUser) {
    return this.authService.revokeAllSessions(user);
  }

  @Public()
  @Get('invitations/:code')
  @ApiOperation({ summary: 'Preview an invitation or organisation join code' })
  validateInvite(@Param('code') code: string) {
    return this.authService.validateInviteCode(code);
  }

  @Public()
  @Get('invitations/:code/departments')
  inviteDepartments(@Param('code') code: string) {
    return this.authService.departmentsForInviteCode(code);
  }

  @Public()
  @Get('invitations/:code/designations')
  inviteDesignations(@Param('code') code: string) {
    return this.authService.designationsForInviteCode(code);
  }

  @Public()
  @Post('join')
  @ApiOperation({
    summary:
      'Join an institution with an invite code (new account or signed-in account)',
  })
  async join(@Body() dto: JoinOrganizationDto, @Req() request: any) {
    const token = this.authContext.extractToken(request);
    const actor = token ? await this.authContext.resolveRequest(request) : null;
    return this.authService.joinWithInvite(dto, actor, this.meta(request));
  }

  @ApiBearerAuth()
  @Get('institution')
  @ApiOperation({ summary: 'Get current user institution profile (Edumind compat)' })
  getInstitution(@CurrentUser() user: AuthUser) {
    return this.authService.getInstitutionProfile(user);
  }

  private setAccessTokenCookie(response: Response, token: string) {
    response.cookie('sb-access-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 1000 * 60 * 60,
    });
  }

  @Public()
  @Get('google')
  @ApiOperation({ summary: 'Start Google OAuth with Supabase PKCE (Edumind compat)' })
  async googleAuth(
    @Query('redirect') redirectUri: string,
    @Query('role_intent') roleIntent: 'student' | 'teacher',
    @Query('staff_code') staffCode: string,
    @Req() request: any,
    @Res() response: Response,
  ) {
    const proto =
      (typeof request?.headers?.['x-forwarded-proto'] === 'string' &&
        request.headers['x-forwarded-proto'].split(',')[0].trim()) ||
      request?.protocol ||
      'http';
    const host = request?.headers?.host as string | undefined;
    const googlePath =
      (typeof request?.originalUrl === 'string' &&
        request.originalUrl.split('?')[0]) ||
      '/auth/google';
    const callbackUrl = host
      ? `${proto}://${host}${googlePath.replace(/\/google$/, '/google/callback')}`
      : undefined;
    const { authorizationUrl, verifier } =
      this.authService.buildGoogleAuthorizationUrl(callbackUrl);

    const cookie = (name: string, value: string) =>
      response.cookie(name, value, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/auth/google/callback',
        maxAge: 1000 * 60 * 10,
      });

    cookie('oauth-pkce-verifier', verifier);
    if (redirectUri) cookie('oauth-redirect', redirectUri);
    if (roleIntent === 'student' || roleIntent === 'teacher') {
      cookie('oauth-role-intent', roleIntent);
      if (staffCode?.trim()) cookie('oauth-staff-code', staffCode.trim());
    } else {
      response.clearCookie('oauth-role-intent', {
        path: '/auth/google/callback',
      });
      response.clearCookie('oauth-staff-code', {
        path: '/auth/google/callback',
      });
    }
    return response.redirect(authorizationUrl);
  }

  @Public()
  @Get('google/callback')
  @ApiOperation({ summary: 'Complete Google OAuth callback (Edumind compat)' })
  async googleCallback(
    @Query('code') code: string,
    @Query('error') providerError: string,
    @Req() request: any,
    @Res() response: Response,
  ) {
    const verifier = request.cookies?.['oauth-pkce-verifier'];
    const customRedirect = request.cookies?.['oauth-redirect'];
    const roleIntent = request.cookies?.['oauth-role-intent'];
    const staffCode = request.cookies?.['oauth-staff-code'];

    const clear = (name: string) =>
      response.clearCookie(name, { path: '/auth/google/callback' });
    clear('oauth-pkce-verifier');
    clear('oauth-redirect');
    clear('oauth-role-intent');
    clear('oauth-staff-code');

    if (providerError && customRedirect) {
      const separator = customRedirect.includes('?') ? '&' : '?';
      const reason =
        providerError === 'access_denied' ? 'OAUTH_CANCELLED' : 'OAUTH_FAILED';
      return response.redirect(
        `${customRedirect}${separator}google_error=${reason}`,
      );
    }

    if (!code || !verifier) {
      throw new UnauthorizedException('Invalid OAuth callback');
    }

    let payload: any;
    try {
      payload = await this.authService.handleGoogleCallback(
        {
          code,
          verifier,
          roleIntent:
            roleIntent === 'student' || roleIntent === 'teacher'
              ? roleIntent
              : undefined,
          staffCode,
        },
        this.meta(request),
      );
    } catch (error) {
      const recoverable = new Set([
        'ROLE_SELECTION_REQUIRED',
        'STAFF_CODE_REQUIRED',
        'INVALID_STAFF_CODE',
      ]);
      const reason =
        error instanceof BadRequestException &&
        typeof error.getResponse() === 'object' &&
        recoverable.has((error.getResponse() as any)?.error)
          ? (error.getResponse() as any).error
          : null;
      if (reason && customRedirect) {
        const separator = customRedirect.includes('?') ? '&' : '?';
        const base = `${customRedirect}${separator}google_error=${reason}`;
        const resume = (error as any).googleResume;
        const url = resume?.accessToken
          ? `${base}&resume_token=${encodeURIComponent(resume.accessToken)}` +
            (resume.refreshToken
              ? `&resume_refresh=${encodeURIComponent(resume.refreshToken)}`
              : '')
          : base;
        return response.redirect(url);
      }
      throw error;
    }

    this.setAccessTokenCookie(response, payload.accessToken);

    if (customRedirect) {
      const { accessToken: _omit, ...userForRedirect } = payload.user ?? {};
      const user = encodeURIComponent(JSON.stringify(userForRedirect));
      const separator = customRedirect.includes('?') ? '&' : '?';
      const firstLogin = payload.isNewProfile ? '&isNew=1' : '';
      return response.redirect(
        `${customRedirect}${separator}token=${payload.accessToken}&refreshToken=${payload.refreshToken ?? ''}&user=${user}${firstLogin}`,
      );
    }

    return response.redirect(
      this.authService.getFrontendPostLoginRedirect(
        payload.user?.role ?? payload.user?.legacyRole,
      ),
    );
  }

  @Public()
  @Post('google/resume')
  @HttpCode(200)
  @ApiOperation({ summary: 'Finish first-time Google sign-in with the chosen role' })
  async googleResume(@Body() dto: GoogleResumeDto, @Req() request: any) {
    return this.authService.resumeGoogleLogin(
      dto.access_token,
      dto.refresh_token,
      { roleIntent: dto.role_intent, staffCode: dto.staff_code },
      this.meta(request),
    );
  }

  @Public()
  @Post('google/native')
  @HttpCode(200)
  @ApiOperation({ summary: 'Native Google sign-in with ID token (no browser)' })
  async googleNative(@Body() dto: GoogleNativeDto, @Req() request: any) {
    return this.authService.handleGoogleIdToken(
      dto.id_token,
      { roleIntent: dto.role_intent, staffCode: dto.staff_code },
      this.meta(request),
    );
  }

  @Public()
  @Post('google/probe')
  @HttpCode(200)
  @ApiOperation({ summary: 'Check whether a Google account already has a profile' })
  async googleProbe(@Body() dto: GoogleProbeDto) {
    return this.authService.probeGoogleAccount(dto.id_token);
  }

  @ApiBearerAuth()
  @Post('join-department')
  @ApiOperation({ summary: 'Join a department using an access code (Edumind compat)' })
  joinDepartment(@CurrentUser() user: AuthUser, @Body() dto: JoinDepartmentDto) {
    const accessCode = dto.access_code ?? dto.accessCode ?? '';
    if (!accessCode) {
      throw new BadRequestException('access_code is required');
    }
    return this.authService.joinDepartmentByCode(user, accessCode);
  }

  @ApiBearerAuth()
  @Delete('me')
  @ApiOperation({ summary: 'Delete current user account (Edumind compat)' })
  async deleteMe(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.deleteAccount(user);
    response.clearCookie('sb-access-token', { path: '/' });
    return result;
  }

  @ApiBearerAuth()
  @Patch('users/:userId')
  @ApiOperation({ summary: 'Update a user profile, hierarchical (Edumind compat)' })
  updateUserProfile(
    @CurrentUser() user: AuthUser,
    @Param('userId') targetUserId: string,
    @Body() dto: UpdateUserProfileLegacyDto,
  ) {
    return this.authService.updateUserProfile(
      user,
      targetUserId,
      dto as unknown as Record<string, any>,
    );
  }

  @ApiBearerAuth()
  @Post('users/:userId/approve')
  @HttpCode(200)
  @ApiOperation({ summary: '[Admin] Approve a pending join request (Edumind compat)' })
  approveUserJoin(
    @CurrentUser() user: AuthUser,
    @Param('userId') userId: string,
  ) {
    return this.authService.updateUserApproval(user, userId, 'approve');
  }

  @ApiBearerAuth()
  @Post('users/:userId/reject')
  @HttpCode(200)
  @ApiOperation({ summary: '[Admin] Decline a pending join request (Edumind compat)' })
  rejectUserJoin(
    @CurrentUser() user: AuthUser,
    @Param('userId') userId: string,
  ) {
    return this.authService.updateUserApproval(user, userId, 'reject');
  }

  @Public()
  @Post('reset-password-request')
  @HttpCode(200)
  @ApiOperation({ summary: 'Send password reset email (always generic success)' })
  resetPasswordRequest(@Body() dto: ResetPasswordRequestDto) {
    return this.authService.requestPasswordReset(dto.email);
  }

  private meta(request: any): RequestMeta {
    const forwarded = request?.headers?.['x-forwarded-for'];
    const forwardedIp =
      typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : null;
    return {
      ip: forwardedIp || request?.ip || null,
      userAgent: request?.headers?.['user-agent'] ?? null,
      app: request?.headers?.['x-client-app'] ?? null,
      deviceId: request?.headers?.['x-device-id'] ?? null,
      deviceName: request?.headers?.['x-device-name'] ?? null,
    };
  }
}
