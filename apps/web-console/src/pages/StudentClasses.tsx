import { Skeleton } from '../components/ui/Skeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Eye, GraduationCap } from 'lucide-react';
import api from '../api';

export default function StudentClasses() {
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchEnrollments = async () => {
      api.get('/student/enrollments').then(res => {
        setEnrollments(res.data);
      }).finally(() => setLoading(false));
    };
    fetchEnrollments();
  }, []);

  if (loading) {
    return showSkeleton ? (
      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <GraduationCap size={24} className="text-brand" /> My Classes
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Subjects you are enrolled in</p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: '16px' }}>
          {[1, 2, 3].map(i => (
            <div key={i} className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <Skeleton width="60%" height="24px" />
              <Skeleton width="40%" height="16px" />
              <div style={{ marginTop: 'auto', paddingTop: '16px' }}>
                <Skeleton width="100%" height="40px" borderRadius="8px" />
              </div>
            </div>
          ))}
        </div>
      </div>
    ) : null;
  }

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <GraduationCap size={24} className="text-brand" /> My Classes
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Subjects you are enrolled in</p>
      </div>

      {enrollments.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '60px 24px' }}>
          <img src="/no-classes.png" alt="No classes yet" style={{ maxWidth: '220px', width: '100%', height: 'auto', marginBottom: '16px' }} />
          <h3 style={{ marginBottom: '8px' }}>No classes yet</h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>
            Ask your teacher for an invite link to join a class.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: '16px' }}>
          {enrollments.map(e => (
            <div 
              key={e.id} 
              className="card hover:shadow-lg" 
              onClick={() => navigate(`/student/general/${e.subject_id}/stream`)}
              style={{ 
                padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px', 
                cursor: 'pointer', transition: 'all 0.2s ease'
              }}
              onMouseEnter={ev => ev.currentTarget.style.transform = 'translateY(-4px)'}
              onMouseLeave={ev => ev.currentTarget.style.transform = 'translateY(0)'}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                  <h3 style={{ margin: '0 0 4px', fontSize: '1.1rem', color: 'var(--brand-primary)' }}>{e.subjects?.name}</h3>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {e.subjects?.departments?.name && <span>{e.subjects.departments.name}</span>}
                    {e.section && <span> · Section {e.section}</span>}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                <Users size={14} />
                <span>Enrolled</span>
              </div>

              <button
                onClick={(ev) => { ev.stopPropagation(); navigate(`/student/general/${e.subject_id}/stream`); }}
                className="btn-primary"
                style={{ textAlign: 'center', padding: '10px', fontSize: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', border: 'none', width: '100%', cursor: 'pointer' }}
              >
                <Eye size={16} /> View Workspace
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}