import { useEffect, useCallback, useRef } from 'react';
import { useChatStore } from '../../stores/chatStore';
import { chatService } from '../../services/dataService';
import { useAuthStore } from '../../stores/authStore';
import { usePolling } from '../usePolling';

/** How long a typing state survives without a refresh from the client. */
const TYPING_TIMEOUT = 4000;
/** Typing indicators are perishable, so they are polled much faster than messages. */
const PRESENCE_POLL_MS = 2_000;
/** Presence heartbeats must stay well inside the server's 45s TTL. */
const HEARTBEAT_MS = 20_000;

/**
 * Typing indicators over REST.
 *
 * The `typing` / `stopTyping` socket events were fire-and-forget with no server
 * state, so a client that connected late never learned who was typing. Here the
 * server owns the state in a TTL'd table: this hook writes its own row on a
 * heartbeat and polls for everyone else's, then replaces the local list
 * wholesale. Because the server expires rows, an indicator clears on its own
 * even if the other user force-quits mid-keystroke.
 */
export function useChatTyping(classId: string) {
    const store = useChatStore();
    const user = useAuthStore(s => s.user);
    const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const isTypingRef = useRef(false);

    const typingUsers = store.typingUsers[classId] || [];

    // Announce typing. Throttled by TYPING_TIMEOUT: one POST when typing
    // starts, then a refresh every TYPING_TIMEOUT while the user keeps typing,
    // and a final "stopped" when they go idle.
    const startTyping = useCallback(() => {
        if (!classId || !user) return;
        if (!isTypingRef.current) {
            isTypingRef.current = true;
            chatService.touchPresence(classId, true, user.full_name).catch(() => { });
        }
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => {
            isTypingRef.current = false;
            chatService.touchPresence(classId, false, user.full_name).catch(() => { });
        }, TYPING_TIMEOUT);
    }, [classId, user]);

    const stopTyping = useCallback(() => {
        if (!classId || !user) return;
        isTypingRef.current = false;
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        chatService.touchPresence(classId, false, user.full_name).catch(() => { });
    }, [classId, user]);

    // Who is typing right now, server-authoritative.
    usePolling(
        async (signal) => {
            if (!classId) return;
            const { typingUsers: remote } = await chatService.getPresence(classId, signal);
            store.setTypingUsers(
                classId,
                remote.map((u) => ({
                    userId: u.user_id,
                    userName: u.user_name,
                    classId,
                    timestamp: Date.now(),
                })),
            );
        },
        PRESENCE_POLL_MS,
        !!classId,
    );

    // Keep our own presence row fresh while the chat is open. This is also what
    // tells the server not to send a push notification for messages we are
    // already looking at.
    usePolling(
        async () => {
            if (!classId || !user) return;
            // Read the ref at call time so the heartbeat always reports the
            // current state rather than the one captured at mount.
            await chatService.touchPresence(
                classId,
                isTypingRef.current,
                user.full_name,
            );
        },
        HEARTBEAT_MS,
        !!classId && !!user,
    );

    useEffect(() => {
        if (!classId) return;

        // Announce presence immediately on open rather than waiting out the
        // first heartbeat, so a message sent immediately isn't pushed to us.
        if (user) {
            chatService.touchPresence(classId, false, user.full_name).catch(() => { });
        }

        return () => {
            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
            isTypingRef.current = false;
            // Tell the server we're gone so push resumes and the row is pruned
            // immediately instead of ageing out over the TTL.
            if (classId) chatService.clearPresence(classId).catch(() => { });
        };
    }, [classId]);

    return { typingUsers, startTyping, stopTyping };
}
