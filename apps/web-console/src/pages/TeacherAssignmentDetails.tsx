import { createPortal } from 'react-dom';
import PageSkeleton from '../components/ui/PageSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import { iosAlert } from '../utils/iosAlerts';
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Calendar, Award, CheckCircle, FileText, Paperclip, MessageSquare, ArrowLeft, Download } from 'lucide-react';
import api from '../api';
import { generateAssignmentReport } from '../utils/pdfGenerator';

export default function TeacherAssignmentDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [assignment, setAssignment] = useState<any>(null);
    const [submissions, setSubmissions] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const showSkeleton = useDelayedLoading(loading);

    const [gradingSubmission, setGradingSubmission] = useState<any>(null);
    const [gradeForm, setGradeForm] = useState({ score: 0, grade: '', comment: '' });

    useEffect(() => {
        Promise.all([
            api.get(`/assignments/${id}`),
            api.get(`/assignments/${id}/submissions`)
        ]).then(([assRes, subRes]) => {
            setAssignment(assRes.data);
            setSubmissions(subRes.data);
        }).finally(() => setLoading(false));
    }, [id]);

    const handleGrade = async () => {
        try {
            await api.patch(`/assignments/submissions/${gradingSubmission.id}/grade`, gradeForm);
            iosAlert('Graded successfully!');
            setGradingSubmission(null);
            // Refresh submissions
            const res = await api.get(`/assignments/${id}/submissions`);
            setSubmissions(res.data);
        } catch {
            iosAlert('Failed to grade');
        }
    };

    if (loading) return showSkeleton ? <PageSkeleton /> : null;

    return (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
            <div>
                <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: 600, cursor: 'pointer', fontSize: '14px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '6px', padding: 0 }}>
                    <ArrowLeft size={16} /> Back
                </button>
                <div className="card" style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div>
                        <h1 style={{ margin: '0 0 8px', fontSize: '2rem' }}>{assignment.title}</h1>
                        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '1.05rem', lineHeight: 1.5 }}>{assignment.description}</p>
                    </div>
                    <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <div className="glass" style={{ padding: '8px 16px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            <Calendar size={18} color="var(--brand-primary)" />
                            Due: {new Date(assignment.due_date).toLocaleString()}
                        </div>
                        <div className="glass" style={{ padding: '8px 16px', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            <Award size={18} color="var(--warning)" />
                            Marks: {assignment.total_marks}
                        </div>
                        <button className="btn-minimal btn-download-mobile" onClick={() => generateAssignmentReport(assignment, submissions)} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto', flexShrink: 0 }}>
                            <Download size={16} /> <span className="hide-text-mobile">Download Report</span>
                        </button>
                    </div>
                </div>
            </div>

            <div>
                <h2 style={{ fontSize: '1.5rem', marginBottom: '16px' }}>Submissions ({submissions.length})</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                {submissions.map(sub => (
                    <div key={sub.id} className="card" style={{ padding: '24px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px', flexWrap: 'wrap', gap: '16px' }}>
                            <div>
                                <h3 style={{ margin: '0 0 4px', fontSize: '1.1rem', fontWeight: 800 }}>{sub.users?.full_name || 'Student'}</h3>
                                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600 }}>{sub.users?.email} &nbsp;·&nbsp; Submitted: {new Date(sub.submitted_at).toLocaleString()}</div>
                            </div>
                            <div>
                                {sub.status === 'graded' ? (
                                    <span className="glass" style={{ 
                                        padding: '6px 14px', borderRadius: '999px', fontSize: '0.85rem', fontWeight: 700,
                                        background: 'rgba(38, 166, 154, 0.15)', color: 'var(--success)', border: '1px solid var(--success)',
                                        display: 'flex', alignItems: 'center', gap: '6px'
                                    }}>
                                        <CheckCircle size={14} /> Scored: {sub.score}/{assignment.total_marks} ({sub.grade})
                                    </span>
                                ) : (
                                    <button 
                                        className="btn-primary"
                                        onClick={() => {
                                            setGradingSubmission(sub);
                                            setGradeForm({ score: sub.score || 0, grade: sub.grade || '', comment: sub.teacher_comment || '' });
                                        }}
                                        style={{ padding: '8px 18px', fontSize: '0.9rem' }}
                                    >
                                        Grade Now
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Submission Content */}
                        <div className="glass" style={{ padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)', marginBottom: '16px' }}>
                            <h4 style={{ margin: '0 0 12px', fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <FileText size={16} /> Written Submission
                            </h4>
                            {sub.text_content ? (
                                <div style={{ fontSize: '0.95rem', color: 'var(--text-primary)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                                    {sub.text_content}
                                </div>
                            ) : (
                                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem', fontStyle: 'italic' }}>No written content submitted.</p>
                            )}
                        </div>

                        {sub.files && sub.files.length > 0 && (
                            <div className="glass" style={{ padding: '20px', borderRadius: '12px', border: '1px solid var(--border-color)', marginBottom: '16px' }}>
                                <h4 style={{ margin: '0 0 16px', fontSize: '0.8rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <Paperclip size={16} /> Attachment Files
                                </h4>
                                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                                    {sub.files.map((file: any, i: number) => (
                                        <a 
                                            key={i} 
                                            href={file.url} 
                                            target="_blank" 
                                            rel="noopener noreferrer"
                                            className="glass"
                                            style={{ 
                                                display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 16px', 
                                                borderRadius: '8px', border: '1.5px solid var(--border-color)',
                                                textDecoration: 'none', color: 'var(--brand-primary)', fontWeight: 700, fontSize: '0.85rem',
                                                transition: 'all 0.2s'
                                            }}
                                        >
                                            <FileText size={16} /> {file.name || 'View File'}
                                        </a>
                                    ))}
                                </div>
                            </div>
                        )}
                        
                        {sub.teacher_comment && (
                            <div className="glass" style={{ padding: '16px', background: 'rgba(245, 158, 11, 0.05)', borderRadius: '12px', border: '1px solid rgba(245, 158, 11, 0.2)', fontSize: '0.9rem', color: 'var(--text-primary)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--warning)', fontWeight: 800, fontSize: '0.75rem', textTransform: 'uppercase' }}>
                                    <MessageSquare size={14} /> Feedback Provided
                                </div>
                                {sub.teacher_comment}
                            </div>
                        )}
                    </div>
                ))}
            </div>
            </div>

            {gradingSubmission && createPortal(
                <div onClick={() => setGradingSubmission(null)} className="animate-fade-in" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 99999, padding: '20px' }}>
                    <div onClick={(e) => e.stopPropagation()} className="card" style={{ padding: '32px', borderRadius: '24px', width: '100%', maxWidth: '500px', maxWidth: '100%', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
                        <h3 style={{ margin: '0 0 8px', fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)' }}>Grade Submission</h3>
                        <p style={{ margin: '0 0 24px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Student: <strong style={{ color: 'var(--brand-primary)' }}>{gradingSubmission.users?.full_name}</strong></p>
                        
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '20px' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>Score (out of {assignment.total_marks})</label>
                                <input 
                                    type="number" 
                                    max={assignment.total_marks}
                                    value={gradeForm.score} 
                                    onChange={e => setGradeForm({ ...gradeForm, score: +e.target.value })} 
                                    style={{ width: '100%', padding: '12px 16px', borderRadius: '12px', border: '1.5px solid var(--border-color)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)', fontSize: '1rem', outline: 'none', transition: 'all 0.2s' }} 
                                    onFocus={e => (e.target.style.borderColor = 'var(--brand-primary)')} onBlur={e => (e.target.style.borderColor = 'var(--border-color)')}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>Letter Grade</label>
                                <input 
                                    placeholder="e.g. A+"
                                    value={gradeForm.grade} 
                                    onChange={e => setGradeForm({ ...gradeForm, grade: e.target.value })} 
                                    style={{ width: '100%', padding: '12px 16px', borderRadius: '12px', border: '1.5px solid var(--border-color)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)', fontSize: '1rem', outline: 'none', transition: 'all 0.2s' }} 
                                    onFocus={e => (e.target.style.borderColor = 'var(--brand-primary)')} onBlur={e => (e.target.style.borderColor = 'var(--border-color)')}
                                />
                            </div>
                        </div>

                        <div style={{ marginBottom: '32px' }}>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>Feedback / Comment</label>
                            <textarea 
                                rows={4}
                                placeholder="Provide constructive feedback..."
                                value={gradeForm.comment} 
                                onChange={e => setGradeForm({ ...gradeForm, comment: e.target.value })} 
                                style={{ width: '100%', padding: '16px', borderRadius: '12px', border: '1.5px solid var(--border-color)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)', fontSize: '1rem', resize: 'vertical', outline: 'none', transition: 'all 0.2s' }} 
                                onFocus={e => (e.target.style.borderColor = 'var(--brand-primary)')} onBlur={e => (e.target.style.borderColor = 'var(--border-color)')}
                            />
                        </div>

                        <div style={{ display: 'flex', gap: '12px' }}>
                            <button 
                                className="btn-primary"
                                onClick={handleGrade} 
                                style={{ flex: 1, padding: '14px', borderRadius: '12px', fontSize: '1rem' }}
                            >
                                Submit Grade
                            </button>
                            <button 
                                className="btn-secondary"
                                onClick={() => setGradingSubmission(null)} 
                                style={{ flex: 1, padding: '14px', borderRadius: '12px', fontSize: '1rem' }}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
