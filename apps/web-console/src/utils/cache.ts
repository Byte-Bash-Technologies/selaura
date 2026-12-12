/**
 * Simple sessionStorage cache with TTL.
 * Purpose: stale-while-revalidate pattern for API responses.
 * - Serve cached data instantly on navigation
 * - Revalidate in background after TTL expires
 * - Invalidate on mutations (creates/updates)
 */

interface CacheEntry<T> {
  data: T;
  ts: number; // epoch ms
}

export function cacheGet<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const entry: CacheEntry<T> = JSON.parse(raw);
    return entry.data;
  } catch {
    return null;
  }
}

export function cacheGetWithAge<T>(key: string, ttlMs: number): { data: T; stale: boolean } | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const entry: CacheEntry<T> = JSON.parse(raw);
    const stale = Date.now() - entry.ts > ttlMs;
    return { data: entry.data, stale };
  } catch {
    return null;
  }
}

export function cacheSet<T>(key: string, data: T): void {
  try {
    const entry: CacheEntry<T> = { data, ts: Date.now() };
    sessionStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // sessionStorage full or unavailable — silently skip
  }
}

export function cacheDelete(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {}
}

export function cacheDeleteByPrefix(prefix: string): void {
  try {
    const keys = Object.keys(sessionStorage).filter(k => k.startsWith(prefix));
    keys.forEach(k => sessionStorage.removeItem(k));
  } catch {}
}

// ---- Named cache keys ----
export const CACHE_KEYS = {
  hierarchy: 'selaura-hierarchy',
  dashboardStats: (filter: string) => `selaura-dash-stats-${filter}`,
};

// ---- TTLs ----
export const TTL = {
  hierarchy: 60_000,      // 60 seconds
  dashboardStats: 30_000, // 30 seconds
};
