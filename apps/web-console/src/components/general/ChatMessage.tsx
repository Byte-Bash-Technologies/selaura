import React, { useState } from 'react';

import { Smile, MoreVertical, Pin, Trash2, Reply, Paperclip, Download } from 'lucide-react';
import type { ChatMessage as ChatMessageType } from '../../hooks/useChat';
import { authStore } from '../../store';
import { ChatPoll } from './ChatPoll';
import EmojiPicker, { Theme } from 'emoji-picker-react';

interface ChatMessageProps {
    message: ChatMessageType;
    onReact: (messageId: string, emoji: string) => void;
    onDelete: (messageId: string) => void;
    onPin: (messageId: string, isPinned: boolean) => void;
    onReply: (message: ChatMessageType) => void;
    onVote: (pollOptionId: string) => void;
    isTeacher: boolean;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
    message,
    onReact,
    onDelete,
    onPin,
    onReply,
    onVote,
    isTeacher,
}) => {
    const user = authStore((state) => state.user);
    const isMe = user?.id === message.sender_id;
    const isTeacherMessage = message.sender.role === 'teacher';

    const [showMenu, setShowMenu] = useState(false);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);

    // Group reactions by emoji
    const reactionCounts = message.chat_message_reactions?.reduce((acc, curr) => {
        acc[curr.emoji] = (acc[curr.emoji] || 0) + 1;
        return acc;
    }, {} as Record<string, number>);

    const hasReacted = (emoji: string) => 
        message.chat_message_reactions?.some(r => r.emoji === emoji && r.user_id === user?.id);

    if (message.is_deleted) {
        return (
            <div className={`flex w-full my-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
                 <div className="bg-bg-tertiary text-text-muted px-4 py-2 rounded-xl text-sm italic border border-border-color border-dashed">
                     This message was deleted.
                 </div>
            </div>
        );
    }

    const formatRelativeTime = (dateString: string) => {
        const date = new Date(dateString);
        const now = new Date();
        const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
        
        if (diffInSeconds < 60) return 'just now';
        const diffInMinutes = Math.floor(diffInSeconds / 60);
        if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
        const diffInHours = Math.floor(diffInMinutes / 60);
        if (diffInHours < 24) return `${diffInHours}h ago`;
        const diffInDays = Math.floor(diffInHours / 24);
        if (diffInDays < 7) return `${diffInDays}d ago`;
        return date.toLocaleDateString();
    };

    return (
        <div className={`chat-msg-row ${isMe ? 'me' : 'them'}`}>
            {/* Options Menu - shows on hover left of own message, right of others */}
            <div className={`chat-msg-options ${isMe ? 'me' : 'them'}`}>
                <div style={{ position: 'relative' }} onMouseLeave={() => setShowMenu(false)}>
                    <button 
                        onClick={() => setShowMenu(!showMenu)}
                        style={{ padding: '6px', borderRadius: '50%', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                    >
                        <MoreVertical size={16} />
                    </button>
                    
                    {showMenu && (
                        <div className={`chat-msg-options-menu ${isMe ? 'me' : 'them'}`}>
                            <button onClick={() => { onReply(message); setShowMenu(false); }} className="chat-msg-opt-btn" title="Reply">
                                <Reply size={16} />
                            </button>
                            {isTeacher && (
                                <button onClick={() => { onPin(message.id, !message.is_pinned); setShowMenu(false); }} className={`chat-msg-opt-btn ${message.is_pinned ? 'active' : ''}`} title={message.is_pinned ? "Unpin" : "Pin"}>
                                    <Pin size={16} className={message.is_pinned ? 'fill-brand-primary' : ''} />
                                </button>
                            )}
                            {(isMe || isTeacher) && (
                                <button onClick={() => { onDelete(message.id); setShowMenu(false); }} className="chat-msg-opt-btn danger" title="Delete">
                                    <Trash2 size={16} />
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Message Bubble container */}
            <div className={`chat-msg-content-wrapper ${isMe ? 'me' : 'them'}`}>
                
                {/* Sender Name & Pin Indicator */}
                {!isMe && (
                    <div className={`chat-msg-sender them`}>
                        <span>{message.sender.full_name}</span>
                        {isTeacherMessage && <span className="chat-msg-role-badge">Teacher</span>}
                        {message.is_pinned && <Pin size={10} color="var(--warning)" fill="var(--warning)" />}
                    </div>
                )}
                {isMe && message.is_pinned && (
                    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '4px', marginRight: '4px' }}>
                        <Pin size={10} color="var(--warning)" fill="var(--warning)" />
                    </div>
                )}

                {/* Bubble */}
                <div className={`chat-msg-bubble ${isMe ? 'me' : 'them'} ${!isMe && isTeacherMessage ? 'teacher' : ''} ${message.is_deleted ? 'deleted' : ''}`}>
                    {/* Content */}
                    <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                        {message.is_deleted ? (
                            <>
                                <Trash2 size={14} />
                                This message was deleted
                            </>
                        ) : (
                            /* Auto-link URLs */
                            message.content.split(/(https?:\/\/[^\s]+)/g).map((part, i) => 
                                part.match(/https?:\/\/[^\s]+/) ? (
                                    <a key={i} href={part} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'underline' }}>{part}</a>
                                ) : part
                            )
                        )}
                    </div>

                    {/* Poll rendering */}
                    {!message.is_deleted && message.message_type === 'POLL' && message.chat_polls && message.chat_polls.length > 0 && (
                        <div style={{ marginTop: '8px' }}>
                            <ChatPoll poll={message.chat_polls[0]} onVote={onVote} />
                        </div>
                    )}

                    {/* Attachment rendering */}
                    {!message.is_deleted && message.chat_attachments && message.chat_attachments.length > 0 && (
                        <div style={{ marginTop: '8px' }}>
                            {message.message_type === 'IMAGE' ? (
                                <a href={message.chat_attachments[0].file_url} target="_blank" rel="noopener noreferrer">
                                    <img 
                                        src={message.chat_attachments[0].file_url} 
                                        alt={message.chat_attachments[0].file_name} 
                                        style={{ maxWidth: '100%', borderRadius: '8px', maxHeight: '300px', objectFit: 'cover' }} 
                                    />
                                </a>
                            ) : (
                                <a 
                                    href={message.chat_attachments[0].file_url} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="chat-file-attachment"
                                >
                                    <div className="chat-file-icon">
                                        <Paperclip size={20} />
                                    </div>
                                    <div className="chat-file-info">
                                        <span className="chat-file-name">{message.chat_attachments[0].file_name}</span>
                                        <span className="chat-file-size">
                                            {message.chat_attachments[0].file_size < 1024 * 1024 
                                                ? `${Math.round(message.chat_attachments[0].file_size / 1024)} KB`
                                                : `${(message.chat_attachments[0].file_size / (1024 * 1024)).toFixed(1)} MB`
                                            }
                                        </span>
                                    </div>
                                    <div className="chat-file-download">
                                        <Download size={16} />
                                    </div>
                                </a>
                            )}
                        </div>
                    )}

                    {/* Timestamp */}
                    <div className={`chat-msg-timestamp ${isMe ? 'me' : 'them'}`}>
                        {formatRelativeTime(message.created_at)}
                    </div>
                </div>

                {/* Reactions */}
                <div className={`chat-msg-reactions ${isMe ? 'me' : 'them'}`}>
                    <div style={{ position: 'relative' }} onMouseEnter={() => setShowEmojiPicker(true)} onMouseLeave={() => setShowEmojiPicker(false)}>
                        <button className="chat-reaction-btn" style={{ padding: '4px' }}>
                            <Smile size={14} />
                        </button>
                        {showEmojiPicker && (
                            <div style={{ position: 'absolute', bottom: '100%', left: isMe ? 'auto' : '0', right: isMe ? '0' : 'auto', zIndex: 10, marginBottom: '8px', width: '100%', maxWidth: '300px', maxWidth: 'calc(100vw - 32px)', boxShadow: 'var(--shadow-lg)', borderRadius: '12px', overflow: 'hidden' }}>
                                <EmojiPicker 
                                    theme={Theme.AUTO}
                                    onEmojiClick={(emojiObject) => {
                                        onReact(message.id, emojiObject.emoji);
                                        setShowEmojiPicker(false);
                                    }}
                                    width="100%"
                                    height={350}
                                />
                            </div>
                        )}
                    </div>

                    {/* Render existing reactions */}
                    {reactionCounts && Object.entries(reactionCounts).map(([emoji, count]) => (
                        <button 
                            key={emoji}
                            onClick={() => onReact(message.id, emoji)}
                            className={`chat-reaction-btn ${hasReacted(emoji) ? 'has-reacted' : ''}`}
                        >
                            <span>{emoji}</span>
                            <span style={{ fontWeight: 600 }}>{count}</span>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
};
