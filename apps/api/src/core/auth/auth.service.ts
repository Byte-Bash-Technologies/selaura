import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'crypto';
import { isIP } from 'net';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { DatabaseService } from '../../database/database.service';
import { SupabaseService } from '../../supabase/supabase.service';
import {
  SupabaseAuthService,
  SupabaseSession,
  SupabaseUser,
} from '../../supabase/supabase-auth.service';
import { envFirst } from '../../common/utils/env';
import {
  assertAdminLike,
  legacyRoleOf,
} from '../../common/utils/legacy-role';
import { AuthContextService } from './auth-context.service';
import {
  DEFAULT_DESIGNATIONS,
  legacyRoleForPersona,
  personaForDesignation,
} from './designations.constants';
import {
  JoinOrganizationDto,
  LoginDto,
  RegisterDto,
  RegisterOrganizationDto,
  SwitchInstitutionDto,
  UpdateProfileDto,
} from './dto/auth.dto';
import { AuthUser } from '../../common/interfaces/auth-user.interface';
import { splitName } from '../../common/utils/display-name';

export interface RequestMeta {
  ip?: string | null;
  userAgent?: string | null;
  app?: string | null;
  deviceId?: string | null;
  deviceName?: string | null;
}

interface InstitutionRow {
  id: string;
  name: string;
  slug: string;
  status: string;
  timezone: string;
  settings: Record<string, any> | null;
  invite_code: string | null;
  invite_enabled: boolean;
}

interface InvitationRow {
  id: string;
  institution_id: string;
  department_id: string | null;
  designation_id: string;
  code: string;
  email: string | null;
  max_uses: number;
  used_count: number;
  expires_at: string | null;
  is_active: boolean;
}

interface ResolvedInvite {
  institution: InstitutionRow;
  invitation: InvitationRow | null;
  designationId: string;
  departmentId: string | null;
  designationCode: string;
  designationName: string;
}

interface GoogleSessionLike {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  expires_at?: number;
  token_type?: string;
}

