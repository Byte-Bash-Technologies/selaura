import { iosAlert, iosConfirm } from '../utils/iosAlerts';
import { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, BarChart3, Edit3, Trash2, ClipboardList, Target } from 'lucide-react';
import api from '../api';

export default function TeacherAssessmentsList() {
  const { classId } = useParams<{ classId: string }>();
  const [assessments, setAssessments] = useState<any[]>([]);
  const navigate = useNavigate();

  const load = async () => {
    try {
      const res = await api.get('/assessments/teacher');
      setAssessments(res.data.filter((a: any) => a.subject_id === classId));
    } catch (err) {
      console.error('Failed to load assessments', err);
    }
  };

  useEffect(() => { load(); }, []);

  const deleteAssessment = async (id: string) => {
    if (!await iosConfirm('Delete this assessment? This cannot be undone.')) return;
    try {
      await api.delete(`/assessments/${id}`);
      setAssessments(prev => prev.filter(a => a.id !== id));
    } catch {
      iosAlert('Failed to delete assessment');
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '4px' }}>Assessments</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Create and manage AI-powered assessments</p>
        </div>
        <Link to={`/teacher/general/${classId}/assessments/create`} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Plus size={18} /> Create Assessment
        </Link>
      </div>

      {assessments.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '60px 24px' }}>
          <ClipboardList size={48} style={{ color: 'var(--text-muted)', marginBottom: '16px' }} />
          <h3 style={{ marginBottom: '8px' }}>No assessments yet</h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>Create your first AI-generated assessment.</p>
          <Link to={`/teacher/general/${classId}/assessments/create`} className="btn-primary">Create Assessment</Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {assessments.map((a: any) => (
            <div key={a.id} className="card" style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '16px 20px', gap: '16px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: 0 }}>
                <div style={{
                  width: '100%', maxWidth: '40px', height: '40px', borderRadius: '10px',
                  background: 'rgba(79, 70, 229, 0.1)', color: 'var(--brand-primary)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                }}>
                  <Target size={20} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <strong style={{ fontSize: '0.95rem', display: 'block' }}>{a.topic_name}</strong>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '4px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{
                      padding: '2px 8px', borderRadius: '999px', fontSize: '0.65rem', fontWeight: 800,
                      background: a.status === 'published' ? 'var(--status-published-bg)' : a.status === 'draft' ? 'rgba(245, 158, 11, 0.1)' : 'var(--bg-tertiary)',
                      color: a.status === 'published' ? 'var(--status-published-color)' : a.status === 'draft' ? 'var(--warning)' : 'var(--text-secondary)',
                      textTransform: 'uppercase'
                    }}>
                      {a.status}
                    </span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {a.approvedQuestions}/{a.totalQuestions} approved
                    </span>
                    {a.subject_name && (
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>· {a.subject_name}</span>
                    )}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                <button
                  onClick={() => navigate(`/teacher/general/${classId}/assessments/${a.id}/analytics`)}
                  className="btn-secondary"
                  title="Analytics"
                  style={{ padding: '8px' }}
                >
                  <BarChart3 size={16} />
                </button>
                <button
                  onClick={() => navigate(`/teacher/general/${classId}/assessments/${a.id}/edit`)}
                  className="btn-secondary"
                  title="Edit"
                  style={{ padding: '8px' }}
                >
                  <Edit3 size={16} />
                </button>
                <button
                  onClick={() => deleteAssessment(a.id)}
                  className="btn-secondary"
                  title="Delete"
                  style={{ padding: '8px', color: 'var(--error)' }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
