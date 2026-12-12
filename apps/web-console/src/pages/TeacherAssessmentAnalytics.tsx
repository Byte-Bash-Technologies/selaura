import { iosAlert } from '../utils/iosAlerts';
import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Users, BarChart3, Trophy, TrendingDown, CheckCircle, ListChecks, AlertCircle, Inbox, ArrowLeft, Download } from 'lucide-react';
import api from '../api';
import PageSkeleton from '../components/ui/PageSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import { generateAssessmentReport } from '../utils/pdfGenerator';

export default function TeacherAssessmentAnalytics() {
    const { id, classId } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const showSkeleton = useDelayedLoading(loading);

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

    const { assessment, stats, responses, frequentlyMissed } = data;

    const statItems = [
        { label: 'Students Attempted', value: stats.count, color: 'var(--brand-primary)', icon: <Users size={24} /> },
        { label: 'Average Score', value: `${stats.average}/${assessment.totalApprovedQuestions}`, color: 'var(--warning)', icon: <BarChart3 size={24} /> },
        { label: 'Highest Score', value: `${stats.highest}/${assessment.totalApprovedQuestions}`, color: 'var(--success)', icon: <Trophy size={24} /> },
        { label: 'Lowest Score', value: `${stats.lowest}/${assessment.totalApprovedQuestions}`, color: 'var(--error)', icon: <TrendingDown size={24} /> },
        { label: 'Pass Rate', value: `${stats.passRate}%`, color: 'var(--brand-secondary)', icon: <CheckCircle size={24} /> },
        { label: 'Total Questions', value: assessment.totalApprovedQuestions, color: 'var(--brand-primary)', icon: <ListChecks size={24} /> },
    ];

    return (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '32px', width: '100%', boxSizing: 'border-box', overflowX: 'hidden' }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                    <button onClick={() => navigate(classId ? `/teacher/general/${classId}/assessments` : '/teacher')} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: 600, cursor: 'pointer', fontSize: '14px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '6px', padding: 0 }}>
                        <ArrowLeft size={16} /> Back
                    </button>
                    <h1 style={{ fontSize: '2.5rem', marginBottom: '8px' }}>Assessment Analytics</h1>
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

            {/* Stats Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, ), 1fr))', gap: '16px' }}>
                {statItems.map(stat => (
                    <div key={stat.label} className="card" style={{ textAlign: 'center', padding: '16px' }}>
                        <div style={{ marginBottom: '8px', color: stat.color }}>{stat.icon}</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: '800', color: stat.color, marginBottom: '4px' }}>
                            {stat.value}
                        </div>
                        <div style={{ fontSize: '0.7rem', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                            {stat.label}
                        </div>
                    </div>
                ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))', gap: '32px' }}>
                {/* Score Distribution */}
                <section className="card">
                    <h3 style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <BarChart3 size={20} className="text-brand" /> Performance Overview
                    </h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '0.9rem', fontWeight: '700' }}>
                                <span>Pass Rate</span>
                                <span style={{ color: 'var(--success)' }}>{stats.passRate}%</span>
                            </div>
                            <div style={{ height: '12px', background: 'var(--bg-tertiary)', borderRadius: '999px', overflow: 'hidden' }}>
                                <div style={{ height: '100%', background: 'var(--success)', width: `${stats.passRate}%`, transition: 'width 1s ease' }}></div>
                            </div>
                        </div>
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', fontSize: '0.9rem', fontWeight: '700' }}>
                                <span>Average Score</span>
                                <span style={{ color: 'var(--warning)' }}>{Math.round((stats.average / assessment.totalApprovedQuestions) * 100)}%</span>
                            </div>
                            <div style={{ height: '12px', background: 'var(--bg-tertiary)', borderRadius: '999px', overflow: 'hidden' }}>
                                <div style={{ height: '100%', background: 'var(--warning)', width: `${(stats.average / assessment.totalApprovedQuestions) * 100}%`, transition: 'width 1s ease' }}></div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Frequently Missed */}
                {frequentlyMissed.length > 0 && (
                    <section className="card" style={{ borderColor: 'var(--error)', background: 'rgba(239, 68, 68, 0.05)' }}>
                        <h3 style={{ marginBottom: '8px', color: 'var(--error)', display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <AlertCircle size={20} /> Critical Review Needed
                        </h3>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '20px' }}>Questions students struggle with most:</p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            {frequentlyMissed.slice(0, 3).map((q: any) => (
                                <div key={q.id} className="glass" style={{ padding: '12px', borderRadius: '12px', borderLeft: '4px solid var(--error)' }}>
                                    <p style={{ fontSize: '0.9rem', fontWeight: '700', marginBottom: '6px' }}>{q.question}</p>
                                    <span style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--error)', textTransform: 'uppercase' }}>
                                        Missed by {q.missCount} students
                                    </span>
                                </div>
                            ))}
                        </div>
                    </section>
                )}
            </div>

            {/* Response Table */}
            <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ padding: '24px 32px', borderBottom: '1px solid var(--border-color)' }}>
                    <h3 style={{ margin: 0 }}>Student Submissions</h3>
                </div>
                <div style={{ overflowX: 'auto' }}>
                    {responses.length === 0 ? (
                        <div style={{ padding: '60px', textAlign: 'center', color: 'var(--text-muted)' }}>
                            <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'center' }}>
                                <Inbox size={48} color="var(--text-muted)" opacity={0.5} />
                            </div>
                            <p style={{ fontWeight: '700' }}>No submissions yet</p>
                        </div>
                    ) : (
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ backgroundColor: 'var(--bg-tertiary)' }}>
                                    <th style={{ padding: '16px 24px', textAlign: 'left', fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Student</th>
                                    <th style={{ padding: '16px 24px', textAlign: 'left', fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Score</th>
                                    <th style={{ padding: '16px 24px', textAlign: 'left', fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Status</th>
                                    <th style={{ padding: '16px 24px', textAlign: 'left', fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Submitted</th>
                                </tr>
                            </thead>
                            <tbody>
                                {responses.map((r: any) => {
                                    const pct = assessment.totalApprovedQuestions > 0 ? Math.round((r.score / assessment.totalApprovedQuestions) * 100) : 0;
                                    const pass = pct >= 50;
                                    return (
                                        <tr key={r.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                            <td style={{ padding: '16px 24px' }}>
                                                <div style={{ fontWeight: '700' }}>{(r.users as any)?.full_name}</div>
                                                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{(r.users as any)?.email}</div>
                                            </td>
                                            <td style={{ padding: '16px 24px' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                    <span style={{ fontWeight: '800', fontSize: '1.2rem', color: pass ? 'var(--success)' : 'var(--error)' }}>{r.score}/{assessment.totalApprovedQuestions}</span>
                                                    <div style={{ width: '100%', maxWidth: '60px', height: '6px', borderRadius: '3px', backgroundColor: 'var(--bg-tertiary)' }}>
                                                        <div style={{ height: '100%', borderRadius: '3px', backgroundColor: pass ? 'var(--success)' : 'var(--error)', width: `${pct}%` }}></div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td style={{ padding: '16px 24px' }}>
                                                <span style={{
                                                    padding: '4px 12px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: '800',
                                                    backgroundColor: pass ? 'var(--success)' : 'var(--error)', color: 'white'
                                                }}>
                                                    {pass ? 'PASSED' : 'FAILED'}
                                                </span>
                                            </td>
                                            <td style={{ padding: '16px 24px', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                                {new Date(r.completed_at).toLocaleString()}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>
            </section>
        </div>
    );
}
