import { iosAlert } from '../utils/iosAlerts';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
    Target, BookOpen, Lightbulb, Zap, FileText, MessageSquare,
    Timer, ChevronLeft, ChevronRight, Send, CheckCircle2,
    XCircle, HelpCircle, BarChart3, RotateCcw, ArrowLeft, BookMarked, Layers, Info
} from 'lucide-react';
import api from '../api';

type Phase = 'loading' | 'overview' | 'doubt' | 'assessment' | 'results';

interface Question {
    id: string;
    question: string;
    options?: string[];
    answer: string;
    explanation: string;
    difficulty: string;
    status: string;
}

interface TopicOverview {
    overview: string;
    keyConcepts: string[];
    importantPoints: string[];
    quickSummary: string;
}

interface ChatMessage {
    role: 'user' | 'ai';
    content: string;
    isRelated?: boolean;
    timestamp: Date;
}

interface ScoredAnswer {
    flashcard_id: string;
    student_answer: string;
    is_correct: boolean;
    correct_answer: string;
    explanation: string;
}

const DIFF_STYLE: Record<string, { label: string; color: string; bg: string; border: string }> = {
    easy:   { label: 'Easy',   color: 'var(--success)', bg: 'rgba(38, 166, 154, 0.15)', border: 'rgba(16,185,129,0.25)' },
    medium: { label: 'Medium', color: 'var(--warning)', bg: 'rgba(245,158,11,0.1)', border: 'rgba(245,158,11,0.25)' },
    hard:   { label: 'Hard',   color: 'var(--error)',   bg: 'rgba(239,68,68,0.1)',  border: 'rgba(239,68,68,0.25)'  },
};

