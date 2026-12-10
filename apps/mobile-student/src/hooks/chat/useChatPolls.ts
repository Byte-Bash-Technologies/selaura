import { useState, useCallback, useEffect } from 'react';
import { chatService } from '../../services/dataService';
import { useChatStore } from '../../stores/chatStore';
import { Poll } from '../../types';

export function useChatPolls(classId: string) {
    const store = useChatStore();
    const [creating, setCreating] = useState(false);

    const polls: Poll[] = (store.messagesByClass[classId] || [])
        .filter(m => m.message_type === 'POLL' && m.poll)
        .map(m => m.poll!);

    const activePolls = polls.filter(p => p.status === 'active').slice(0, 5);
    const closedPolls = polls.filter(p => p.status === 'closed');

    const createPoll = useCallback(async (question: string, options: string[], expiresInMinutes = 60) => {
        setCreating(true);
        try {
            await chatService.createPoll(classId, question, options);
            return true;
        } catch {
            return false;
        } finally { setCreating(false); }
    }, [classId]);

    const vote = useCallback(async (optionId: string) => {
        try {
            await chatService.vote(optionId);
            return true;
        } catch {
            return false;
        }
    }, []);

    const closePoll = useCallback(async (pollId: string) => {
        try {
            await chatService.closePoll(pollId);
            const messages = store.messagesByClass[classId] || [];
            const msg = messages.find(m => m.poll?.id === pollId);
            if (msg) store.updateMessage(classId, msg.id, { poll: { ...msg.poll!, status: 'closed' } });
            return true;
        } catch {
            return false;
        }
    }, [classId]);

    const hasVoted = useCallback((optionId: string, userId?: string): boolean => {
        for (const poll of polls) {
            for (const opt of poll.options) {
                if (opt.id === optionId && opt.votes?.some(v => v.user_id === userId)) {
                    return true;
                }
            }
        }
        return false;
    }, [polls]);

    return { activePolls, closedPolls, creating, createPoll, vote, closePoll, hasVoted };
}
