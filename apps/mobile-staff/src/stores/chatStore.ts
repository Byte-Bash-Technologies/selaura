import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ExtendedChatMessage, MessageStatus, UploadProgress, TypingUser, PendingMessage } from '../types';
import { chatService } from '../services/dataService';

const MAX_CACHED_MESSAGES_PER_CLASS = 300;

interface ChatState {
    // Messages cache per class
    messagesByClass: Record<string, ExtendedChatMessage[]>;
    cursorsByClass: Record<string, string | null>;
    /** `updated_at` cursor for the incremental sync endpoint. */
    syncCursorsByClass: Record<string, string | null>;
    hasMoreByClass: Record<string, boolean>;
    loadingByClass: Record<string, boolean>;

    // Unread counts
    unreadCounts: Record<string, number>;

    // Typing indicators
    typingUsers: Record<string, TypingUser[]>;

    // Upload queue
    uploads: UploadProgress[];

    // Offline message queue
    pendingMessages: PendingMessage[];

    // Currently active class
    activeClassId: string | null;

    // Starred messages
    starredMessages: Record<string, string[]>;

    // Actions
    setActiveClass: (classId: string | null) => void;
    setMessages: (classId: string, messages: ExtendedChatMessage[]) => void;
    appendMessages: (classId: string, messages: ExtendedChatMessage[]) => void;
    prependMessages: (classId: string, messages: ExtendedChatMessage[]) => void;
    addMessage: (classId: string, message: ExtendedChatMessage) => void;
    updateMessage: (classId: string, messageId: string, updates: Partial<ExtendedChatMessage>) => void;
    replaceMessage: (classId: string, oldId: string, newMessage: ExtendedChatMessage) => void;
    removeMessage: (classId: string, messageId: string) => void;
    setCursor: (classId: string, cursor: string | null) => void;
    /** Cursor for the incremental sync endpoint (separate from the pager cursor). */
    setSyncCursor: (classId: string, cursor: string | null) => void;
    mergeSyncedMessages: (classId: string, messages: ExtendedChatMessage[]) => void;
    setHasMore: (classId: string, hasMore: boolean) => void;
    setLoading: (classId: string, loading: boolean) => void;

    incrementUnread: (classId: string) => void;
    resetUnread: (classId: string) => void;

    setTypingUsers: (classId: string, users: TypingUser[]) => void;
    addTypingUser: (classId: string, user: TypingUser) => void;
    removeTypingUser: (classId: string, userId: string) => void;

    addUpload: (upload: UploadProgress) => void;
    updateUpload: (id: string, updates: Partial<UploadProgress>) => void;
    removeUpload: (id: string) => void;
    setUploads: (uploads: UploadProgress[]) => void;

    addPendingMessage: (msg: PendingMessage) => void;
    removePendingMessage: (id: string) => void;
    markPendingFailed: (id: string) => void;

    applyReactionLocally: (classId: string, messageId: string, emoji: string, userId: string) => void;

    toggleStarMessage: (classId: string, messageId: string) => void;
}