export default function AssessmentView() {
    const { classId, id } = useParams();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const isRetake = searchParams.get('retake') === 'true';

    const [phase, setPhase] = useState<Phase>('loading');
    const [assessment, setAssessment] = useState<any>(null);
    const [questions, setQuestions] = useState<Question[]>([]);
    const [overview, setOverview] = useState<TopicOverview | null>(null);
    const [overviewLoading, setOverviewLoading] = useState(false);

    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
    const [chatInput, setChatInput] = useState('');
    const [chatLoading, setChatLoading] = useState(false);
    const chatEndRef = useRef<HTMLDivElement>(null);

    const [currentQ, setCurrentQ] = useState(0);
    const [answers, setAnswers] = useState<Record<string, string>>({});

    const [timeLeft, setTimeLeft] = useState(30 * 60);
    const [submitting, setSubmitting] = useState(false);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const [results, setResults] = useState<any>(null);
    const [currentReviewQ, setCurrentReviewQ] = useState(0);

    useEffect(() => {
        const load = async () => {
            try {
                const res = await api.get(`/assessments/${id}/student-detail`);
                if (res.data.taken && !isRetake) {
                    setAssessment(res.data);
                    const qs = (res.data.flashcards || []) as Question[];
                    setQuestions(qs);
                    setResults(res.data.results);
                    setPhase('results');
                    return;
                }
                setAssessment(res.data);
                const qs = (res.data.flashcards || []) as Question[];
                setQuestions(qs);
                setTimeLeft(30 * 60);
                setPhase('overview');
                loadOverview();
            } catch {
                iosAlert('Assessment not found or not available');
                navigate(classId ? `/student/general/${classId}/assessments` : '/student');
            }
        };
        load();
    }, [id, isRetake]);

    const loadOverview = useCallback(async () => {
        setOverviewLoading(true);
        try {
            const res = await api.get(`/assessments/${id}/topic-overview`);
            setOverview(res.data);
        } catch {
            // graceful fallback
        } finally {
            setOverviewLoading(false);
        }
    }, [id]);

    useEffect(() => {
        if (phase === 'assessment') {
            timerRef.current = setInterval(() => {
                setTimeLeft(t => {
                    if (t <= 1) { clearInterval(timerRef.current!); handleSubmit(); return 0; }
                    return t - 1;
                });
            }, 1000);
        }
        return () => { if (timerRef.current) clearInterval(timerRef.current); };
    }, [phase]);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatMessages]);

    const formatTime = (s: number) => {
        const m = Math.floor(s / 60).toString().padStart(2, '0');
        const sec = (s % 60).toString().padStart(2, '0');
        return `${m}:${sec}`;
    };

    const sendDoubt = async () => {
        if (!chatInput.trim() || chatLoading) return;
        const q = chatInput.trim();
        setChatInput('');
        setChatMessages(msgs => [...msgs, { role: 'user', content: q, timestamp: new Date() }]);
        setChatLoading(true);
        try {
            const res = await api.post(`/assessments/${id}/doubt`, { question: q });
            setChatMessages(msgs => [...msgs, { role: 'ai', content: res.data.answer, isRelated: res.data.isRelated, timestamp: new Date() }]);
        } catch {
            setChatMessages(msgs => [...msgs, { role: 'ai', content: 'Sorry, something went wrong. Please try again.', isRelated: false, timestamp: new Date() }]);
        } finally {
            setChatLoading(false);
        }
    };

    const handleSubmit = async () => {
        if (timerRef.current) clearInterval(timerRef.current);
        setSubmitting(true);
        const payload = questions.map(q => ({ flashcard_id: q.id, student_answer: answers[q.id] || '' }));
        try {
            const res = await api.post(`/assessments/${id}/respond`, { answers: payload });
            setResults(res.data);
            setPhase('results');
        } catch (err: any) {
            iosAlert(err.response?.data?.message || 'Submission failed. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const saveAnswer = (qId: string, value: string) => {
        setAnswers(a => ({ ...a, [qId]: value }));
    };

    // ── Loading ──────────────────────────────────────────────────────────────────

    if (phase === 'loading') {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh' }}>
                <div style={{ textAlign: 'center' }}>
                    <div className="spinner" style={{ margin: '0 auto 16px' }} />
                    <p style={{ color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.9rem' }}>Loading assessment...</p>
                </div>
            </div>
        );
    }

    // ── Overview ─────────────────────────────────────────────────────────────────

    if (phase === 'overview') {
        return (
            <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                <style>{`
                    @keyframes av-bounce { 0%,80%,100%{transform:translateY(0);opacity:.4;}40%{transform:translateY(-6px);opacity:1;} }
                `}</style>

                {/* Back button */}
                <button
                    onClick={() => navigate(-1)}
                    style={{ background: 'none', border: 'none', color: 'var(--brand-primary)', fontWeight: 600, cursor: 'pointer', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px', padding: 0, width: 'fit-content' }}
                >
                    <ChevronLeft size={16} /> Back
                </button>

                {/* Page header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                            <Target size={18} color="var(--brand-primary)" />
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Assessment</span>
                        </div>
                        <h2 style={{ fontSize: '1.5rem', margin: 0 }}>{assessment?.topic_name}</h2>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '4px' }}>
                            {(assessment?.subjects as any)?.name} &nbsp;·&nbsp; {questions.length} questions &nbsp;·&nbsp; 30 minutes
                        </p>
                    </div>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        <button
                            onClick={() => setPhase('doubt')}
                            className="btn-secondary"
                            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                        >
                            <MessageSquare size={16} />
                            Ask AI Tutor
                        </button>
                        <button
                            onClick={() => setPhase('assessment')}
                            className="btn-primary"
                            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                        >
                            <FileText size={16} />
                            Start Assessment
                        </button>
                    </div>
                </div>

                {/* AI loading */}
                {overviewLoading ? (
                    <div className="card" style={{ padding: '48px 24px', textAlign: 'center' }}>
                        <div className="spinner" style={{ margin: '0 auto 14px' }} />
                        <p style={{ color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.9rem' }}>AI is preparing your topic overview...</p>
                    </div>
                ) : overview ? (
                    <>
                        {/* Topic Overview */}
                        <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
                            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <div style={{ width: 32, height: 32, borderRadius: '8px', background: 'rgba(30,58,138,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <BookOpen size={16} color="var(--brand-primary)" />
                                </div>
                                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Topic Overview</h3>
                            </div>
                            <div style={{ padding: '20px' }}>
                                <p style={{ color: 'var(--text-secondary)', lineHeight: 1.75, margin: 0, fontSize: '0.92rem' }}>
                                    {overview.overview}
                                </p>
                            </div>
                        </div>

                        {/* Key Concepts */}
                        <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
                            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <div style={{ width: 32, height: 32, borderRadius: '8px', background: 'rgba(30,58,138,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <Layers size={16} color="var(--brand-primary)" />
                                </div>
                                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Key Concepts</h3>
                            </div>
                            <div style={{ padding: '20px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                {overview.keyConcepts.map((concept, i) => (
                                    <span key={i} style={{
                                        padding: '5px 14px', borderRadius: '999px',
                                        background: 'var(--bg-tertiary)',
                                        border: '1px solid var(--border-color)',
                                        fontSize: '13px', fontWeight: 600,
                                        color: 'var(--text-primary)',
                                    }}>
                                        {concept}
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* Important Points */}
                        <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
                            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <div style={{ width: 32, height: 32, borderRadius: '8px', background: 'rgba(245,158,11,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <Zap size={16} color="var(--warning)" />
                                </div>
                                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Important Points</h3>
                            </div>
                            <div style={{ padding: '20px' }}>
                                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                    {overview.importantPoints.map((point, i) => (
                                        <li key={i} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '0.92rem', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                                            <span style={{ marginTop: '7px', width: 6, height: 6, borderRadius: '50%', background: 'var(--brand-primary)', flexShrink: 0 }} />
                                            {point}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>

                        {/* Quick Revision Summary */}
                        <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
                            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <div style={{ width: 32, height: 32, borderRadius: '8px', background: 'rgba(30,58,138,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <BookMarked size={16} color="var(--brand-primary)" />
                                </div>
                                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Quick Revision Summary</h3>
                            </div>
                            <div style={{ padding: '20px' }}>
                                <p style={{ color: 'var(--text-secondary)', lineHeight: 1.75, margin: 0, fontSize: '0.92rem' }}>
                                    {overview.quickSummary}
                                </p>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="card" style={{ padding: '40px 24px', textAlign: 'center' }}>
                        <Info size={40} style={{ color: 'var(--text-muted)', margin: '0 auto 12px', display: 'block' }} />
                        <p style={{ color: 'var(--text-muted)', margin: 0, fontSize: '0.9rem' }}>
                            Topic overview unavailable — you can still take the assessment.
                        </p>
                    </div>
                )}
            </div>
        );
    }

    // ── Doubt Chat ───────────────────────────────────────────────────────────────

    if (phase === 'doubt') {
        return (
            <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* Back + Header */}
                <div>
                    <button
                        onClick={() => setPhase('overview')}
                        style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: 600, cursor: 'pointer', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px', padding: 0, marginBottom: '16px' }}
                    >
                        <ArrowLeft size={16} /> Back
                    </button>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                                <MessageSquare size={16} color="var(--brand-primary)" />
                                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>AI Tutor</span>
                                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--success)', display: 'inline-block' }} />
                                <span style={{ fontSize: '0.75rem', color: 'var(--success)', fontWeight: 600 }}>Online</span>
                            </div>
                            <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Doubt Clearing: {assessment?.topic_name}</h2>
                        </div>
                        <button
                            onClick={() => setPhase('assessment')}
                            className="btn-primary"
                            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                        >
                            <FileText size={16} />
                            Start Assessment
                        </button>
                    </div>
                </div>

                {/* Chat window */}
                <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
                    {/* Messages */}
                    <div style={{ height: '440px', overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                        {/* AI intro */}
                        <div style={{ display: 'flex', gap: '10px' }}>
                            <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(30,58,138,0.1)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                <Target size={15} color="var(--brand-primary)" />
                            </div>
                            <div style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: '4px 12px 12px 12px', padding: '12px 16px', maxWidth: '80%' }}>
                                <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-primary)', lineHeight: 1.65 }}>
                                    Hello! I'm your AI tutor for <strong>{assessment?.topic_name}</strong>. Ask me anything about this topic and I'll help you prepare for the assessment.
                                </p>
                            </div>
                        </div>

                        {chatMessages.map((msg, i) => (
                            <div key={i} style={{ display: 'flex', gap: '10px', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                                {msg.role === 'ai' && (
                                    <div style={{ width: 32, height: 32, borderRadius: '50%', background: msg.isRelated ? 'rgba(30,58,138,0.1)' : 'rgba(245,158,11,0.1)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                        {msg.isRelated ? <Target size={15} color="var(--brand-primary)" /> : <HelpCircle size={15} color="var(--warning)" />}
                                    </div>
                                )}
                                <div style={{
                                    background: msg.role === 'user' ? 'var(--brand-primary)' : msg.isRelated === false ? 'rgba(245,158,11,0.1)' : 'var(--bg-tertiary)',
                                    color: msg.role === 'user' ? '#fff' : 'var(--text-primary)',
                                    borderRadius: msg.role === 'user' ? '12px 4px 12px 12px' : '4px 12px 12px 12px',
                                    padding: '12px 16px', maxWidth: '78%',
                                    border: msg.role === 'ai' ? `1px solid ${msg.isRelated === false ? 'rgba(245,158,11,0.3)' : 'var(--border-color)'}` : 'none',
                                }}>
                                    <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.65 }}>{msg.content}</p>
                                </div>
                                {msg.role === 'user' && (
                                    <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>You</span>
                                    </div>
                                )}
                            </div>
                        ))}

                        {chatLoading && (
                            <div style={{ display: 'flex', gap: '10px' }}>
                                <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(30,58,138,0.1)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <Target size={15} color="var(--brand-primary)" />
                                </div>
                                <div style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: '4px 12px 12px 12px', padding: '14px 16px' }}>
                                    <div style={{ display: 'flex', gap: '5px' }}>
                                        {[0, 1, 2].map(i => (
                                            <div key={i} style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--text-muted)', animation: `av-bounce 1.4s ease-in-out ${i * 0.2}s infinite` }} />
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
                        <div ref={chatEndRef} />
                    </div>

                    {/* Input bar */}
                    <div style={{ padding: '14px 20px', borderTop: '1px solid var(--border-color)', display: 'flex', gap: '10px' }}>
                        <input
                            value={chatInput}
                            onChange={e => setChatInput(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendDoubt()}
                            placeholder={`Ask about "${assessment?.topic_name}"...`}
                            className="input-field"
                            style={{ flex: 1 }}
                        />
                        <button
                            onClick={sendDoubt}
                            disabled={chatLoading || !chatInput.trim()}
                            className="btn-primary"
                            style={{ padding: '10px 18px', display: 'flex', alignItems: 'center', gap: '6px', opacity: chatLoading || !chatInput.trim() ? 0.5 : 1 }}
                        >
                            <Send size={15} />
                            Send
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // ── Assessment ───────────────────────────────────────────────────────────────

    if (phase === 'assessment') {
        const currentQuestion = questions[currentQ];
        const answered = Object.keys(answers).filter(k => answers[k].trim()).length;
        const progress = (answered / questions.length) * 100;
        const isLowTime = timeLeft < 120;
        const diff = DIFF_STYLE[currentQuestion?.difficulty] || DIFF_STYLE.medium;
        const optionLetters = ['A', 'B', 'C', 'D', 'E'];

        return (
            <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <style>{`
                    /* Desktop: 2-col grid, nav on left */
                    .av-assess-grid { display: grid; grid-template-columns: 200px 1fr; gap: 16px; align-items: start; }
                    .av-nav-panel { position: sticky; top: 16px; }
                    
                    /* Navigator Grid (Desktop + Mobile) */
                    .av-nav-grid { display: flex; flex-wrap: wrap; gap: 6px; }
                    .av-nav-btn { flex: 1 1 calc(20% - 6px); aspect-ratio: unset; min-height: 36px; border-radius: 8px; font-size: 12px; }

                    /* Mobile: single col, question first then navigator */
                    @media (max-width: 640px) {
                        .av-assess-grid { display: flex !important; flex-direction: column !important; }
                        .av-nav-panel { position: static !important; order: 1; }
                        .av-question-card { order: 2; }
                        .av-nav-grid { gap: 10px !important; }
                        .av-nav-btn { flex: 1 1 calc(20% - 10px) !important; min-height: 48px !important; font-size: 14px !important; border-radius: 10px !important; }
                        .av-nav-legend { flex-direction: row !important; gap: 16px !important; flex-wrap: wrap; }
                        .av-topbar { flex-wrap: wrap; gap: 8px !important; }
                        .av-topbar-progress { min-width: 100% !important; order: 3; }
                    }
                    .av-opt-btn {
                        width: 100%; padding: 13px 16px; border-radius: 10px; cursor: pointer; text-align: left;
                        font-size: 0.92rem; display: flex; align-items: center; gap: 12px;
                        transition: border-color 0.15s, background 0.15s;
                    }
                `}</style>

                {/* Back to overview */}
                <button
                    onClick={() => setPhase('overview')}
                    style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: 600, cursor: 'pointer', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px', padding: 0, width: 'fit-content' }}
                >
                    <ArrowLeft size={16} /> Back
                </button>

                {/* Assessment top bar */}
                <div className="av-topbar" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    {/* Timer */}
                    <div style={{
                        display: 'flex', alignItems: 'center', gap: '7px',
                        padding: '8px 14px', borderRadius: '8px', flexShrink: 0,
                        background: isLowTime ? 'rgba(239,68,68,0.1)' : 'var(--bg-secondary)',
                        border: `1px solid ${isLowTime ? 'rgba(239,68,68,0.3)' : 'var(--border-color)'}`,
                        color: isLowTime ? 'var(--error)' : 'var(--text-primary)',
                        fontWeight: 800, fontSize: '1rem', fontFamily: 'monospace',
                    }}>
                        <Timer size={15} color={isLowTime ? 'var(--error)' : 'var(--text-secondary)'} />
                        {formatTime(timeLeft)}
                    </div>

                    {/* Progress bar */}
                    <div className="av-topbar-progress" style={{ flex: 1, minWidth: 120 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600 }}>Q{currentQ + 1} of {questions.length}</span>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 600 }}>{answered} answered</span>
                        </div>
                        <div style={{ height: 5, borderRadius: '999px', background: 'var(--bg-tertiary)' }}>
                            <div style={{ height: '100%', borderRadius: '999px', background: 'var(--brand-primary)', width: `${progress}%`, transition: 'width 0.3s ease' }} />
                        </div>
                    </div>

                    {/* Submit */}
                    <button
                        onClick={handleSubmit}
                        disabled={submitting}
                        className="btn-primary"
                        style={{ display: 'flex', alignItems: 'center', gap: '6px', opacity: submitting ? 0.7 : 1, flexShrink: 0, padding: '8px 16px', fontSize: '0.88rem' }}
                    >
                        <BarChart3 size={15} />
                        {submitting ? 'Submitting...' : 'Submit'}
                    </button>
                </div>

                {/* Main grid: navigator + question */}
                <div className="av-assess-grid" style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: '16px', alignItems: 'start' }}>

                    {/* Question Navigator */}
                    <div className="av-nav-panel card" style={{ padding: '16px' }}>
                        <h4 style={{ margin: '0 0 12px', fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                            Question Navigator
                        </h4>
                        <div className="av-nav-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px', marginBottom: '14px' }}>
                            {questions.map((q, i) => {
                                const isAnswered = !!answers[q.id]?.trim();
                                const isCurrent = currentQ === i;
                                return (
                                    <button
                                        key={q.id}
                                        onClick={() => setCurrentQ(i)}
                                        className="av-nav-btn"
                                        style={{
                                            border: `1.5px solid ${isCurrent ? 'var(--brand-primary)' : isAnswered ? 'var(--brand-primary)' : 'var(--border-color)'}`,
                                            background: isAnswered ? 'var(--brand-primary)' : isCurrent ? 'rgba(30,58,138,0.08)' : 'var(--bg-secondary)',
                                            color: isAnswered ? '#fff' : isCurrent ? 'var(--brand-primary)' : 'var(--text-muted)',
                                            fontWeight: 700, cursor: 'pointer',
                                        }}
                                    >
                                        {i + 1}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="av-nav-legend" style={{ display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '12px', borderTop: '1px solid var(--border-color)' }}>
                            {[
                                { color: 'var(--brand-primary)', bg: 'var(--brand-primary)', label: 'Answered' },
                                { color: 'var(--brand-primary)', bg: 'rgba(30,58,138,0.08)', label: 'Current' },
                                { color: 'var(--border-color)', bg: 'var(--bg-secondary)', label: 'Not answered' },
                            ].map(({ bg, color, label }) => (
                                <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <div style={{ width: 12, height: 12, borderRadius: '3px', background: bg, border: `1.5px solid ${color}`, flexShrink: 0 }} />
                                    <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{label}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Question card */}
                    <div className="av-question-card card" style={{ padding: '0', overflow: 'hidden' }}>
                        {/* Difficulty strip */}
                        <div style={{ padding: '10px 18px', background: diff.bg, borderBottom: `1px solid ${diff.border}`, display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span style={{ padding: '2px 10px', borderRadius: '999px', fontSize: '10px', fontWeight: 800, background: 'var(--bg-secondary)', color: diff.color, border: `1px solid ${diff.border}`, letterSpacing: '0.05em' }}>
                                {diff.label}
                            </span>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                                Question {currentQ + 1} of {questions.length}
                            </span>
                        </div>

                        <div style={{ padding: '20px' }}>
                            <p style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 18px', lineHeight: 1.65 }}>
                                {currentQuestion?.question}
                            </p>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                                {currentQuestion?.options?.map((opt, i) => {
                                    const isSelected = answers[currentQuestion.id] === opt;
                                    return (
                                        <button
                                            key={i}
                                            onClick={() => saveAnswer(currentQuestion.id, opt)}
                                            className="av-opt-btn"
                                            style={{
                                                border: `1.5px solid ${isSelected ? 'var(--brand-primary)' : 'var(--border-color)'}`,
                                                background: isSelected ? 'rgba(30,58,138,0.08)' : 'var(--bg-secondary)',
                                                color: 'var(--text-primary)',
                                                fontWeight: isSelected ? 700 : 400,
                                            }}
                                        >
                                            <span style={{
                                                width: 24, height: 24, borderRadius: '6px', flexShrink: 0,
                                                background: isSelected ? 'var(--brand-primary)' : 'var(--bg-tertiary)',
                                                color: isSelected ? '#fff' : 'var(--text-muted)',
                                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                fontSize: '11px', fontWeight: 800,
                                            }}>
                                                {optionLetters[i]}
                                            </span>
                                            {opt}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Navigation */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '20px', gap: '10px' }}>
                                <button
                                    onClick={() => setCurrentQ(q => Math.max(0, q - 1))}
                                    disabled={currentQ === 0}
                                    className="btn-secondary"
                                    style={{ display: 'flex', alignItems: 'center', gap: '6px', opacity: currentQ === 0 ? 0.4 : 1 }}
                                >
                                    <ChevronLeft size={16} /> Previous
                                </button>
                                {currentQ < questions.length - 1 ? (
                                    <button
                                        onClick={() => setCurrentQ(q => q + 1)}
                                        className="btn-primary"
                                        style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                                    >
                                        Next <ChevronRight size={16} />
                                    </button>
                                ) : (
                                    <button
                                        onClick={handleSubmit}
                                        disabled={submitting}
                                        className="btn-primary"
                                        style={{ display: 'flex', alignItems: 'center', gap: '6px', opacity: submitting ? 0.7 : 1 }}
                                    >
                                        <BarChart3 size={16} />
                                        {submitting ? 'Submitting...' : 'Submit Assessment'}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // ── Results ──────────────────────────────────────────────────────────────────

    if (phase === 'results' && results) {
        const { score, total, percentage, answers: scoredAnswers } = results;
        const passed = percentage >= 50;
        const q = questions[currentReviewQ];
        const ans = scoredAnswers?.find((a: ScoredAnswer) => a.flashcard_id === q?.id) as ScoredAnswer;

        return (
            <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

                {/* Score card */}
                <div className="card" style={{ padding: '32px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', textAlign: 'center' }}>
                    <div style={{ width: 64, height: 64, borderRadius: '50%', background: passed ? 'rgba(38, 166, 154, 0.15)' : 'rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '4px' }}>
                        {passed
                            ? <CheckCircle2 size={32} color="var(--success)" />
                            : <XCircle size={32} color="var(--error)" />
                        }
                    </div>
                    <h2 style={{ margin: 0, fontSize: '2.5rem', fontWeight: 900, color: passed ? 'var(--success)' : 'var(--error)' }}>
                        {percentage}%
                    </h2>
                    <p style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {passed ? 'Well done!' : 'Keep practising!'}
                    </p>
                    <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                        {score} out of {total} correct
                    </p>

                    {/* Stats row */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, ), 1fr))', gap: '12px', marginTop: '16px', width: '100%' }}>
                        {[
                            { label: 'Correct', value: score, icon: <CheckCircle2 size={16} color="var(--success)" /> },
                            { label: 'Wrong', value: total - score, icon: <XCircle size={16} color="var(--error)" /> },
                            { label: 'Total', value: `${score}/${total}`, icon: <Target size={16} color="var(--brand-primary)" /> },
                        ].map(stat => (
                            <div key={stat.label} className="glass" style={{ padding: '12px', borderRadius: '10px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    {stat.icon}
                                    <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{stat.value}</div>
                                </div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>{stat.label}</div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Answer Review */}
                <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
                    <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                        <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <FileText size={16} color="var(--brand-primary)" />
                            Answer Review
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 400 }}>
                                ({currentReviewQ + 1} of {questions.length})
                            </span>
                        </h3>
                        {/* Dot navigator */}
                        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                            {questions.map((_, i) => {
                                const a = scoredAnswers?.find((a: ScoredAnswer) => a.flashcard_id === questions[i]?.id) as ScoredAnswer;
                                return (
                                    <button key={i} onClick={() => setCurrentReviewQ(i)} style={{
                                        width: 28, height: 28, borderRadius: '50%',
                                        border: 'none',
                                        background: a?.is_correct ? 'var(--success)' : 'var(--error)',
                                        color: '#fff', fontWeight: 700, fontSize: '11px', cursor: 'pointer',
                                        transform: currentReviewQ === i ? 'scale(1.15)' : 'scale(1)',
                                        opacity: currentReviewQ === i ? 1 : 0.65,
                                        transition: 'all 0.2s ease',
                                    }}>{i + 1}</button>
                                );
                            })}
                        </div>
                    </div>

                    <div style={{ padding: '24px' }}>
                        {q && (
                            <div>
                                {/* Question with result indicator */}
                                <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', alignItems: 'flex-start' }}>
                                    <div style={{ width: 32, height: 32, borderRadius: '50%', background: ans?.is_correct ? 'rgba(38, 166, 154, 0.15)' : 'rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: '2px' }}>
                                        {ans?.is_correct
                                            ? <CheckCircle2 size={16} color="var(--success)" />
                                            : <XCircle size={16} color="var(--error)" />
                                        }
                                    </div>
                                    <p style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0, lineHeight: 1.6 }}>{q.question}</p>
                                </div>

                                {/* Your answer */}
                                <div style={{ marginBottom: '12px' }}>
                                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '6px' }}>Your Answer</div>
                                    <div style={{
                                        padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem',
                                        background: ans?.is_correct ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)',
                                        border: `1px solid ${ans?.is_correct ? 'rgba(16,185,129,0.25)' : 'rgba(239,68,68,0.25)'}`,
                                        color: ans?.is_correct ? 'var(--success)' : 'var(--error)', fontWeight: 600,
                                    }}>
                                        {ans?.student_answer || <em style={{ opacity: 0.6, fontWeight: 400 }}>No answer provided</em>}
                                    </div>
                                </div>

                                {/* Correct answer */}
                                {!ans?.is_correct && (
                                    <div style={{ marginBottom: '12px' }}>
                                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '6px' }}>Correct Answer</div>
                                        <div style={{ padding: '10px 14px', borderRadius: '8px', fontSize: '0.9rem', background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.25)', color: 'var(--success)', fontWeight: 600 }}>
                                            {ans?.correct_answer}
                                        </div>
                                    </div>
                                )}

                                {/* Explanation */}
                                {q.explanation && (
                                    <div style={{ padding: '12px 14px', borderRadius: '8px', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', fontSize: '0.88rem', color: 'var(--text-primary)', lineHeight: 1.65, display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                                        <Lightbulb size={15} color="var(--warning)" style={{ flexShrink: 0, marginTop: 2 }} />
                                        <span>{q.explanation}</span>
                                    </div>
                                )}

                                {/* Prev / Next */}
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '20px' }}>
                                    <button
                                        onClick={() => setCurrentReviewQ(q => Math.max(0, q - 1))}
                                        disabled={currentReviewQ === 0}
                                        className="btn-secondary"
                                        style={{ display: 'flex', alignItems: 'center', gap: '6px', opacity: currentReviewQ === 0 ? 0.4 : 1 }}
                                    >
                                        <ChevronLeft size={16} /> Prev
                                    </button>
                                    <button
                                        onClick={() => setCurrentReviewQ(q => Math.min(questions.length - 1, q + 1))}
                                        disabled={currentReviewQ === questions.length - 1}
                                        className="btn-primary"
                                        style={{ display: 'flex', alignItems: 'center', gap: '6px', opacity: currentReviewQ === questions.length - 1 ? 0.4 : 1 }}
                                    >
                                        Next <ChevronRight size={16} />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                    <button
                        onClick={() => navigate(classId ? `/student/general/${classId}/assessments` : '/student')}
                        className="btn-primary"
                        style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                    >
                        <ArrowLeft size={16} />
                        Back to Dashboard
                    </button>
                    <button
                        onClick={() => { setPhase('overview'); setCurrentQ(0); setAnswers({}); setResults(null); }}
                        className="btn-secondary"
                        style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                    >
                        <RotateCcw size={16} />
                        Retake Assessment
                    </button>
                </div>
            </div>
        );
    }

    return null;
}
