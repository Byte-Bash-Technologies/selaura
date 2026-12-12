import { useEffect, useState, useCallback, useRef } from 'react';
import api from '../api';
import { authStore } from '../store';

export interface ChatMessageReaction {
    emoji: string;
    user_id: string;
    users: { full_name: string };
}

export interface ChatPollOption {
    id: string;
    option_text: string;
    chat_poll_votes: { user_id: string }[];
}

export interface ChatPoll {
    id: string;
    question: string;
    expires_at: string | null;
    chat_poll_options: ChatPollOption[];
}

export interface ChatAttachment {
    id: string;
    file_url: string;
    file_name: string;
    file_type: string;
    file_size: number;
}

export interface ChatMessage {
    id: string;
    class_id: string;
    sender_id: string;
    content: string;
    message_type: 'TEXT' | 'IMAGE' | 'FILE' | 'POLL';
    reply_to_id: string | null;
    is_pinned: boolean;
    is_deleted: boolean;
    created_at: string;
    updated_at: string;
    sender: { id: string; full_name: string; role: string };
    chat_message_reactions: ChatMessageReaction[];
    chat_polls: ChatPoll[];
    chat_attachments?: ChatAttachment[];
}

export function useChat(classId: string) {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [loading, setLoading] = useState(true);
    const [typingUsers, setTypingUsers] = useState<string[]>([]);
    const user = authStore((state) => state.user);

    const typingTimeoutRef = useRef<number | null>(null);
    // Server cursor for incremental sync (a `updated_at` timestamp).
    const syncCursorRef = useRef<string | null>(null);
    const isTypingRef = useRef(false);

    // Fetch initial messages
    const fetchMessages = useCallback(async () => {
        try {
            setLoading(true);
            const { data } = await api.get(`/general/chat/${classId}/messages`);
            const list: ChatMessage[] = data ?? [];
            // Seed the sync cursor from the newest row we already have so the
            // first poll only fetches what arrived after this page. Without
            // this, the first sync would walk the entire history from the
            // oldest message forward.
            const newest = list.reduce<ChatMessage | null>(
                (acc, m) => (acc === null || m.updated_at > acc.updated_at ? m : acc),
                null,
            );
            syncCursorRef.current = newest ? newest.updated_at : new Date().toISOString();
            // data is sorted latest first. Reverse for chat UI.
            setMessages([...list].reverse());
        } catch (error) {
            console.error('Failed to load chat messages:', error);
        } finally {
            setLoading(false);
        }
    }, [classId]);

    useEffect(() => {
        if (!classId) return;
        fetchMessages();
    }, [classId, fetchMessages]);

    // Incremental sync: replaces the `newChatMessage` / `chatMessageUpdated`
    // socket events. The server bumps `updated_at` on edits, deletes, pins,
    // reactions and poll votes, so one cursor covers every kind of change.
    useEffect(() => {
        if (!classId) return;
        let cancelled = false;

        const sync = async () => {
            try {
                const { data } = await api.get(`/general/chat/${classId}/messages/sync`, {
                    params: { since: syncCursorRef.current ?? undefined, limit: 100 },
                });
                if (cancelled) return;

                const incoming: ChatMessage[] = data?.messages ?? [];
                syncCursorRef.current = data?.cursor ?? syncCursorRef.current;

                if (incoming.length > 0) {
                    setMessages((prev) => {
                        const byId = new Map(prev.map((m) => [m.id, m]));
                        for (const msg of incoming) {
                            const existing = byId.get(msg.id);
                            byId.set(msg.id, existing ? { ...existing, ...msg } : msg);
                        }
                        // Oldest first for rendering.
                        return Array.from(byId.values()).sort(
                            (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
                        );
                    });
                }

                // Drain additional pages if the server truncated the response.
                if (data?.hasMore) {
                    await sync();
                }
            } catch (error) {
                console.error('Chat sync failed:', error);
            }
        };

        const interval = window.setInterval(sync, 4000);
        // Catch up immediately rather than waiting a full interval.
        sync();
        return () => {
            cancelled = true;
            window.clearInterval(interval);
        };
    }, [classId]);

    // Typing indicators via server-side presence. The server keeps a TTL row
    // per user, so "stopped typing" is implicit once the row expires.
    useEffect(() => {
        if (!classId || !user) return;
        let cancelled = false;

        const pollPresence = async () => {
            try {
                const { data } = await api.get(`/general/chat/${classId}/presence`);
                if (cancelled) return;
                const names: string[] = (data?.typingUsers ?? [])
                    // Backend returns snake_case: { user_id, user_name }.
                    .map((t: { user_id?: string; user_name?: string }) => t.user_name)
                    .filter((name: string | undefined): name is string => Boolean(name))
                    .filter((name: string) => name !== user.full_name);
                setTypingUsers(names);
            } catch (error) {
                console.error('Presence poll failed:', error);
            }
        };

        // Announce presence on open, then keep our own row fresh. Without the
        // heartbeat the row ages out after the server's 45s TTL, which also
        // means the server keeps sending us a push notification for messages we
        // are actively reading.
        const heartbeat = () => {
            if (cancelled) return;
            api.post(`/general/chat/${classId}/presence`, {
                isTyping: isTypingRef.current,
                userName: user.full_name,
            }).catch(() => { });
        };

        heartbeat();
        pollPresence();
        const presenceInterval = window.setInterval(pollPresence, 2000);
        const heartbeatInterval = window.setInterval(heartbeat, 20000);

        return () => {
            cancelled = true;
            window.clearInterval(presenceInterval);
            window.clearInterval(heartbeatInterval);
            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
            // Clear our own row so others stop seeing the stale indicator.
            api.post(`/general/chat/${classId}/presence/leave`).catch(() => { });
        };
    }, [classId, user]);

    const sendMessage = async (content: string, type: 'TEXT' | 'POLL' = 'TEXT', replyToId?: string) => {
        if (!user) return;
        
        // Optimistic UI update
        const tempId = `temp-${Date.now()}`;
        const tempMsg: ChatMessage = {
            id: tempId,
            class_id: classId,
            sender_id: user.id,
            content,
            message_type: type,
            reply_to_id: replyToId || null,
            is_pinned: false,
            is_deleted: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            sender: { id: user.id, full_name: user.full_name, role: user.role },
            chat_message_reactions: [],
            chat_polls: [] // Polls aren't optimistically rendered due to backend ID dependencies
        };
        
        if (type !== 'POLL') {
            setMessages(prev => [...prev, tempMsg]);
        }

        try {
            const { data } = await api.post(`/general/chat/${classId}/messages`, {
                content,
                message_type: type,
                reply_to_id: replyToId,
            });
            // Replace the temp message with the real one from API immediately to prevent blinking.
            // Socket event will be ignored because the ID is already in the list.
            setMessages(prev => prev.map(m => m.id === tempId ? {
                ...data,
                chat_message_reactions: data.chat_message_reactions || [],
                chat_polls: data.chat_polls || [],
                chat_attachments: data.chat_attachments || []
            } : m));
        } catch (error) {
            console.error('Failed to send message:', error);
            // Revert on failure
            setMessages(prev => prev.filter(m => m.id !== tempId));
            throw error;
        }
    };

    const createPoll = async (question: string, options: string[]) => {
        try {
            await api.post(`/general/chat/${classId}/polls`, { question, options });
            // The poll and its options are written after the parent message, so
            // refetch once to pick up the complete poll payload immediately
            // rather than waiting for the next sync tick.
            fetchMessages();
        } catch (error) {
            console.error('Failed to create poll:', error);
            throw error;
        }
    };

    const uploadFileMessage = async (file: File) => {
        try {
            const formData = new FormData();
            formData.append('file', file);
            
            await api.post(`/general/chat/${classId}/messages/attach`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            // Fetch immediately after upload completes to ensure attachment details are retrieved
            fetchMessages();
        } catch (error) {
            console.error('Failed to upload file:', error);
            throw error;
        }
    };

    const reactToMessage = async (messageId: string, emoji: string) => {
        if (!user) return;
        // Optimistic UI Update
        setMessages(prev => prev.map(msg => {
            if (msg.id === messageId) {
                const reactions = [...msg.chat_message_reactions];
                const existingIdx = reactions.findIndex(r => r.emoji === emoji && r.user_id === user.id);
                if (existingIdx >= 0) {
                    reactions.splice(existingIdx, 1); // Remove if exists
                } else {
                    reactions.push({ emoji, user_id: user.id, users: { full_name: user.full_name } }); // Add
                }
                return { ...msg, chat_message_reactions: reactions };
            }
            return msg;
        }));

        try {
            await api.post(`/general/chat/messages/${messageId}/react`, { emoji });
        } catch (error) {
            console.error('Failed to react:', error);
            // On error, we should ideally revert, but we'll let a full fetch fix it eventually
        }
    };

    const votePoll = async (pollOptionId: string) => {
        if (!user) return;
        
        // Optimistic Update
        setMessages(prev => prev.map(msg => {
            if (msg.message_type === 'POLL' && msg.chat_polls.length > 0) {
                const poll = msg.chat_polls[0];
                const isTargetPoll = poll.chat_poll_options.some(opt => opt.id === pollOptionId);
                
                if (isTargetPoll) {
                    const newOptions = poll.chat_poll_options.map(opt => {
                        if (opt.id === pollOptionId) {
                            return { ...opt, chat_poll_votes: [...(opt.chat_poll_votes || []), { user_id: user.id }] };
                        }
                        return opt;
                    });
                    return { ...msg, chat_polls: [{ ...poll, chat_poll_options: newOptions }] };
                }
            }
            return msg;
        }));

        try {
            await api.post(`/general/chat/polls/${pollOptionId}/vote`);
            // Avoid full refetch if possible, rely on optimistic UI
        } catch (error) {
            console.error('Failed to vote:', error);
        }
    };

    const deleteMessage = async (messageId: string) => {
        // Optimistic UI Update
        setMessages(prev => prev.map(msg => msg.id === messageId ? { ...msg, is_deleted: true } : msg));
        
        try {
            await api.delete(`/general/chat/messages/${messageId}`);
        } catch (error) {
            console.error('Failed to delete message:', error);
        }
    };

    const pinMessage = async (messageId: string, isPinned: boolean) => {
        // Optimistic UI Update
        setMessages(prev => prev.map(msg => msg.id === messageId ? { ...msg, is_pinned: isPinned } : msg));
        
        try {
            await api.patch(`/general/chat/${classId}/messages/${messageId}/pin`, { isPinned });
        } catch (error) {
            console.error('Failed to pin message:', error);
        }
    };

    const emitTyping = () => {
        if (!user) return;

        // Record presence server-side. The row has a TTL, so the indicator
        // disappears on its own once the user goes quiet — no explicit
        // "stopped typing" event needed.
        api.post(`/general/chat/${classId}/presence`, {
            isTyping: true,
            userName: user.full_name,
        }).catch(() => { });

        isTypingRef.current = true;
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = window.setTimeout(() => {
            isTypingRef.current = false;
            api.post(`/general/chat/${classId}/presence`, {
                isTyping: false,
                userName: user.full_name,
            }).catch(() => { });
        }, 2000);
    };

    return {
        messages,
        loading,
        typingUsers,
        sendMessage,
        reactToMessage,
        createPoll,
        votePoll,
        uploadFileMessage,
        deleteMessage,
        pinMessage,
        emitTyping,
    };
}