export const useChatStore = create<ChatState>()(
    persist(
        (set, get) => ({
    messagesByClass: {},
    cursorsByClass: {},
    syncCursorsByClass: {},
    hasMoreByClass: {},
    loadingByClass: {},
    unreadCounts: {},
    typingUsers: {},
    uploads: [],
    pendingMessages: [],
    activeClassId: null,
    starredMessages: {},

    setActiveClass: (classId) => set({ activeClassId: classId }),

    setMessages: (classId, messages) => set((s) => ({
        messagesByClass: {
            ...s.messagesByClass,
            [classId]: [...messages].reverse(),
        },
    })),

    appendMessages: (classId, messages) => set((s) => ({
        messagesByClass: {
            ...s.messagesByClass,
            [classId]: [...(s.messagesByClass[classId] || []), ...messages],
        },
    })),

    prependMessages: (classId, messages) => set((s) => ({
        messagesByClass: {
            ...s.messagesByClass,
            [classId]: [...messages.slice().reverse(), ...(s.messagesByClass[classId] || [])],
        },
    })),

    addMessage: (classId, message) => set((s) => {
        const existing = s.messagesByClass[classId] || [];
        if (existing.some(m => m.id === message.id)) return s;
        return {
            messagesByClass: {
                ...s.messagesByClass,
                [classId]: [...existing, message],
            },
        };
    }),

    updateMessage: (classId, messageId, updates) => set((s) => ({
        messagesByClass: {
            ...s.messagesByClass,
            [classId]: (s.messagesByClass[classId] || []).map(m =>
                m.id === messageId ? { ...m, ...updates } as ExtendedChatMessage : m
            ),
        },
    })),

    replaceMessage: (classId, oldId, newMessage) => set((s) => ({
        messagesByClass: {
            ...s.messagesByClass,
            [classId]: (s.messagesByClass[classId] || [])
                .map(m =>
                    m.id === oldId ? newMessage : m
                )
                // Drop any other copy the socket already delivered for the same id
                .reduce((acc: ExtendedChatMessage[], m) =>
                    acc.some(x => x.id === m.id) ? acc : [...acc, m], []),
        },
    })),

    removeMessage: (classId, messageId) => set((s) => ({
        messagesByClass: {
            ...s.messagesByClass,
            [classId]: (s.messagesByClass[classId] || []).filter(m => m.id !== messageId),
        },
    })),

    setCursor: (classId, cursor) => set((s) => ({
        cursorsByClass: { ...s.cursorsByClass, [classId]: cursor },
    })),

    setSyncCursor: (classId, cursor) => set((s) => ({
        syncCursorsByClass: { ...s.syncCursorsByClass, [classId]: cursor },
    })),

    /**
     * Merges a page from the incremental sync endpoint.
     *
     * Replaces the two socket events this used to handle: new messages are
     * appended, and anything already present is patched in place so edits,
     * pins, deletes, reactions and poll votes land without a refetch. Messages
     * arrive oldest-first, so appending preserves chronological order.
     *
     * Only defined values are merged — a field that is null on the wire must
     * not blank out real data (a soft-deleted message has `reply_to: null`,
     * for example).
     */
    mergeSyncedMessages: (classId, messages) => set((s) => {
        if (messages.length === 0) return s;

        const existing = s.messagesByClass[classId] || [];
        const byId = new Map(existing.map(m => [m.id, m]));

        for (const incoming of messages) {
            const current = byId.get(incoming.id);
            if (!current) {
                byId.set(incoming.id, incoming);
                continue;
            }
            const patch: Partial<ExtendedChatMessage> = {};
            (Object.keys(incoming) as (keyof ExtendedChatMessage)[]).forEach((k) => {
                const v = incoming[k];
                if (v !== undefined && v !== null) (patch as any)[k] = v;
            });
            // `status` is local-only (sending/sent/failed) and must never be
            // overwritten by the server payload.
            delete (patch as any).status;
            byId.set(incoming.id, { ...current, ...patch } as ExtendedChatMessage);
        }

        const merged = Array.from(byId.values());

        // Sync returns rows ordered by `updated_at`, not `created_at`, so a
        // batch can carry an old message that was just edited alongside a brand
        // new one. Keep the array in render order (oldest -> newest) explicitly
        // rather than relying on the order rows happened to arrive in, so the
        // FlatList and the tail-trim below both stay correct.
        merged.sort(
            (a, b) =>
                new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
        );

        return {
            messagesByClass: {
                ...s.messagesByClass,
                [classId]: merged.length > MAX_CACHED_MESSAGES_PER_CLASS
                    ? merged.slice(merged.length - MAX_CACHED_MESSAGES_PER_CLASS)
                    : merged,
            },
        };
    }),

    setHasMore: (classId, hasMore) => set((s) => ({
        hasMoreByClass: { ...s.hasMoreByClass, [classId]: hasMore },
    })),

    setLoading: (classId, loading) => set((s) => ({
        loadingByClass: { ...s.loadingByClass, [classId]: loading },
    })),

    incrementUnread: (classId) => set((s) => ({
        unreadCounts: {
            ...s.unreadCounts,
            [classId]: (s.unreadCounts[classId] || 0) + 1,
        },
    })),

    resetUnread: (classId) => set((s) => ({
        unreadCounts: { ...s.unreadCounts, [classId]: 0 },
    })),

    setTypingUsers: (classId, users) => set((s) => ({
        typingUsers: { ...s.typingUsers, [classId]: users },
    })),

    addTypingUser: (classId, user) => set((s) => {
        const existing = s.typingUsers[classId] || [];
        if (existing.some(u => u.userId === user.userId)) return s;
        return {
            typingUsers: {
                ...s.typingUsers,
                [classId]: [...existing, user],
            },
        };
    }),

    removeTypingUser: (classId, userId) => set((s) => ({
        typingUsers: {
            ...s.typingUsers,
            [classId]: (s.typingUsers[classId] || []).filter(u => u.userId !== userId),
        },
    })),

    addUpload: (upload) => set((s) => ({
        uploads: [...s.uploads, upload],
    })),

    updateUpload: (id, updates) => set((s) => ({
        uploads: s.uploads.map(u => u.id === id ? { ...u, ...updates } as UploadProgress : u),
    })),

    removeUpload: (id) => set((s) => ({
        uploads: s.uploads.filter(u => u.id !== id),
    })),

    setUploads: (uploads) => set({ uploads }),

    addPendingMessage: (msg) => set((s) => ({
        pendingMessages: [...s.pendingMessages, msg],
    })),

    removePendingMessage: (id) => set((state) => ({
        pendingMessages: state.pendingMessages.filter((m) => m.id !== id)
    })),

    markPendingFailed: (id) => set((state) => ({
        pendingMessages: state.pendingMessages.map((m) =>
            m.id === id ? { ...m, failed: true } : m
        )
    })),

    applyReactionLocally: (classId, messageId, emoji, userId) => set((s) => ({
        messagesByClass: {
            ...s.messagesByClass,
            [classId]: (s.messagesByClass[classId] || []).map(m => {
                if (m.id !== messageId) return m;
                const reactions = [...(m.reactions || [])];
                const idx = reactions.findIndex(r => r.user_id === userId && r.reaction_type === emoji);
                if (idx !== -1) reactions.splice(idx, 1);
                else reactions.push({
                    id: `local_${Date.now()}`,
                    reaction_type: emoji,
                    user_id: userId,
                    message_id: messageId,
                });
                return { ...m, reactions } as ExtendedChatMessage;
            }),
        },
    })),

    toggleStarMessage: async (classId, messageId) => {
        // Optimistic update
        set((state) => {
            const classStarred = state.starredMessages[classId] || [];
            const isStarred = classStarred.includes(messageId);
            const newStarred = isStarred
                ? classStarred.filter(id => id !== messageId)
                : [...classStarred, messageId];
            return {
                starredMessages: {
                    ...state.starredMessages,
                    [classId]: newStarred
                }
            };
        });
        
        try {
            await chatService.toggleStar(classId, messageId);
        } catch (error) {
            console.error('Failed to toggle star:', error);
            // Revert on failure
            set((state) => {
                const classStarred = state.starredMessages[classId] || [];
                const isStarred = classStarred.includes(messageId);
                const newStarred = isStarred
                    ? classStarred.filter(id => id !== messageId)
                    : [...classStarred, messageId];
                return {
                    starredMessages: {
                        ...state.starredMessages,
                        [classId]: newStarred
                    }
                };
            });
        }
    },
        }),
        {
            name: 'Selaura-chat',
            storage: createJSONStorage(() => AsyncStorage),
            partialize: (state) => {
                const messagesByClass: Record<string, ExtendedChatMessage[]> = {};
                Object.entries(state.messagesByClass).forEach(([classId, messages]) => {
                    messagesByClass[classId] = messages.slice(-MAX_CACHED_MESSAGES_PER_CLASS);
                });
                return {
                    messagesByClass,
                    cursorsByClass: state.cursorsByClass,
                    // Persisted so a cold start can resume syncing incrementally
                    // instead of re-downloading the visible history.
                    syncCursorsByClass: state.syncCursorsByClass,
                    hasMoreByClass: state.hasMoreByClass,
                    unreadCounts: state.unreadCounts,
                    starredMessages: state.starredMessages,
                };
            },
        }
    )
);
