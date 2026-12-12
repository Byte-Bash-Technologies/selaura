import PageSkeleton from '../components/ui/PageSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Users, BookOpen, FileText, ArrowLeft, BarChart3, Copy, Check } from 'lucide-react';
import api, { API_BASE_URL } from '../api';

export default function TeacherClassView() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const showSkeleton = useDelayedLoading(loading);
    const [copied, setCopied] = useState(false);

    const handleCopyCode = (code: string) => {
        navigator.clipboard.writeText(code);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    useEffect(() => {
        api.get(`/teacher/classes/${id}/overview`).then(res => {
            setData(res.data);
        }).finally(() => setLoading(false));
    }, [id]);

    if (loading) return showSkeleton ? <PageSkeleton /> : null;

    if (!data) return (
        <div style={{ textAlign: 'center', padding: '60px 20px' }}>
            <p style={{ fontSize: '3rem', marginBottom: '16px' }}>🔍</p>
            <h3>Class not found</h3>
            <button onClick={() => navigate('/teacher')} className="btn-primary" style={{ marginTop: '20px' }}>Back to Dashboard</button>
        </div>
    );

    const { subject, assignments, assessments, students, studentCount } = data;

    return (
        <div className="animate-fade-in" style={{ padding: '32px', width: '100%' }}>
            <button onClick={() => navigate('/teacher')} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: 600, cursor: 'pointer', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', padding: 0 }}>
                <ArrowLeft size={16} /> Back
            </button>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                    <h1 style={{ margin: '0 0 4px', fontSize: '2rem' }}>{subject?.class_name || subject?.name}</h1>
                    <div style={{ color: 'var(--text-secondary)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        {subject?.code && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'var(--bg-tertiary)', padding: '4px 10px', borderRadius: '6px', border: '1px solid var(--border-color)', fontWeight: 600 }}>
                                    <span style={{ color: 'var(--brand-primary)', letterSpacing: '1px' }}>{subject.code}</span>
                                    <button 
                                        onClick={() => handleCopyCode(subject.code)}
                                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: copied ? 'var(--success)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2px' }}
                                        title="Copy Class Login Code"
                                    >
                                        {copied ? <Check size={14} /> : <Copy size={14} />}
                                    </button>
                                </div>
                                <button 
                                    onClick={() => {
                                        const url = `${API_BASE_URL}/invite/student/${subject.id}`;
                                        navigator.clipboard.writeText(url);
                                        setCopied(true);
                                        setTimeout(() => setCopied(false), 2000);
                                    }}
                                    className="btn-secondary"
                                    style={{ padding: '4px 10px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                                    title="Copy Student Invite Link"
                                >
                                    {copied ? <Check size={14} /> : <Copy size={14} />}
                                    Invite Students
                                </button>
                            </div>
                        )}
                        <span style={{ marginTop: '2px' }}>{subject?.name}{subject?.departments?.name ? ` · ${subject.departments.name}` : ''}</span>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    <span style={{ padding: '8px 16px', borderRadius: '999px', background: 'var(--bg-tertiary)', fontWeight: 700, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Users size={16} /> {studentCount} Student{studentCount !== 1 ? 's' : ''}
                    </span>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, ), 1fr))', gap: '24px' }}>
                <section className="card" style={{ padding: '24px' }}>
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', fontSize: '1.1rem' }}>
                        <Users size={20} className="text-brand" /> Students ({studentCount})
                    </h3>
                    {students.length === 0 ? (
                        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px' }}>
                            No students enrolled yet. Share the invite link to add them.
                        </p>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {students.map((s: any) => (
                                <div key={s.id} style={{ padding: '12px', borderRadius: '10px', background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)' }}>
                                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{s.users?.full_name || 'Unknown'}</div>
                                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{s.users?.email}{s.section ? ` · Section ${s.section}` : ''}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                    <section className="card" style={{ padding: '24px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontSize: '1.1rem' }}>
                                <FileText size={20} className="text-brand" /> Assignments ({assignments.length})
                            </h3>
                            <Link to={`/teacher/general/${id}/assignments/create`} className="btn-primary" style={{ padding: '8px 16px', fontSize: '0.85rem', textDecoration: 'none' }}>
                                + New
                            </Link>
                        </div>
                        {assignments.length === 0 ? (
                            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px' }}>No assignments yet.</p>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                {assignments.map((a: any) => (
                                    <div key={a.id} style={{ padding: '14px', borderRadius: '10px', background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                        <div>
                                            <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{a.title}</div>
                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                <span style={{
                                                    padding: '2px 8px', borderRadius: '999px', fontWeight: 600, fontSize: '0.7rem',
                                                    background: a.status === 'active' ? 'var(--status-published-bg)' : a.status === 'draft' ? 'rgba(245, 158, 11, 0.1)' : 'var(--bg-tertiary)',
                                                    color: a.status === 'active' ? 'var(--status-published-color)' : a.status === 'draft' ? 'var(--warning)' : 'var(--text-secondary)',
                                                }}>{a.status}</span>
                                                {a.due_date && <span>Due: {new Date(a.due_date).toLocaleDateString()}</span>}
                                                <span>{a.total_marks} marks</span>
                                            </div>
                                        </div>
                                        <Link to={`/teacher/general/${id}/assignments/${a.id}`} style={{ fontSize: '0.85rem', color: 'var(--brand-primary)', fontWeight: 600 }}>
                                            View →
                                        </Link>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    <section className="card" style={{ padding: '24px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontSize: '1.1rem' }}>
                                <BookOpen size={20} className="text-brand" /> Assessments ({assessments.length})
                            </h3>
                            <Link to={`/teacher/general/${id}/assessments/create`} className="btn-primary" style={{ padding: '8px 16px', fontSize: '0.85rem', textDecoration: 'none' }}>
                                + New
                            </Link>
                        </div>
                        {assessments.length === 0 ? (
                            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px' }}>No assessments yet.</p>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                {assessments.map((a: any) => (
                                    <div key={a.id} style={{ padding: '14px', borderRadius: '10px', background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                        <div>
                                            <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{a.topic_name}</div>
                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                <span style={{
                                                    padding: '2px 8px', borderRadius: '999px', fontWeight: 600, fontSize: '0.7rem',
                                                    background: a.status === 'published' ? 'var(--status-published-bg)' : a.status === 'draft' ? 'rgba(245, 158, 11, 0.1)' : 'var(--bg-tertiary)',
                                                    color: a.status === 'published' ? 'var(--status-published-color)' : a.status === 'draft' ? 'var(--warning)' : 'var(--text-secondary)',
                                                }}>{a.status}</span>
                                                <span>{(a.flashcards || []).length} questions</span>
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', gap: '8px' }}>
                                            <Link to={`/teacher/general/${id}/assessments/${a.id}/analytics`} style={{ fontSize: '0.85rem', color: 'var(--brand-primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <BarChart3 size={14} /> Analytics
                                            </Link>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            </div>
        </div>
    );
}