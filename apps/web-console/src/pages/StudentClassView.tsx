import PageSkeleton from '../components/ui/PageSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Users, BookOpen, FileText, ArrowLeft, GraduationCap } from 'lucide-react';
import api from '../api';

export default function StudentClassView() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const showSkeleton = useDelayedLoading(loading);

    useEffect(() => {
        api.get(`/student/classes/${id}/overview`).then(res => {
            setData(res.data);
        }).finally(() => setLoading(false));
    }, [id]);

    if (loading) return showSkeleton ? <PageSkeleton /> : null;

    if (!data) return (
        <div style={{ textAlign: 'center', padding: '60px 20px' }}>
            <p style={{ fontSize: '3rem', marginBottom: '16px' }}>🔍</p>
            <h3>Class not found</h3>
            <button onClick={() => navigate('/student')} className="btn-primary" style={{ marginTop: '20px' }}>Back to Dashboard</button>
        </div>
    );

    const { subject, teacher, myEnrollment, studentCount, assignments, assessments, classmates = [] } = data;

    return (
        <div className="animate-fade-in" style={{ padding: '32px', width: '100%' }}>
            <button onClick={() => navigate('/student')} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: 600, cursor: 'pointer', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', padding: 0 }}>
                <ArrowLeft size={16} /> Back
            </button>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '32px', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                    <h1 style={{ margin: '0 0 4px', fontSize: '2rem', display: 'flex', alignItems: 'center', gap: '12px' }}>
                        {subject?.class_name || subject?.name} <GraduationCap size={32} style={{ color: 'var(--brand-primary)' }} />
                    </h1>
                    <p style={{ color: 'var(--text-secondary)', margin: 0, display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                        {subject?.code && <span>{subject.code} · </span>}
                        {subject?.name}
                        {teacher && <span> · Teacher: {teacher.full_name}</span>}
                        {myEnrollment?.section && <span> · Section {myEnrollment.section}</span>}
                    </p>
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
                        <Users size={20} className="text-brand" /> Classmates ({studentCount})
                    </h3>
                    {classmates.length === 0 ? (
                        <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px' }}>
                            No classmates enrolled yet.
                        </p>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            {classmates.map((c: any) => (
                                <div key={c.id} style={{ padding: '12px', borderRadius: '10px', background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)' }}>
                                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{c.users?.full_name || 'Unknown'}</div>
                                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{c.users?.email}{c.section ? ` · Section ${c.section}` : ''}</div>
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
                        </div>
                        {assignments.length === 0 ? (
                            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px' }}>No active assignments.</p>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                {assignments.map((a: any) => (
                                    <div key={a.id} style={{ padding: '14px', borderRadius: '10px', background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                                        <div>
                                            <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{a.title}</div>
                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                {a.due_date && <span>Due: {new Date(a.due_date).toLocaleDateString()}</span>}
                                                <span>{a.total_marks} marks</span>
                                            </div>
                                        </div>
                                        <button onClick={() => navigate(`/student/general/${id}/assignment/${a.id}`)} className="btn-primary" style={{ padding: '8px 16px', fontSize: '0.85rem', border: 'none', cursor: 'pointer' }}>
                                            {a.submission ? 'View Submission' : 'Submit Now'}
                                        </button>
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
                                                <span>{(a.flashcards || []).length} questions</span>
                                            </div>
                                        </div>
                                        <button onClick={() => navigate(`/student/general/${id}/assessment/${a.id}`)} className="btn-primary" style={{ padding: '8px 16px', fontSize: '0.85rem', border: 'none', cursor: 'pointer' }}>
                                            Start Assessment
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