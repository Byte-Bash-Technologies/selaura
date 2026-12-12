import {
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createRemoteJWKSet,
  jwtVerify,
  JWTVerifyGetKey,
  JWTPayload,
} from 'jose';
import { DatabaseService } from '../../database/database.service';
import { RbacService } from '../rbac/rbac.service';
import {
  AuthUser,
  MembershipSummary,
} from '../../common/interfaces/auth-user.interface';
import { envFirst, supabaseUrl } from '../../common/utils/env';
import { splitName } from '../../common/utils/display-name';
import { legacyRoleForPersona } from './designations.constants';

interface AccountRow {
  id: string;
  email: string;
  full_name: string | null;
  phone_number: string | null;
  avatar_no: number;
  is_platform_admin: boolean;
  status: string;
}

interface MembershipRow {
  id: string;
  institution_id: string;
  institution_name: string;
  institution_slug: string;
  institution_settings: Record<string, any> | null;
  persona: string;
  legacy_role: string | null;
  status: string;
  designation_id: string | null;
  designation_code: string | null;
  designation_name: string | null;
  department_id: string | null;
  department_name: string | null;
  cohort_id: string | null;
  barcode_value: string | null;
  register_number: string | null;
  roll_number: string | null;
  year_of_study: number | null;
}

interface CacheEntry {
  expiresAt: number;
  user: AuthUser;
}

@Injectable()
export class AuthContextService {
  private readonly logger = new Logger(AuthContextService.name);
  private jwks: JWTVerifyGetKey | null = null;
  private jwksUrl: string | null = null;
  private readonly cache = new Map<string, CacheEntry>();
  private readonly cacheTtlMs: number;

  constructor(
    private readonly config: ConfigService,
    private readonly db: DatabaseService,
    private readonly rbac: RbacService,
  ) {
    this.cacheTtlMs =
      Number(envFirst(config, 'AUTH_CACHE_TTL_SECONDS') ?? 30) * 1000;
  }

  extractToken(request: any): string | null {
    const header = request?.headers?.authorization;
    if (typeof header === 'string' && header.startsWith('Bearer ')) {
      return header.slice(7).trim() || null;
    }
    const cookieToken =
      request?.cookies?.['sb-access-token'] ??
      request?.cookies?.['selaura-access-token'];
    return typeof cookieToken === 'string' && cookieToken.trim()
      ? cookieToken.trim()
      : null;
  }

