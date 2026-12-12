import React, { useState, useRef, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Send, Smile, Paperclip, BarChart2, MessageSquare, Pin } from 'lucide-react';
import { useChat } from '../hooks/useChat';
import { ChatMessage } from '../components/general/ChatMessage';
import { authStore } from '../store';
import EmojiPicker, { Theme } from 'emoji-picker-react';
import ListSkeleton from '../components/ui/ListSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';

export const ClassChat: React.FC = () => {
    const { classId } = useParams();

    const user = authStore(state => state.user);
    const isTeacher = user?.role === 'teacher';

    const { messages, loading, typingUsers, sendMessage, uploadFileMessage, reactToMessage, createPoll, votePoll, deleteMessage, pinMessage, emitTyping } = useChat(classId || '');

    const showSkeleton = useDelayedLoading(loading);
    const [input, setInput] = useState('');
    const [showPollForm, setShowPollForm] = useState(false);
    const [pollQuestion, setPollQuestion] = useState('');
    const [pollOptions, setPollOptions] = useState(['', '']);
    const [showPinned, setShowPinned] = useState(false);
    const [showComposerEmoji, setShowComposerEmoji] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const messagesEndRef = useRef<HTMLDivElement>(null);
    const scrollContainerRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    // Auto-scroll on new messages if already near bottom
    useEffect(() => {
        if (!scrollContainerRef.current) return;
        const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
        const isNearBottom = scrollHeight - scrollTop - clientHeight < 150;
        if (isNearBottom) {
            scrollToBottom();
        }
    }, [messages]);

    // Initial scroll
    useEffect(() => {
        if (!loading) {
            scrollToBottom();
        }
    }, [loading]);

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim()) return;
        await sendMessage(input.trim(), 'TEXT');
        setInput('');
        scrollToBottom();
    };

    const handleCreatePoll = async (e: React.FormEvent) => {
        e.preventDefault();
        const validOptions = pollOptions.filter(o => o.trim() !== '');
        if (!pollQuestion.trim() || validOptions.length < 2) return;

        await createPoll(pollQuestion.trim(), validOptions);
        setShowPollForm(false);
        setPollQuestion('');
        setPollOptions(['', '']);
        scrollToBottom();
    };

    const pinnedMessages = messages.filter(m => m.is_pinned && !m.is_deleted);

    if (!classId) return <div>Class not found</div>;

    return (
        <div className="chat-container">
            
            {/* Header */}
            <div className="chat-header">
                <div className="chat-header-info">
                    <div className="chat-header-icon">
                        <MessageSquare size={20} />
                    </div>
                    <div>
                        <h2 className="chat-header-title">Class Chat</h2>
                        <div className="chat-header-status">
                            <span className="chat-status-dot"></span>
                            Real-time
                        </div>
                    </div>
                </div>
                
                <div className="chat-header-info">
                    {pinnedMessages.length > 0 && (
                        <button 
                            onClick={() => setShowPinned(!showPinned)}
                            className={`chat-pinned-btn ${showPinned ? 'active' : 'inactive'}`}
                        >
                            <Pin size={14} className={showPinned ? 'fill-warning' : ''} />
                            <span>Pinned</span>
                            <span className="chat-pinned-count">{pinnedMessages.length}</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Pinned Messages Panel */}
            {showPinned && pinnedMessages.length > 0 && (
                <div className="chat-pinned-panel">
                    <h3>
                        <Pin size={12} fill="currentColor" /> Pinned Messages
                    </h3>
                    <div>
                        {pinnedMessages.map(msg => (
                            <div key={`pin-${msg.id}`} className="chat-pinned-msg">
                                <span style={{ fontWeight: 600, marginRight: '8px' }}>{msg.sender.full_name}:</span>
                                {msg.content}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Message Area */}
            <div 
                ref={scrollContainerRef}
                className="chat-messages-area"
            >
                {loading ? (showSkeleton ? (
                    <div style={{ padding: '20px' }}>
                        <ListSkeleton count={3} />
                    </div>
                ) : null) : messages.length === 0 ? (
                    <div className="chat-empty-state">
                        <MessageSquare size={48} />
                        <p>No messages yet. Start the conversation!</p>
                    </div>
                ) : (
                    <>
                        <div className="chat-history-start">Beginning of chat history</div>
                        {messages.map(msg => (
                            <ChatMessage 
                                key={msg.id} 
                                message={msg} 
                                onReact={reactToMessage}
                                onDelete={deleteMessage}
                                onPin={pinMessage}
                                onReply={(msg) => console.log('Reply to', msg.id)}
                                onVote={votePoll}
                                isTeacher={isTeacher}
                            />
                        ))}
                    </>
                )}
                <div ref={messagesEndRef} style={{ height: '4px' }} />
            </div>

            {/* Typing Indicator */}
            {typingUsers.length > 0 && (
                <div className="chat-typing-indicator">
                    <div className="typing-dots">
                        <span className="typing-dot"></span>
                        <span className="typing-dot"></span>
                        <span className="typing-dot"></span>
                    </div>
                    <span>
                        {typingUsers.length === 1 
                            ? `${typingUsers[0]} is typing...` 
                            : `${typingUsers.length} people are typing...`}
                    </span>
                </div>
            )}

            {/* Composer */}
            <div className="chat-composer">
                {/* Poll Form Overlay (Moved inside composer for correct absolute positioning) */}
                {showPollForm && (
                    <div className="chat-poll-form-overlay">
                        <div className="chat-poll-form-header">
                            <h3><BarChart2 size={16} color="var(--brand-primary)" /> Create Poll</h3>
                            <button onClick={() => setShowPollForm(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>Cancel</button>
                        </div>
                        <form onSubmit={handleCreatePoll} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <input 
                                value={pollQuestion}
                                onChange={(e) => setPollQuestion(e.target.value)}
                                placeholder="Ask a question..."
                                className="input-field"
                                style={{ width: '100%' }}
                                autoFocus
                            />
                            {pollOptions.map((opt, idx) => (
                                <input 
                                    key={idx}
                                    value={opt}
                                    onChange={(e) => {
                                        const newOpts = [...pollOptions];
                                        newOpts[idx] = e.target.value;
                                        setPollOptions(newOpts);
                                    }}
                                    placeholder={`Option ${idx + 1}`}
                                    className="input-field"
                                    style={{ width: '100%' }}
                                />
                            ))}
                            <button 
                                type="button" 
                                onClick={() => setPollOptions([...pollOptions, ''])}
                                style={{ background: 'none', border: 'none', color: 'var(--brand-primary)', cursor: 'pointer', textAlign: 'left', fontSize: '0.85rem' }}
                            >
                                + Add Option
                            </button>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
                                <button type="submit" disabled={!pollQuestion || pollOptions.filter(o=>o.trim()).length < 2} className="btn-primary">
                                    Send Poll
                                </button>
                            </div>
                        </form>
                    </div>
                )}
                
                <form onSubmit={handleSend} className="chat-composer-form">
                    
                    {/* Attachments / Poll (Teacher only) */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '4px' }}>
                        {isTeacher && (
                            <button 
                                type="button"
                                onClick={() => setShowPollForm(!showPollForm)}
                                className={`chat-attach-btn ${showPollForm ? 'active' : ''}`}
                                title="Create Poll"
                            >
                                <BarChart2 size={20} />
                            </button>
                        )}
                        {/* Hidden file input */}
                        <input 
                            type="file" 
                            ref={fileInputRef} 
                            style={{ display: 'none' }} 
                            onChange={(e) => {
                                if (e.target.files && e.target.files[0]) {
                                    uploadFileMessage(e.target.files[0]);
                                    e.target.value = ''; // Reset
                                }
                            }} 
                        />
                        <button type="button" onClick={() => fileInputRef.current?.click()} className="chat-attach-btn" title="Attach file">
                            <Paperclip size={20} />
                        </button>
                    </div>

                    {/* Input Field */}
                    <div className="chat-input-wrapper">
                        <div style={{ position: 'relative' }}>
                            <button 
                                type="button" 
                                onClick={() => setShowComposerEmoji(!showComposerEmoji)}
                                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', padding: '10px', cursor: 'pointer' }}
                            >
                                <Smile size={20} />
                            </button>
                            {showComposerEmoji && (
                                <div style={{ position: 'absolute', bottom: '100%', left: '0', zIndex: 100, marginBottom: '8px', width: '100%', maxWidth: '320px', maxWidth: 'calc(100vw - 32px)', boxShadow: 'var(--shadow-lg)', borderRadius: '12px', overflow: 'hidden' }}>
                                    <EmojiPicker 
                                        theme={Theme.AUTO}
                                        onEmojiClick={(emojiObject) => {
                                            setInput(prev => prev + emojiObject.emoji);
                                            setShowComposerEmoji(false);
                                        }}
                                        width="100%"
                                        height={400}
                                    />
                                </div>
                            )}
                        </div>
                        <textarea
                            value={input}
                            onChange={(e) => {
                                setInput(e.target.value);
                                emitTyping();
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleSend(e);
                                }
                            }}
                            placeholder="Type here..."
                            className="chat-input"
                            rows={1}
                        />
                    </div>
                    
                    {/* Send Button */}
                    <button 
                        type="submit" 
                        disabled={!input.trim()}
                        className="chat-send-btn"
                    >
                        <Send size={18} />
                    </button>
                </form>
            </div>
        </div>
    );
};
