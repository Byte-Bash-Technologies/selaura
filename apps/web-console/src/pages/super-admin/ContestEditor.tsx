import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Trophy,
  Save,
  Search,
  CheckCircle2,
  Code2,
  FileQuestion,
  Globe2,
  Building2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { contestsApi, type ContestKind } from '../../api/contests';
import { iosAlert } from '../../utils/iosAlerts';
import { Skeleton } from '../../components/ui/Skeleton';
import { useDelayedLoading } from '../../hooks/useDelayedLoading';

const difficultyColors: Record<string, string> = {
  beginner: '#22c55e',
  easy: '#84cc16',
  intermediate: '#f59e0b',
  advanced: '#f97316',
  challenge: '#ef4444',
};

const toLocalInput = (iso?: string | null) => {
  if (!iso) return '';
  const date = new Date(iso);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

const fromLocalInput = (value: string) =>
  value ? new Date(value).toISOString() : '';

interface PickerMeta {
  title: string;
  subtitle?: string | null;
  difficulty?: string | number | null;
}

export default function ContestEditor() {
  const navigate = useNavigate();
  const { type, id } = useParams();
  const [searchParams] = useSearchParams();
  const kind: ContestKind =
    type === 'coding' || (!type && searchParams.get('type') === 'coding')
      ? 'coding'
      : 'aptitude';
  const isEdit = !!id;

  const [loading, setLoading] = useState(isEdit);
  const showSkeleton = useDelayedLoading(loading);

  // Contest fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [institutionId, setInstitutionId] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(
    kind === 'aptitude' ? 30 : 120,
  );
  const [isPublished, setIsPublished] = useState(false);
  const [locked, setLocked] = useState(false);
  const [saving, setSaving] = useState(false);

  // Shared data
  const [institutions, setInstitutions] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);

  // Selection state: id -> marks/points
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [selectedMeta, setSelectedMeta] = useState<Record<string, PickerMeta>>(
    {},
  );

  // Aptitude question bank
  const [unitId, setUnitId] = useState('');
  const [questionSearch, setQuestionSearch] = useState('');
  const [questionPage, setQuestionPage] = useState(1);
  const [questions, setQuestions] = useState<any[]>([]);
  const [questionTotalPages, setQuestionTotalPages] = useState(1);
  const [loadingQuestions, setLoadingQuestions] = useState(false);

  // Coding problem bank
  const [courseId, setCourseId] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [problemSearch, setProblemSearch] = useState('');

  const loadContest = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const detail = await contestsApi.get(kind, id);
      const contest = detail.contest ?? {};
      setTitle(contest.title ?? '');
      setDescription(contest.description ?? '');
      setInstitutionId(contest.institution_id ?? '');
      setStartsAt(toLocalInput(contest.starts_at));
      setEndsAt(toLocalInput(contest.ends_at));
      setDurationMinutes(
        Math.max(1, Math.round(Number(contest.duration_seconds ?? 1800) / 60)),
      );
      setIsPublished(!!contest.is_published);
      setLocked(
        kind === 'aptitude'
          ? Number(contest.participant_count ?? 0) > 0
          : Number(contest.participant_count ?? 0) > 0,
      );

      if (kind === 'aptitude') {
        const rows = detail.questions ?? [];
        const marks: Record<string, number> = {};
        const meta: Record<string, PickerMeta> = {};
        for (const row of rows) {
          marks[row.id] = Number(row.marks ?? 1);
          meta[row.id] = {
            title: row.question_text,
            subtitle: [row.unit_title, row.node_title]
              .filter(Boolean)
              .join(' · '),
            difficulty: row.difficulty_level,
          };
        }
        setSelected(marks);
        setSelectedMeta(meta);
      } else {
        const rows = detail.problems ?? [];
        const points: Record<string, number> = {};
        const meta: Record<string, PickerMeta> = {};
        for (const row of rows) {
          points[row.id] = Number(row.contest_points ?? 0);
          meta[row.id] = {
            title: row.title,
            subtitle: row.short_description,
            difficulty: row.difficulty,
          };
        }
        setSelected(points);
        setSelectedMeta(meta);
      }
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to load contest');
    } finally {
      setLoading(false);
    }
  }, [id, kind]);

  useEffect(() => {
    contestsApi
      .institutions()
      .then(setInstitutions)
      .catch(() => setInstitutions([]));
    if (kind === 'aptitude') {
      contestsApi
        .aptitudeUnits()
        .then(setUnits)
        .catch(() => setUnits([]));
    } else {
      contestsApi
        .codingProblems()
        .then(setCourses)
        .catch(() => setCourses([]));
    }
    loadContest();
  }, [kind, loadContest]);

  const loadQuestions = useCallback(async () => {
    if (kind !== 'aptitude') return;
    setLoadingQuestions(true);
    try {
      const result = await contestsApi.aptitudeQuestions({
        search: questionSearch || undefined,
        unitId: unitId || undefined,
        page: questionPage,
        limit: 20,
      });
      setQuestions(result.questions ?? []);
      setQuestionTotalPages(result.total_pages || 1);
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to load questions');
    } finally {
      setLoadingQuestions(false);
    }
  }, [kind, questionSearch, unitId, questionPage]);

  useEffect(() => {
    if (kind !== 'aptitude') return;
    const timer = setTimeout(() => {
      loadQuestions();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadQuestions, kind]);

  const codingProblems = useMemo(() => {
    const rows: any[] = [];
    for (const course of courses) {
      for (const chapter of course.chapters ?? []) {
        for (const level of chapter.levels ?? []) {
          for (const problem of level.problems ?? []) {
            rows.push({
              ...problem,
              course_id: course.id,
              course_title: course.title,
              chapter_title: chapter.title,
              level_title: level.title,
            });
          }
        }
      }
    }
    return rows;
  }, [courses]);

  const filteredProblems = codingProblems.filter((problem) => {
    if (courseId && problem.course_id !== courseId) return false;
    if (difficulty && problem.difficulty !== difficulty) return false;
    if (
      problemSearch &&
      !`${problem.title} ${problem.slug}`
        .toLowerCase()
        .includes(problemSearch.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const selectedIds = Object.keys(selected);
  const totalPoints = selectedIds.reduce(
    (sum, key) => sum + Number(selected[key] ?? 0),
    0,
  );

  const toggle = (itemId: string, meta: PickerMeta, defaultPoints: number) => {
    if (locked) return;
    setSelected((prev) => {
      const next = { ...prev };
      if (next[itemId] !== undefined) {
        delete next[itemId];
      } else {
        next[itemId] = defaultPoints;
      }
      return next;
    });
    setSelectedMeta((prev) => {
      if (prev[itemId]) return prev;
      return { ...prev, [itemId]: meta };
    });
  };

  const setPoints = (itemId: string, value: number) => {
    setSelected((prev) => ({ ...prev, [itemId]: Math.max(0, value) }));
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      iosAlert('Give the contest a title.');
      return;
    }
    if (!startsAt || !endsAt) {
      iosAlert('Set the contest start and end times.');
      return;
    }
    if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
      iosAlert('The end time must be after the start time.');
      return;
    }
    if (!selectedIds.length) {
      iosAlert(
        kind === 'aptitude'
          ? 'Select at least one aptitude question.'
          : 'Select at least one DSA problem.',
      );
      return;
    }

    const payload: any = {
      title: title.trim(),
      description: description.trim() || null,
      institution_id: institutionId || null,
      starts_at: fromLocalInput(startsAt),
      ends_at: fromLocalInput(endsAt),
      duration_seconds: Math.max(1, Number(durationMinutes)) * 60,
      is_published: isPublished,
    };

    if (kind === 'aptitude') {
      payload.questions = selectedIds.map((itemId, index) => ({
        question_id: itemId,
        marks: Number(selected[itemId] ?? 1),
        sort_order: (index + 1) * 1000,
      }));
    } else {
      payload.problems = selectedIds.map((itemId, index) => ({
        problem_id: itemId,
        points: Number(selected[itemId] ?? 0),
        sort_order: (index + 1) * 1000,
      }));
    }

    setSaving(true);
    try {
      if (isEdit && id) {
        await contestsApi.update(kind, id, payload);
      } else {
        await contestsApi.create(kind, payload);
      }
      navigate(`/super-admin/contests?${kind === 'coding' ? 'type=coding' : ''}`);
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to save contest');
    } finally {
      setSaving(false);
    }
  };

  if (loading && showSkeleton) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <Skeleton height={52} borderRadius={12} />
        <Skeleton height={260} borderRadius={12} />
        <Skeleton height={320} borderRadius={12} />
      </div>
    );
  }

  return (
    <div
      className="animate-fade-in"
      style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}
    >
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <button
          className="btn-minimal"
          onClick={() => navigate(-1)}
          title="Back"
        >
          <ArrowLeft size={18} />
        </button>
        <Trophy size={25} color="var(--brand-primary)" />
        <div>
          <h2 className="dash-header-title" style={{ margin: 0 }}>
            {isEdit ? 'Edit' : 'New'} {kind === 'aptitude' ? 'Aptitude' : 'Coding'}{' '}
            Contest
          </h2>
          <p className="dash-header-subtitle" style={{ margin: 0 }}>
            {kind === 'aptitude'
              ? 'Pick questions from the aptitude bank and set marks.'
              : 'Pick DSA problems and override contest points.'}
          </p>
        </div>
      </header>

      {locked && (
        <div
          className="card"
          style={{
            padding: '14px 18px',
            display: 'flex',
            gap: '10px',
            alignItems: 'center',
            borderLeft: '4px solid #f59e0b',
            color: 'var(--text-secondary)',
            fontSize: '0.88rem',
          }}
        >
          <AlertTriangle size={18} color="#f59e0b" />
          Students have already joined this contest, so its{' '}
          {kind === 'aptitude' ? 'question' : 'problem'} list is locked. You can
          still change the schedule, audience and publish state.
        </div>
      )}

      <form
        onSubmit={submit}
        style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
      >
        <section className="card" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--text-primary)' }}>
            Contest details
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Title
            </label>
            <input
              className="input-field"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Weekly Aptitude Sprint"
              maxLength={160}
              required
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Description
            </label>
            <textarea
              className="input-field"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What should students know about this contest?"
            />
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Opens at
              </label>
              <input
                type="datetime-local"
                className="input-field"
                value={startsAt}
                onChange={(event) => setStartsAt(event.target.value)}
                required
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Closes at
              </label>
              <input
                type="datetime-local"
                className="input-field"
                value={endsAt}
                onChange={(event) => setEndsAt(event.target.value)}
                required
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Duration per student (minutes)
              </label>
              <input
                type="number"
                min={1}
                className="input-field"
                value={durationMinutes}
                onChange={(event) =>
                  setDurationMinutes(Number(event.target.value))
                }
                required
              />
            </div>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Audience
              </label>
              <select
                className="input-field"
                value={institutionId}
                onChange={(event) => setInstitutionId(event.target.value)}
              >
                <option value="">All institutions (global)</option>
                {institutions.map((institution) => (
                  <option key={institution.id} value={institution.id}>
                    {institution.name}
                  </option>
                ))}
              </select>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.78rem',
                  color: 'var(--text-muted)',
                }}
              >
                {institutionId ? <Building2 size={13} /> : <Globe2 size={13} />}
                {institutionId
                  ? 'Only students of this institution can see the contest.'
                  : 'Visible to students across every institution.'}
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Visibility
              </label>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-primary)',
                  cursor: 'pointer',
                  color: 'var(--text-primary)',
                  fontSize: '0.9rem',
                }}
              >
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(event) => setIsPublished(event.target.checked)}
                />
                Publish immediately
              </label>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Drafts stay hidden from students. Status updates automatically
                from the schedule.
              </div>
            </div>
          </div>
        </section>

        <section
          className="card"
          style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--text-primary)' }}>
              {kind === 'aptitude' ? 'Questions' : 'Problems'}
            </h3>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              {selectedIds.length} selected · {totalPoints} total points
            </div>
          </div>

          {selectedIds.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
                SELECTED
              </div>
              {selectedIds.map((itemId, index) => (
                <div
                  key={itemId}
                  className="glass"
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <span
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      background: 'var(--brand-primary)',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {index + 1}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '0.88rem',
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {selectedMeta[itemId]?.title ?? itemId}
                    </div>
                    {selectedMeta[itemId]?.subtitle && (
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        {selectedMeta[itemId]?.subtitle}
                      </div>
                    )}
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {kind === 'aptitude' ? 'Marks' : 'Points'}
                    <input
                      type="number"
                      min={0}
                      className="input-field"
                      style={{ width: '76px', padding: '6px 8px' }}
                      value={selected[itemId]}
                      disabled={locked}
                      onChange={(event) =>
                        setPoints(itemId, Number(event.target.value))
                      }
                    />
                  </label>
                  {!locked && (
                    <button
                      type="button"
                      className="btn-minimal"
                      title="Remove"
                      style={{ color: 'var(--error)' }}
                      onClick={() => {
                        setSelected((prev) => {
                          const next = { ...prev };
                          delete next[itemId];
                          return next;
                        });
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {kind === 'aptitude' ? (
            <>
              <div
                style={{
                  display: 'flex',
                  gap: '10px',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                }}
              >
                <div style={{ position: 'relative', flex: '1 1 220px' }}>
                  <Search
                    size={15}
                    style={{
                      position: 'absolute',
                      left: '11px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                    }}
                  />
                  <input
                    className="input-field"
                    style={{ paddingLeft: '34px', width: '100%' }}
                    placeholder="Search question text"
                    value={questionSearch}
                    onChange={(event) => {
                      setQuestionSearch(event.target.value);
                      setQuestionPage(1);
                    }}
                  />
                </div>
                <select
                  className="input-field"
                  style={{ maxWidth: '220px' }}
                  value={unitId}
                  onChange={(event) => {
                    setUnitId(event.target.value);
                    setQuestionPage(1);
                  }}
                >
                  <option value="">All units</option>
                  {units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.title}
                    </option>
                  ))}
                </select>
              </div>

              {loadingQuestions ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} height={58} borderRadius={10} />
                  ))}
                </div>
              ) : questions.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  No questions match your filters.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {questions.map((question) => {
                    const checked = selected[question.id] !== undefined;
                    return (
                      <label
                        key={question.id}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '10px',
                          padding: '11px 12px',
                          borderRadius: '10px',
                          border: `1px solid ${checked ? 'var(--brand-primary)' : 'var(--border-color)'}`,
                          background: checked
                            ? 'rgba(30,140,129,0.07)'
                            : 'var(--bg-primary)',
                          cursor: locked ? 'not-allowed' : 'pointer',
                          opacity: locked && !checked ? 0.6 : 1,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={locked}
                          onChange={() =>
                            toggle(
                              question.id,
                              {
                                title: question.question_text,
                                subtitle: [question.unit_title, question.node_title]
                                  .filter(Boolean)
                                  .join(' · '),
                                difficulty: question.difficulty_level,
                              },
                              1,
                            )
                          }
                          style={{ marginTop: '3px' }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                            {question.question_text}
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              gap: '8px',
                              flexWrap: 'wrap',
                              marginTop: '4px',
                              fontSize: '0.75rem',
                              color: 'var(--text-muted)',
                            }}
                          >
                            {question.unit_title && <span>{question.unit_title}</span>}
                            {question.node_title && <span>· {question.node_title}</span>}
                            <span
                              style={{
                                fontWeight: 600,
                                color:
                                  difficultyColors[
                                    ['', 'beginner', 'easy', 'intermediate', 'advanced', 'challenge'][
                                      Number(question.difficulty_level ?? 1)
                                    ]
                                  ] ?? 'var(--text-muted)',
                              }}
                            >
                              Level {question.difficulty_level ?? 1}
                            </span>
                          </div>
                        </div>
                        {checked && (
                          <label
                            onClick={(event) => event.stopPropagation()}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              fontSize: '0.78rem',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            Marks
                            <input
                              type="number"
                              min={0}
                              className="input-field"
                              style={{ width: '70px', padding: '5px 7px' }}
                              value={selected[question.id]}
                              disabled={locked}
                              onChange={(event) =>
                                setPoints(question.id, Number(event.target.value))
                              }
                            />
                          </label>
                        )}
                      </label>
                    );
                  })}
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: '8px',
                }}
              >
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={questionPage <= 1}
                  onClick={() => setQuestionPage((page) => Math.max(1, page - 1))}
                >
                  <ChevronLeft size={15} />
                </button>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  Page {questionPage} of {questionTotalPages}
                </span>
                <button
                  type="button"
                  className="btn-secondary"
                  disabled={questionPage >= questionTotalPages}
                  onClick={() => setQuestionPage((page) => page + 1)}
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </>
          ) : (
            <>
              <div
                style={{
                  display: 'flex',
                  gap: '10px',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                }}
              >
                <div style={{ position: 'relative', flex: '1 1 220px' }}>
                  <Search
                    size={15}
                    style={{
                      position: 'absolute',
                      left: '11px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: 'var(--text-muted)',
                    }}
                  />
                  <input
                    className="input-field"
                    style={{ paddingLeft: '34px', width: '100%' }}
                    placeholder="Search DSA problems"
                    value={problemSearch}
                    onChange={(event) => setProblemSearch(event.target.value)}
                  />
                </div>
                <select
                  className="input-field"
                  style={{ maxWidth: '220px' }}
                  value={courseId}
                  onChange={(event) => setCourseId(event.target.value)}
                >
                  <option value="">All courses</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
                <select
                  className="input-field"
                  style={{ maxWidth: '160px' }}
                  value={difficulty}
                  onChange={(event) => setDifficulty(event.target.value)}
                >
                  <option value="">All levels</option>
                  {Object.keys(difficultyColors).map((key) => (
                    <option key={key} value={key}>
                      {key.charAt(0).toUpperCase() + key.slice(1)}
                    </option>
                  ))}
                </select>
              </div>

              {filteredProblems.length === 0 ? (
                <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  No published DSA problems match your filters.
                </div>
              ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                    gap: '8px',
                    maxHeight: '440px',
                    overflowY: 'auto',
                    paddingRight: '4px',
                  }}
                >
                  {filteredProblems.map((problem) => {
                    const checked = selected[problem.id] !== undefined;
                    return (
                      <label
                        key={problem.id}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '10px',
                          padding: '11px 12px',
                          borderRadius: '10px',
                          border: `1px solid ${checked ? 'var(--brand-primary)' : 'var(--border-color)'}`,
                          background: checked
                            ? 'rgba(30,140,129,0.07)'
                            : 'var(--bg-primary)',
                          cursor: locked ? 'not-allowed' : 'pointer',
                          opacity: locked && !checked ? 0.6 : 1,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={locked}
                          onChange={() =>
                            toggle(
                              problem.id,
                              {
                                title: problem.title,
                                subtitle: `${problem.course_title} · ${problem.level_title}`,
                                difficulty: problem.difficulty,
                              },
                              Number(problem.points ?? 10),
                            )
                          }
                          style={{ marginTop: '3px' }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '7px',
                              flexWrap: 'wrap',
                            }}
                          >
                            <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                              {problem.title}
                            </span>
                            <span
                              style={{
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                padding: '2px 7px',
                                borderRadius: '999px',
                                background: `${difficultyColors[problem.difficulty] ?? '#64748b'}22`,
                                color:
                                  difficultyColors[problem.difficulty] ?? '#64748b',
                              }}
                            >
                              {String(problem.difficulty ?? '').toUpperCase()}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                            {problem.course_title} · {problem.level_title}
                          </div>
                        </div>
                        {checked && (
                          <label
                            onClick={(event) => event.stopPropagation()}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '5px',
                              fontSize: '0.76rem',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            Pts
                            <input
                              type="number"
                              min={0}
                              className="input-field"
                              style={{ width: '66px', padding: '5px 7px' }}
                              value={selected[problem.id]}
                              disabled={locked}
                              onChange={(event) =>
                                setPoints(problem.id, Number(event.target.value))
                              }
                            />
                          </label>
                        )}
                      </label>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '10px',
            paddingBottom: '24px',
          }}
        >
          <button
            type="button"
            className="btn-secondary"
            onClick={() => navigate(-1)}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-primary"
            disabled={saving}
            style={{ display: 'flex', alignItems: 'center', gap: '7px' }}
          >
            <Save size={16} />
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create contest'}
          </button>
        </div>
      </form>
    </div>
  );
}
