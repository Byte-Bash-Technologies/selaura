import { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, BookOpen, Eye, Trash2, Edit3 } from 'lucide-react';
import { iosConfirm, iosAlert } from '../utils/iosAlerts';
import api from '../api';

export default function TeacherAssignmentsList() {
  const { classId } = useParams<{ classId: string }>();
  const [assignments, setAssignments] = useState<any[]>([]);
  const navigate = useNavigate();

  const load = async () => {
    try {
      const res = await api.get('/assignments/teacher');
      setAssignments(res.data.filter((a: any) => a.subject_id === classId));
    } catch (err) {
      console.error('Failed to load assignments', err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!await iosConfirm('Delete this assignment? This cannot be undone.')) return;
    try {
      await api.delete(`/assignments/${id}`);
      setAssignments(prev => prev.filter(a => a.id !== id));
      iosAlert('Assignment deleted successfully!');
    } catch {
      iosAlert('Failed to delete assignment.');
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '4px' }}>Assignments</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Create and manage student assignments</p>
        </div>
        <Link to={`/teacher/general/${classId}/assignments/create`} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Plus size={18} /> Create Assignment
        </Link>
      </div>

      {assignments.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '60px 24px' }}>
          <BookOpen size={48} style={{ color: 'var(--text-muted)', marginBottom: '16px' }} />
          <h3 style={{ marginBottom: '8px' }}>No assignments yet</h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>Create your first assignment to get started.</p>
          <Link to={`/teacher/general/${classId}/assignments/create`} className="btn-primary">Create Assignment</Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '14px', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, ), 1fr))' }}>
          {assignments.map((a: any) => (
            <div key={a.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                  <div style={{
                    width: '100%', maxWidth: '40px', height: '40px', borderRadius: '10px',
                    background: 'color-mix(in srgb, var(--brand-secondary) 15%, transparent)', color: 'var(--brand-secondary)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                  }}>
                    <BookOpen size={20} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ fontSize: '1rem', display: 'block' }}>{a.title}</strong>
                    <span style={{
                      padding: '2px 8px', borderRadius: '999px', fontSize: '0.65rem', fontWeight: 800, whiteSpace: 'nowrap',
                      background: a.status === 'active' ? 'var(--status-published-bg)' : 'var(--bg-tertiary)',
                      color: a.status === 'active' ? 'var(--status-published-color)' : 'var(--text-secondary)',
                      textTransform: 'uppercase', display: 'inline-block', marginTop: '4px'
                    }}>
                      {a.status}
                    </span>
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                {a.section && <span className="glass" style={{ padding: '2px 8px', borderRadius: '6px' }}>Section {a.section}</span>}
                {a.due_date && <span>Due: {new Date(a.due_date).toLocaleDateString()}</span>}
                {a.subject_name && <span>· {a.subject_name}</span>}
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: 'auto' }}>
                <button
                  onClick={() => navigate(`/teacher/general/${classId}/assignments/${a.id}`)}
                  className="btn-primary"
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '10px', fontSize: '0.9rem' }}
                >
                  <Eye size={16} /> Submissions
                </button>
                <button
                  onClick={() => navigate(`/teacher/general/${classId}/assignments/${a.id}/edit`)}
                  title="Edit"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', maxWidth: '40px', height: '40px', borderRadius: '12px', background: 'var(--bg-tertiary)', color: 'var(--text-secondary)', border: '1px solid var(--border-color)', cursor: 'pointer' }}
                >
                  <Edit3 size={16} />
                </button>
                <button
                  onClick={() => handleDelete(a.id)}
                  title="Delete"
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', maxWidth: '40px', height: '40px', borderRadius: '12px', background: 'var(--bg-tertiary)', color: 'var(--error)', border: '1px solid var(--border-color)', cursor: 'pointer' }}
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
