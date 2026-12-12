import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Trophy,
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Calendar,
  Clock,
  Users,
  FileQuestion,
  Code2,
  Globe2,
  Building2,
  Search,
} from 'lucide-react';
import { contestsApi, type ContestKind } from '../../api/contests';
import { iosAlert, iosConfirm } from '../../utils/iosAlerts';
import { Skeleton } from '../../components/ui/Skeleton';
import { useDelayedLoading } from '../../hooks/useDelayedLoading';

const statusStyle: Record<string, { bg: string; color: string; label: string }> = {
  draft: { bg: 'rgba(100,116,139,0.15)', color: '#64748b', label: 'DRAFT' },
  upcoming: { bg: 'rgba(59,130,246,0.14)', color: '#3b82f6', label: 'UPCOMING' },
  live: { bg: 'rgba(34,197,94,0.15)', color: '#16a34a', label: 'LIVE' },
  completed: { bg: 'rgba(99,102,241,0.14)', color: '#6366f1', label: 'COMPLETED' },
  cancelled: { bg: 'rgba(239,68,68,0.14)', color: '#ef4444', label: 'CANCELLED' },
};

const formatDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '—';

const durationLabel = (seconds = 0) => {
  const total = Math.max(0, Number(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.round((total % 3600) / 60);
  if (!hours) return `${minutes}m`;
  return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
};

export default function SuperAdminContests() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const kind: ContestKind =
    searchParams.get('type') === 'coding' ? 'coding' : 'aptitude';

  const [contests, setContests] = useState<any[]>([]);
  const [institutions, setInstitutions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const showSkeleton = useDelayedLoading(loading);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rows, institutionsRows] = await Promise.all([
        contestsApi.list(kind),
        contestsApi.institutions(),
      ]);
      setContests(rows);
      setInstitutions(institutionsRows);
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to load contests');
    } finally {
      setLoading(false);
    }
  }, [kind]);

  useEffect(() => {
    load();
  }, [load]);

  const institutionName = useMemo(() => {
    const map = new Map(institutions.map((inst) => [inst.id, inst.name]));
    return (id: string | null) =>
      id ? map.get(id) ?? 'Unknown institution' : 'All institutions';
  }, [institutions]);

  const filtered = contests.filter((contest) => {
    if (status && contest.status !== status) return false;
    if (search && !String(contest.title ?? '').toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  const setKind = (next: ContestKind) => {
    setSearch('');
    setStatus('');
    setSearchParams(next === 'aptitude' ? {} : { type: next });
  };

  const togglePublish = async (contest: any) => {
    const next = !contest.is_published;
    if (!next) {
      const ok = await iosConfirm(
        `Unpublish "${contest.title}"? Students will no longer see it.`,
      );
      if (!ok) return;
    }
    try {
      await contestsApi.update(kind, contest.id, { is_published: next });
      setContests((prev) =>
        prev.map((row) =>
          row.id === contest.id ? { ...row, is_published: next } : row,
        ),
      );
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to update contest');
    }
  };

  const remove = async (contest: any) => {
    const ok = await iosConfirm(
      `Delete "${contest.title}"? This permanently removes the contest.`,
    );
    if (!ok) return;
    try {
      await contestsApi.remove(kind, contest.id);
      setContests((prev) => prev.filter((row) => row.id !== contest.id));
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to delete contest');
    }
  };

  return (
    <div
      className="animate-fade-in"
      style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}
    >
      <header style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Trophy size={26} color="var(--brand-primary)" />
            <div>
              <h2 className="dash-header-title" style={{ margin: 0 }}>
                Contests
              </h2>
              <p className="dash-header-subtitle" style={{ margin: 0 }}>
                Create and schedule aptitude and coding contests for students.
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              className="btn-secondary"
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              onClick={() => load()}
            >
              <RefreshCw size={15} /> Refresh
            </button>
            <button
              className="btn-primary"
              style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
              onClick={() => navigate(`/super-admin/contests/new?type=${kind}`)}
            >
              <Plus size={15} /> New{' '}
              {kind === 'aptitude' ? 'Aptitude' : 'Coding'} Contest
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            className={kind === 'aptitude' ? 'btn-primary' : 'btn-secondary'}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            onClick={() => setKind('aptitude')}
          >
            <FileQuestion size={15} /> Aptitude
          </button>
          <button
            className={kind === 'coding' ? 'btn-primary' : 'btn-secondary'}
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
            onClick={() => setKind('coding')}
          >
            <Code2 size={15} /> Coding
          </button>
        </div>
      </header>

      <div
        style={{
          display: 'flex',
          gap: '10px',
          flexWrap: 'wrap',
          alignItems: 'center',
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 240px', minWidth: 0 }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
            }}
          />
          <input
            className="input-field"
            style={{ paddingLeft: '36px', width: '100%' }}
            placeholder="Search contests by title"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <select
          className="input-field"
          style={{ maxWidth: '200px' }}
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="upcoming">Upcoming</option>
          <option value="live">Live</option>
          <option value="completed">Completed</option>
          {kind === 'aptitude' && <option value="cancelled">Cancelled</option>}
        </select>
      </div>

      {loading ? (
        showSkeleton ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} height={120} borderRadius={12} />
            ))}
          </div>
        ) : null
      ) : filtered.length === 0 ? (
        <div
          className="card"
          style={{
            padding: '56px 24px',
            textAlign: 'center',
            color: 'var(--text-secondary)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            alignItems: 'center',
          }}
        >
          <Trophy size={34} color="var(--brand-primary)" />
          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
            No {kind} contests yet
          </div>
          <div style={{ fontSize: '0.9rem' }}>
            Create one and it will appear for students instantly once published.
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
            gap: '14px',
          }}
        >
          {filtered.map((contest) => {
            const meta = statusStyle[contest.status] ?? statusStyle.draft;
            return (
              <div
                key={contest.id}
                className="card"
                style={{
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '10px',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 700,
                        color: 'var(--text-primary)',
                        fontSize: '1.02rem',
                      }}
                    >
                      {contest.title}
                    </div>
                    {contest.description && (
                      <div
                        style={{
                          fontSize: '0.85rem',
                          color: 'var(--text-secondary)',
                          marginTop: '4px',
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {contest.description}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '3px 9px',
                        borderRadius: '999px',
                        background: meta.bg,
                        color: meta.color,
                      }}
                    >
                      {meta.label}
                    </span>
                    {!contest.is_published && (
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '3px 9px',
                          borderRadius: '999px',
                          background: 'rgba(100,116,139,0.15)',
                          color: '#64748b',
                        }}
                      >
                        HIDDEN
                      </span>
                    )}
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '7px',
                    fontSize: '0.83rem',
                    color: 'var(--text-secondary)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <Calendar size={14} />
                    <span>
                      {formatDate(contest.starts_at)} → {formatDate(contest.ends_at)}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <Clock size={14} />
                    <span>{durationLabel(contest.duration_seconds)} per student</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    {kind === 'aptitude' ? (
                      <FileQuestion size={14} />
                    ) : (
                      <Code2 size={14} />
                    )}
                    <span>
                      {contest.question_count ?? contest.problem_count ?? 0}{' '}
                      {kind === 'aptitude' ? 'questions' : 'problems'} ·{' '}
                      {contest.max_score ?? 0} points
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    <Users size={14} />
                    <span>
                      {contest.participant_count ?? 0} participants
                      {contest.submitted_count !== undefined
                        ? ` · ${contest.submitted_count} submitted`
                        : ''}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                    {contest.institution_id ? (
                      <Building2 size={14} />
                    ) : (
                      <Globe2 size={14} />
                    )}
                    <span>{institutionName(contest.institution_id)}</span>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    gap: '6px',
                    justifyContent: 'flex-end',
                    borderTop: '1px solid var(--border-color)',
                    paddingTop: '12px',
                  }}
                >
                  <button
                    className="btn-minimal"
                    title={contest.is_published ? 'Unpublish' : 'Publish'}
                    onClick={() => togglePublish(contest)}
                  >
                    {contest.is_published ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                  <button
                    className="btn-minimal"
                    title="Edit"
                    onClick={() =>
                      navigate(`/super-admin/contests/${kind}/${contest.id}/edit`)
                    }
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    className="btn-minimal"
                    title="Delete"
                    style={{ color: 'var(--error)' }}
                    onClick={() => remove(contest)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
