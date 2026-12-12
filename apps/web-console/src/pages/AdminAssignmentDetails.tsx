import { iosAlert } from '../utils/iosAlerts';
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Calendar, Award, CheckCircle, FileText, Paperclip, MessageSquare, ArrowLeft, Inbox, Download } from 'lucide-react';
import api from '../api';
import PageSkeleton from '../components/ui/PageSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import { generateAssignmentReport } from '../utils/pdfGenerator';

export default function AdminAssignmentDetails() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [assignment, setAssignment] = useState<any>(null);
    const [submissions, setSubmissions] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const showSkeleton = useDelayedLoading(loading);
    const [activeView, setActiveView] = useState<string>('overview');

    useEffect(() => {
        Promise.all([
            api.get(`/assignments/${id}`),
            api.get(`/assignments/${id}/submissions`)
        ]).then(([assRes, subRes]) => {
            setAssignment(assRes.data);
            setSubmissions(subRes.data);
        }).finally(() => setLoading(false));
    }, [id]);



    if (loading) return showSkeleton ? <PageSkeleton /> : null;

    const submittedList = submissions.filter((s: any) => s.status !== 'unsubmitted');
    const notSubmittedList = submissions.filter((s: any) => s.status === 'unsubmitted');

    const statItems = [
        { id: 'total', label: 'Total Marks (Tasks/Questions)', value: assignment.total_marks, color: 'var(--warning)', icon: <Award size={24} /> },
        { id: 'submitted', label: 'Submitted', value: submittedList.length, color: 'var(--success)', icon: <CheckCircle size={24} /> },
        { id: 'not_submitted', label: 'Not Submitted', value: notSubmittedList.length, color: 'var(--error)', icon: <MessageSquare size={24} /> },
        { id: 'due_date', label: 'Due Date', value: new Date(assignment.due_date).toLocaleDateString(), color: 'var(--brand-secondary)', icon: <Calendar size={24} />, nonClickable: true },
    ];

    const renderAssignmentDetails = () => (
        <div className="animate-fade-in">
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '16px', marginBottom: '24px' }}>
                <button onClick={() => setActiveView('overview')} className="btn-secondary" style={{ padding: '8px 16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ArrowLeft size={16} /> Back
                </button>
                <h2 style={{ margin: 0, fontSize: '1.5rem' }}>Assignment Tasks & Details</h2>
            </div>

            <div className="card" style={{ padding: '32px', marginBottom: '24px' }}>
                <h3 style={{ fontSize: '1.2rem', marginBottom: '16px', color: 'var(--brand-primary)' }}>Description</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: '1rem', lineHeight: '1.6' }}>{assignment.description || 'No description provided.'}</p>
            </div>

            {assignment.instructions && (
                <div className="card" style={{ padding: '32px', marginBottom: '24px' }}>
                    <h3 style={{ fontSize: '1.2rem', marginBottom: '16px', color: 'var(--brand-primary)' }}>Instructions</h3>
                    <div style={{ color: 'var(--text-secondary)', fontSize: '1rem', lineHeight: '1.6' }}>
                        {assignment.instructions.split('\n').map((para: string, idx: number) => (
                            <p key={idx} style={{ margin: '0 0 8px 0' }}>{para}</p>
                        ))}
                    </div>
                </div>
            )}

            {assignment.questions && Array.isArray(assignment.questions) && assignment.questions.length > 0 && (
                <div className="card" style={{ padding: '32px' }}>
                    <h3 style={{ fontSize: '1.2rem', marginBottom: '16px', color: 'var(--brand-primary)' }}>Questions / Tasks</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        {assignment.questions.map((q: any, i: number) => (
                            <div key={i} className="glass" style={{ padding: '16px', borderRadius: '12px' }}>
                                <div style={{ fontWeight: '700', marginBottom: '8px' }}>Question {i + 1}</div>
                                <div>{q.question || q.text || q}</div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );

    const renderStudentList = (list: any[], title: string, showFiles: boolean) => (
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
                    list.map((sub: any) => (
                        <div key={sub.id} className="card" style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
                                <div style={{ flex: '1 1 min-content' }}>
                                    <h3 style={{ margin: '0 0 4px', fontSize: '1.1rem', fontWeight: 800, wordBreak: 'break-word' }}>{sub.users?.full_name || 'Student'}</h3>
                                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 600, wordBreak: 'break-word' }}>{sub.users?.email}</div>
                                    {sub.submitted_at && <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '4px' }}>Submitted: {new Date(sub.submitted_at).toLocaleString()}</div>}
                                </div>
                                {!showFiles && (
                                    <span className="glass" style={{ 
                                        padding: '6px 14px', borderRadius: '999px', fontSize: '0.85rem', fontWeight: 700,
                                        background: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', border: '1px solid rgba(239, 68, 68, 0.2)'
                                    }}>
                                        Missing
                                    </span>
                                )}
                            </div>

                            {showFiles && (sub.content || (sub.files && sub.files.length > 0)) && (
                                <div className="glass" style={{ padding: '16px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
                                    {sub.content && (
                                        <p style={{ margin: '0 0 12px', color: 'var(--text-primary)', fontSize: '0.9rem', lineHeight: '1.5' }}>
                                            {sub.content}
                                        </p>
                                    )}
                                    
                                    {sub.files && sub.files.length > 0 && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-color)' }}>
                                            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                <Paperclip size={12} /> Attachments
                                            </div>
                                            {sub.files.map((file: any, index: number) => (
                                                <a 
                                                    key={index} 
                                                    href={file.url} 
                                                    target="_blank" 
                                                    rel="noopener noreferrer"
                                                    style={{ 
                                                        display: 'flex', alignItems: 'center', gap: '8px', 
                                                        padding: '10px 12px', background: 'var(--bg-primary)', 
                                                        borderRadius: '6px', textDecoration: 'none', 
                                                        color: 'var(--brand-primary)', fontSize: '0.85rem', fontWeight: 600,
                                                        border: '1px solid var(--border-color)'
                                                    }}
                                                >
                                                    <FileText size={16} /> {file.name || 'View File'}
                                                </a>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                            
                            {showFiles && sub.teacher_comment && (
                                <div className="glass" style={{ padding: '16px', backgroundColor: 'var(--bg-secondary)', borderRadius: '12px', border: '1px solid var(--border-color)', fontSize: '0.9rem', color: 'var(--text-primary)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--brand-primary)', fontWeight: 800, fontSize: '0.75rem', textTransform: 'uppercase' }}>
                                        <MessageSquare size={14} /> Feedback Provided
                                    </div>
                                    {sub.teacher_comment}
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>
        </div>
    );

    return (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '32px', paddingBottom: '32px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
                <div>
                    <button onClick={() => activeView === 'overview' ? navigate(-1) : setActiveView('overview')} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: '600', cursor: 'pointer', fontSize: '14px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '6px', padding: 0 }}>
                        <ArrowLeft size={16} /> Back
                    </button>
                    <div className="card" style={{ padding: '32px', marginBottom: '16px' }}>
                        <h1 style={{ fontSize: 'clamp(1.5rem, 5vw, 2rem)', marginBottom: '8px', wordBreak: 'break-word' }}>{assignment.title}</h1>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '1.1rem', margin: 0 }}>{assignment.description}</p>
                    </div>
                </div>
                <button className="btn-minimal btn-download-mobile" onClick={() => generateAssignmentReport(assignment, submissions)} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '32px', flexShrink: 0 }}>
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
                            onClick={() => {
                                if (!stat.nonClickable) setActiveView(stat.id);
                            }}
                            style={{ 
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between', 
                                padding: '20px 24px', cursor: stat.nonClickable ? 'default' : 'pointer',
                                transition: 'all 0.2s ease',
                                backgroundColor: 'var(--bg-secondary)',
                                border: '1px solid var(--border-color)'
                            }}
                            onMouseEnter={(e) => {
                                if (stat.nonClickable) return;
                                e.currentTarget.style.transform = 'translateY(-2px)';
                                e.currentTarget.style.boxShadow = '0 8px 24px rgba(0,0,0,0.1)';
                            }}
                            onMouseLeave={(e) => {
                                if (stat.nonClickable) return;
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

            {activeView === 'total' && renderAssignmentDetails()}
            {activeView === 'submitted' && renderStudentList(submittedList, 'Submitted', true)}
            {activeView === 'not_submitted' && renderStudentList(notSubmittedList, 'Not Submitted', false)}
        </div>
    );
}
