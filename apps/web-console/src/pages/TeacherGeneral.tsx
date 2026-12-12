import PageSkeleton from '../components/ui/PageSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import api from '../api';

export default function TeacherGeneral() {
  const { classId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [classes, setClasses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/teacher/subjects');
        setClasses(res.data || []);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const current = useMemo(() => {
    if (!classes.length) return null;
    return classes.find((item) => item.subject_id === classId || item.id === classId) ?? classes[0];
  }, [classes, classId]);

  useEffect(() => {
    if (!loading && current) {
      const resolvedId = current.subject_id ?? current.id;
      if (!classId || location.pathname === `/teacher/general/${classId}` || location.pathname === `/teacher/general/${classId}/`) {
        navigate(`/teacher/general/${resolvedId}/stream`, { replace: true });
      }
    }
  }, [classId, current, loading, navigate, location.pathname]);

  if (loading) return showSkeleton ? <PageSkeleton /> : null;

  if (!current) {
    return (
      <div className="card" style={{ padding: '28px', display: 'grid', gap: '12px' }}>
        <h2>General</h2>
        <p style={{ color: 'var(--text-secondary)' }}>Create a class first to unlock Stream, People, Calendar, Resources, and Exam Mode.</p>
        <Link to="/teacher/classes/new" className="btn-primary" style={{ width: 'fit-content', textDecoration: 'none' }}>Create class</Link>
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: '32px' }}>
      <div className="spinner" style={{ margin: 'auto' }} />
      <p style={{ textAlign: 'center', marginTop: '16px', color: 'var(--text-secondary)' }}>Redirecting to your workspace...</p>
    </div>
  );
}
