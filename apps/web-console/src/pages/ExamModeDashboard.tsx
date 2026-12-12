import { useEffect, useMemo, useState, useRef, useLayoutEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import api from '../api';
import { authStore } from '../store';
import ExamSpaceCard from '../components/exam/ExamSpaceCard';
import ImportantTopicsView from '../components/exam/ImportantTopicsView';
import ListSkeleton from '../components/ui/ListSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';

const initialExamSpace = { title: '', description: '', exam_date: '' };

export default function ExamModeDashboard() {
  const { classId } = useParams();
  const { user } = authStore();
  const isTeacher = user?.role === 'teacher';
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const isImportantTab = searchParams.get('tab') === 'important';

  const [spaces, setSpaces] = useState<any[]>([]);
  const [draft, setDraft] = useState(initialExamSpace);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const resolvedClassId = useMemo(() => classId ?? '', [classId]);

  const load = async () => {
    setLoading(true);
    const res = await api.get(`/exam-spaces/class/${resolvedClassId}`);
    setSpaces(res.data || []);
    setLoading(false);
  };

  useEffect(() => {
    if (resolvedClassId) load();
  }, [resolvedClassId]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await api.post('/exam-spaces', { class_id: resolvedClassId, ...draft });
    setDraft(initialExamSpace);
    await load();
    if (res.data?.id) navigate(`/teacher/general/${resolvedClassId}/exam-mode/${res.data.id}`);
  };

  const importantTopicsSpace = spaces.find(s => s.title === 'Important Topics');
  const customSpaces = spaces.filter(s => s.title !== 'Important Topics');

  const now = new Date();
  const activeSessions = customSpaces.filter(s => new Date(s.exam_date) >= now);
  const expiredSessions = customSpaces.filter(s => new Date(s.exam_date) < now);

  const [activeTab, setActiveTab] = useState<'create' | 'active' | 'expired'>('active');
  const tabsRef = useRef<HTMLDivElement>(null);
  const [sliderStyle, setSliderStyle] = useState({ left: 0, width: 0, opacity: 0 });

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!tabsRef.current) return;
      const activeBtn = tabsRef.current.querySelector('button[data-active="true"]') as HTMLButtonElement;
      if (activeBtn) {
        setSliderStyle({
          left: activeBtn.offsetLeft,
          width: activeBtn.offsetWidth,
          opacity: 1
        });
        const container = tabsRef.current;
        const scrollLeft = activeBtn.offsetLeft - (container.offsetWidth / 2) + (activeBtn.offsetWidth / 2);
        container.scrollTo({ left: scrollLeft, behavior: 'smooth' });
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [activeTab]);

  return (
    <div className="animate-fade-in" style={{ display: 'grid', gap: '20px' }}>
      <section className="card" style={{ padding: '22px' }}>
        <h2 style={{ marginBottom: '8px' }}>{isImportantTab ? 'Important Topics' : 'Exam Mode Spaces'}</h2>
        <p style={{ color: 'var(--text-secondary)' }}>
          {isImportantTab ? 'Aggregated important content and starred resources.' : 'Create focused exam spaces, upload prep material, and track progress.'}
        </p>
      </section>

      {loading ? (showSkeleton ? <ListSkeleton /> : null) : isImportantTab ? (
        <ImportantTopicsView classId={resolvedClassId} examSpace={importantTopicsSpace || null} />
      ) : (
        <>
          <div ref={tabsRef} style={{ display: 'inline-flex', width: 'max-content', background: 'var(--bg-secondary)', padding: '6px', borderRadius: '16px', maxWidth: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none', msOverflowStyle: 'none', gap: '8px', position: 'relative', marginBottom: '16px' }}>
            <div style={{
              position: 'absolute', top: 6, height: 'calc(100% - 12px)', left: sliderStyle.left, width: sliderStyle.width, opacity: sliderStyle.opacity,
              background: 'var(--brand-primary)', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', transition: 'all 0.4s cubic-bezier(0.25, 1, 0.3, 1)', zIndex: 0
            }} />
            {isTeacher && <button data-active={activeTab === 'create'} onClick={() => setActiveTab('create')} style={{ position: 'relative', zIndex: 1, padding: '8px 16px', borderRadius: '12px', background: 'transparent', color: activeTab === 'create' ? '#ffffff' : 'var(--text-secondary)', border: 'none', cursor: 'pointer', fontWeight: 600, transition: 'color 0.3s ease', whiteSpace: 'nowrap' }}>Create Space</button>}
            <button data-active={activeTab === 'active'} onClick={() => setActiveTab('active')} style={{ position: 'relative', zIndex: 1, padding: '8px 16px', borderRadius: '12px', background: 'transparent', color: activeTab === 'active' ? '#ffffff' : 'var(--text-secondary)', border: 'none', cursor: 'pointer', fontWeight: 600, transition: 'color 0.3s ease', whiteSpace: 'nowrap' }}>Active Sessions</button>
            <button data-active={activeTab === 'expired'} onClick={() => setActiveTab('expired')} style={{ position: 'relative', zIndex: 1, padding: '8px 16px', borderRadius: '12px', background: 'transparent', color: activeTab === 'expired' ? '#ffffff' : 'var(--text-secondary)', border: 'none', cursor: 'pointer', fontWeight: 600, transition: 'color 0.3s ease', whiteSpace: 'nowrap' }}>Expired Sessions</button>
          </div>

          {activeTab === 'create' && (
            <section className="card animate-fade-in" style={{ padding: '22px' }}>
              <h3 style={{ marginBottom: '12px' }}>Create exam space</h3>
              <form onSubmit={create} style={{ display: 'grid', gap: '12px' }}>
                <input className="input-field" placeholder="Space title" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} required />
                <textarea className="input-field" rows={4} placeholder="Description" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
                <input className="input-field" type="datetime-local" value={draft.exam_date} onChange={(e) => setDraft({ ...draft, exam_date: e.target.value })} required />
                <button className="btn-primary" type="submit">Create exam space</button>
              </form>
            </section>
          )}

          {activeTab === 'active' && (
            <section className="animate-fade-in" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, ), 1fr))', gap: '16px' }}>
              {activeSessions.length ? activeSessions.map((space) => <ExamSpaceCard key={space.id} classId={resolvedClassId} examSpace={space} />) : <div className="card" style={{ padding: '24px', color: 'var(--text-secondary)' }}>No active exam sessions.</div>}
            </section>
          )}

          {activeTab === 'expired' && (
            <section className="animate-fade-in" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, ), 1fr))', gap: '16px' }}>
              {expiredSessions.length ? expiredSessions.map((space) => <ExamSpaceCard key={space.id} classId={resolvedClassId} examSpace={space} />) : <div className="card" style={{ padding: '24px', color: 'var(--text-secondary)' }}>No expired sessions.</div>}
            </section>
          )}
        </>
      )}
    </div>
  );
}
