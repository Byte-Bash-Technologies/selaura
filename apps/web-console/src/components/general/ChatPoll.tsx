import React from 'react';
import type { ChatPoll as ChatPollType } from '../../hooks/useChat';
import { authStore } from '../../store';

interface ChatPollProps {
    poll: ChatPollType;
    onVote: (optionId: string) => void;
}

export const ChatPoll: React.FC<ChatPollProps> = ({ poll, onVote }) => {
    const user = authStore((state) => state.user);
    const hasVoted = poll.chat_poll_options.some((opt) => opt.chat_poll_votes?.some((v) => v.user_id === user?.id));
    
    const isExpired = poll.expires_at ? new Date(poll.expires_at) < new Date() : false;
    const canVote = !hasVoted && !isExpired;

    const totalVotes = poll.chat_poll_options.reduce((sum, opt) => sum + (opt.chat_poll_votes?.length || 0), 0);

    return (
        <div className="chat-poll" style={{ background: 'var(--bg-secondary)', color: 'var(--text-primary)', borderRadius: '8px', border: '1px solid var(--border-color)', padding: '12px', marginTop: '8px' }}>
            <div className="chat-poll-title text-sm">{poll.question}</div>
            
            <div className="chat-poll-options">
                {poll.chat_poll_options.map((option) => {
                    const votes = option.chat_poll_votes?.length || 0;
                    const percentage = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
                    
                    return (
                        <div key={option.id} className="chat-poll-option" onClick={() => canVote && onVote(option.id)} style={{ cursor: canVote ? 'pointer' : 'default', border: canVote ? '1px solid var(--border-color)' : '1px solid transparent' }}>
                            {hasVoted && (
                                <div className="chat-poll-option-bg them" style={{ width: `${percentage}%` }} />
                            )}
                            <span className="chat-poll-option-text">{option.option_text}</span>
                            {hasVoted && <span className="chat-poll-option-stats">{percentage}%</span>}
                        </div>
                    );
                })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                <span>{totalVotes} vote{totalVotes !== 1 ? 's' : ''}</span>
                {isExpired ? <span>Poll ended</span> : (hasVoted ? <span>You voted</span> : <span>Select an option</span>)}
            </div>
        </div>
    );
};
