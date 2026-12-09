import { ConfigService } from '@nestjs/config';

/**
 * Reads the first non-empty environment value. The monorepo `.env` uses
 * SELAURA_TARGET_* names for the shared migration/API credentials while the
 * API itself speaks in generic names (DATABASE_URL, SUPABASE_URL, ...).
 */
export function envFirst(
  config: ConfigService,
  ...names: string[]
): string | null {
  for (const name of names) {
    const value = config.get<string>(name);
    if (value !== undefined && value !== null && `${value}`.trim() !== '') {
      return `${value}`.trim();
    }
  }
  return null;
}

export function databaseUrl(config: ConfigService): string {
  const value = envFirst(config, 'DATABASE_URL', 'SELAURA_TARGET_DATABASE_URL');
  if (!value) throw new Error('DATABASE_URL is not configured');
  return value;
}

export function supabaseUrl(config: ConfigService): string {
  const value = envFirst(
    config,
    'SUPABASE_URL',
    'SELAURA_TARGET_SUPABASE_URL',
  );
  if (!value) throw new Error('SUPABASE_URL is not configured');
  return value.replace(/\/$/, '');
}

export function supabaseServiceRoleKey(config: ConfigService): string {
  const value = envFirst(
    config,
    'SUPABASE_SERVICE_ROLE_KEY',
    'SELAURA_TARGET_SERVICE_ROLE_KEY',
  );
  if (!value) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured');
  return value;
}
