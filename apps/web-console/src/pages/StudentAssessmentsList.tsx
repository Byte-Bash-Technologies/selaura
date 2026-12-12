import ListSkeleton from '../components/ui/ListSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Target, History, CheckCircle2 } from 'lucide-react';
import api from '../api';

export default function StudentAssessmentsList() {
  const { classId } = useParams<{ classId: string }>();
  const [assessments, setAssessments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/assessments/student');
        setAssessments(res.data.filter((a: any) => a.subject_id === classId));
      } catch (err) {
        console.error('Failed to load assessments', err);
      } finally {
        setLoading(false);
      }
    };
    if (classId) load();
  }, [classId]);

  if (showSkeleton) return <ListSkeleton />;

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '4px' }}>Assessments</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Take published assessments for this class</p>
      </div>

      {assessments.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '60px 24px' }}>
          <Target size={48} style={{ color: 'var(--text-muted)', marginBottom: '16px' }} />
          <h3 style={{ marginBottom: '8px' }}>No assessments yet</h3>
          <p style={{ color: 'var(--text-secondary)' }}>There are no published assessments for this class yet.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '16px', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, ), 1fr))' }}>
          {assessments.map((a: any) => (
            <div key={a.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                  <div style={{
                    width: '100%', maxWidth: '40px', height: '40px', borderRadius: '10px',
                    background: a.taken ? 'var(--bg-tertiary)' : 'rgba(6, 182, 212, 0.15)',
                    color: a.taken ? 'var(--text-secondary)' : 'var(--brand-secondary)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                  }}>
                    {a.taken ? <CheckCircle2 size={20} /> : <Target size={20} />}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ fontSize: '1rem', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.topic_name}</strong>
                    <span style={{
                      padding: '2px 8px', borderRadius: '999px', fontSize: '0.65rem', fontWeight: 800, whiteSpace: 'nowrap',
                      background: a.taken ? 'var(--bg-tertiary)' : 'var(--status-published-bg)',
                      color: a.taken ? 'var(--text-secondary)' : 'var(--status-published-color)',
                      textTransform: 'uppercase', display: 'inline-block', marginTop: '4px'
                    }}>
                      {a.taken ? 'Completed' : 'Published'}
                    </span>
                  </div>
                </div>
                {a.taken && (
                  <button
                    onClick={() => navigate(`/student/general/${classId}/assessment/${a.id}`)}
                    title="View History"
                    style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', cursor: 'pointer', padding: '8px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <History size={18} />
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                <span>{(a.flashcards || []).length} Questions</span>
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: 'auto' }}>
                <button
                  onClick={() => navigate(`/student/general/${classId}/assessment/${a.id}${a.taken ? '?retake=true' : ''}`)}
                  className={a.taken ? "btn-secondary" : "btn-primary"}
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '10px', fontSize: '0.9rem' }}
                >
                  {a.taken ? 'Retake Assessment' : 'Start Assessment'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
