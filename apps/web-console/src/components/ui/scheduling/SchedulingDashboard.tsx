import { iosAlert, iosConfirm, iosPromptDateTime } from '../../../utils/iosAlerts';
import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Calendar,
  Clock,
  Zap,
  Loader2,
  Plus,
  BarChart3,
  Edit3,
  Trash2,
  Filter,
  Target,
  Bell,
  Send,
  Eye,
  Undo2,
  RefreshCw,
} from 'lucide-react';
import api from '../../../api';
import { useDelayedLoading } from '../../../hooks/useDelayedLoading';

type StatusFilter = 'all' | 'scheduled' | 'published' | 'draft';

interface ScheduleItem {
  id: string;
  type: 'assessment' | 'assignment';
  title: string;
  status: string;
  created_at: string;
  subject_id: string;
  scheduled_at?: string | null;
  subject_name?: string;
  totalQuestions: number;
  approvedQuestions: number;
  draftQuestions: number;
}

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  published: { label: 'Published', color: 'var(--status-published-color)', bg: 'var(--status-published-bg)' },
  scheduled: { label: 'Scheduled', color: 'var(--status-scheduled-color)', bg: 'var(--status-scheduled-bg)' },
  draft: { label: 'Draft', color: 'var(--warning)', bg: 'rgba(245, 158, 11, 0.1)' },
  closed: { label: 'Closed', color: 'var(--text-muted)', bg: 'rgba(148, 163, 184, 0.1)' },
};

