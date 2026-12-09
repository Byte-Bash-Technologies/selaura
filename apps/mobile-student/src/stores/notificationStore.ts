import { create } from 'zustand';
import { AppNotification } from '../types';
import { notificationService_api as notifApi } from '../services/dataService';

interface NotificationState {
    notifications: AppNotification[];
    unreadCount: number;
    loading: boolean;
    fetch: () => Promise<void>;
    sync: () => Promise<AppNotification[]>;
    markRead: (id: string) => Promise<void>;
    markAllRead: () => Promise<void>;
    addNotification: (n: AppNotification) => void;
    addNotificationList: (list: AppNotification[]) => void;
    syncCursor: string | null;
    setSyncCursor: (cursor: string | null) => void;
    reset: () => void;
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
    notifications: [],
    unreadCount: 0,
    loading: false,
    syncCursor: null as string | null,

    fetch: async () => {
        set({ loading: true });
        try {
            const notifications = await notifApi.list();
            const unreadCount = notifications.filter((n) => !n.read).length;
            set({ notifications, unreadCount, syncCursor: null });
        } catch {
            // silent
        } finally {
            set({ loading: false });
        }
    },

    /**
     * Poll for notifications created since the last cursor.
     * Returns only genuinely new ids so the caller can raise a local
     * notification; the server has already recorded them as read=false.
     *
     * Errors are deliberately NOT swallowed: the sole caller is the poll loop
     * in AppNavigator, and it backs off on a rejected task. Resolving with []
     * here would look like a successful pass and keep hitting the endpoint at
     * the base interval during an outage. The cursor is only advanced on
     * success, so a failed poll simply retries the same window.
     */
    sync: async () => {
        const wasNull = get().syncCursor === null;
        const before = new Set(get().notifications.map((n) => n.id));
        const result = await notifApi.sync({ cursor: get().syncCursor ?? undefined, limit: 50 });

        get().addNotificationList(result.notifications);
        // Advance the cursor, including on an empty page — the server
        // returns "now" as the cursor once it has caught up, so a quiet
        // period must still move the window forward.
        get().setSyncCursor(result.cursor);

        if (wasNull) {
            return [];
        }

        return result.notifications.filter((n) => !before.has(n.id));
    },

    markRead: async (id: string) => {
        try {
            await notifApi.markRead(id);
            const notifications = get().notifications.map((n) =>
                n.id === id ? { ...n, read: true } : n,
            );
            const unreadCount = notifications.filter((n) => !n.read).length;
            set({ notifications, unreadCount });
        } catch {
            // silent
        }
    },

    /**
     * Marks every notification as read locally first so badges clear
     * instantly, then persists via `PATCH /notifications/read-all`. On
     * failure the previous list is restored and the next fetch will be
     * authoritative.
     */
    markAllRead: async () => {
        const previous = get().notifications;
        if (previous.every((n) => n.read)) return;

        set({
            notifications: previous.map((n) => (n.read ? n : { ...n, read: true })),
            unreadCount: 0,
        });

        try {
            await notifApi.markAllRead();
        } catch {
            set({
                notifications: previous,
                unreadCount: previous.filter((n) => !n.read).length,
            });
        }
    },

    addNotification: (n: AppNotification) => {
        get().addNotificationList([n]);
    },

    addNotificationList: (list: AppNotification[]) => {
        set((state) => {
            if (list.length === 0) return state;
            const notifications = [...list, ...state.notifications];
            // De-dupe by id, keeping the newest version of each.
            const seen = new Set<string>();
            const deduped = notifications.filter((n) => {
                if (seen.has(n.id)) return false;
                seen.add(n.id);
                return true;
            });
            return {
                notifications: deduped,
                unreadCount: deduped.filter((item) => !item.read).length,
            };
        });
    },

    setSyncCursor: (cursor: string | null) => set({ syncCursor: cursor }),

    reset: () => set({ notifications: [], unreadCount: 0, loading: false, syncCursor: null }),
}));
