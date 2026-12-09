/**
 * @selaura/api-client - TanStack Query Client Configuration
 * 
 * Provides a pre-configured QueryClient that can be used across all Selaura apps.
 * Configuration includes:
 * - Default refetch intervals
 * - Retry behavior
 * - Cache time settings
 * - Refetch on window focus
 * - Refetch on reconnect
 */

import {
  QueryClient,
  QueryClientOptions,
  useQueryClient as useReactQueryQueryClient,
} from '@tanstack/react-query';

/**
 * Default QueryClient options for the Selaura platform.
 * 
 * These settings balance:
 * - Freshness (polling/stale times)
 * - Performance (cache retention)
 * - Network efficiency (reduced redundant requests)
 * - Offline support (persisted cache)
 */
const queryClientOptions: QueryClientOptions = {
  defaultOptions: {
    queries: {
      // Refetch when app regains focus (user returns from background)
      refetchOnWindowFocus: true,

      // Do NOT refetch on reconnection to avoid unnecessary traffic
      // Use manual refresh or specific refetch triggers instead
      refetchOnReconnect: false,

      // Retry failed requests up to 2 times
      retry: 2,

      // Wait 1000ms before retrying
      retryDelay: (attemptIndex: number) => Math.min(1000 * 2 ** attemptIndex, 30000),

      // staleTime: How long data is considered fresh after arrival
      // - Longer = less network calls, potentially stale data
      // - Shorter = always fresh, more network calls
      staleTime: 1000 * 60 * 5, // 5 minutes

      // cacheTime: How long data is kept in cache after refetch
      // - If false, data is removed immediately after refetch
      // - If number, data stays that long in cache
      // - Important for offline: data persists if app goes offline
      cacheTime: 1000 * 60 * 10, // 10 minutes

      // networkTimeout: Abort requests after this long (ms)
      networkTimeout: 10_000,

      // Refetch interval for background/online scenarios
      // Set to false to disable periodic polling
      refetchInterval: false,

      // Join all promises when one is settling
      joinAllOnError: true,
    },

    mutations: {
      // Retry failed mutations up to 2 times
      retry: 2,

      // retryDelay for mutations
      retryDelay: (attemptIndex: number) => Math.min(1000 * 2 ** attemptIndex, 30000),
    },
  }),

  // Persist query client state to localStorage/sessionStorage
  // Important for offline support and tab persistence
  persistence: {
    key: 'selaura-query-client',
    // Store in localStorage for tab persistence
    // Can be changed to sessionStorage for per-session only
    storage: typeof window !== 'undefined' ? localStorage : undefined,
  },
};

/**
 * Create and export the QueryClient instance.
 */
export const queryClient = new QueryClient(queryClientOptions);

/**
 * Hook to access the query client from anywhere in the app.
 * Used for manual refetching, invalidation, etc.
 */
export const useQueryClient = () => useReactQueryQueryClient();

/**
 * Helper: Invalidate queries for a specific key.
 * Useful when data is updated by another source (e.g., after form submission).
 * 
 * @param key - The query key to invalidate
 */
export const invalidateQuery = (key: string | Array<string>) => {
  queryClient.invalidateQueries(key);
};

/** 
 * Helper: Invalidate all queries matching a pattern.
 * Useful after login/role change to refresh permissions/capabilities.
 */
export const invalidateAll = () => {
  queryClient.invalidateQueries({ queryKey: ['*'] });
};