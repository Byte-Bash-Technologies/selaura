import {
  BadGatewayException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  envFirst,
  supabaseServiceRoleKey,
  supabaseUrl,
} from '../common/utils/env';

export interface SupabaseSession {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  expires_at?: number;
  token_type: string;
  user?: SupabaseUser;
}

export interface SupabaseUser {
  id: string;
  email?: string;
  phone?: string;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
  created_at?: string;
  last_sign_in_at?: string;
}

/**
 * Thin GoTrue REST wrapper. We intentionally do not use supabase-js auth for
 * password flows so the API can run with only a service-role key in
 * environments where an anon key has not been configured yet.
 */
@Injectable()
export class SupabaseAuthService {
  private readonly logger = new Logger(SupabaseAuthService.name);
  private readonly url: string;
  private readonly serviceKey: string;
  private readonly anonKey: string;

  constructor(private readonly config: ConfigService) {
    this.url = (envFirst(config, 'SUPABASE_URL', 'SELAURA_TARGET_SUPABASE_URL') ?? '').replace(/\/$/, '');
    this.serviceKey = this.url ? supabaseServiceRoleKey(config) : '';
    this.anonKey =
      this.config.get<string>('SUPABASE_ANON_KEY') || this.serviceKey;

    if (!this.url || !this.serviceKey) {
      this.logger.warn('Supabase auth is not fully configured');
    }
  }

  private assertConfigured() {
    if (!this.url || !this.serviceKey) {
      throw new BadGatewayException('Supabase auth is not configured');
    }
  }

  private async request<T>(
    path: string,
    init: RequestInit,
    token?: string,
  ): Promise<T> {
    this.assertConfigured();
    const headers: Record<string, string> = {
      apikey: this.serviceKey,
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${this.url}${path}`, { ...init, headers });
    const text = await response.text();
    let payload: any = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = { message: text };
      }
    }
    if (!response.ok) {
      const message =
        payload?.msg ||
        payload?.message ||
        payload?.error_description ||
        payload?.error ||
        `Supabase auth request failed (${response.status})`;
      if (response.status === 400 || response.status === 401) {
        throw new UnauthorizedException(message);
      }
      throw new BadGatewayException(message);
    }
    return payload as T;
  }

  async signUp(input: {
    email: string;
    password: string;
    fullName?: string;
    metadata?: Record<string, unknown>;
  }): Promise<{ user: SupabaseUser | null; session: SupabaseSession | null }> {
    const payload = await this.request<any>(
      '/auth/v1/signup',
      {
        method: 'POST',
        headers: { apikey: this.anonKey },
        body: JSON.stringify({
          email: input.email,
          password: input.password,
          data: {
            full_name: input.fullName ?? undefined,
            ...(input.metadata ?? {}),
          },
        }),
      },
    );
    return {
      user: payload?.user ?? null,
      session: payload?.access_token
        ? {
            access_token: payload.access_token,
            refresh_token: payload.refresh_token,
            expires_in: payload.expires_in,
            expires_at: payload.expires_at,
            token_type: payload.token_type ?? 'bearer',
            user: payload.user,
          }
        : null,
    };
  }

  async signInWithPassword(
    email: string,
    password: string,
  ): Promise<SupabaseSession> {
    return this.request<SupabaseSession>(
      '/auth/v1/token?grant_type=password',
      {
        method: 'POST',
        headers: { apikey: this.anonKey },
        body: JSON.stringify({ email, password }),
      },
    );
  }

  async refresh(refreshToken: string): Promise<SupabaseSession> {
    return this.request<SupabaseSession>(
      '/auth/v1/token?grant_type=refresh_token',
      {
        method: 'POST',
        headers: { apikey: this.anonKey },
        body: JSON.stringify({ refresh_token: refreshToken }),
      },
    );
  }

  async getUser(accessToken: string): Promise<SupabaseUser> {
    return this.request<SupabaseUser>(
      '/auth/v1/user',
      { method: 'GET' },
      accessToken,
    );
  }

  async signOut(accessToken: string): Promise<void> {
    try {
      await this.request(
        '/auth/v1/logout',
        { method: 'POST' },
        accessToken,
      );
    } catch (error) {
      // A revoked/expired token should not prevent local logout.
      this.logger.debug(`Supabase signOut: ${(error as Error).message}`);
    }
  }

  async adminCreateUser(input: {
    email: string;
    password?: string;
    emailConfirm?: boolean;
    userMetadata?: Record<string, unknown>;
    appMetadata?: Record<string, unknown>;
  }): Promise<SupabaseUser> {
    const payload = await this.request<any>('/auth/v1/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        email: input.email,
        password: input.password,
        email_confirm: input.emailConfirm ?? true,
        user_metadata: input.userMetadata ?? {},
        app_metadata: input.appMetadata ?? {},
      }),
    });
    return payload?.user ?? payload;
  }

  async adminUpdateUser(
    userId: string,
    input: {
      email?: string;
      password?: string;
      userMetadata?: Record<string, unknown>;
      appMetadata?: Record<string, unknown>;
      banDuration?: string;
    },
  ): Promise<SupabaseUser> {
    return this.request<SupabaseUser>(
      `/auth/v1/admin/users/${userId}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          email: input.email,
          password: input.password,
          user_metadata: input.userMetadata,
          app_metadata: input.appMetadata,
          ban_duration: input.banDuration,
        }),
      },
    );
  }

  async adminDeleteUser(userId: string): Promise<void> {
    await this.request(`/auth/v1/admin/users/${userId}`, { method: 'DELETE' });
  }

  async adminGetUser(userId: string): Promise<SupabaseUser> {
    return this.request<SupabaseUser>(
      `/auth/v1/admin/users/${userId}`,
      { method: 'GET' },
    );
  }

  async generateMagicLink(
    email: string,
    redirectTo?: string,
  ): Promise<string | null> {
    const payload = await this.request<any>('/auth/v1/admin/generate_link', {
      method: 'POST',
      body: JSON.stringify({
        type: 'magiclink',
        email,
        redirect_to: redirectTo,
      }),
    });
    return payload?.action_link ?? null;
  }

  /** Admin recovery link (Edumind compat: POST /auth/reset-password-request). */
  async generateRecoveryLink(
    email: string,
    redirectTo?: string,
  ): Promise<string | null> {
    const payload = await this.request<any>('/auth/v1/admin/generate_link', {
      method: 'POST',
      body: JSON.stringify({
        type: 'recovery',
        email,
        redirect_to: redirectTo,
      }),
    });
    return payload?.action_link ?? null;
  }
}