  async resolveRequest(request: any): Promise<AuthUser> {
    const token = this.extractToken(request);
    if (!token) {
      throw new UnauthorizedException('Missing authentication token');
    }
    const claims = await this.verifyToken(token);
    const requestedInstitutionId =
      (request?.headers?.['x-institution-id'] as string | undefined)?.trim() ||
      null;

    const cacheKey = `${claims.sub}:${requestedInstitutionId ?? '-'}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return { ...cached.user, accessToken: token };
    }

    const user = await this.buildUser(claims, token, requestedInstitutionId);
    this.cache.set(cacheKey, {
      user,
      expiresAt: Date.now() + this.cacheTtlMs,
    });
    return user;
  }

  invalidate(accountId: string) {
    for (const key of [...this.cache.keys()]) {
      if (key.startsWith(`${accountId}:`)) this.cache.delete(key);
    }
  }

  async verifyToken(token: string): Promise<JWTPayload & { sub: string }> {
    const issuer =
      envFirst(this.config, 'JWT_ISSUER') ??
      `${supabaseUrl(this.config)}/auth/v1`;
    const audience = envFirst(this.config, 'JWT_AUDIENCE') ?? 'authenticated';
    const secret = envFirst(this.config, 'SUPABASE_JWT_SECRET');

    try {
      if (secret) {
        const { payload } = await jwtVerify(
          token,
          new TextEncoder().encode(secret),
          { issuer, audience },
        );
        return payload as JWTPayload & { sub: string };
      }

      const jwksUrl =
        envFirst(this.config, 'SUPABASE_JWKS_URL') ??
        `${supabaseUrl(this.config)}/auth/v1/.well-known/jwks.json`;
      if (!this.jwks || this.jwksUrl !== jwksUrl) {
        this.jwks = createRemoteJWKSet(new URL(jwksUrl));
        this.jwksUrl = jwksUrl;
      }
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer,
        audience,
      });
      return payload as JWTPayload & { sub: string };
    } catch (error) {
      this.logger.debug(`JWT verification failed: ${(error as Error).message}`);
      throw new UnauthorizedException('Invalid or expired authentication token');
    }
  }

  private async buildUser(
    claims: JWTPayload & { sub: string },
    accessToken: string,
    requestedInstitutionId: string | null,
  ): Promise<AuthUser> {
    if (!claims.sub) {
      throw new UnauthorizedException('Authentication token has no subject');
    }
    const account = await this.loadOrCreateAccount(claims);
    if (account.status !== 'active') {
      throw new UnauthorizedException('This account has been deactivated');
    }

    const memberships = await this.loadMemberships(account.id);
    const selected = this.selectMembership(
      memberships,
      requestedInstitutionId,
      account.is_platform_admin,
    );

    const persona =
      selected?.persona ??
      (account.is_platform_admin ? 'platform_admin' : null);
    const legacyRole =
      selected?.legacy_role ??
      (persona ? legacyRoleForPersona(persona) : null);

    const resolution = await this.rbac.resolve({
      accountId: account.id,
      institutionId: selected?.institution_id ?? null,
      persona,
      legacyRole,
      designationCode: selected?.designation_code ?? null,
      isPlatformAdmin: account.is_platform_admin,
    });

    const enabledModules = selected
      ? await this.loadEnabledModules(selected.institution_id)
      : [];

    const nameParts = splitName(account.full_name);
    const designationName = selected?.designation_name ?? null;

    return {
      id: account.id,
      accountId: account.id,
      email: account.email,
      fullName: account.full_name,
      firstName: nameParts.firstName,
      lastName: nameParts.lastName,
      phoneNumber: account.phone_number,
      avatarNo: account.avatar_no,
      isPlatformAdmin: account.is_platform_admin,
      status: account.status,

      institutionId: selected?.institution_id ?? null,
      institutionName: selected?.institution_name ?? null,
      institutionSlug: selected?.institution_slug ?? null,
      institutionSettings: selected?.institution_settings ?? {},

      membershipId: selected?.id ?? null,
      persona,
      legacyRole,
      role: legacyRole,
      designationId: selected?.designation_id ?? null,
      designationCode: selected?.designation_code ?? null,
      designationName,
      designation: designationName,
      roleName: designationName,
      departmentId: selected?.department_id ?? null,
      departmentName: selected?.department_name ?? null,
      cohortId: selected?.cohort_id ?? null,
      barcodeValue: selected?.barcode_value ?? null,
      registerNumber: selected?.register_number ?? null,
      rollNumber: selected?.roll_number ?? null,
      membershipStatus: selected?.status ?? null,

      memberships: memberships.map((row) => ({
        id: row.id,
        institutionId: row.institution_id,
        institutionName: row.institution_name,
        institutionSlug: row.institution_slug,
        persona: row.persona,
        legacyRole: row.legacy_role,
        status: row.status,
        designationId: row.designation_id,
        designationCode: row.designation_code,
        designationName: row.designation_name,
        departmentId: row.department_id,
        departmentName: row.department_name,
        cohortId: row.cohort_id,
        barcodeValue: row.barcode_value,
        registerNumber: row.register_number,
        rollNumber: row.roll_number,
        yearOfStudy: row.year_of_study,
      })),

      capabilities: resolution.capabilities,
      permissions: resolution.permissions,
      enabledModules,
      accessToken,
    };
  }

  private selectMembership(
    memberships: MembershipRow[],
    requestedInstitutionId: string | null,
    isPlatformAdmin: boolean,
  ): MembershipRow | null {
    if (requestedInstitutionId) {
      const match = memberships.find(
        (row) => row.institution_id === requestedInstitutionId,
      );
      if (!match) {
        if (isPlatformAdmin) return null;
        throw new ForbiddenException({
          code: 'NO_MEMBERSHIP',
          message: 'You are not a member of the requested institution',
        });
      }
      return match;
    }
    const active = memberships.find((row) => row.status === 'active');
    return active ?? memberships[0] ?? null;
  }

  private async loadOrCreateAccount(
    claims: JWTPayload & { sub: string },
  ): Promise<AccountRow> {
    const existing = await this.db.maybeOne<AccountRow>(
      `select id, email, full_name, phone_number, avatar_no,
              is_platform_admin, status
         from core.accounts where id = $1`,
      [claims.sub],
    );
    if (existing) return existing;

    const metadata = (claims.user_metadata ?? {}) as Record<string, any>;
    const appMetadata = (claims.app_metadata ?? {}) as Record<string, any>;
    const email =
      (typeof claims.email === 'string' && claims.email.trim()) ||
      (typeof metadata.email === 'string' && metadata.email.trim()) ||
      null;
    if (!email) {
      throw new UnauthorizedException(
        'Cannot provision an account without an email address',
      );
    }

    const fullName =
      (typeof metadata.full_name === 'string' && metadata.full_name.trim()) ||
      (typeof metadata.name === 'string' && metadata.name.trim()) ||
      null;
    const phone =
      (typeof claims.phone === 'string' && claims.phone) ||
      (typeof metadata.phone_number === 'string' && metadata.phone_number) ||
      null;
    const avatarNo = Math.min(
      15,
      Math.max(1, Number(metadata.avatar_no) || 1),
    );
    const isPlatformAdmin =
      appMetadata.selaura_role === 'platform_admin' ||
      appMetadata.is_platform_admin === true;

    const created = await this.db.maybeOne<AccountRow>(
      `insert into core.accounts
         (id, email, full_name, phone_number, avatar_no, is_platform_admin)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (id) do nothing
       returning id, email, full_name, phone_number, avatar_no,
                 is_platform_admin, status`,
      [claims.sub, email.toLowerCase(), fullName, phone, avatarNo, isPlatformAdmin],
    );
    if (created) {
      this.logger.log(`Provisioned core.accounts row for ${email}`);
      return created;
    }
    return this.db.one<AccountRow>(
      `select id, email, full_name, phone_number, avatar_no,
              is_platform_admin, status
         from core.accounts where id = $1`,
      [claims.sub],
    );
  }

  private loadMemberships(accountId: string): Promise<MembershipRow[]> {
    return this.db
      .query<MembershipRow>(
        `select m.id,
                m.institution_id,
                i.name  as institution_name,
                i.slug  as institution_slug,
                i.settings as institution_settings,
                m.persona,
                m.legacy_role,
                m.status,
                m.designation_id,
                d.code  as designation_code,
                d.name  as designation_name,
                m.department_id,
                dep.name as department_name,
                m.cohort_id,
                m.barcode_value,
                m.register_number,
                m.roll_number,
                m.year_of_study
           from core.institution_memberships m
           join core.institutions i on i.id = m.institution_id
           left join core.designations d on d.id = m.designation_id
           left join core.departments dep on dep.id = m.department_id
          where m.account_id = $1
          order by (m.status = 'active') desc, m.created_at asc`,
        [accountId],
      )
      .then((result) => result.rows);
  }

  private loadEnabledModules(institutionId: string): Promise<string[]> {
    return this.db
      .query<{ module_key: string }>(
        `select module_key
           from core.institution_entitlements
          where institution_id = $1
            and is_enabled = true
            and disabled_at is null`,
        [institutionId],
      )
      .then((result) => result.rows.map((row) => row.module_key));
  }

  /** Bootstrap payload for `GET /auth/me` (docs/05 contract). */
  async bootstrap(user: AuthUser) {
    const activeMembership =
      user.memberships.find((m) => m.id === user.membershipId) ?? null;

    let subscription: Record<string, any> | null = null;
    let usage: Record<string, any> | null = null;
    if (user.institutionId) {
      const [subscriptionRow, usageRow] = await Promise.all([
        this.db.maybeOne(
          `select s.status, s.current_period_start, s.current_period_end,
                  p.code as plan_code, p.name as plan_name,
                  p.max_students, p.max_staff, p.ai_tokens_monthly,
                  p.storage_bytes, p.included_modules
             from core.institution_subscriptions s
             join core.saas_plans p on p.id = s.plan_id
            where s.institution_id = $1
            order by s.created_at desc
            limit 1`,
          [user.institutionId],
        ),
        this.db.maybeOne(
          `select period_start, ai_tokens_used, storage_bytes_used, active_seats
             from core.institution_usage_counters
            where institution_id = $1
            order by period_start desc
            limit 1`,
          [user.institutionId],
        ),
      ]);
      subscription = subscriptionRow;
      usage = usageRow;
    }

    return {
      // Legacy/mobile clients read `data.user` from GET /auth/me (same
      // shape as the login/register `user`); keep the bootstrap sections
      // below for current clients and add the alias for compatibility.
      user,
      account: {
        id: user.accountId,
        email: user.email,
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
        avatarNo: user.avatarNo,
        isPlatformAdmin: user.isPlatformAdmin,
        status: user.status,
      },
      activeMembership,
      memberships: user.memberships,
      capabilities: user.capabilities,
      enabledModules: user.enabledModules,
      quotas: {
        subscription,
        usage,
      },
    };
  }
}
