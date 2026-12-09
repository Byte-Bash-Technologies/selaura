import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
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
    return this.authService.refresh(dto.refreshToken);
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