interface ResolvedGoogleRole {
  persona: string;
  institutionId: string | null;
  departmentId: string | null;
  status: 'active' | 'pending';
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly db: DatabaseService,
    private readonly supabaseAuth: SupabaseAuthService,
    private readonly authContext: AuthContextService,
    private readonly config: ConfigService,
    private readonly supabase: SupabaseService,
  ) {}

  private googleAnonClient: SupabaseClient | null = null;

  // ─── Login / registration ────────────────────────────────────────────────

  async login(dto: LoginDto, meta: RequestMeta) {
    const email = dto.email.toLowerCase().trim();
    const session = await this.supabaseAuth.signInWithPassword(
      email,
      dto.password,
    );
    if (!session?.user?.id) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const account = await this.ensureAccount(session.user, email);
    if (account.status !== 'active') {
      throw new UnauthorizedException('This account has been deactivated');
    }

    const user = await this.resolveUser(session.access_token);
    const sessionId = await this.trackSession(account.id, user.institutionId, {
      ...meta,
      app: dto.app ?? meta.app ?? null,
      deviceId: dto.deviceId ?? meta.deviceId ?? null,
      deviceName: dto.deviceName ?? meta.deviceName ?? null,
    });
    await this.db.query(
      'update core.accounts set last_login_at = now() where id = $1',
      [account.id],
    );
    return this.authResponse(user, session, sessionId);
  }

  async register(dto: RegisterDto, meta: RequestMeta) {
    const email = dto.email.toLowerCase().trim();
    if (await this.accountExists(email)) {
      throw new ConflictException('An account with this email already exists');
    }

    const fullName =
      dto.fullName?.trim() ||
      [splitName(dto.fullName).firstName, splitName(dto.fullName).lastName]
        .filter(Boolean)
        .join(' ') ||
      null;

    let authUser: SupabaseUser;
    try {
      authUser = await this.supabaseAuth.adminCreateUser({
        email,
        password: dto.password,
        emailConfirm: true,
        userMetadata: {
          full_name: fullName ?? undefined,
          phone_number: dto.phoneNumber ?? undefined,
        },
      });
    } catch (error) {
      throw this.mapAuthProvisioningError(error);
    }

    try {
      await this.insertAccount({
        id: authUser.id,
        email,
        fullName,
        phoneNumber: dto.phoneNumber ?? null,
      });
    } catch (error) {
      await this.supabaseAuth.adminDeleteUser(authUser.id).catch(() => undefined);
      throw error;
    }

    const session = await this.supabaseAuth.signInWithPassword(
      email,
      dto.password,
    );
    const user = await this.resolveUser(session.access_token);
    const sessionId = await this.trackSession(authUser.id, null, meta);
    return this.authResponse(user, session, sessionId);
  }

  async registerOrganization(
    dto: RegisterOrganizationDto,
    meta: RequestMeta,
  ) {
    const email = dto.email.toLowerCase().trim();
    if (await this.accountExists(email)) {
      throw new ConflictException('An account with this email already exists');
    }

    let authUser: SupabaseUser;
    try {
      authUser = await this.supabaseAuth.adminCreateUser({
        email,
        password: dto.password,
        emailConfirm: true,
        userMetadata: {
          full_name: `${dto.firstName} ${dto.lastName}`.trim(),
          phone_number: dto.phone ?? undefined,
        },
      });
    } catch (error) {
      throw this.mapAuthProvisioningError(error);
    }

    let institution: InstitutionRow;
    try {
      institution = await this.db.transaction(async (client) => {
        const baseSlug =
          this.slugify(dto.slug?.trim() || dto.organizationName) ||
          `org-${this.generateCode(4).toLowerCase()}`;
        const slug = await this.uniqueSlug(baseSlug, client);
        const inviteCode = await this.uniqueInviteCode(client);

        const settings = {
          branding: {
            displayName: dto.organizationName.trim(),
          },
          documentPrefix: slug.toUpperCase(),
          ...(dto.settings ?? {}),
        };

        const institutionResult = await client.query<InstitutionRow>(
          `insert into core.institutions
             (name, slug, email, status, timezone, settings, invite_code, invite_enabled)
           values ($1, $2, $3, 'pending', $4, $5, $6, true)
           returning id, name, slug, status, timezone, settings,
                     invite_code, invite_enabled`,
          [
            dto.organizationName.trim(),
            slug,
            email,
            dto.timezone?.trim() || 'Asia/Kolkata',
            settings,
            inviteCode,
          ],
        );
        const created = institutionResult.rows[0];

        const designationIds = new Map<string, string>();
        for (const designation of DEFAULT_DESIGNATIONS) {
          const inserted = await client.query<{ id: string }>(
            `insert into core.designations
               (institution_id, code, name, level_hierarchy)
             values ($1, $2, $3, $4)
             returning id`,
            [
              created.id,
              designation.code,
              designation.name,
              designation.levelHierarchy,
            ],
          );
          designationIds.set(designation.code, inserted.rows[0].id);
        }

        await client.query(
          `insert into core.accounts
             (id, email, full_name, phone_number)
           values ($1, $2, $3, $4)`,
          [
            authUser.id,
            email,
            `${dto.firstName} ${dto.lastName}`.trim(),
            dto.phone ?? null,
          ],
        );

        await client.query(
          `insert into core.institution_memberships
             (institution_id, account_id, persona, legacy_role, designation_id,
              status, barcode_value, prefix, approved_at, approved_by)
           values ($1, $2, 'institution_owner', 'institution', $3,
                   'active', $4, '', now(), $2)`,
          [
            created.id,
            authUser.id,
            designationIds.get('PRINCIPAL'),
            this.generateBarcode('P'),
          ],
        );

        const modules =
          dto.modules && dto.modules.length > 0
            ? [...new Set(dto.modules)]
            : ['lms', 'prep'];
        for (const moduleKey of modules) {
          await client.query(
            `insert into core.institution_entitlements
               (institution_id, module_key, is_enabled, enabled_at, enabled_by)
             values ($1, $2, true, now(), $3)
             on conflict (institution_id, module_key) do update
               set is_enabled = true, disabled_at = null, enabled_at = now()`,
            [created.id, moduleKey, authUser.id],
          );
        }

        const planCode = dto.planCode?.trim() || 'selaura_core';
        const plan = await client.query<{ id: string }>(
          'select id from core.saas_plans where code = $1 and is_active = true',
          [planCode],
        );
        if (plan.rows[0]) {
          await client.query(
            `insert into core.institution_subscriptions
               (institution_id, plan_id, status, started_at,
                current_period_start, current_period_end)
             values ($1, $2, 'trialing', now(), now(), now() + interval '30 days')`,
            [created.id, plan.rows[0].id],
          );
        }

        await client.query(
          `insert into core.institution_usage_counters (institution_id)
           values ($1)
           on conflict (institution_id, period_start) do nothing`,
          [created.id],
        );

        return created;
      });
    } catch (error) {
      await this.supabaseAuth.adminDeleteUser(authUser.id).catch(() => undefined);
      if (error instanceof ConflictException) throw error;
      this.logger.error(
        `Organization provisioning failed: ${(error as Error).message}`,
      );
      throw new BadRequestException('Could not create organisation');
    }

    const session = await this.supabaseAuth.signInWithPassword(
      email,
      dto.password,
    );
    const user = await this.resolveUser(
      session.access_token,
      institution.id,
    );
    const sessionId = await this.trackSession(authUser.id, institution.id, {
      ...meta,
      app: dto.app ?? meta.app ?? null,
    });

    return {
      ...(await this.authResponse(user, session, sessionId)),
      institution: {
        id: institution.id,
        name: institution.name,
        slug: institution.slug,
        status: institution.status,
        inviteCode: institution.invite_code,
      },
    };
  }

  async refresh(refreshToken: string) {
    const session = await this.supabaseAuth.refresh(refreshToken);
    if (!session?.access_token || !session?.user?.id) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
    const user = await this.resolveUser(session.access_token);
    const latest = await this.db.maybeOne<{ id: string }>(
      `update core.auth_sessions
          set last_seen_at = now()
        where id = (
          select id from core.auth_sessions
           where account_id = $1 and revoked_at is null
           order by last_seen_at desc
           limit 1
        )
        returning id`,
      [session.user.id],
    );
    const flat = await this.authResponse(user, session, latest?.id ?? null);
    // Legacy mobile clients read `data.session.access_token`; keep the flat
    // Selaura shape and add the nested alias.
    return {
      ...flat,
      session: {
        access_token: flat.accessToken,
        refresh_token: flat.refreshToken,
        expires_in: flat.expiresIn,
        token_type: flat.tokenType,
      },
    };
  }

  async logout(user: AuthUser) {
    await this.db.query(
      `update core.auth_sessions
          set revoked_at = now()
        where account_id = $1 and revoked_at is null`,
      [user.accountId],
    );
    await this.supabaseAuth.signOut(user.accessToken);
    this.authContext.invalidate(user.accountId);
    return { message: 'Logged out successfully' };
  }

  async me(user: AuthUser) {
    return this.authContext.bootstrap(user);
  }

  async meStatus(user: AuthUser) {
    return {
      accountId: user.accountId,
      membershipStatus: user.membershipStatus,
      persona: user.persona,
      institutionId: user.institutionId,
      institutionName: user.institutionName,
      pending: user.membershipStatus === 'pending',
      rejected: user.membershipStatus === 'rejected',
    };
  }

  async updateProfile(user: AuthUser, dto: UpdateProfileDto) {
    const fields: string[] = [];
    const values: unknown[] = [];
    let index = 1;
    if (dto.fullName !== undefined) {
      fields.push(`full_name = $${index++}`);
      values.push(dto.fullName.trim());
    }
    if (dto.phoneNumber !== undefined) {
      fields.push(`phone_number = $${index++}`);
      values.push(dto.phoneNumber.trim());
    }
    if (dto.avatarNo !== undefined) {
      fields.push(`avatar_no = $${index++}`);
      values.push(dto.avatarNo);
    }
    if (fields.length === 0) {
      throw new BadRequestException('No profile fields supplied');
    }
    values.push(user.accountId);
    const updated = await this.db.maybeOne(
      `update core.accounts set ${fields.join(', ')}
        where id = $${index}
        returning id, email, full_name, phone_number, avatar_no,
                  is_platform_admin, status`,
      values,
    );
    this.authContext.invalidate(user.accountId);
    return { account: updated };
  }

  async switchInstitution(user: AuthUser, dto: SwitchInstitutionDto) {
    const membership = user.memberships.find(
      (m) => m.institutionId === dto.institutionId,
    );
    if (!membership) {
      throw new NotFoundException('You are not a member of this institution');
    }
    if (membership.status !== 'active') {
      throw new BadRequestException({
        code:
          membership.status === 'pending'
            ? 'AWAITING_APPROVAL'
            : 'MEMBERSHIP_INACTIVE',
        message: 'This institution membership is not active yet',
      });
    }
    const refreshed = await this.authContext.resolveRequest({
      headers: {
        authorization: `Bearer ${user.accessToken}`,
        'x-institution-id': dto.institutionId,
      },
    });
    return this.authContext.bootstrap(refreshed);
  }

  async listSessions(user: AuthUser) {
    const rows = await this.db
      .query(
        `select id, institution_id, app, device_id, device_name,
                host(ip_address) as ip_address, user_agent,
                created_at, last_seen_at, revoked_at
           from core.auth_sessions
          where account_id = $1
          order by last_seen_at desc
          limit 100`,
        [user.accountId],
      )
      .then((result) => result.rows);
    return { sessions: rows };
  }

  async revokeSession(user: AuthUser, sessionId: string) {
    const row = await this.db.maybeOne(
      `update core.auth_sessions
          set revoked_at = now()
        where id = $1 and account_id = $2 and revoked_at is null
        returning id`,
      [sessionId, user.accountId],
    );
    if (!row) throw new NotFoundException('Session not found');
    return { message: 'Session revoked' };
  }

  async revokeAllSessions(user: AuthUser) {
    await this.db.query(
      `update core.auth_sessions
          set revoked_at = now()
        where account_id = $1 and revoked_at is null`,
      [user.accountId],
    );
    return { message: 'All sessions revoked' };
  }

  // ─── Invitations ─────────────────────────────────────────────────────────

  async validateInviteCode(rawCode: string) {
    const code = this.normalizeInviteCode(rawCode);
    if (!code) throw new NotFoundException('Invalid invite code');

    const invitation = await this.db.maybeOne<InvitationRow>(
      `select * from core.invitations where code = $1 limit 1`,
      [code],
    );
    if (invitation) {
      const institution = await this.getInstitution(invitation.institution_id);
      const designation = await this.db.maybeOne<{
        id: string;
        code: string;
        name: string;
      }>('select id, code, name from core.designations where id = $1', [
        invitation.designation_id,
      ]);
      const department = invitation.department_id
        ? await this.db.maybeOne<{ id: string; name: string }>(
            'select id, name from core.departments where id = $1',
            [invitation.department_id],
          )
        : null;

      const expired = Boolean(
        invitation.expires_at && new Date(invitation.expires_at) < new Date(),
      );
      const exhausted =
        invitation.max_uses > 0 &&
        invitation.used_count >= invitation.max_uses;
      const reason = !invitation.is_active
        ? 'REVOKED'
        : expired
          ? 'EXPIRED'
          : exhausted
            ? 'EXHAUSTED'
            : null;

      return {
        type: 'ROLE_INVITATION' as const,
        valid: reason === null,
        reason,
        institution: {
          id: institution.id,
          name: institution.name,
          slug: institution.slug,
        },
        designation,
        role: designation
          ? {
              id: designation.id,
              code: designation.code,
              name: designation.name,
            }
          : null,
        department,
        emailLocked: Boolean(invitation.email),
        requiresApproval: !this.autoApproves(institution),
      };
    }

    const institution = await this.db.maybeOne<InstitutionRow>(
      `select * from core.institutions where invite_code = $1 limit 1`,
      [code],
    );
    if (!institution) throw new NotFoundException('Invalid invite code');

    return {
      type: 'ORGANIZATION' as const,
      valid: institution.invite_enabled,
      reason: institution.invite_enabled ? null : 'DISABLED',
      institution: {
        id: institution.id,
        name: institution.name,
        slug: institution.slug,
      },
      designation: null,
      role: null,
      department: null,
      emailLocked: false,
      requiresApproval: !this.autoApproves(institution),
    };
  }

  async departmentsForInviteCode(rawCode: string) {
    const code = this.normalizeInviteCode(rawCode);
    if (!code) throw new NotFoundException('Invalid invite code');
    const institutionId = await this.institutionIdForCode(code);
    return this.db
      .query(
        `select id, name, code from core.departments
          where institution_id = $1 and is_active = true
          order by name`,
        [institutionId],
      )
      .then((result) => ({ departments: result.rows }));
  }

  async designationsForInviteCode(rawCode: string) {
    const code = this.normalizeInviteCode(rawCode);
    if (!code) throw new NotFoundException('Invalid invite code');
    const institutionId = await this.institutionIdForCode(code);
    return this.db
      .query(
        `select id, code, name, level_hierarchy
           from core.designations
          where institution_id = $1 and is_active = true
          order by level_hierarchy, name`,
        [institutionId],
      )
      .then((result) => ({ designations: result.rows }));
  }

  async joinWithInvite(
    dto: JoinOrganizationDto,
    actor: AuthUser | null,
    meta: RequestMeta,
  ) {
    const code = this.normalizeInviteCode(dto.code);
    if (!code) throw new NotFoundException('Invalid invite code');
    const email = dto.email.toLowerCase().trim();
    const resolved = await this.resolveInvite(code, dto, email);

    const status = this.autoApproves(resolved.institution)
      ? 'active'
      : 'pending';
    const approvedAt = status === 'active' ? new Date() : null;

    // Existing, already-signed-in account joining another institution.
    if (actor) {
      if (actor.accountId && actor.email.toLowerCase() !== email) {
        throw new BadRequestException(
          'The invited email does not match the signed-in account',
        );
      }
      const existing = await this.db.maybeOne(
        `select id from core.institution_memberships
          where institution_id = $1 and account_id = $2`,
        [resolved.institution.id, actor.accountId],
      );
      if (existing) {
        throw new ConflictException(
          'You are already a member of this institution',
        );
      }

      const membership = await this.insertMembership({
        institutionId: resolved.institution.id,
        accountId: actor.accountId,
        persona: this.resolvePersona(dto, resolved.designationCode),
        designationId: resolved.designationId,
        departmentId: resolved.departmentId,
        status,
        approvedAt,
        barcodeValue: dto.barcodeValue?.trim() || this.generateBarcode('M'),
        yearOfStudy: dto.yearOfStudy ?? null,
      });
      await this.consumeInvitation(resolved.invitation);

      const refreshed = await this.authContext.resolveRequest({
        headers: {
          authorization: `Bearer ${actor.accessToken}`,
          'x-institution-id': resolved.institution.id,
        },
      });
      return {
        accessToken: actor.accessToken,
        tokenType: 'bearer',
        user: await this.augmentUser(refreshed),
        memberships: refreshed.memberships,
        capabilities: refreshed.capabilities,
        enabledModules: refreshed.enabledModules,
        membership,
        institution: {
          id: resolved.institution.id,
          name: resolved.institution.name,
          slug: resolved.institution.slug,
        },
        requiresApproval: status === 'pending',
      };
    }

    if (await this.accountExists(email)) {
      throw new ConflictException(
        'An account with this email already exists. Sign in and join from your account.',
      );
    }
    if (!dto.password) {
      throw new BadRequestException('A password is required to create an account');
    }

    let authUser: SupabaseUser;
    try {
      authUser = await this.supabaseAuth.adminCreateUser({
        email,
        password: dto.password,
        emailConfirm: true,
        userMetadata: {
          full_name: `${dto.firstName} ${dto.lastName}`.trim(),
          phone_number: dto.phone ?? undefined,
        },
      });
    } catch (error) {
      throw this.mapAuthProvisioningError(error);
    }

    try {
      await this.db.transaction(async (client) => {
        await client.query(
          `insert into core.accounts
             (id, email, full_name, phone_number)
           values ($1, $2, $3, $4)`,
          [
            authUser.id,
            email,
            `${dto.firstName} ${dto.lastName}`.trim(),
            dto.phone ?? null,
          ],
        );
        await client.query(
          `insert into core.institution_memberships
             (institution_id, account_id, persona, legacy_role, designation_id,
              department_id, status, barcode_value, year_of_study, approved_at)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            resolved.institution.id,
            authUser.id,
            this.resolvePersona(dto, resolved.designationCode),
            legacyRoleForPersona(
              this.resolvePersona(dto, resolved.designationCode),
            ),
            resolved.designationId,
            resolved.departmentId,
            status,
            dto.barcodeValue?.trim() || this.generateBarcode('M'),
            dto.yearOfStudy ?? null,
            approvedAt,
          ],
        );
        if (resolved.invitation) {
          await client.query(
            `update core.invitations
                set used_count = used_count + 1
              where id = $1`,
            [resolved.invitation.id],
          );
        }
      });
    } catch (error) {
      await this.supabaseAuth.adminDeleteUser(authUser.id).catch(() => undefined);
      this.logger.error(`Join failed: ${(error as Error).message}`);
      throw new BadRequestException(
        'Could not join organisation (email or ID-card barcode already in use)',
      );
    }

    const session = await this.supabaseAuth.signInWithPassword(
      email,
      dto.password,
    );
    const user = await this.resolveUser(
      session.access_token,
      resolved.institution.id,
    );
    const sessionId = await this.trackSession(
      authUser.id,
      resolved.institution.id,
      { ...meta, app: dto.app ?? meta.app ?? null },
    );
    return {
      ...(await this.authResponse(user, session, sessionId)),
      institution: {
        id: resolved.institution.id,
        name: resolved.institution.name,
        slug: resolved.institution.slug,
      },
      requiresApproval: status === 'pending',
    };
  }

  // ─── Edumind compat: institution / Google / account management ───────────

  async getInstitutionProfile(user: AuthUser) {
    if (!user.institutionId) return { name: null };
    const row = await this.db.maybeOne(
      'select id, name, email, status from core.institutions where id = $1',
      [user.institutionId],
    );
    return row ?? { name: null };
  }

  getFrontendPostLoginRedirect(role?: string | null): string {
    const frontendUrl =
      envFirst(this.config, 'FRONTEND_URL', 'APP_URL') ??
      'http://localhost:5173';
    const route = !role
      ? 'student'
      : role === 'super_admin'
        ? 'super-admin'
        : role;
    return `${frontendUrl.replace(/\/$/, '')}/${route}`;
  }

  private getOAuthCallbackUrl(override?: string): string {
    if (override) return override;
    const backend =
      envFirst(this.config, 'BACKEND_URL', 'APP_URL') ??
      'http://localhost:3000';
    return `${backend.replace(/\/$/, '')}/auth/google/callback`;
  }

  private toBase64Url(value: Buffer): string {
    return value
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
  }

  private createPkcePair() {
    const verifier = this.toBase64Url(randomBytes(32));
    const challenge = this.toBase64Url(
      createHash('sha256').update(verifier).digest(),
    );
    return { verifier, challenge };
  }

  /**
   * Builds the Google authorize URL (Edumind browser flow). Deviation note:
   * the task suggested `getAdmin().auth.signInWithOAuth` +
   * `exchangeCodeForSession`, but the shared admin client's PKCE verifier
   * lives in flow-scoped storage slots (`<key>-flow-<id>-code-verifier`)
   * that cannot be primed from a cookie across restarts. This manual PKCE
   * pair performs the identical GoTrue calls (`/auth/v1/authorize`, then
   * `POST /auth/v1/token?grant_type=pkce` in handleGoogleCallback) with the
   * verifier carried in an httpOnly cookie, exactly as Edumind did.
   */
  buildGoogleAuthorizationUrl(callbackUrl?: string) {
    const { verifier, challenge } = this.createPkcePair();
    const redirectUri = this.getOAuthCallbackUrl(callbackUrl);
    const supabaseUrl =
      envFirst(this.config, 'SUPABASE_URL', 'SELAURA_TARGET_SUPABASE_URL') ??
      this.supabase.url;
    if (!supabaseUrl) {
      throw new BadRequestException('SUPABASE_URL is not configured');
    }
    const authorizationUrl = new URL(
      `${supabaseUrl.replace(/\/$/, '')}/auth/v1/authorize`,
    );
    authorizationUrl.searchParams.set('provider', 'google');
    authorizationUrl.searchParams.set('redirect_to', redirectUri);
    authorizationUrl.searchParams.set('code_challenge', challenge);
    authorizationUrl.searchParams.set('code_challenge_method', 'S256');
    return { authorizationUrl: authorizationUrl.toString(), verifier };
  }

  async handleGoogleCallback(
    params: {
      code: string;
      verifier: string;
      roleIntent?: 'student' | 'teacher';
      staffCode?: string;
    },
    meta: RequestMeta = {},
  ) {
    const supabaseUrl =
      envFirst(this.config, 'SUPABASE_URL', 'SELAURA_TARGET_SUPABASE_URL') ??
      this.supabase.url;
    const anonKey =
      envFirst(this.config, 'SUPABASE_ANON_KEY') ??
      this.supabase.anonKey ??
      this.supabase.serviceRoleKey;
    if (!supabaseUrl || !anonKey) {
      throw new BadRequestException('Supabase OAuth configuration is missing');
    }

    const tokenResponse = await fetch(
      `${supabaseUrl.replace(/\/$/, '')}/auth/v1/token?grant_type=pkce`,
      {
        method: 'POST',
        headers: { apikey: anonKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auth_code: params.code,
          code_verifier: params.verifier,
        }),
      },
    );
    if (!tokenResponse.ok) {
      throw new UnauthorizedException('OAuth code exchange failed');
    }
    const session = (await tokenResponse.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      expires_at?: number;
      token_type?: string;
      user?: { id: string; email?: string };
    };
    if (!session.access_token || !session.user?.id || !session.user.email) {
      throw new UnauthorizedException(
        'Invalid OAuth session returned by provider',
      );
    }
    const authUser = await this.supabaseAuth.getUser(session.access_token);
    try {
      return await this.buildGoogleLoginPayload(
        {
          access_token: session.access_token,
          refresh_token: session.refresh_token,
          expires_in: session.expires_in,
          expires_at: session.expires_at,
          token_type: session.token_type,
        },
        {
          id: authUser.id,
          email: session.user.email,
          user_metadata: (authUser.user_metadata ?? {}) as Record<
            string,
            unknown
          >,
        },
        { roleIntent: params.roleIntent, staffCode: params.staffCode },
        meta,
      );
    } catch (error) {
      (error as any).googleResume = {
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
      };
      throw error;
    }
  }

  async resumeGoogleLogin(
    accessToken: string,
    refreshToken: string | undefined,
    opts: { roleIntent?: 'student' | 'teacher'; staffCode?: string } = {},
    meta: RequestMeta = {},
  ) {
    let authUser: SupabaseUser;
    try {
      authUser = await this.supabaseAuth.getUser(accessToken);
    } catch {
      throw new UnauthorizedException(
        'This sign-in attempt has expired. Please start again.',
      );
    }
    if (!authUser?.id || !authUser.email) {
      throw new UnauthorizedException(
        'This sign-in attempt has expired. Please start again.',
      );
    }
    let session: GoogleSessionLike = {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: 3600,
      token_type: 'bearer',
    };
    if (refreshToken) {
      try {
        const refreshed = await this.supabaseAuth.refresh(refreshToken);
        if (refreshed?.access_token) {
          session = {
            access_token: refreshed.access_token,
            refresh_token: refreshed.refresh_token,
            expires_in: refreshed.expires_in,
            expires_at: refreshed.expires_at,
            token_type: refreshed.token_type,
          };
        }
      } catch {
        // Keep the presented access token; it was just verified above.
      }
    }
    return this.buildGoogleLoginPayload(
      session,
      {
        id: authUser.id,
        email: authUser.email,
        user_metadata: (authUser.user_metadata ?? {}) as Record<
          string,
          unknown
        >,
      },
      opts,
      meta,
    );
  }

  async handleGoogleIdToken(
    idToken: string,
    opts: { roleIntent?: 'student' | 'teacher'; staffCode?: string } = {},
    meta: RequestMeta = {},
  ) {
    const identity = await this.verifyGoogleIdToken(idToken);
    let session: GoogleSessionLike;
    let authUser: { id: string; email: string; user_metadata: Record<string, unknown> };
    try {
      const { data, error } = await this.getGoogleAnonClient().auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      });
      if (error || !data.session || !data.user?.id || !data.user.email) {
        throw error ?? new Error('Google ID token sign-in failed');
      }
      session = {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_in: data.session.expires_in,
        expires_at: data.session.expires_at,
        token_type: data.session.token_type,
      };
      authUser = {
        id: data.user.id,
        email: data.user.email,
        user_metadata: (data.user.user_metadata ?? {}) as Record<string, unknown>,
      };
    } catch (error) {
      // Fallback (Google provider disabled in Supabase Auth but tokeninfo
      // verified the identity): create/find the auth user via the admin API
      // and mint a session through a magic-link exchange instead of
      // signInWithIdToken. Typings for signInWithIdToken exist in
      // @supabase/supabase-js 2.120, so this path is only a safety net.
      if (!identity?.email) {
        throw error instanceof UnauthorizedException
          ? error
          : new UnauthorizedException(
              (error as Error)?.message ?? 'Google ID token sign-in failed',
            );
      }
      const minted = await this.mintGoogleSessionFallback(identity);
      session = minted.session;
      authUser = minted.authUser;
    }
    try {
      return await this.buildGoogleLoginPayload(session, authUser, opts, meta);
    } catch (error) {
      (error as any).googleResume = {
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
      };
      throw error;
    }
  }

  async probeGoogleAccount(idToken: string) {
    const identity = await this.verifyGoogleIdToken(idToken);
    let session: GoogleSessionLike | null = null;
    let authUserId: string | null = null;
    let email = identity?.email ?? null;
    try {
      const { data, error } = await this.getGoogleAnonClient().auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
      });
      if (!error && data.session && data.user?.id) {
        authUserId = data.user.id;
        email = data.user.email ?? email;
        session = {
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
          expires_in: data.session.expires_in,
          expires_at: data.session.expires_at,
          token_type: data.session.token_type,
        };
      }
    } catch {
      // tokeninfo identity above is enough to answer existence by email.
    }
    if (!email && !authUserId) {
      throw new UnauthorizedException('Google ID token sign-in failed');
    }
    const account = authUserId
      ? await this.db.maybeOne<{ id: string; status: string }>(
          'select id, status from core.accounts where id = $1',
          [authUserId],
        )
      : null;
    const existing =
      account ??
      (email
        ? await this.db.maybeOne<{ id: string; status: string }>(
            'select id, status from core.accounts where lower(email) = lower($1)',
            [email],
          )
        : null);
    const result: Record<string, unknown> = { exists: Boolean(existing) };
    if (session) {
      // Resume payload: lets the client finish role selection via
      // POST /auth/google/resume without re-verifying with Google.
      result.session = {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_in: session.expires_in,
        expires_at: session.expires_at,
        token_type: session.token_type,
        // Camel duplicates: the global interceptor camelizes snake keys.
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
        expiresIn: session.expires_in,
        expiresAt: session.expires_at,
        tokenType: session.token_type,
      };
      result.accessToken = session.access_token;
      result.refreshToken = session.refresh_token;
    }
    if (existing) {
      const membership = await this.db.maybeOne<{
        persona: string;
        legacy_role: string | null;
        status: string;
      }>(
        `select persona, legacy_role, status from core.institution_memberships
          where account_id = $1
          order by (status = 'active') desc, created_at asc limit 1`,
        [existing.id],
      );
      result.role =
        membership?.legacy_role ??
        (membership ? legacyRoleForPersona(membership.persona) : null);
      result.status = membership?.status ?? existing.status;
    }
    return result;
  }

  async joinDepartmentByCode(user: AuthUser, accessCode: string) {
    const code = accessCode?.trim();
    if (!code) throw new BadRequestException('access_code is required');
    const resolved = await this.resolveStaffCode(code);
    if (!resolved) {
      throw new BadRequestException('Invalid or expired access code');
    }
    if (
      resolved.departmentId &&
      user.departmentId &&
      user.departmentId !== resolved.departmentId
    ) {
      throw new BadRequestException(
        'You are already assigned to a department. Please contact your administrator to change departments.',
      );
    }
    await this.assertInstitutionEmailDomain(user.email, resolved.institutionId);

    const membership =
      user.memberships.find((m) => m.institutionId === resolved.institutionId) ??
      (await this.db.maybeOne<{
        id: string;
        status: string;
        department_id: string | null;
      }>(
        `select id, status, department_id from core.institution_memberships
          where institution_id = $1 and account_id = $2`,
        [resolved.institutionId, user.accountId],
      ));
    if (membership) {
      const status = (membership as any).status as string;
      if (status !== 'active') {
        throw new BadRequestException(
          'Your account is awaiting approval from the institution',
        );
      }
      const currentDepartmentId =
        (membership as any).department_id ??
        (membership as any).departmentId ??
        null;
      if (resolved.departmentId && currentDepartmentId !== resolved.departmentId) {
        await this.db.query(
          'update core.institution_memberships set department_id = $1 where id = $2',
          [resolved.departmentId, (membership as any).id],
        );
      }
    } else {
      const designationId = await this.facultyDesignationId(
        resolved.institutionId,
      );
      await this.insertMembership({
        institutionId: resolved.institutionId,
        accountId: user.accountId,
        persona: 'teaching_staff',
        designationId: designationId as string,
        departmentId: resolved.departmentId,
        status: 'active',
        approvedAt: new Date(),
        barcodeValue: this.generateBarcode('T'),
        yearOfStudy: null,
      });
    }
    this.authContext.invalidate(user.accountId);
    return {
      message: 'Successfully joined department',
      // Snake keys preserved for Edumind clients; the global transform
      // interceptor camelizes them, so camel duplicates are included too.
      department_id: resolved.departmentId,
      departmentId: resolved.departmentId,
      institution_id: resolved.institutionId,
      institutionId: resolved.institutionId,
    };
  }

  async deleteAccount(user: AuthUser) {
    try {
      await this.supabaseAuth.adminDeleteUser(user.accountId);
    } catch (error) {
      throw new BadRequestException(
        `Failed to delete account: ${(error as Error).message}`,
      );
    }
    this.authContext.invalidate(user.accountId);
    return { success: true, message: 'Account deleted successfully' };
  }

  async updateUserProfile(
    user: AuthUser,
    targetUserId: string,
    body: Record<string, any>,
  ) {
    const target = await this.db.maybeOne<{ id: string }>(
      'select id from core.accounts where id = $1',
      [targetUserId],
    );
    if (!target) throw new BadRequestException('Target user not found');

    const callerInstitutionId = user.institutionId;
    const targetMembership = callerInstitutionId
      ? await this.db.maybeOne<{
          id: string;
          legacy_role: string | null;
          persona: string;
        }>(
          `select id, legacy_role, persona from core.institution_memberships
            where account_id = $1 and institution_id = $2`,
          [targetUserId, callerInstitutionId],
        )
      : null;

    if (user.accountId !== targetUserId) {
      assertAdminLike(user);
      if (!callerInstitutionId || !targetMembership) {
        throw new ForbiddenException(
          'Cannot edit users outside your institution',
        );
      }
      const levels: Record<string, number> = {
        institution: 4,
        admin: 3,
        teacher: 2,
        student: 1,
      };
      const targetRole =
        targetMembership.legacy_role ??
        legacyRoleForPersona(targetMembership.persona);
      if ((levels[legacyRoleOf(user) ?? ''] ?? 0) < (levels[targetRole ?? ''] ?? 0)) {
        throw new ForbiddenException(
          'You do not have permission to edit this user',
        );
      }
    }

    const accountFields: string[] = [];
    const accountValues: unknown[] = [];
    const pick = (...keys: string[]) => {
      for (const key of keys) {
        if (body[key] !== undefined) return body[key];
      }
      return undefined;
    };
    const fullName = pick('full_name', 'fullName');
    if (fullName !== undefined) {
      accountFields.push(`full_name = $${accountValues.length + 1}`);
      accountValues.push(String(fullName).trim());
    }
    const phone = pick('phone_number', 'phoneNumber');
    if (phone !== undefined) {
      accountFields.push(`phone_number = $${accountValues.length + 1}`);
      accountValues.push(phone === null ? null : String(phone).trim());
    }
    const avatarNo = pick('avatar_no', 'avatarNo');
    if (avatarNo !== undefined) {
      const value = Number(avatarNo);
      if (!Number.isInteger(value) || value < 1 || value > 15) {
        throw new BadRequestException('Avatar must be between 1 and 15');
      }
      accountFields.push(`avatar_no = $${accountValues.length + 1}`);
      accountValues.push(value);
    }
    if (accountFields.length > 0) {
      accountValues.push(targetUserId);
      await this.db.query(
        `update core.accounts set ${accountFields.join(', ')} where id = $${accountValues.length}`,
        accountValues,
      );
    }

    const membershipFields: string[] = [];
    const membershipValues: unknown[] = [];
    const registerNumber = pick('register_number', 'registerNumber');
    if (registerNumber !== undefined) {
      membershipFields.push(`register_number = $${membershipValues.length + 1}`);
      membershipValues.push(registerNumber);
    }
    const rollNumber = pick('roll_number', 'rollNumber');
    if (rollNumber !== undefined) {
      membershipFields.push(`roll_number = $${membershipValues.length + 1}`);
      membershipValues.push(rollNumber);
    }
    const departmentId = pick('department_id', 'departmentId');
    if (departmentId !== undefined && callerInstitutionId) {
      membershipFields.push(`department_id = $${membershipValues.length + 1}`);
      membershipValues.push(
        await this.resolveDepartmentId(callerInstitutionId, departmentId),
      );
    }
    const legacyRole = pick('legacy_role', 'role');
    if (
      legacyRole !== undefined &&
      ['super_admin', 'institution', 'admin', 'teacher', 'student'].includes(
        legacyRole,
      )
    ) {
      membershipFields.push(`legacy_role = $${membershipValues.length + 1}`);
      membershipValues.push(legacyRole);
    }
    if (membershipFields.length > 0 && targetMembership) {
      membershipValues.push(targetMembership.id);
      await this.db.query(
        `update core.institution_memberships set ${membershipFields.join(', ')} where id = $${membershipValues.length}`,
        membershipValues,
      );
    }

    const password = pick('password');
    if (password) {
      try {
        await this.supabaseAuth.adminUpdateUser(targetUserId, {
          password: String(password),
        });
      } catch (error) {
        throw new BadRequestException((error as Error).message);
      }
    }

    this.authContext.invalidate(targetUserId);
    return { success: true };
  }

  async updateUserApproval(
    user: AuthUser,
    targetUserId: string,
    action: 'approve' | 'reject',
  ) {
    assertAdminLike(user);
    const callerInstitutionId = user.institutionId;
    if (!callerInstitutionId) {
      throw new BadRequestException('An active institution is required');
    }
    const target = await this.db.maybeOne<{
      id: string;
      legacy_role: string | null;
      persona: string;
      department_id: string | null;
      status: string;
    }>(
      `select id, legacy_role, persona, department_id, status
         from core.institution_memberships
        where account_id = $1 and institution_id = $2`,
      [targetUserId, callerInstitutionId],
    );
    if (!target) throw new BadRequestException('Target user not found');

    if (user.accountId !== targetUserId) {
      const levels: Record<string, number> = {
        institution: 4,
        admin: 3,
        teacher: 2,
        student: 1,
      };
      const targetRole =
        target.legacy_role ?? legacyRoleForPersona(target.persona);
      if ((levels[legacyRoleOf(user) ?? ''] ?? 0) < (levels[targetRole ?? ''] ?? 0)) {
        throw new ForbiddenException(
          'You do not have permission to review this user',
        );
      }
    }

    if (target.status !== 'pending') {
      throw new BadRequestException('This account is not awaiting approval');
    }

    if (action === 'approve') {
      await this.db.query(
        `update core.institution_memberships
            set status = 'active', approved_at = now(), approved_by = $1
          where id = $2`,
        [user.accountId, target.id],
      );
      if (target.legacy_role === 'admin' && target.department_id) {
        const department = await this.db.maybeOne<{ hod_account_id: string | null }>(
          'select hod_account_id from core.departments where id = $1',
          [target.department_id],
        );
        if (department && !department.hod_account_id) {
          await this.db.query(
            'update core.departments set hod_account_id = $1 where id = $2',
            [targetUserId, target.department_id],
          );
        }
      }
      this.authContext.invalidate(targetUserId);
      return { success: true, message: 'Account approved' };
    }

    await this.db.query(
      `update core.institution_memberships
          set status = 'rejected', approved_at = null
        where id = $1`,
      [target.id],
    );
    this.authContext.invalidate(targetUserId);
    return { success: true, message: 'Join request declined' };
  }

  async requestPasswordReset(emailRaw?: string | null) {
    const generic = {
      message:
        'If an account exists for this email, password reset instructions have been sent',
    };
    const email = emailRaw?.trim().toLowerCase();
    if (!email) return generic;
    try {
      const account = await this.db.maybeOne<{ id: string }>(
        'select id from core.accounts where lower(email) = lower($1)',
        [email],
      );
      if (account) {
        const frontend =
          envFirst(this.config, 'FRONTEND_URL', 'APP_URL') ??
          'http://localhost:5173';
        await this.supabaseAuth
          .generateRecoveryLink(email, `${frontend.replace(/\/$/, '')}/reset-password`)
          .catch(() => null);
      }
    } catch {
      // Never enumerate accounts: every failure returns the same payload.
    }
    return generic;
  }

  // ─── Google internals ────────────────────────────────────────────────────

  private getGoogleAnonClient(): SupabaseClient {
    if (!this.googleAnonClient) {
      const url = this.supabase.url;
      const key = this.supabase.anonKey ?? this.supabase.serviceRoleKey;
      if (!url || !key) {
        throw new BadRequestException('Supabase URL/key is not configured');
      }
      this.googleAnonClient = createClient(url, key, {
        auth: {
          flowType: 'pkce',
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      });
    }
    return this.googleAnonClient;
  }

  private async verifyGoogleIdToken(
    idToken: string,
  ): Promise<{
    email: string;
    name?: string;
    given_name?: string;
    family_name?: string;
    sub?: string;
  } | null> {
    try {
      const response = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
      );
      if (!response.ok) {
        throw new UnauthorizedException('Invalid Google ID token');
      }
      const data = (await response.json()) as Record<string, any>;
      if (
        data.email_verified === false ||
        data.email_verified === 'false' ||
        !data.email
      ) {
        throw new UnauthorizedException('Invalid Google ID token');
      }
      const allowedAudiences = [
        'GOOGLE_CLIENT_ID',
        'GOOGLE_WEB_CLIENT_ID',
        'GOOGLE_ANDROID_CLIENT_ID',
        'GOOGLE_IOS_CLIENT_ID',
      ]
        .map((name) => envFirst(this.config, name))
        .filter(Boolean);
      if (
        allowedAudiences.length > 0 &&
        data.aud &&
        !allowedAudiences.includes(data.aud)
      ) {
        throw new UnauthorizedException('Invalid Google ID token audience');
      }
      return {
        email: String(data.email).toLowerCase(),
        name: data.name,
        given_name: data.given_name,
        family_name: data.family_name,
        sub: data.sub,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      // Network failure reaching Google: fall back to Supabase verification
      // (signInWithIdToken re-verifies the token) rather than failing sign-in.
      this.logger.warn(
        `Google tokeninfo check unavailable, deferring to Supabase: ${(error as Error).message}`,
      );
      return null;
    }
  }

  private async mintGoogleSessionFallback(identity: {
    email: string;
    name?: string;
  }): Promise<{
    session: GoogleSessionLike;
    authUser: { id: string; email: string; user_metadata: Record<string, unknown> };
  }> {
    const email = identity.email;
    const fullName =
      identity.name ?? email.split('@')[0] ?? 'Google User';
    let authUserId: string | null = null;
    try {
      const created = await this.supabaseAuth.adminCreateUser({
        email,
        emailConfirm: true,
        userMetadata: { full_name: fullName },
      });
      authUserId = created.id;
    } catch {
      const existing = await this.db.maybeOne<{ id: string }>(
        'select id from core.accounts where lower(email) = lower($1)',
        [email],
      );
      authUserId = existing?.id ?? null;
    }
    if (!authUserId) {
      throw new UnauthorizedException('Google ID token sign-in failed');
    }
    const authUser = {
      id: authUserId,
      email,
      user_metadata: { full_name: fullName },
    };
    const link = await this.supabase
      .getAdmin()
      .auth.admin.generateLink({ type: 'magiclink', email });
    const hashedToken = link.data?.properties?.hashed_token;
    if (link.error || !hashedToken) {
      throw new UnauthorizedException(
        'Google provider is not enabled for this project',
      );
    }
    const verified = await this.getGoogleAnonClient().auth.verifyOtp({
      token_hash: hashedToken,
      type: 'magiclink',
    });
    if (verified.error || !verified.data.session) {
      throw new UnauthorizedException(
        'Google provider is not enabled for this project',
      );
    }
    return {
      session: {
        access_token: verified.data.session.access_token,
        refresh_token: verified.data.session.refresh_token,
        expires_in: verified.data.session.expires_in,
        expires_at: verified.data.session.expires_at,
        token_type: verified.data.session.token_type,
      },
      authUser,
    };
  }

  private async resolveStaffCode(code: string): Promise<{
    departmentId: string | null;
    institutionId: string;
  } | null> {
    const normalized = code.trim().toUpperCase();
    if (!normalized) return null;
    const department = await this.db.maybeOne<{
      id: string;
      institution_id: string;
    }>(
      `select id, institution_id from core.departments
        where upper(code) = $1 and is_active = true limit 1`,
      [normalized],
    );
    if (department) {
      return {
        departmentId: department.id,
        institutionId: department.institution_id,
      };
    }
    const institution = await this.db.maybeOne<{ id: string }>(
      `select id from core.institutions
        where upper(invite_code) = $1 limit 1`,
      [normalized],
    );
    if (institution) {
      return { departmentId: null, institutionId: institution.id };
    }
    return null;
  }

  private async institutionDomains(
    institutionId: string,
  ): Promise<string[]> {
    const institution = await this.db.maybeOne<{
      settings: Record<string, any> | null;
    }>('select settings from core.institutions where id = $1', [institutionId]);
    const settings = institution?.settings ?? {};
    const domains =
      settings.allowedEmailDomains ?? settings.allowed_email_domains ?? [];
    return Array.isArray(domains)
      ? domains.filter((d) => typeof d === 'string')
      : [];
  }

  private assertEmailDomainAllowed(email: string, allowedDomains: string[]) {
    if (!allowedDomains || allowedDomains.length === 0) return;
    const emailDomain = email.split('@')[1]?.toLowerCase() || '';
    const matches = allowedDomains.some(
      (d) => d.trim().toLowerCase() === emailDomain,
    );
    if (!matches) {
      throw new BadRequestException(
        `Only emails from ${allowedDomains.join(', ')} can join this institution`,
      );
    }
  }

  private async assertInstitutionEmailDomain(
    email: string,
    institutionId: string,
  ) {
    const domains = await this.institutionDomains(institutionId);
    this.assertEmailDomainAllowed(email, domains);
  }

  private async resolveNewGoogleRole(
    email: string,
    roleIntent?: 'student' | 'teacher',
    staffCode?: string,
  ): Promise<{
    persona: string;
    institutionId: string | null;
    departmentId: string | null;
    status: 'active' | 'pending';
  }> {
    if (!roleIntent) {
      throw new BadRequestException({
        error: 'ROLE_SELECTION_REQUIRED',
        message: 'Choose whether you are a student or a teacher to continue.',
      });
    }
    if (roleIntent === 'student') {
      return {
        persona: 'student',
        institutionId: null,
        departmentId: null,
        status: 'active',
      };
    }
    const code = staffCode?.trim();
    if (!code) {
      throw new BadRequestException({
        error: 'STAFF_CODE_REQUIRED',
        message:
          'Enter the teacher code your HOD shared, or continue as a student.',
      });
    }
    const resolved = await this.resolveStaffCode(code);
    if (!resolved) {
      throw new BadRequestException({
        error: 'INVALID_STAFF_CODE',
        message: 'That teacher code is not valid.',
      });
    }
    await this.assertInstitutionEmailDomain(email, resolved.institutionId);
    return {
      persona: 'teaching_staff',
      institutionId: resolved.institutionId,
      departmentId: resolved.departmentId,
      status: 'pending',
    };
  }

  private async facultyDesignationId(
    institutionId: string,
  ): Promise<string | null> {
    const faculty = await this.db.maybeOne<{ id: string }>(
      `select id from core.designations
        where institution_id = $1 and code = 'FACULTY' and is_active = true
        limit 1`,
      [institutionId],
    );
    if (faculty) return faculty.id;
    const any = await this.db.maybeOne<{ id: string }>(
      `select id from core.designations
        where institution_id = $1 and is_active = true
        order by level_hierarchy, name limit 1`,
      [institutionId],
    );
    return any?.id ?? null;
  }

  private async buildGoogleLoginPayload(
    session: GoogleSessionLike,
    authUser: {
      id: string;
      email: string;
      user_metadata: Record<string, unknown>;
    },
    opts: { roleIntent?: 'student' | 'teacher'; staffCode?: string } = {},
    meta: RequestMeta = {},
  ) {
    const email = authUser.email.toLowerCase().trim();
    const metadata = authUser.user_metadata ?? {};
    const metadataName =
      (typeof metadata.full_name === 'string' && metadata.full_name) ||
      (typeof metadata.name === 'string' && metadata.name) ||
      null;
    const fullName =
      metadataName ?? email.split('@')[0] ?? 'Google User';

    const existingAccount = await this.db.maybeOne<{
      id: string;
      status: string;
    }>('select id, status from core.accounts where id = $1', [authUser.id]);
    if (existingAccount && existingAccount.status !== 'active') {
      throw new UnauthorizedException('This account has been deactivated');
    }

    let resolved: ResolvedGoogleRole | null = null;
    let institutionId: string | null = null;
    if (!existingAccount) {
      resolved = await this.resolveNewGoogleRole(
        email,
        opts.roleIntent,
        opts.staffCode,
      );
      institutionId = resolved.institutionId;
    } else {
      const primary = await this.db.maybeOne<{ institution_id: string }>(
        `select institution_id from core.institution_memberships
          where account_id = $1
          order by (status = 'active') desc, created_at asc limit 1`,
        [authUser.id],
      );
      institutionId = primary?.institution_id ?? null;
    }

    await this.ensureAccount(
      {
        id: authUser.id,
        email,
        user_metadata: {
          ...metadata,
          full_name: metadataName ?? fullName,
        },
      } as SupabaseUser,
      email,
    );

    if (!existingAccount && resolved?.institutionId) {
      const designationId = await this.facultyDesignationId(
        resolved.institutionId,
      );
      const alreadyMember = await this.db.maybeOne(
        `select id from core.institution_memberships
          where institution_id = $1 and account_id = $2`,
        [resolved.institutionId, authUser.id],
      );
      if (!alreadyMember) {
        await this.insertMembership({
          institutionId: resolved.institutionId,
          accountId: authUser.id,
          persona: resolved.persona,
          designationId: designationId as string,
          departmentId: resolved.departmentId,
          status: resolved.status,
          approvedAt: resolved.status === 'active' ? new Date() : null,
          barcodeValue: this.generateBarcode(
            resolved.persona === 'student' ? 'S' : 'T',
          ),
          yearOfStudy: null,
        });
      }
    }

    const user = await this.resolveUser(
      session.access_token,
      institutionId ?? undefined,
    );
    const sessionId = await this.trackSession(authUser.id, institutionId, meta);
    await this.db.query(
      'update core.accounts set last_login_at = now() where id = $1',
      [authUser.id],
    );
    return {
      ...(await this.authResponse(
        user,
        session as SupabaseSession,
        sessionId,
      )),
      isNewProfile: !existingAccount,
    };
  }

  // ─── Internals ───────────────────────────────────────────────────────────

  private async resolveUser(
    accessToken: string,
    institutionId?: string,
  ): Promise<AuthUser> {
    return this.authContext.resolveRequest({
      headers: {
        authorization: `Bearer ${accessToken}`,
        ...(institutionId ? { 'x-institution-id': institutionId } : {}),
      },
    });
  }

  private async authResponse(
    user: AuthUser,
    session: SupabaseSession,
    sessionId: string | null,
  ) {
    return {
      accessToken: session.access_token,
      refreshToken: session.refresh_token,
      expiresIn: session.expires_in,
      tokenType: session.token_type ?? 'bearer',
      // Legacy mobile clients read `data.session.access_token`; keep the
      // flat shape for current clients and add the nested snake_case alias
      // (the transform interceptor preserves `session` subtrees verbatim).
      session: {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_in: session.expires_in,
        token_type: session.token_type ?? 'bearer',
      },
      sessionId,
      user: await this.augmentUser(user),
      permissions: user.permissions,
      capabilities: user.capabilities,
      enabledModules: user.enabledModules,
      memberships: user.memberships,
    };
  }

  private async augmentUser(user: AuthUser) {
    const [committees, extraDesignations] = await Promise.all([
      this.db
        .query<{ committee_id: string }>(
          'select committee_id from core.committee_users where account_id = $1',
          [user.accountId],
        )
        .then((result) => result.rows.map((row) => row.committee_id)),
      this.db
        .query<{ designation_id: string }>(
          'select designation_id from core.designation_users where account_id = $1',
          [user.accountId],
        )
        .then((result) => result.rows.map((row) => row.designation_id)),
    ]);

    return {
      ...user,
      roleId: user.designationId,
      roleName: user.designationName,
      roleIds: [
        ...(user.designationId ? [user.designationId] : []),
        ...extraDesignations,
        ...committees,
      ],
      committeeIds: committees,
      extraDesignationIds: extraDesignations,
      displayName: user.fullName ?? user.email,
    };
  }

  private async trackSession(
    accountId: string,
    institutionId: string | null,
    meta: RequestMeta,
  ): Promise<string | null> {
    const ip = meta.ip && isIP(meta.ip) ? meta.ip : null;
    const row = await this.db.maybeOne<{ id: string }>(
      `insert into core.auth_sessions
         (account_id, institution_id, app, device_id, device_name,
          ip_address, user_agent)
       values ($1, $2, $3, $4, $5, $6, $7)
       returning id`,
      [
        accountId,
        institutionId,
        meta.app ?? null,
        meta.deviceId ?? null,
        meta.deviceName ?? null,
        ip,
        meta.userAgent ?? null,
      ],
    );
    return row?.id ?? null;
  }

  private async resolveInvite(
    code: string,
    dto: JoinOrganizationDto,
    email: string,
  ): Promise<ResolvedInvite> {
    const invitation = await this.db.maybeOne<InvitationRow>(
      'select * from core.invitations where code = $1 limit 1',
      [code],
    );

    if (invitation) {
      if (!invitation.is_active) {
        throw new BadRequestException('This invitation is no longer active');
      }
      if (invitation.expires_at && new Date(invitation.expires_at) < new Date()) {
        throw new BadRequestException('This invitation has expired');
      }
      if (
        invitation.max_uses > 0 &&
        invitation.used_count >= invitation.max_uses
      ) {
        throw new BadRequestException(
          'This invitation has reached its usage limit',
        );
      }
      if (invitation.email && invitation.email.toLowerCase() !== email) {
        throw new BadRequestException(
          'This invitation is reserved for a different email',
        );
      }
      const institution = await this.getInstitution(invitation.institution_id);
      const designation = await this.db.one<{ code: string; name: string }>(
        'select code, name from core.designations where id = $1',
        [invitation.designation_id],
      );
      return {
        institution,
        invitation,
        designationId: invitation.designation_id,
        departmentId: await this.resolveDepartmentId(
          institution.id,
          invitation.department_id ?? dto.departmentId ?? null,
        ),
        designationCode: designation.code,
        designationName: designation.name,
      };
    }

    const institution = await this.db.maybeOne<InstitutionRow>(
      `select * from core.institutions
        where invite_code = $1 and invite_enabled = true
        limit 1`,
      [code],
    );
    if (!institution) throw new NotFoundException('Invalid invite code');

    let designationId = dto.designationId ?? null;
    let designationCode = dto.designationCode?.toUpperCase().trim() || null;
    if (designationId) {
      const row = await this.db.maybeOne<{ id: string; code: string; name: string }>(
        `select id, code, name from core.designations
          where id = $1 and institution_id = $2 and is_active = true`,
        [designationId, institution.id],
      );
      if (!row) {
        throw new BadRequestException(
          'Designation does not belong to this organisation',
        );
      }
      designationCode = row.code;
    } else {
      const requested = designationCode || 'FACULTY';
      const row = await this.db.maybeOne<{ id: string; code: string; name: string }>(
        `select id, code, name from core.designations
          where institution_id = $1 and code = $2 and is_active = true
          limit 1`,
        [institution.id, requested],
      );
      if (!row) {
        throw new BadRequestException(
          `Designation "${requested}" does not exist in this organisation`,
        );
      }
      designationId = row.id;
      designationCode = row.code;
    }

    const designation = await this.db.one<{ code: string; name: string }>(
      'select code, name from core.designations where id = $1',
      [designationId],
    );

    return {
      institution,
      invitation: null,
      designationId: designationId as string,
      departmentId: await this.resolveDepartmentId(
        institution.id,
        dto.departmentId ?? null,
      ),
      designationCode: designation.code ?? designationCode ?? 'FACULTY',
      designationName: designation.name,
    };
  }

  private resolvePersona(
    dto: JoinOrganizationDto,
    designationCode: string,
  ): string {
    if (dto.category === 'STUDENT') return 'student';
    if (dto.category === 'TEACHING_STAFF') return 'teaching_staff';
    if (dto.category === 'NON_TEACHING_STAFF') return 'non_teaching_staff';
    return personaForDesignation(designationCode);
  }

  private async resolveDepartmentId(
    institutionId: string,
    departmentId: string | null,
  ): Promise<string | null> {
    if (!departmentId) return null;
    const row = await this.db.maybeOne(
      `select id from core.departments
        where id = $1 and institution_id = $2 and is_active = true`,
      [departmentId, institutionId],
    );
    if (!row) {
      throw new BadRequestException(
        'Department does not belong to this organisation',
      );
    }
    return departmentId;
  }

  private async insertMembership(input: {
    institutionId: string;
    accountId: string;
    persona: string;
    designationId: string;
    departmentId: string | null;
    status: string;
    approvedAt: Date | null;
    barcodeValue: string;
    yearOfStudy: number | null;
  }) {
    const row = await this.db.maybeOne(
      `insert into core.institution_memberships
         (institution_id, account_id, persona, legacy_role, designation_id,
          department_id, status, barcode_value, year_of_study, approved_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       returning id, institution_id, account_id, persona, legacy_role,
                 designation_id, department_id, status, barcode_value,
                 year_of_study, approved_at`,
      [
        input.institutionId,
        input.accountId,
        input.persona,
        legacyRoleForPersona(input.persona),
        input.designationId,
        input.departmentId,
        input.status,
        input.barcodeValue,
        input.yearOfStudy,
        input.approvedAt,
      ],
    );
    return row;
  }

  private async consumeInvitation(invitation: InvitationRow | null) {
    if (!invitation) return;
    await this.db.query(
      'update core.invitations set used_count = used_count + 1 where id = $1',
      [invitation.id],
    );
  }

  private async getInstitution(id: string): Promise<InstitutionRow> {
    return this.db.one<InstitutionRow>(
      'select * from core.institutions where id = $1',
      [id],
    );
  }

  private async institutionIdForCode(code: string): Promise<string> {
    const invitation = await this.db.maybeOne<{ institution_id: string }>(
      'select institution_id from core.invitations where code = $1 limit 1',
      [code],
    );
    if (invitation) return invitation.institution_id;
    const institution = await this.db.maybeOne<{ id: string }>(
      'select id from core.institutions where invite_code = $1 limit 1',
      [code],
    );
    if (!institution) throw new NotFoundException('Invalid invite code');
    return institution.id;
  }

  private autoApproves(institution: InstitutionRow): boolean {
    return institution.settings?.autoApproveMembers === true;
  }

  private accountExists(email: string): Promise<boolean> {
    return this.db
      .query('select 1 from core.accounts where lower(email) = lower($1)', [
        email,
      ])
      .then((result) => (result.rowCount ?? 0) > 0);
  }

  private async ensureAccount(
    authUser: SupabaseUser,
    email: string,
  ): Promise<{ id: string; status: string }> {
    const existing = await this.db.maybeOne<{ id: string; status: string }>(
      'select id, status from core.accounts where id = $1',
      [authUser.id],
    );
    if (existing) return existing;

    const metadata = (authUser.user_metadata ?? {}) as Record<string, any>;
    const fullName =
      (typeof metadata.full_name === 'string' && metadata.full_name.trim()) ||
      null;
    await this.insertAccount({
      id: authUser.id,
      email,
      fullName,
      phoneNumber:
        (typeof metadata.phone_number === 'string' && metadata.phone_number) ||
        null,
    });
    return this.db.one<{ id: string; status: string }>(
      'select id, status from core.accounts where id = $1',
      [authUser.id],
    );
  }

  private async insertAccount(input: {
    id: string;
    email: string;
    fullName: string | null;
    phoneNumber: string | null;
  }) {
    await this.db.query(
      `insert into core.accounts
         (id, email, full_name, phone_number)
       values ($1, $2, $3, $4)
       on conflict (id) do nothing`,
      [input.id, input.email, input.fullName, input.phoneNumber],
    );
  }

  private mapAuthProvisioningError(error: unknown): Error {
    const message = (error as Error)?.message ?? 'Could not create login';
    if (/already|exists|registered/i.test(message)) {
      return new ConflictException('An account with this email already exists');
    }
    return new BadRequestException(message);
  }

  private slugify(input: string): string {
    return input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80);
  }

  private generateCode(length = 8): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let index = 0; index < length; index += 1) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return code;
  }

  private generateBarcode(prefix = 'M'): string {
    return `${prefix}${this.generateCode(7)}`;
  }

  private normalizeInviteCode(raw: string): string {
    let code = (raw ?? '').trim();
    if (code.includes('/')) {
      code = code.split('/').filter(Boolean).pop() ?? '';
    }
    return code.split(/[?#]/)[0].replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  }

  private async uniqueSlug(base: string, client: any): Promise<string> {
    let slug = base;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const hit = await client.query(
        'select 1 from core.institutions where slug = $1 limit 1',
        [slug],
      );
      if ((hit.rowCount ?? 0) === 0) return slug;
      slug = `${base}-${this.generateCode(4).toLowerCase()}`;
    }
    return `${base}-${Date.now().toString(36)}`;
  }

  private async uniqueInviteCode(client: any): Promise<string> {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const code = this.generateCode(8);
      const orgHit = await client.query(
        'select 1 from core.institutions where invite_code = $1 limit 1',
        [code],
      );
      const inviteHit = await client.query(
        'select 1 from core.invitations where code = $1 limit 1',
        [code],
      );
      if (orgHit.rowCount === 0 && inviteHit.rowCount === 0) return code;
    }
    return this.generateCode(12);
  }
}
