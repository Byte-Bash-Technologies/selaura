import { create } from 'zustand';
import { Class } from '../types';
import { classService } from '../services/dataService';
import { useAuthStore } from './authStore';

/** Classes per page for the paginated `/student/enrollments` endpoint. */
export const ENROLLMENTS_PAGE_SIZE = 21;

/** How long a cached first page is considered fresh before a focus refetch. */
const CACHE_TTL_MS = 60_000;

interface EnrollmentState {
    /** Enrollments loaded so far (page 1..n merged, de-duplicated). */
    enrollments: Class[];
    /** Highest page loaded. 0 means nothing loaded yet. */
    page: number;
    hasMore: boolean;
    total: number;
    /** First page is loading and there is nothing cached to show. */
    loading: boolean;
    loadingMore: boolean;
    error: string;
    updatedAt: number;
    userId: string | null;

    /**
     * Load (or reuse) the first page. Cached data younger than the TTL is
     * returned without a request. Pass `{ force: true }` for pull-to-refresh.
     */
    loadFirstPage: (options?: { force?: boolean }) => Promise<void>;
    /** Append the next page. No-op while loading or when the list is complete. */
    loadMore: () => Promise<void>;
    reset: () => void;
}

// Module-level in-flight guards so Home / My Classes / Chat mounting at the
// same time share a single request instead of firing one each.
let firstPageInFlight: Promise<void> | null = null;
let loadMoreInFlight: Promise<void> | null = null;

export const useEnrollmentStore = create<EnrollmentState>((set, get) => ({
    enrollments: [],
    page: 0,
    hasMore: true,
    total: 0,
    loading: false,
    loadingMore: false,
    error: '',
    updatedAt: 0,
    userId: null,

    loadFirstPage: async ({ force = false } = {}) => {
        const userId = useAuthStore.getState().user?.id ?? null;
        const state = get();

        // A different account signed in: drop the previous student's cache.
        if (state.userId !== userId) {
            set({
                enrollments: [],
                page: 0,
                hasMore: true,
                total: 0,
                error: '',
                updatedAt: 0,
                userId,
            });
        } else if (!force && state.updatedAt && Date.now() - state.updatedAt < CACHE_TTL_MS) {
            return; // cache hit
        }

        if (firstPageInFlight) return firstPageInFlight;

        // Keep stale data on screen while refreshing; only show the skeleton
        // when there is nothing cached yet.
        set({ loading: get().enrollments.length === 0, error: '' });

        firstPageInFlight = (async () => {
            try {
                const result = await classService.listForStudentPage(1, ENROLLMENTS_PAGE_SIZE);
                set({
                    enrollments: result.enrollments,
                    page: result.page,
                    hasMore: result.hasMore,
                    total: result.total,
                    updatedAt: Date.now(),
                    error: '',
                });
            } catch (err: any) {
                set({
                    error: err?.response?.data?.message || err?.message || 'Failed to load classes',
                });
            } finally {
                set({ loading: false });
                firstPageInFlight = null;
            }
        })();

        return firstPageInFlight;
    },

    loadMore: async () => {
        const { hasMore, loading, loadingMore, page } = get();
        if (!hasMore || loading || loadingMore) return;
        if (loadMoreInFlight) return loadMoreInFlight;

        set({ loadingMore: true });

        loadMoreInFlight = (async () => {
            try {
                const result = await classService.listForStudentPage(
                    page + 1,
                    ENROLLMENTS_PAGE_SIZE,
                );
                set((current) => {
                    const seen = new Set(current.enrollments.map((item) => item.id));
                    const merged = [
                        ...current.enrollments,
                        ...result.enrollments.filter((item) => !seen.has(item.id)),
                    ];
                    return {
                        enrollments: merged,
                        page: Math.max(current.page + 1, result.page),
                        hasMore: result.hasMore,
                        total: result.total,
                        updatedAt: Date.now(),
                    };
                });
            } catch {
                // Keep the loaded pages and leave hasMore untouched so the
                // next scroll can retry.
            } finally {
                set({ loadingMore: false });
                loadMoreInFlight = null;
            }
        })();

        return loadMoreInFlight;
    },

    reset: () => {
        firstPageInFlight = null;
        loadMoreInFlight = null;
        set({
            enrollments: [],
            page: 0,
            hasMore: true,
            total: 0,
            loading: false,
            loadingMore: false,
            error: '',
            updatedAt: 0,
            userId: null,
        });
    },
}));

// Clear the cache whenever the signed-in account changes (logout / switch user).
useAuthStore.subscribe((state, prev) => {
    if (state.user?.id !== prev.user?.id) {
        useEnrollmentStore.getState().reset();
    }
});
