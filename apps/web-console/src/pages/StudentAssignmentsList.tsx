import ListSkeleton from '../components/ui/ListSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  FileText,
  CheckCircle2,
  ArrowLeft,
  Clock,
  AlertCircle,
  UploadCloud,
  ChevronRight,
  Check,
  Calendar
} from 'lucide-react';
import api from '../api';

type FilterType = 'all' | 'pending' | 'submitted';

function formatDueInfo(dueDateStr?: string | null) {
  if (!dueDateStr) return { text: 'No due date', isPastDue: false, isUrgent: false };
  const due = new Date(dueDateStr);
  const now = new Date();
  const diffMs = due.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  const isPastDue = diffMs < 0;
  const isUrgent = diffMs >= 0 && diffMs <= 24 * 60 * 60 * 1000;

  const dateFormatted = due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  if (isPastDue) {
    const overdueDays = Math.max(1, Math.abs(diffDays));
    const overdueText = overdueDays === 1 ? 'Overdue since yesterday' : `Overdue by ${overdueDays} days`;
    return { text: `${overdueText} · ${dateFormatted}`, isPastDue: true, isUrgent: false };
  }
  if (isUrgent) {
    const diffHours = Math.max(1, Math.floor(diffMs / (1000 * 60 * 60)));
    return { text: `Due in ${diffHours} hr${diffHours > 1 ? 's' : ''} · ${dateFormatted}`, isPastDue: false, isUrgent: true };
  }
  if (diffDays === 1) {
    return { text: `Due tomorrow · ${dateFormatted}`, isPastDue: false, isUrgent: false };
  }
  return { text: `Due in ${diffDays} days · ${dateFormatted}`, isPastDue: false, isUrgent: false };
}

