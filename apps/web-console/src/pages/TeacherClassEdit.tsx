import PageSkeleton from '../components/ui/PageSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import { iosAlert, iosConfirm } from '../utils/iosAlerts';
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, Trash2 } from 'lucide-react';
import api from '../api';

export default function TeacherClassEdit() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const showSkeleton = useDelayedLoading(loading);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({
        className: '',
        subjectName: '',
        section: '',
        year: '',
        semester: '',
        courseId: '',
    });

    useEffect(() => {
        api.get(`/teacher/classes/${id}/edit`).then(res => {
            const s = res.data.subjects || {};
            setForm({
                className: s.class_name || '',
                subjectName: s.name || '',
                section: res.data.section || '',
                year: s.year || '',
                semester: s.semester?.toString() || '',
                courseId: s.code || s.course_id || '',
            });
        }).finally(() => setLoading(false));
    }, [id]);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            await api.patch(`/teacher/classes/${id}`, form);
            iosAlert('Class updated successfully!');
            navigate(`/teacher/classes/${id}`);
        } catch (err: any) {
            iosAlert(err.response?.data?.message || 'Failed to update class');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!await iosConfirm('Are you sure you want to delete this class? This action cannot be undone.')) return;
        if (!await iosConfirm('WARNING: All assignments, assessments, and student enrollments linked to this class will be affected. Delete anyway?')) return;
        setSaving(true);
        try {
            await api.delete(`/teacher/classes/${id}`);
            iosAlert('Class deleted successfully!');
            navigate('/teacher/classes');
        } catch (err: any) {
            iosAlert(err.response?.data?.message || 'Failed to delete class');
        } finally {
            setSaving(false);
        }
    };

    if (loading) return showSkeleton ? <PageSkeleton /> : null;

    return (
        <div className="animate-fade-in" style={{ width: '100%' }}>
            <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: 600, cursor: 'pointer', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', padding: 0 }}>
                <ArrowLeft size={16} /> Back
            </button>

            <h2 style={{ marginBottom: '24px' }}>Manage Class</h2>

            <form onSubmit={handleSave} className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                    <label style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>Class Name *</label>
                    <input className="input-field" style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                        value={form.className} onChange={e => setForm({ ...form, className: e.target.value })} required />
                </div>

                <div>
                    <label style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>Subject Name *</label>
                    <input className="input-field" style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                        value={form.subjectName} onChange={e => setForm({ ...form, subjectName: e.target.value })} required />
                </div>

                <div>
                    <label style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>Section</label>
                    <input className="input-field" style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                        value={form.section} onChange={e => setForm({ ...form, section: e.target.value })} placeholder="e.g. A" />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div>
                        <label style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>Year</label>
                        <input className="input-field" style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                            value={form.year} onChange={e => setForm({ ...form, year: e.target.value })} placeholder="e.g. 2nd Year" />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>Semester</label>
                        <input type="number" min={1} max={12} className="input-field" style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                            value={form.semester} onChange={e => setForm({ ...form, semester: e.target.value })} />
                    </div>
                </div>

                <div>
                    <label style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>Course ID</label>
                    <input className="input-field" style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)', boxSizing: 'border-box' }}
                        value={form.courseId} onChange={e => setForm({ ...form, courseId: e.target.value })} placeholder="e.g. CS2203" />
                </div>

                <div style={{ display: 'flex', gap: '12px', marginTop: '12px' }}>
                    <button type="submit" disabled={saving} className="btn-primary" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '12px' }}>
                        <Save size={18} /> {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                    <button type="button" onClick={handleDelete} disabled={saving} style={{
                        padding: '12px 20px', borderRadius: '12px', border: '1px solid var(--error)',
                        background: 'transparent', color: 'var(--error)', fontWeight: 600, cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: '8px'
                    }}>
                        <Trash2 size={18} /> Delete
                    </button>
                </div>
            </form>
        </div>
    );
}