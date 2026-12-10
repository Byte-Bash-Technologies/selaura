import { useEffect, useCallback, useRef } from 'react';
import { useChatStore } from '../../stores/chatStore';
import { useAuthStore } from '../../stores/authStore';
import { chatService, normalizeMessage } from '../../services/dataService';
import { ExtendedChatMessage, PendingMessage } from '../../types';
import { useNetworkStatus } from '../useNetworkStatus';
import { usePolling } from '../usePolling';

const PAGE_SIZE = 30;
/** How often the open chat asks for anything new. */
const SYNC_INTERVAL_MS = 4_000;

export function useChatMessages(classId: string) {
    const store = useChatStore();
    const authUser = useAuthStore((s) => s.user);
    const messages = store.messagesByClass[classId] || [];
    const cursor = store.cursorsByClass[classId] || null;
    const hasMore = store.hasMoreByClass[classId] ?? true;
    const loading = store.loadingByClass[classId] ?? false;
    const isInitialLoad = useRef(true);

    const loadInitial = useCallback(async () => {
        if (!classId) return;
        store.setLoading(classId, true);
        try {
            const [result, starredIds] = await Promise.all([
                chatService.getMessagesCursor(classId, undefined, PAGE_SIZE),
                chatService.getStarredMessages(classId)
            ]);
            
            store.setMessages(classId, result.messages);
            store.setCursor(classId, result.nextCursor);
            store.setHasMore(classId, result.nextCursor !== null);
            
            // Set starred messages in store
            useChatStore.setState((state) => ({
                starredMessages: {
                    ...state.starredMessages,
                    [classId]: starredIds
                }
            }));
        } catch (err) {
            console.error('Error loading initial chat:', err);
        }
        finally { store.setLoading(classId, false); isInitialLoad.current = false; }
    }, [classId]);
    const loadMore = useCallback(async () => {
        if (!classId || !hasMore || loading) return;
        store.setLoading(classId, true);
        try {
            const result = await chatService.getMessagesCursor(classId, cursor ?? undefined, PAGE_SIZE);
            store.prependMessages(classId, result.messages);
            store.setCursor(classId, result.nextCursor);
            store.setHasMore(classId, result.nextCursor !== null);
        } catch { /* silent */ }
        finally { store.setLoading(classId, false); }
    }, [classId, cursor, hasMore, loading]);

    const sendMessage = useCallback(async (content: string, replyTo?: ExtendedChatMessage) => {
        if (!classId || !content.trim()) return;
        const optimistic: ExtendedChatMessage = {
            id: `temp_${Date.now()}`,
            content: content.trim(),
            message_type: 'TEXT',
            class_id: classId,
            sender_id: authUser?.id || '',
            sender: { full_name: authUser?.full_name || '', email: authUser?.email || '' },
            is_pinned: false,
            created_at: new Date().toISOString(),
            status: 'sending',
            reply_to_id: replyTo?.id,
            reply_to: replyTo,
        };
        store.addMessage(classId, optimistic);
        try {
            const sent = await chatService.sendMessage(classId, content.trim(), 'TEXT', replyTo?.id);
            store.replaceMessage(classId, optimistic.id, { ...sent as ExtendedChatMessage, status: 'sent', reply_to: sent.reply_to || replyTo });
            store.removePendingMessage(optimistic.id);
        } catch {
            store.updateMessage(classId, optimistic.id, { status: 'failed' });
            store.addPendingMessage({
                id: optimistic.id,
                classId,
                content: content.trim(),
                messageType: 'TEXT',
                replyToId: replyTo?.id,
                createdAt: optimistic.created_at,
                retryCount: 0,
            });
        }
    }, [classId, authUser]);

    const editMessage = useCallback(async (messageId: string, content: string) => {
        const prev = store.messagesByClass[classId]?.find(m => m.id === messageId);
        if (prev) store.updateMessage(classId, messageId, { content, edited_at: new Date().toISOString() });
        try {
            const updated = await chatService.editMessage(messageId, content);
            store.updateMessage(classId, messageId, { ...updated as ExtendedChatMessage, status: prev?.status || 'sent' });
        } catch (err) {
            // Revert the optimistic edit so the UI never shows text that did not
            // persist — otherwise the next reload silently swaps back to the old
            // content and the edit looks frontend-only.
            if (prev) store.updateMessage(classId, messageId, { content: prev.content, edited_at: prev.edited_at });
            throw err;
        }
    }, [classId]);

    const deleteMessage = useCallback(async (messageId: string) => {
        store.updateMessage(classId, messageId, { is_deleted: true });
        try { await chatService.delete(messageId); } catch { /* revert on next reload */ }
    }, [classId]);

    const pinMessage = useCallback(async (messageId: string, isPinned: boolean, pinnedUntil?: string | null) => {
        const prev = store.messagesByClass[classId]?.find(m => m.id === messageId);
        if (prev) store.updateMessage(classId, messageId, { is_pinned: isPinned, pinned_until: isPinned ? (pinnedUntil || undefined) : undefined });
        try {
            await chatService.pin(classId, messageId, isPinned, pinnedUntil || null);
        } catch (err) {
            // Revert the optimistic pin state if the request failed.
            if (prev) store.updateMessage(classId, messageId, { is_pinned: prev.is_pinned, pinned_until: prev.pinned_until });
            throw err;
        }
    }, [classId]);

    const reactToMessage = useCallback(async (messageId: string, emoji: string) => {
        const myId = authUser?.id;
        // Optimistic toggle so the reaction appears instantly (backend returns
        // "added"/"removed" and emits nothing, so we mirror it locally).
        if (myId) store.applyReactionLocally(classId, messageId, emoji, myId);
        try {
            await chatService.react(messageId, emoji);
        } catch {
            if (myId) store.applyReactionLocally(classId, messageId, emoji, myId);
        }
    }, [classId, authUser?.id]);

    const forwardMessage = useCallback(async (messageId: string) => {
        try {
            const forwarded = await chatService.forwardMessage(classId, messageId);
            store.addMessage(classId, forwarded as ExtendedChatMessage);
        } catch { /* silent */ }
    }, [classId]);

    const { isConnected } = useNetworkStatus();

    // Flush pending messages when online
    useEffect(() => {
        if (!isConnected) return;

        const pending = store.pendingMessages.filter(m => m.classId === classId);
        if (pending.length === 0) return;

        pending.forEach(async (msg) => {
            if (msg.retryCount >= 3) return;
            try {
                const sent = await chatService.sendMessage(msg.classId, msg.content, 'TEXT', msg.replyToId);
                store.replaceMessage(msg.classId, msg.id, { ...sent as ExtendedChatMessage, status: 'sent' });
                store.removePendingMessage(msg.id);
            } catch {
                store.markPendingFailed(msg.id);
            }
        });
    }, [classId, isConnected]);

    // Incremental sync — replaces the newChatMessage / chatMessageUpdated
    // socket events. The server returns everything touched since the last
    // cursor, so a single endpoint covers new messages and edits, pins,
    // deletes, reactions and poll votes.
    usePolling(
        async (signal) => {
            if (!classId) return;
            const since = useChatStore.getState().syncCursorsByClass[classId] ?? null;
            const result = await chatService.syncMessages(classId, since, 100, signal);
            if (result.messages.length > 0) {
                store.mergeSyncedMessages(classId, result.messages as ExtendedChatMessage[]);
            }
            store.setSyncCursor(classId, result.cursor);
        },
        SYNC_INTERVAL_MS,
        !!classId,
    );

    // Chat lifecycle
    useEffect(() => {
        if (!classId) return;
        loadInitial();

        store.setActiveClass(classId);
        store.resetUnread(classId);
        chatService.markAllRead(classId).catch(() => { });
    }, [classId]);

    return {
        messages,
        loading,
        hasMore,
        loadInitial,
        loadMore,
        sendMessage,
        editMessage,
        deleteMessage,
        pinMessage,
        reactToMessage,
        forwardMessage,
    };
}