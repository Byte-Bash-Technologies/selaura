import PageSkeleton from '../components/ui/PageSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import { iosAlert } from '../utils/iosAlerts';
import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Info, FileUp, ArrowLeft } from 'lucide-react';
import api from '../api';

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const ACCEPTED_TYPES = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'text/csv',
    'image/jpeg',
    'image/png',
    'image/webp',
    'application/zip',
    'application/x-rar-compressed',
];

export default function StudentAssignmentSubmit() {
    const { classId, id } = useParams();
    const navigate = useNavigate();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [assignment, setAssignment] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const showSkeleton = useDelayedLoading(loading);
    const [submitForm, setSubmitForm] = useState({ textContent: '', fileUrl: '' });
    const [uploadedFiles, setUploadedFiles] = useState<any[]>([]);
    const [uploading, setUploading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');


    const [submission, setSubmission] = useState<any>(null);
    const [viewMode, setViewMode] = useState(false);
    const [isUnsubmitting, setIsUnsubmitting] = useState(false);


    useEffect(() => {
        Promise.all([
            api.get(`/assignments/${id}`),
            api.get(`/assignments/${id}/my-submission`).catch(() => null)
        ]).then(([assRes, subRes]) => {
            setAssignment(assRes.data);
            if (subRes && subRes.data) {
                setSubmission(subRes.data);
                setViewMode(true);
                
                if (subRes.data.files && Array.isArray(subRes.data.files)) {
                    const files = subRes.data.files;
                    const urlFiles = files.filter((f: any) => f.type === 'url');
                    const realFiles = files.filter((f: any) => f.type !== 'url');
                    setUploadedFiles(realFiles);
                    setSubmitForm({
                        textContent: subRes.data.text_content || '',
                        fileUrl: subRes.data.file_url || (urlFiles.length > 0 ? urlFiles[0].url : '')
                    });
                } else {
                    setSubmitForm({ textContent: subRes.data.text_content || '', fileUrl: subRes.data.file_url || '' });
                }
            }
        }).finally(() => setLoading(false));
    }, [id]);

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (file.size > MAX_FILE_SIZE) {
            const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
            setError(`${file.name} is ${sizeMb} MB. Maximum allowed file size is 50 MB.`);
            return;
        }

        setError('');
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('file', file);
            const res = await api.post(`/assignments/${id}/upload`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setUploadedFiles(prev => [...prev, res.data]);
        } catch (err: any) {
            setError(
                err.response?.status === 413
                    ? 'File exceeds the 50 MB limit. Please choose a smaller file.'
                    : err.response?.data?.message || 'Failed to upload file'
            );
        } finally {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (uploadedFiles.length === 0 && !submitForm.fileUrl) {
            return setError('Please upload at least one document or provide a file URL');
        }

        setSubmitting(true);
        try {
            const payload: any = {};
            payload.files = [...uploadedFiles];
            if (submitForm.fileUrl) {
                payload.files.push({ url: submitForm.fileUrl, name: 'external_link', size: 0, type: 'url' });
            }
            payload.textContent = submitForm.textContent;
            
            await api.post(`/assignments/${id}/submit`, payload);
            iosAlert('Assignment submitted successfully!');
            navigate(classId ? `/student/general/${classId}/assignments` : '/student');
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to submit assignment');
        } finally {
            setSubmitting(false);
        }
    };

    const handleUnsubmit = async () => {
        if (!confirm('Are you sure you want to unsubmit? This will permanently delete your submission.')) return;
        setIsUnsubmitting(true);
        setError('');
        try {
            await api.delete(`/assignments/${id}/my-submission`);
            setSubmission(null);
            setViewMode(false);
            setUploadedFiles([]);
            setSubmitForm({ textContent: '', fileUrl: '' });
            iosAlert('Assignment unsubmitted successfully!');
        } catch (err: any) {
            setError(err.response?.data?.message || 'Failed to unsubmit assignment');
        } finally {
            setIsUnsubmitting(false);
        }
    };

    const formatSize = (bytes: number) => {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    };

    if (loading) return showSkeleton ? <PageSkeleton /> : null;

    return (
        <div style={{ fontFamily: 'var(--font-sans)', color: 'var(--text-primary)', display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <button
                onClick={() => navigate(-1)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: 600, cursor: 'pointer', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px', padding: 0, width: 'fit-content' }}
            >
                <ArrowLeft size={16} /> Back
            </button>
            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', padding: '32px', borderRadius: '16px', boxShadow: 'var(--shadow-md)' }}>
                <h1 style={{ color: 'var(--text-primary)', marginTop: 0 }}>{assignment.title}</h1>
                <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>{assignment.description}</p>
                
                {assignment.instructions && (
                    <div style={{ marginTop: '20px', padding: '16px', background: 'var(--bg-tertiary)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                        <h4 style={{ marginTop: 0, color: 'var(--text-primary)' }}>Instructions</h4>
                        <p style={{ fontSize: '14px', margin: 0, color: 'var(--text-secondary)' }}>{assignment.instructions}</p>
                    </div>
                )}

                <div style={{ marginTop: '24px', display: 'flex', flexWrap: 'wrap', gap: '20px', fontSize: '14px', fontWeight: 'bold', color: 'var(--text-secondary)' }}>
                    <span>Due: {assignment.due_date ? new Date(assignment.due_date).toLocaleString() : 'No due date'}</span>
                    <span>Marks: {assignment.total_marks}</span>
                    <span>Type: {assignment.assignment_type?.replace('_', ' ')}</span>
                </div>

                <div style={{ marginTop: '12px', padding: '10px 14px', background: 'var(--bg-tertiary)', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '13px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                    <div style={{ marginTop: '2px' }}><Info size={16} /></div>
                    Supported formats: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, TXT, CSV, JPG, PNG, ZIP, RAR (max 50MB)
                </div>

                <hr style={{ margin: '32px 0', border: 'none', borderTop: '1px solid var(--border-color)' }} />

                {error && (
                    <div style={{ padding: '12px 16px', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', borderRadius: '8px', marginBottom: '20px', border: '1px solid rgba(239, 68, 68, 0.25)', fontSize: '14px' }}>
                        {error}
                    </div>
                )}

                {viewMode ? (
                    <div>
                        <div style={{ padding: '16px', background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', borderRadius: '8px', color: 'var(--brand-primary)', fontWeight: 'bold', marginBottom: '24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span>✓ Submitted on {new Date(submission.submitted_at).toLocaleString()}</span>
                            <span style={{ padding: '4px 10px', background: 'var(--brand-gradient)', color: '#fff', borderRadius: '99px', fontSize: '12px', border: 'none' }}>
                                {submission.status.toUpperCase()}
                            </span>
                        </div>

                        {uploadedFiles.length > 0 && (
                            <div style={{ marginBottom: '24px', overflowX: 'auto' }}>
                                <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: 'var(--text-primary)' }}>Attached Documents</label>
                                <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', background: 'var(--bg-primary)', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                                    <thead style={{ background: 'var(--bg-tertiary)', borderBottom: '1px solid var(--border-color)' }}>
                                        <tr>
                                            <th style={{ padding: '12px 16px', fontWeight: 600, fontSize: '13px', color: 'var(--text-secondary)' }}>File Name</th>
                                            <th style={{ padding: '12px 16px', fontWeight: 600, fontSize: '13px', color: 'var(--text-secondary)' }}>Size</th>
                                            <th style={{ padding: '12px 16px', fontWeight: 600, fontSize: '13px', color: 'var(--text-secondary)', width: '100%', maxWidth: '80px' }}>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {uploadedFiles.map((file, idx) => (
                                            <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                                <td style={{ padding: '12px 16px', fontSize: '14px', color: 'var(--text-primary)', fontWeight: 500 }}>{file.name}</td>
                                                <td style={{ padding: '12px 16px', fontSize: '13px', color: 'var(--text-muted)' }}>{formatSize(file.size)}</td>
                                                <td style={{ padding: '12px 16px' }}>
                                                    <a href={file.url} target="_blank" rel="noreferrer" style={{ color: 'var(--brand-primary)', textDecoration: 'none', fontWeight: 600, fontSize: '13px' }}>View</a>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {submitForm.fileUrl && (
                            <div style={{ marginBottom: '24px' }}>
                                <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: 'var(--text-primary)' }}>File URL</label>
                                <a href={submitForm.fileUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--brand-primary)', wordBreak: 'break-all' }}>
                                    {submitForm.fileUrl}
                                </a>
                            </div>
                        )}

                        {submitForm.textContent && (
                            <div style={{ marginBottom: '32px' }}>
                                <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: 'var(--text-primary)' }}>Response Notes</label>
                                <div style={{ padding: '16px', background: 'var(--bg-primary)', borderRadius: '8px', border: '1px solid var(--border-color)', color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>
                                    {submitForm.textContent}
                                </div>
                            </div>
                        )}

                        <div style={{ display: 'flex', gap: '16px' }}>
                            <button
                                onClick={handleUnsubmit}
                                disabled={isUnsubmitting || submission.status === 'graded'}
                                style={{ flex: 1, padding: '16px', background: 'transparent', color: '#ef4444', border: '1px solid #ef4444', borderRadius: '12px', fontWeight: 'bold', fontSize: '16px', cursor: (isUnsubmitting || submission.status === 'graded') ? 'not-allowed' : 'pointer', opacity: (isUnsubmitting || submission.status === 'graded') ? 0.5 : 1 }}
                            >
                                {isUnsubmitting ? 'Unsubmitting...' : 'Unsubmit'}
                            </button>
                            <button
                                onClick={() => setViewMode(false)}
                                disabled={submission.status === 'graded'}
                                style={{ flex: 1, padding: '16px', background: 'var(--brand-gradient)', color: '#fff', border: 'none', borderRadius: '12px', fontWeight: 'bold', fontSize: '16px', cursor: submission.status === 'graded' ? 'not-allowed' : 'pointer', opacity: submission.status === 'graded' ? 0.5 : 1, boxShadow: '0 4px 12px rgba(79,70,229,0.25)' }}
                            >
                                Modify Submission
                            </button>
                        </div>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit}>
                            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: 'var(--text-primary)' }}>Upload Document(s)</label>
                            <div 
                                style={{ 
                                    border: '2px dashed var(--border-color)', 
                                    borderRadius: '12px', 
                                    padding: '40px 20px', 
                                    textAlign: 'center', 
                                    marginBottom: '24px',
                                    background: 'var(--bg-tertiary)',
                                    cursor: 'pointer',
                                }}
                                onClick={() => fileInputRef.current?.click()}
                            >
                                <input 
                                    ref={fileInputRef}
                                    type="file"
                                    accept={ACCEPTED_TYPES.join(',')}
                                    style={{ display: 'none' }}
                                    onChange={handleFileSelect}
                                />
                                {uploading ? (
                                    <div style={{ color: 'var(--brand-primary)', fontWeight: 600 }}>Uploading...</div>
                                ) : (
                                    <>
                                        <div style={{ marginBottom: '12px', color: 'var(--text-muted)' }}>
                                            <FileUp size={40} strokeWidth={1.5} />
                                        </div>
                                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Click to upload or drag and drop</div>
                                        <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>PDF, DOC, DOCX, images, ZIP — up to 50MB</div>
                                    </>
                                )}
                            </div>

                            {uploadedFiles.length > 0 && (
                                <div style={{ marginBottom: '24px', overflowX: 'auto' }}>
                                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', background: 'var(--bg-primary)', borderRadius: '8px', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
                                        <thead style={{ background: 'var(--bg-tertiary)', borderBottom: '1px solid var(--border-color)' }}>
                                            <tr>
                                                <th style={{ padding: '12px 16px', fontWeight: 600, fontSize: '13px', color: 'var(--text-secondary)' }}>File Name</th>
                                                <th style={{ padding: '12px 16px', fontWeight: 600, fontSize: '13px', color: 'var(--text-secondary)' }}>Size</th>
                                                <th style={{ padding: '12px 16px', fontWeight: 600, fontSize: '13px', color: 'var(--text-secondary)', width: '100%', maxWidth: '80px' }}>Action</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {uploadedFiles.map((file, idx) => (
                                                <tr key={idx} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                                    <td style={{ padding: '12px 16px', fontSize: '14px', color: 'var(--text-primary)', fontWeight: 500 }}>{file.name}</td>
                                                    <td style={{ padding: '12px 16px', fontSize: '13px', color: 'var(--text-muted)' }}>{formatSize(file.size)}</td>
                                                    <td style={{ padding: '12px 16px' }}>
                                                        <button 
                                                            type="button"
                                                            onClick={() => setUploadedFiles(prev => prev.filter((_, i) => i !== idx))}
                                                            style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: 600, fontSize: '13px', padding: 0 }}
                                                        >
                                                            Remove
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: 'var(--text-primary)' }}>Or provide a file URL</label>
                            <input 
                                type="url"
                                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', marginBottom: '24px', boxSizing: 'border-box' }}
                                placeholder="https://example.com/my-document.pdf"
                                value={submitForm.fileUrl}
                                onChange={e => setSubmitForm({ ...submitForm, fileUrl: e.target.value })}
                            />

                            <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px', color: 'var(--text-primary)' }}>Your Response / Notes (Optional)</label>
                            <textarea 
                                rows={6} 
                                style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', marginBottom: '32px', boxSizing: 'border-box' }}
                                placeholder="Type any additional notes or text response here..."
                                value={submitForm.textContent}
                                onChange={e => setSubmitForm({ ...submitForm, textContent: e.target.value })}
                            />

                    <button 
                        type="submit" 
                        disabled={submitting}
                        style={{ 
                            width: '100%', 
                            padding: '16px', 
                            background: 'var(--brand-gradient)', 
                            color: '#fff', 
                            border: 'none', 
                            borderRadius: '12px', 
                            fontWeight: 'bold', 
                            fontSize: '16px', 
                            cursor: submitting ? 'not-allowed' : 'pointer',
                            opacity: submitting ? 0.7 : 1,
                            boxShadow: '0 4px 12px rgba(79,70,229,0.25)',
                        }}
                    >
                        {submission ? (submitting ? 'Updating...' : 'Update Submission') : (submitting ? 'Submitting...' : 'Submit Assignment')}
                    </button>
                    {submission && (
                        <button
                            type="button"
                            onClick={() => setViewMode(true)}
                            style={{ width: '100%', padding: '16px', background: 'transparent', color: 'var(--text-secondary)', border: 'none', fontWeight: 'bold', fontSize: '16px', cursor: 'pointer', marginTop: '12px' }}
                        >
                            Cancel Modification
                        </button>
                    )}
                </form>
                )}
            </div>
        </div>
    );
}
