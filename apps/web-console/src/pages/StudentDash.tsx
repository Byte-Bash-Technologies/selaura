import PageSkeleton from '../components/ui/PageSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { GraduationCap, Book, UploadCloud, Target, BookOpen, Eye } from 'lucide-react';
import api from '../api';

export default function StudentDash() {
    const [enrollments, setEnrollments] = useState<any[]>([]);
    const [assessments, setAssessments] = useState<any[]>([]);
    const [assignments, setAssignments] = useState<any[]>([]);
    const [stats, setStats] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const showSkeleton = useDelayedLoading(loading);
    const [fetchError, setFetchError] = useState('');
    const navigate = useNavigate();

    useEffect(() => {
        const fetchAll = async () => {
            try {
                const [enrRes, assRes, assignmentRes, statRes] = await Promise.all([
                    api.get('/student/enrollments'),
                    api.get('/assessments/student'),
                    api.get('/assignments/student'),
                    api.get('/student/dashboard'),
                ]);
                setEnrollments(enrRes.data || []);
                setAssessments(assRes.data || []);
                setAssignments(assignmentRes.data || []);
                setStats(statRes.data);
            } catch (err) {
                console.error('Failed to load student dashboard', err);
                setFetchError('Could not load your dashboard. Please try again.');
            } finally {
                setLoading(false);
            }
        };
        fetchAll();
    }, []);

    if (loading) return showSkeleton ? <PageSkeleton /> : null;

    if (fetchError) {
        return (
            <div className="card" style={{ textAlign: 'center', padding: '60px 24px', marginTop: '24px' }}>
                <h3 style={{ marginBottom: '8px' }}>Something went wrong</h3>
                <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>{fetchError}</p>
                <button className="btn-primary" onClick={() => window.location.reload()} style={{ padding: '10px 24px', borderRadius: '8px' }}>
                    Reload
                </button>
            </div>
        );
    }

    return (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
            {/* Hero */}
            <div className="glass" style={{
                background: 'var(--brand-gradient)',
                borderRadius: '24px',
                padding: '40px',
                color: '#fff',
                position: 'relative',
                overflow: 'hidden',
                border: 'none',
                boxShadow: 'var(--shadow-lg)'
            }}>
                <div style={{ position: 'absolute', top: -30, right: -30, width: 160, height: 160, borderRadius: '50%', background: 'rgba(255,255,255,0.1)' }} />
                <div style={{ position: 'relative' }}>
                    <h1 style={{ color: 'white', margin: '0 0 8px', fontSize: '2.5rem', display: 'flex', alignItems: 'center', gap: '16px' }}>
                        Student Space <GraduationCap size={40} />
                    </h1>
                    <p style={{ margin: 0, opacity: 0.9, fontSize: '1.1rem' }}>Welcome back! Ready to excel in your studies?</p>
                </div>
            </div>

            {/* Stats */}
            {stats && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, ), 1fr))', gap: '20px' }}>
                    {[
                        { label: 'Classes', value: stats.enrollmentCount || enrollments.length, icon: <Book size={32} />, color: 'var(--brand-primary)' },
                        { label: 'Submissions', value: stats.submissionCount, icon: <UploadCloud size={32} />, color: 'var(--success)' },
                        { label: 'Assessments', value: stats.responseCount, icon: <Target size={32} />, color: 'var(--warning)' },
                    ].map(stat => (
                        <div key={stat.label} className="card" style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' }}>
                            <div style={{ color: stat.color }}>{stat.icon}</div>
                            <div style={{ fontSize: '2.5rem', fontWeight: '800', color: stat.color, lineHeight: 1 }}>{stat.value ?? 0}</div>
                            <div style={{ fontSize: '0.8rem', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{stat.label}</div>
                        </div>
                    ))}
                </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, ), 1fr))', gap: '32px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '32px', gridColumn: 'span 1' }}>
                    {/* Enrolled Subjects */}
                    <section className="card">
                        <h3 style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <Book size={20} className="text-brand" /> My Subjects
                        </h3>
                        {enrollments.length === 0 ? (
                            <p style={{ color: 'var(--text-muted)', textAlign: 'center' }}>No subjects yet.</p>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                {enrollments.map(e => (
                                    <div key={e.id} className="glass" style={{ padding: '12px 16px', borderRadius: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <div>
                                            <div style={{ fontWeight: 700, fontSize: '1rem' }}>{e.subjects?.name}</div>
                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{e.subjects?.departments?.name}</div>
                                        </div>
                                        <Link to={`/student/classes/${e.subject_id}`} style={{ color: 'var(--brand-primary)', fontWeight: 600, fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                            <Eye size={16} /> View
                                        </Link>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '32px', gridColumn: 'span 2' }}>
                    {/* Available Assessments */}
                    <section className="card">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
                            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <Target size={20} className="text-brand" /> Available Assessments
                            </h3>
                            <span style={{
                                padding: '4px 12px', borderRadius: '999px', fontSize: '0.8rem', fontWeight: 800,
                                background: 'var(--brand-primary)', color: 'white',
                            }}>
                                {assessments.filter(a => !a.taken).length} New
                            </span>
                        </div>

                        {assessments.filter(a => !a.taken).length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                                <p style={{ fontWeight: 700, margin: '8px 0' }}>All Caught Up!</p>
                                <p style={{ fontSize: '0.9rem' }}>No pending assessments at the moment.</p>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                {assessments.filter(a => !a.taken).map((a: any) => (
                                    <div key={a.id} className="glass" style={{ padding: '20px', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
                                        <div>
                                            <h4 style={{ margin: '0 0 4px', fontSize: '1.1rem' }}>{a.topic_name}</h4>
                                            <div style={{ display: 'flex', gap: '12px', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                                                <span>{(a.flashcards || []).length} Questions</span>
                                                <span style={{ color: 'var(--success)', fontWeight: '700' }}>● LIVE</span>
                                            </div>
                                        </div>
                                        <button onClick={() => navigate(`/student/assessment/${a.id}`)} className="btn-primary">
                                            Start Assessment
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    {/* Assignments Section */}
                    <section className="card">
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
                            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <BookOpen size={20} className="text-brand" /> Assignments
                            </h3>
                            <span style={{
                                padding: '4px 12px', borderRadius: '999px', fontSize: '0.8rem', fontWeight: 800,
                                background: 'var(--success)', color: 'white',
                            }}>
                                {assignments.length} Pending
                            </span>
                        </div>

                        {assignments.length === 0 ? (
                            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px' }}>No assignments yet.</p>
                        ) : (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, ), 1fr))', gap: '16px' }}>
                                {assignments.map((a: any) => (
                                    <div key={a.id} className="glass" style={{ padding: '20px', borderRadius: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                        <h4 style={{ margin: 0 }}>{a.title}</h4>
                                        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                            Due: {new Date(a.due_date).toLocaleString()}
                                        </div>
                                        <button onClick={() => navigate(`/student/assignment/${a.id}`)} className="btn-secondary" style={{ marginTop: '8px' }}>
                                            Submit Now
                                        </button>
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
