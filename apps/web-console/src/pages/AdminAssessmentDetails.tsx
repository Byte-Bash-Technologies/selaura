import PageSkeleton from '../components/ui/PageSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import { iosAlert } from '../utils/iosAlerts';
import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Users, CheckCircle, ListChecks, AlertCircle, Inbox, Trophy, TrendingDown, ArrowLeft, Download } from 'lucide-react';
import api from '../api';
import { generateAssessmentReport } from '../utils/pdfGenerator';

export default function AdminAssessmentDetails() {
    const { id, classId } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const showSkeleton = useDelayedLoading(loading);
    const [activeView, setActiveView] = useState<string>('overview');

    const loadAnalytics = useCallback(() => {
        return api.get(`/assessments/${id}/analytics`)
            .then(res => setData(res.data))
            .catch(() => {
                if (!data) {
                    iosAlert('Failed to load analytics');
                    navigate(classId ? `/teacher/general/${classId}/assessments` : '/teacher');
                }
            });
    }, [id, data, navigate, classId]);

    useEffect(() => {
        loadAnalytics().finally(() => setLoading(false));
    }, [id]);

    useEffect(() => {
        if (!id) return;
        let cancelled = false;
        // Baseline for change detection: a cheap summary of response count and
        // the most recent submission time.
        let baseline: string | null = null;

        // Replaces the `newResponse` socket event. The full analytics payload is
        // only refetched when the summary actually changes, so an idle
        // assessment costs one small request per tick.
        const poll = async () => {
            try {
                const res = await api.get(`/assessments/${id}/analytics/summary`);
                if (cancelled) return;
                const key = `${res.data?.responseCount ?? 0}:${res.data?.lastResponseAt ?? ''}`;
                const prev = baseline;
                baseline = key;
                if (prev === null || prev === key) return;
                loadAnalytics();
            } catch {
                // transient failure — next tick retries
            }
        };

        poll();
        const interval = window.setInterval(poll, 15000);
        return () => {
            cancelled = true;
            window.clearInterval(interval);
        };
    }, [id, loadAnalytics]);

    if (loading) return showSkeleton ? <PageSkeleton /> : null;

    if (!data) return null;

    const { assessment, stats, responses } = data;

    const passedCount = responses.filter((r: any) => r.status === 'attended' && (assessment.totalApprovedQuestions > 0 ? (r.score / assessment.totalApprovedQuestions) : 0) >= 0.5).length;
    const failedCount = responses.filter((r: any) => r.status === 'attended' && (assessment.totalApprovedQuestions > 0 ? (r.score / assessment.totalApprovedQuestions) : 0) < 0.5).length;
    const attemptedResponses = responses.filter((r: any) => r.status === 'attended');
    const unattendedResponses = responses.filter((r: any) => r.status === 'unattended');
    const passedResponses = responses.filter((r: any) => r.status === 'attended' && (assessment.totalApprovedQuestions > 0 ? (r.score / assessment.totalApprovedQuestions) : 0) >= 0.5);
    const failedResponses = responses.filter((r: any) => r.status === 'attended' && (assessment.totalApprovedQuestions > 0 ? (r.score / assessment.totalApprovedQuestions) : 0) < 0.5);
    const approvedQuestions = assessment.flashcards?.filter((q: any) => q.status === 'approved' || !q.status) || [];

    const statItems = [
        { id: 'total', label: 'Total Questions', value: assessment.totalApprovedQuestions, color: 'var(--brand-primary)', icon: <ListChecks size={24} /> },
        { id: 'attempted', label: 'Attempted', value: attemptedResponses.length, color: 'var(--brand-secondary)', icon: <Users size={24} /> },
        { id: 'not_attended', label: 'Not Attended', value: unattendedResponses.length, color: 'var(--warning)', icon: <AlertCircle size={24} /> },
        { id: 'passed', label: 'Passed', value: passedCount, color: 'var(--success)', icon: <CheckCircle size={24} /> },
        { id: 'failed', label: 'Failed', value: failedCount, color: 'var(--error)', icon: <TrendingDown size={24} /> },
    ];

    const renderStudentList = (list: any[], title: string, showScore: boolean) => (
        <div className="animate-fade-in">
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '16px', marginBottom: '24px' }}>
                <button onClick={() => setActiveView('overview')} className="btn-secondary" style={{ padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ArrowLeft size={16} /> Back
                </button>
                <h2 style={{ margin: 0, fontSize: '1.5rem', wordBreak: 'break-word' }}>{title} ({list.length})</h2>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {list.length === 0 ? (
                    <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                        <Inbox size={32} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
                        <p style={{ fontWeight: '700', margin: 0 }}>No students found in this category</p>
                    </div>
                ) : (
                    list.map((r: any) => {
                        const pct = assessment.totalApprovedQuestions > 0 ? Math.min(100, Math.round((r.score / assessment.totalApprovedQuestions) * 100)) : 0;
                        const pass = pct >= 50;
                        return (
                            <div key={r.id} className="card" style={{ padding: '20px 24px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '24px' }}>
                                <div style={{ flex: '1 1 min-content', minWidth: 'min(200px, 100%)' }}>
                                    <h3 style={{ margin: '0 0 4px', fontSize: '1.1rem', fontWeight: 800, wordBreak: 'break-word' }}>{(r.users as any)?.full_name || 'Student'}</h3>
                                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600, wordBreak: 'break-word' }}>{(r.users as any)?.email}</div>
                                    {r.completed_at && <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '4px' }}>Submitted: {new Date(r.completed_at).toLocaleString()}</div>}
                                </div>
                                {showScore && r.status === 'attended' && (
                                    <div style={{ flex: '1 1 min-content', minWidth: 'min(200px, 100%)', padding: '4px 0' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                                            <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Score</span>
                                            <span style={{ fontWeight: '800', color: 'var(--brand-primary)' }}>
                                                {r.score}/{assessment.totalApprovedQuestions} ({pct}%)
                                            </span>
                                        </div>
                                        <div style={{ width: '100%', height: '6px', borderRadius: '3px', backgroundColor: 'var(--bg-tertiary)', overflow: 'hidden' }}>
                                            <div style={{ height: '100%', borderRadius: '3px', backgroundColor: 'var(--brand-secondary)', width: `${pct}%` }}></div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );

    const renderQuestionsList = () => (
        <div className="animate-fade-in">
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '16px', marginBottom: '24px' }}>
                <button onClick={() => setActiveView('overview')} className="btn-secondary" style={{ padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ArrowLeft size={16} /> Back
                </button>
                <h2 style={{ margin: 0, fontSize: '1.5rem' }}>Assessment Questions ({approvedQuestions.length})</h2>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {approvedQuestions.length === 0 ? (
                    <div className="card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                        <Inbox size={32} style={{ margin: '0 auto 12px', opacity: 0.5 }} />
                        <p style={{ fontWeight: '700', margin: 0 }}>No questions available</p>
                    </div>
                ) : (
                    approvedQuestions.map((q: any, i: number) => (
                        <div key={q.id} className="card" style={{ padding: '24px' }}>
                            <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
                                <div style={{ 
                                    minWidth: 'min(32px, 100%)', height: '32px', borderRadius: '50%', background: 'var(--brand-primary)', color: 'white', 
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '0.9rem'
                                }}>
                                    {i + 1}
                                </div>
                                <div>
                                    <h4 style={{ margin: '0 0 12px', fontSize: '1.1rem', fontWeight: 600 }}>{q.question || q.front}</h4>
                                    <div className="glass" style={{ padding: '12px 16px', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                                        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--brand-primary)', textTransform: 'uppercase', marginBottom: '4px', display: 'block' }}>Answer</span>
                                        <div style={{ color: 'var(--text-primary)' }}>{q.answer || q.back}</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );

    return (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '32px', width: '100%', boxSizing: 'border-box', paddingBottom: '32px' }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                    <button onClick={() => activeView === 'overview' ? navigate(-1) : setActiveView('overview')} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: '600', cursor: 'pointer', fontSize: '14px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '6px', padding: 0 }}>
                        <ArrowLeft size={16} /> Back
                    </button>
                    <h1 style={{ fontSize: 'clamp(1.8rem, 5vw, 2.5rem)', marginBottom: '8px', wordBreak: 'break-word' }}>Assessment Analytics</h1>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                        <span className="glass" style={{ padding: '4px 12px', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '600' }}>{assessment.topic_name}</span>
                        <span style={{ color: 'var(--text-muted)' }}>•</span>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{(assessment.subjects as any)?.name || 'General'}</span>
                        <span style={{
                            textTransform: 'uppercase', fontWeight: '800', padding: '2px 10px', borderRadius: '999px',
                            background: assessment.status === 'published' ? 'var(--status-published-bg)' : 'var(--bg-tertiary)',
                            color: assessment.status === 'published' ? 'var(--status-published-color)' : 'var(--text-secondary)',
                            fontSize: '0.7rem'
                        }}>
                            {assessment.status}
                        </span>
                    </div>
                </div>
                <button className="btn-minimal btn-download-mobile" onClick={() => generateAssessmentReport(data)} style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    <Download size={18} /> <span className="hide-text-mobile">Download Report</span>
                </button>
            </div>

            {activeView === 'overview' && (
                <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <h2 style={{ fontSize: '1.2rem', margin: '0 0 8px', color: 'var(--text-secondary)' }}>Overview</h2>
                    {statItems.map(stat => (
                        <div 
                            key={stat.id} 
                            className="card"
                            onClick={() => setActiveView(stat.id)}
                            style={{ 
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between', 
                                padding: '20px 24px', cursor: 'pointer',
                                transition: 'all 0.2s ease',
                                backgroundColor: 'var(--bg-secondary)',
                                border: '1px solid var(--border-color)'
                            }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.transform = 'translateY(-2px)';
                                e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.1)';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.transform = 'translateY(0)';
                                e.currentTarget.style.boxShadow = 'none';
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                                <div style={{ color: 'var(--brand-primary)' }}>{stat.icon}</div>
                                <div style={{ fontSize: '1.1rem', fontWeight: '700' }}>{stat.label}</div>
                            </div>
                            <div style={{ fontSize: '1.5rem', fontWeight: '800', color: 'var(--text-primary)' }}>
                                {stat.value}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {activeView === 'total' && renderQuestionsList()}
            {activeView === 'attempted' && renderStudentList(attemptedResponses, 'Attempted Students', true)}
            {activeView === 'not_attended' && renderStudentList(unattendedResponses, 'Not Attended', false)}
            {activeView === 'passed' && renderStudentList(passedResponses, 'Passed', true)}
            {activeView === 'failed' && renderStudentList(failedResponses, 'Failed', true)}

        </div>
    );
}