export default function StudentAssignmentsList() {
  const { classId } = useParams<{ classId: string }>();
  const [assignments, setAssignments] = useState<any[]>([]);
  const [filter, setFilter] = useState<FilterType>('all');
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const navigate = useNavigate();

  useEffect(() => {
    const load = async () => {
      try {
        const res = await api.get('/assignments/student');
        const list = (res.data || []).filter((a: any) => a.subject_id === classId);

        // Sort: unsubmitted first (earliest due first), then submitted
        const sorted = list.sort((a: any, b: any) => {
          const aSub = !!a.submission;
          const bSub = !!b.submission;
          if (!aSub && bSub) return -1;
          if (aSub && !bSub) return 1;

          if (!aSub && !bSub) {
            if (a.due_date && b.due_date) {
              const diff = new Date(a.due_date).getTime() - new Date(b.due_date).getTime();
              if (diff !== 0) return diff;
            } else if (a.due_date) return -1;
            else if (b.due_date) return 1;
          }

          const ta = new Date(a.created_at || 0).getTime();
          const tb = new Date(b.created_at || 0).getTime();
          return tb - ta;
        });

        setAssignments(sorted);
      } catch (err) {
        console.error('Failed to load assignments', err);
      } finally {
        setLoading(false);
      }
    };
    if (classId) load();
  }, [classId]);

  const unsubmittedList = useMemo(() => assignments.filter(a => !a.submission), [assignments]);
  const submittedList = useMemo(() => assignments.filter(a => !!a.submission), [assignments]);

  const unsubmittedCount = unsubmittedList.length;
  const submittedCount = submittedList.length;

  if (showSkeleton) return <ListSkeleton />;

  const renderCard = (a: any) => {
    const hasSubmitted = !!a.submission;
    const isGraded = a.submission?.status === 'graded';
    const dueInfo = formatDueInfo(a.due_date);
    const isPastDue = !hasSubmitted && dueInfo.isPastDue;
    const isUrgent = !hasSubmitted && dueInfo.isUrgent;

    // Distinct premium styling for unsubmitted (highlighted) vs submitted (completed)
    let cardBorder = '1px solid var(--glass-border)';
    let cardShadow = 'var(--shadow-sm)';
    let cardBg = 'var(--glass-bg)';
    let topAccentGradient: string | null = null;
    let badgeBg = 'rgba(30, 140, 129, 0.12)';
    let badgeColor = 'var(--brand-primary)';
    let badgeBorder = 'rgba(30, 140, 129, 0.25)';
    let badgeText = 'ACTION REQUIRED';
    let iconBg = 'rgba(30, 140, 129, 0.12)';
    let iconColor = 'var(--brand-primary)';

    if (!hasSubmitted) {
      if (isPastDue) {
        cardBorder = '1.5px solid rgba(239, 68, 68, 0.45)';
        cardShadow = '0 8px 24px -4px rgba(239, 68, 68, 0.16), 0 2px 6px -1px rgba(0, 0, 0, 0.05)';
        cardBg = 'linear-gradient(165deg, rgba(239, 68, 68, 0.06) 0%, rgba(255, 255, 255, 0.95) 40%, var(--bg-secondary) 100%)';
        topAccentGradient = 'linear-gradient(90deg, #ef4444 0%, #dc2626 100%)';
        badgeBg = 'rgba(239, 68, 68, 0.12)';
        badgeColor = '#ef4444';
        badgeBorder = 'rgba(239, 68, 68, 0.3)';
        badgeText = 'OVERDUE';
        iconBg = 'rgba(239, 68, 68, 0.12)';
        iconColor = '#ef4444';
      } else if (isUrgent) {
        cardBorder = '1.5px solid rgba(245, 158, 11, 0.45)';
        cardShadow = '0 8px 24px -4px rgba(245, 158, 11, 0.18), 0 2px 6px -1px rgba(0, 0, 0, 0.05)';
        cardBg = 'linear-gradient(165deg, rgba(245, 158, 11, 0.07) 0%, rgba(255, 255, 255, 0.95) 40%, var(--bg-secondary) 100%)';
        topAccentGradient = 'linear-gradient(90deg, #f59e0b 0%, #d97706 100%)';
        badgeBg = 'rgba(245, 158, 11, 0.14)';
        badgeColor = '#d97706';
        badgeBorder = 'rgba(245, 158, 11, 0.35)';
        badgeText = 'DUE SOON';
        iconBg = 'rgba(245, 158, 11, 0.14)';
        iconColor = '#d97706';
      } else {
        cardBorder = '1.5px solid rgba(30, 140, 129, 0.4)';
        cardShadow = '0 8px 24px -4px rgba(30, 140, 129, 0.16), 0 2px 6px -1px rgba(0, 0, 0, 0.05)';
        cardBg = 'linear-gradient(165deg, rgba(45, 212, 191, 0.08) 0%, rgba(255, 255, 255, 0.95) 40%, var(--bg-secondary) 100%)';
        topAccentGradient = 'linear-gradient(90deg, #2dd4bf 0%, #0d9488 100%)';
        badgeBg = 'rgba(30, 140, 129, 0.12)';
        badgeColor = 'var(--brand-primary)';
        badgeBorder = 'rgba(30, 140, 129, 0.3)';
        badgeText = 'ACTION REQUIRED';
        iconBg = 'rgba(30, 140, 129, 0.15)';
        iconColor = 'var(--brand-primary)';
      }
    } else {
      // Completed styling: calm, resting, clean
      cardBorder = '1px solid var(--border-color)';
      cardShadow = 'var(--shadow-sm)';
      cardBg = 'var(--bg-secondary)';
      badgeBg = isGraded ? 'rgba(16, 185, 129, 0.14)' : 'rgba(59, 130, 246, 0.12)';
      badgeColor = isGraded ? 'var(--success)' : '#2563eb';
      badgeBorder = isGraded ? 'rgba(16, 185, 129, 0.3)' : 'rgba(59, 130, 246, 0.25)';
      badgeText = isGraded ? `GRADED · ${a.submission.score ?? '—'}/${a.total_marks || 100}` : 'SUBMITTED';
      iconBg = isGraded ? 'rgba(16, 185, 129, 0.14)' : 'rgba(59, 130, 246, 0.12)';
      iconColor = isGraded ? 'var(--success)' : '#2563eb';
    }

    return (
      <div
        key={a.id}
        style={{
          display: 'flex',
          flexDirection: 'column',
          borderRadius: '16px',
          border: cardBorder,
          boxShadow: cardShadow,
          background: cardBg,
          position: 'relative',
          overflow: 'hidden',
          transition: 'all 0.25s ease',
        }}
      >
        {/* Sleek top accent line for unsubmitted assignments */}
        {topAccentGradient && (
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              height: '3.5px',
              background: topAccentGradient,
              zIndex: 2,
            }}
          />
        )}

        <div style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
          {/* Top header row: Icon + Title + Status Pill */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '12px',
                  background: iconBg,
                  color: iconColor,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {hasSubmitted ? (
                  <CheckCircle2 size={22} />
                ) : isPastDue ? (
                  <AlertCircle size={22} />
                ) : isUrgent ? (
                  <Clock size={22} />
                ) : (
                  <UploadCloud size={22} />
                )}
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <strong
                  style={{
                    fontSize: '1.02rem',
                    fontWeight: 700,
                    display: 'block',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    color: 'var(--text-primary)',
                  }}
                  title={a.title}
                >
                  {a.title}
                </strong>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '2px 8px',
                    borderRadius: '999px',
                    fontSize: '0.65rem',
                    fontWeight: 800,
                    whiteSpace: 'nowrap',
                    background: badgeBg,
                    color: badgeColor,
                    border: `1px solid ${badgeBorder}`,
                    letterSpacing: '0.03em',
                    marginTop: '4px',
                  }}
                >
                  {!hasSubmitted ? (
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: badgeColor,
                        boxShadow: `0 0 6px ${badgeColor}`,
                      }}
                    />
                  ) : (
                    <Check size={11} strokeWidth={3} />
                  )}
                  {badgeText}
                </span>
              </div>
            </div>
          </div>

          {/* Description preview */}
          {a.description && (
            <p
              style={{
                fontSize: '0.84rem',
                color: 'var(--text-secondary)',
                margin: 0,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                lineHeight: 1.45,
              }}
            >
              {a.description}
            </p>
          )}

          {/* Due date & Metadata Chip */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', marginTop: 'auto' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 10px',
                borderRadius: '8px',
                fontSize: '0.78rem',
                fontWeight: 600,
                background: !hasSubmitted
                  ? isPastDue
                    ? 'rgba(239, 68, 68, 0.1)'
                    : isUrgent
                    ? 'rgba(245, 158, 11, 0.12)'
                    : 'rgba(30, 140, 129, 0.08)'
                  : 'var(--bg-tertiary)',
                color: !hasSubmitted
                  ? isPastDue
                    ? '#ef4444'
                    : isUrgent
                    ? '#d97706'
                    : 'var(--brand-primary)'
                  : 'var(--text-secondary)',
              }}
            >
              <Clock size={13} />
              <span>{dueInfo.text}</span>
            </div>

            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              · {a.total_marks || 100} marks
            </span>

            {a.assignment_type && (
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'capitalize' }}>
                · {a.assignment_type.replace(/_/g, ' ')}
              </span>
            )}
          </div>

          {/* Primary CTA button */}
          <div style={{ marginTop: '8px' }}>
            {!hasSubmitted ? (
              <button
                onClick={() => navigate(`/student/general/${classId}/assignment/${a.id}`)}
                className="btn-primary"
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  padding: '11px',
                  fontSize: '0.9rem',
                  fontWeight: 700,
                  borderRadius: '10px',
                  boxShadow: isPastDue
                    ? '0 4px 14px rgba(239, 68, 68, 0.3)'
                    : isUrgent
                    ? '0 4px 14px rgba(245, 158, 11, 0.3)'
                    : '0 4px 14px rgba(30, 140, 129, 0.3)',
                }}
              >
                <UploadCloud size={16} /> Submit Assignment
              </button>
            ) : (
              <button
                onClick={() => navigate(`/student/general/${classId}/assignment/${a.id}`)}
                className="btn-secondary"
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '10px',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  borderRadius: '10px',
                }}
              >
                <FileText size={15} /> View Submission
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <button
        onClick={() => navigate(-1)}
        style={{
          background: 'none',
          border: 'none',
          color: 'var(--text-secondary)',
          fontWeight: 600,
          cursor: 'pointer',
          fontSize: '14px',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          padding: 0,
          width: 'fit-content',
          marginBottom: '-8px',
        }}
      >
        <ArrowLeft size={16} /> Back
      </button>

      {/* Header bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <h2 style={{ fontSize: '1.6rem', margin: 0, fontWeight: 700 }}>Assignments</h2>
            {unsubmittedCount > 0 && (
              <span
                style={{
                  background: 'rgba(245, 158, 11, 0.15)',
                  color: '#d97706',
                  border: '1px solid rgba(245, 158, 11, 0.35)',
                  padding: '4px 12px',
                  borderRadius: '999px',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#d97706', boxShadow: '0 0 6px #d97706' }} />
                {unsubmittedCount} pending
              </span>
            )}
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '4px' }}>
            View and submit assignments for this class
          </p>
        </div>

        {/* Filter Pills */}
        {assignments.length > 0 && (
          <div
            style={{
              display: 'inline-flex',
              background: 'var(--bg-tertiary)',
              padding: '4px',
              borderRadius: '999px',
              border: '1px solid var(--border-color)',
              gap: '4px',
            }}
          >
            <button
              onClick={() => setFilter('all')}
              style={{
                background: filter === 'all' ? 'var(--brand-primary)' : 'transparent',
                color: filter === 'all' ? '#fff' : 'var(--text-secondary)',
                border: 'none',
                borderRadius: '999px',
                padding: '6px 16px',
                fontSize: '0.82rem',
                fontWeight: filter === 'all' ? 700 : 500,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
            >
              All ({assignments.length})
            </button>
            <button
              onClick={() => setFilter('pending')}
              style={{
                background: filter === 'pending' ? 'var(--brand-primary)' : 'transparent',
                color: filter === 'pending' ? '#fff' : 'var(--text-secondary)',
                border: 'none',
                borderRadius: '999px',
                padding: '6px 16px',
                fontSize: '0.82rem',
                fontWeight: filter === 'pending' ? 700 : 500,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              {unsubmittedCount > 0 && filter !== 'pending' && (
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#f59e0b', display: 'inline-block' }} />
              )}
              To-Do ({unsubmittedCount})
            </button>
            <button
              onClick={() => setFilter('submitted')}
              style={{
                background: filter === 'submitted' ? 'var(--brand-primary)' : 'transparent',
                color: filter === 'submitted' ? '#fff' : 'var(--text-secondary)',
                border: 'none',
                borderRadius: '999px',
                padding: '6px 16px',
                fontSize: '0.82rem',
                fontWeight: filter === 'submitted' ? 700 : 500,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
            >
              Submitted ({submittedCount})
            </button>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      {assignments.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '60px 24px' }}>
          <BookOpen size={48} style={{ color: 'var(--text-muted)', marginBottom: '16px' }} />
          <h3 style={{ marginBottom: '8px' }}>No assignments yet</h3>
          <p style={{ color: 'var(--text-secondary)' }}>You don't have any assignments assigned for this class yet.</p>
        </div>
      ) : filter === 'pending' && unsubmittedList.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '60px 24px' }}>
          <CheckCircle2 size={48} style={{ color: 'var(--success)', marginBottom: '16px' }} />
          <h3 style={{ marginBottom: '8px' }}>All caught up!</h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '16px' }}>
            You have completed and submitted all assignments for this class.
          </p>
          <button onClick={() => setFilter('all')} className="btn-secondary" style={{ padding: '8px 18px', fontSize: '0.85rem' }}>
            View all assignments
          </button>
        </div>
      ) : filter === 'submitted' && submittedList.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '60px 24px' }}>
          <UploadCloud size={48} style={{ color: 'var(--brand-primary)', marginBottom: '16px' }} />
          <h3 style={{ marginBottom: '8px' }}>No submissions yet</h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '16px' }}>
            You haven't submitted any assignments for this class yet.
          </p>
          <button onClick={() => setFilter('all')} className="btn-secondary" style={{ padding: '8px 18px', fontSize: '0.85rem' }}>
            View all assignments
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
          {/* Section 1: Unsubmitted (Pending) assignments */}
          {(filter === 'all' || filter === 'pending') && unsubmittedList.length > 0 && (
            <section>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--brand-primary)', boxShadow: '0 0 8px var(--brand-primary)' }} />
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Action Required ({unsubmittedList.length})
                  </h3>
                </div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Prioritized by deadline
                </span>
              </div>
              <div style={{ display: 'grid', gap: '16px', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))' }}>
                {unsubmittedList.map(renderCard)}
              </div>
            </section>
          )}

          {/* Section 2: Submitted assignments */}
          {(filter === 'all' || filter === 'submitted') && submittedList.length > 0 && (
            <section>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CheckCircle2 size={18} color="var(--success)" />
                  <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                    Completed Submissions ({submittedList.length})
                  </h3>
                </div>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {submittedList.length} submitted
                </span>
              </div>
              <div style={{ display: 'grid', gap: '16px', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))' }}>
                {submittedList.map(renderCard)}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