export default function SchedulingDashboard() {
  const { classId } = useParams<{ classId: string }>();
  const navigate = useNavigate();
  const [items, setItems] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const showSpinner = useDelayedLoading(loading);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [publishing, setPublishing] = useState<string | null>(null);
  const [unpublishing, setUnpublishing] = useState<string | null>(null);
  const [rescheduling, setRescheduling] = useState<string | null>(null);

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
  }, [filter, loading]);

  const load = async () => {
    try {
      const [assessmentsRes, assignmentsRes] = await Promise.all([
        api.get('/assessments/teacher'),
        api.get('/assignments/teacher')
      ]);
      
      const assessments: ScheduleItem[] = assessmentsRes.data
        .filter((a: any) => a.subject_id === classId)
        .map((a: any) => ({
          ...a,
          type: 'assessment',
          title: a.topic_name,
        }));
        
      const assignments: ScheduleItem[] = assignmentsRes.data
        .filter((a: any) => a.subject_id === classId)
        .map((a: any) => ({
          ...a,
          type: 'assignment',
          title: a.title,
          status: a.status === 'active' && a.schedule_publish_date && new Date(a.schedule_publish_date) > new Date() ? 'scheduled' : (a.status === 'active' ? 'published' : a.status),
          scheduled_at: a.schedule_publish_date,
          totalQuestions: a.questions?.length || 0,
          approvedQuestions: a.questions?.length || 0, // assignments don't need approval
          draftQuestions: 0
        }));

      setItems([...assessments, ...assignments].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
    } catch (err) {
      console.error('Failed to load scheduling items', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handlePublishNow = async (id: string, type: 'assessment' | 'assignment') => {
    setPublishing(id);
    try {
      if (type === 'assessment') {
        await api.post(`/assessments/${id}/schedule`, {});
      } else {
        await api.post(`/assignments/${id}/publish`);
      }
      await load();
    } catch (err: any) {
      iosAlert(err.response?.data?.message || 'Failed to publish');
    } finally {
      setPublishing(null);
    }
  };

  const handleDelete = async (id: string, type: 'assessment' | 'assignment') => {
    if (!await iosConfirm(`Delete this ${type}? This cannot be undone.`)) return;
    try {
      if (type === 'assessment') {
        await api.delete(`/assessments/${id}`);
      } else {
        await api.delete(`/assignments/${id}`);
      }
      setItems(prev => prev.filter(a => a.id !== id));
    } catch {
      iosAlert(`Failed to delete ${type}`);
    }
  };

  const handleReschedule = async (id: string, type: 'assessment' | 'assignment', currentScheduledAt?: string | null) => {
    const current = currentScheduledAt
      ? new Date(currentScheduledAt).toLocaleString()
      : 'not set';
    const input = await iosPromptDateTime(`Current scheduled time: ${current}\n\nSelect new date and time:`, currentScheduledAt || '');
    if (!input) return;
    setRescheduling(id);
    try {
      if (type === 'assessment') {
        await api.post(`/assessments/${id}/reschedule`, { scheduledAt: new Date(input).toISOString() });
      } else {
        await api.patch(`/assignments/${id}`, { schedulePublishDate: new Date(input).toISOString(), status: 'active' });
      }
      await load();
    } catch (err: any) {
      iosAlert(err.response?.data?.message || 'Failed to reschedule');
    } finally {
      setRescheduling(null);
    }
  };

  const handleUnpublish = async (id: string, type: 'assessment' | 'assignment') => {
    if (!await iosConfirm(`Unpublish this ${type}? It will revert to draft and be hidden from students.`)) return;
    setUnpublishing(id);
    try {
      if (type === 'assessment') {
        await api.post(`/assessments/${id}/unpublish`);
      } else {
        await api.patch(`/assignments/${id}`, { status: 'draft' });
      }
      await load();
    } catch (err: any) {
      iosAlert(err.response?.data?.message || 'Failed to unpublish');
    } finally {
      setUnpublishing(null);
    }
  };

  const handleCardClick = (a: ScheduleItem) => {
    const dest = a.type === 'assignment'
      ? `/teacher/general/${classId}/assignments/${a.id}/edit`
      : `/teacher/general/${classId}/assessments/${a.id}/edit`;
    navigate(dest);
  };

  const filtered = items.filter(a => {
    if (filter === 'all') return true;
    return a.status === filter;
  });

  const stats = {
    all: items.length,
    published: items.filter(a => a.status === 'published').length,
    scheduled: items.filter(a => a.status === 'scheduled').length,
    draft: items.filter(a => a.status === 'draft').length,
  };

  const filterTabs: { key: StatusFilter; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: stats.all },
    { key: 'scheduled', label: 'Scheduled', count: stats.scheduled },
    { key: 'published', label: 'Published', count: stats.published },
    { key: 'draft', label: 'Draft', count: stats.draft },
  ];

  if (loading) {
    return showSpinner ? (
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '80px 0',
        }}
      >
        <Loader2 size={32} className="animate-spin" style={{ color: 'var(--brand-primary)' }} />
      </div>
    ) : null;
  }

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '4px' }}>
            <div
              style={{
                width: '100%', maxWidth: '44px',
                height: '44px',
                borderRadius: '12px',
                background: 'var(--brand-gradient)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'white',
              }}
            >
              <Calendar size={22} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.6rem', fontWeight: 900, margin: 0, letterSpacing: '-0.03em' }}>
                Scheduling
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: '2px 0 0' }}>
                Manage assessment and assignment releases
              </p>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={() => navigate(`/teacher/general/${classId}/assignments/create`)}
            className="btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 20px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', fontWeight: 600 }}
          >
            <Plus size={18} /> New Assignment
          </button>
          <button
            onClick={() => navigate(`/teacher/general/${classId}/assessments/create`)}
            className="btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 20px' }}
          >
            <Plus size={18} /> New Assessment
          </button>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, ), 1fr))',
          gap: '12px',
        }}
      >
        {[
          { label: 'Total Items', value: stats.all, icon: Target, color: 'var(--brand-secondary)' },
          { label: 'Live', value: stats.published, icon: Zap, color: 'var(--status-published-color)' },
          { label: 'Scheduled', value: stats.scheduled, icon: Clock, color: 'var(--status-scheduled-color)' },
          { label: 'In Draft', value: stats.draft, icon: Edit3, color: 'var(--warning)' },
        ].map(stat => (
          <div key={stat.label} className="card" style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '100%', maxWidth: '40px',
                height: '40px',
                borderRadius: '10px',
                background: `color-mix(in srgb, ${stat.color} 15%, transparent)`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: stat.color,
                flexShrink: 0,
              }}
            >
              <stat.icon size={20} />
            </div>
            <div>
              <div style={{ fontSize: '1.4rem', fontWeight: 900, lineHeight: 1.2 }}>{stat.value}</div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                {stat.label}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: '16px', marginBottom: '16px' }}>
        <div
          ref={tabsRef}
          style={{
            display: 'inline-flex',
            width: 'max-content',
            alignItems: 'center',
            gap: '6px',
            maxWidth: '100%',
            overflowX: 'auto',
            WebkitOverflowScrolling: 'touch',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
            background: 'var(--bg-secondary)',
            padding: '6px',
            borderRadius: '16px',
            position: 'relative'
          }}
        >
          <div style={{
            position: 'absolute', top: 6, height: 'calc(100% - 12px)', left: sliderStyle.left, width: sliderStyle.width, opacity: sliderStyle.opacity,
            background: 'var(--brand-primary)', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', transition: 'all 0.4s cubic-bezier(0.25, 1, 0.3, 1)', zIndex: 0
          }} />
          <div style={{ display: 'flex', alignItems: 'center', padding: '0 8px', color: 'var(--text-muted)' }}>
            <Filter size={16} />
          </div>
        {filterTabs.map(tab => (
          <button
            key={tab.key}
            data-active={filter === tab.key}
            onClick={() => setFilter(tab.key)}
            style={{
              position: 'relative',
              zIndex: 1,
              padding: '6px 12px',
              borderRadius: '12px',
              border: 'none',
              cursor: 'pointer',
              background: 'transparent',
              color: filter === tab.key ? 'white' : 'var(--text-secondary)',
              fontWeight: 700,
              fontSize: '0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.3s ease',
              flexShrink: 0,
              whiteSpace: 'nowrap'
            }}
          >
            {tab.label}
            <span
              style={{
                background: filter === tab.key ? 'rgba(255,255,255,0.2)' : 'var(--bg-secondary)',
                padding: '1px 7px',
                borderRadius: '999px',
                fontSize: '0.7rem',
                fontWeight: 800,
              }}
            >
              {tab.count}
            </span>
          </button>
        ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '60px 24px' }}>
          <Calendar size={48} style={{ color: 'var(--text-muted)', marginBottom: '16px' }} />
          <h3 style={{ marginBottom: '8px' }}>
            {filter === 'all' ? 'No items yet' : `No ${filter} items`}
          </h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '20px', fontSize: '0.9rem' }}>
            {filter === 'all'
              ? 'Create your first assignment or assessment to get started.'
              : `No items with "${filter}" status.`}
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px' }}>
            <button
              onClick={() => navigate(`/teacher/general/${classId}/assignments/create`)}
              className="btn-secondary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '10px 16px', fontWeight: 600 }}
            >
              <Plus size={18} /> Create Assignment
            </button>
            <button
              onClick={() => navigate(`/teacher/general/${classId}/assessments/create`)}
              className="btn-primary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
            >
              <Plus size={18} /> Create Assessment
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filtered.map((a, idx) => {
            const statusCfg = STATUS_CONFIG[a.status] || STATUS_CONFIG.draft;
            const StatusIcon =
              a.status === 'published' ? Zap : a.status === 'scheduled' ? Clock : a.status === 'closed' ? Eye : Edit3;

            return (
              <div
                key={a.id}
                className="animate-fade-in"
                style={{
                  animationDelay: `${idx * 60}ms`,
                  borderRadius: '16px',
                  overflow: 'hidden',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  boxShadow: 'var(--shadow-sm)',
                  cursor: 'pointer',
                  transition: 'box-shadow 0.2s ease, transform 0.18s ease',
                }}
                onClick={() => handleCardClick(a)}
                onMouseEnter={e => {
                  (e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow-md)';
                  (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-2px)';
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLDivElement).style.boxShadow = 'var(--shadow-sm)';
                  (e.currentTarget as HTMLDivElement).style.transform = 'translateY(0)';
                }}
              >
                {/* Top section: icon + title + status + actions */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '14px',
                  padding: '16px 18px 12px',
                }}>
                  {/* Icon block */}
                  <div style={{
                    width: '100%', maxWidth: '44px',
                    height: '44px',
                    borderRadius: '12px',
                    background: 'var(--brand-primary)',
                    color: 'white',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    opacity: a.status === 'draft' ? 0.5 : 1,
                  }}>
                    {a.type === 'assignment' ? <Bell size={20} /> : <Target size={20} />}
                  </div>

                  {/* Title + pills */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.97rem', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em', marginBottom: '5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {a.title}
                    </div>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: '3px',
                        padding: '2px 8px', borderRadius: '999px',
                        fontSize: '0.62rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em',
                        background: statusCfg.bg, color: statusCfg.color,
                      }}>
                        <StatusIcon size={9} /> {statusCfg.label}
                      </span>
                      <span style={{
                        fontSize: '0.65rem', fontWeight: 600, color: 'var(--text-muted)',
                        textTransform: 'uppercase', letterSpacing: '0.05em',
                      }}>
                        {a.type}
                      </span>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div
                    style={{ display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 0 }}
                    onClick={e => e.stopPropagation()}
                  >
                    {a.status === 'draft' && (a.type === 'assignment' || a.approvedQuestions > 0) && (
                      <button
                        onClick={() => handlePublishNow(a.id, a.type)}
                        disabled={publishing === a.id}
                        style={{
                          display: 'inline-flex', alignItems: 'center', gap: '5px',
                          padding: '7px 14px', borderRadius: '10px',
                          background: 'var(--brand-primary)', color: 'white',
                          border: 'none', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer',
                        }}
                      >
                        {publishing === a.id ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                        Publish
                      </button>
                    )}
                    {['scheduled', 'published'].includes(a.status) && (
                      <button
                        onClick={() => handleReschedule(a.id, a.type, a.scheduled_at)}
                        disabled={rescheduling === a.id}
                        title="Reschedule"
                        style={{
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                          width: '100%', maxWidth: '34px', height: '34px', borderRadius: '10px',
                          background: 'var(--bg-tertiary)', color: 'var(--text-secondary)',
                          border: '1px solid var(--border-color)', cursor: 'pointer',
                        }}
                      >
                        {rescheduling === a.id ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                      </button>
                    )}
                    {['scheduled', 'published'].includes(a.status) && (
                      <button
                        onClick={() => handleUnpublish(a.id, a.type)}
                        disabled={unpublishing === a.id}
                        title="Revert to Draft"
                        style={{
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                          width: '100%', maxWidth: '34px', height: '34px', borderRadius: '10px',
                          background: 'var(--bg-tertiary)', color: 'var(--warning)',
                          border: '1px solid var(--border-color)', cursor: 'pointer',
                        }}
                      >
                        {unpublishing === a.id ? <Loader2 size={14} className="animate-spin" /> : <Undo2 size={14} />}
                      </button>
                    )}
                    {a.type === 'assessment' && (
                      <button
                        onClick={() => navigate(`/teacher/general/${classId}/assessments/${a.id}/analytics`)}
                        title="Analytics"
                        style={{
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                          width: '100%', maxWidth: '34px', height: '34px', borderRadius: '10px',
                          background: 'var(--bg-tertiary)', color: 'var(--text-secondary)',
                          border: '1px solid var(--border-color)', cursor: 'pointer',
                        }}
                      >
                        <BarChart3 size={14} />
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(a.id, a.type)}
                      title="Delete"
                      style={{
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        width: '100%', maxWidth: '34px', height: '34px', borderRadius: '10px',
                        background: 'var(--bg-tertiary)', color: 'var(--error)',
                        border: '1px solid var(--border-color)', cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Bottom meta strip */}
                <div style={{
                  display: 'flex',
                  gap: '20px',
                  alignItems: 'center',
                  padding: '10px 18px',
                  background: 'var(--bg-tertiary)',
                  borderTop: '1px solid var(--border-color)',
                  flexWrap: 'wrap',
                }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Target size={12} />
                    {a.type === 'assessment'
                      ? `${a.approvedQuestions} / ${a.totalQuestions} approved`
                      : `${a.totalQuestions} questions`}
                  </span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Calendar size={12} />
                    {new Date(a.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                  {a.status === 'scheduled' && a.scheduled_at && (
                    <span style={{ fontSize: '0.75rem', color: 'var(--status-scheduled-color)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Clock size={12} />
                      Goes live {new Date(a.scheduled_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                  <span style={{ marginLeft: 'auto', fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    Tap to open <Eye size={11} />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
