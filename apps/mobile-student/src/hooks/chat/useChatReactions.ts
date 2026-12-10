import { useCallback } from 'react';
import { useChatStore } from '../../stores/chatStore';
import { chatService } from '../../services/dataService';
import { useAuthStore } from '../../stores/authStore';

const EMOJI_LIST = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🎉', '🔥'];

export function useChatReactions(classId: string) {
    const store = useChatStore();
    const myId = useAuthStore((s) => s.user?.id);

    const toggleReaction = useCallback(async (messageId: string, emoji: string) => {
        // Optimistic toggle + rollback on failure. Remote reactions arrive via
        // the message sync poll: migration 037 advances the parent message's
        // updated_at on every reaction change, so the edited message comes
        // back on the next tick with server-truth reactions.
        if (myId) store.applyReactionLocally(classId, messageId, emoji, myId);
        try {
            await chatService.react(messageId, emoji);
        } catch {
            if (myId) store.applyReactionLocally(classId, messageId, emoji, myId);
        }
    }, [classId, myId]);

    const getUserReaction = useCallback((messageId: string, userId: string): string | null => {
        const messages = store.messagesByClass[classId] || [];
        const msg = messages.find(m => m.id === messageId);
        if (!msg?.reactions) return null;
        const userReact = msg.reactions.find(r => r.user_id === userId);
        return userReact?.reaction_type || null;
    }, [classId, store.messagesByClass]);

    return { toggleReaction, getUserReaction, emojiList: EMOJI_LIST };
}
