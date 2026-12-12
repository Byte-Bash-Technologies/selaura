import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Code2, FileCode2, ArrowLeft, Pencil, Trash2, Save, Check,
  Settings2, TestTube2, Lightbulb, Tag as TagIcon, FlaskConical, X,
} from 'lucide-react';
import api from '../../api';
import { iosAlert, iosConfirm } from '../../utils/iosAlerts';
import { Skeleton } from '../../components/ui/Skeleton';
import { useDelayedLoading } from '../../hooks/useDelayedLoading';

const difficultyColors: Record<string, string> = {
  beginner: '#22c55e',
  easy: '#84cc16',
  intermediate: '#f59e0b',
  advanced: '#f97316',
  challenge: '#ef4444',
};

type EditorTab = 'details' | 'examples' | 'tests' | 'starter' | 'hints' | 'tags';

export default function DSAProblemEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [problemId] = useState(id);
  const [languages, setLanguages] = useState<any[]>([]);
  const [allTags, setAllTags] = useState<any[]>([]);

  const [problem, setProblem] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [tab, setTab] = useState<EditorTab>('details');
  const [saving, setSaving] = useState(false);

  const [details, setDetails] = useState<any>({});
  const [exampleForm, setExampleForm] = useState<any>({ editing: false, id: null });
  const [testForm, setTestForm] = useState<any>({ editing: false, id: null });
  const [hintForm, setHintForm] = useState<any>({ editing: false, id: null });
  const [starterLang, setStarterLang] = useState('');
  const [starterForm, setStarterForm] = useState<any>({});
  const [tagFilter, setTagFilter] = useState('');

  const reload = useCallback(async () => {
    try {
      const res = await api.get(`/dsa/admin/problems/${problemId}`);
      if (!res.data?.test_cases) res.data.test_cases = [];
      if (!res.data?.language_content) res.data.language_content = [];
      if (!res.data?.tags) res.data.tags = [];
      setProblem(res.data || {});
      setDetails(res.data || {});
      if (languages.length && !starterLang) setStarterLang(languages[0].id);
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to load problem');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problemId]);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    api.get('/dsa/admin/languages').then((res) => setLanguages(res.data || [])).catch(() => {});
    api.get('/dsa/admin/tags').then((res) => setAllTags(res.data || [])).catch(() => {});
  }, []);

  const patchField = (key: string, value: any) => setDetails((d: any) => ({ ...d, [key]: value }));

  const saveDetails = async () => {
    setSaving(true);
    try {
      await api.patch(`/dsa/admin/problems/${problemId}`, {
        title: details.title,
        short_description: details.short_description || null,
        problem_statement: details.problem_statement,
        input_format: details.input_format || null,
        output_format: details.output_format || null,
        constraints: details.constraints || null,
        explanation: details.explanation || null,
        difficulty: details.difficulty || 'easy',
        points: Number(details.points || 10),
        is_active: details.is_active !== false,
        is_published: details.is_published === true,
      });
      reload();
      iosAlert('Problem saved.');
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to save problem');
    } finally {
      setSaving(false);
    }
  };

  const submitExample = async () => {
    const payload = {
      input: exampleForm.input || null,
      expected_output: exampleForm.expected_output,
      explanation: exampleForm.explanation || null,
      sort_order: Number(exampleForm.sort_order || 1000),
    };
    setSaving(true);
    try {
      if (exampleForm.editing) {
        await api.patch(`/dsa/admin/problems/${problemId}/examples/${exampleForm.id}`, payload);
      } else {
        await api.post(`/dsa/admin/problems/${problemId}/examples`, payload);
      }
      setExampleForm({ editing: false, id: null });
      await reload();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to save example');
    } finally {
      setSaving(false);
    }
  };

  const deleteExample = async (exampleId: string) => {
    if (!(await iosConfirm('Delete this example?'))) return;
    try {
      await api.delete(`/dsa/admin/problems/${problemId}/examples/${exampleId}`);
      await reload();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to delete example');
    }
  };

  const submitTestCase = async () => {
    const payload = {
      input: testForm.input || '',
      expected_output: testForm.expected_output,
      is_hidden: testForm.is_hidden === true,
      weight: Number(testForm.weight || 1),
      is_active: testForm.is_active !== false,
      sort_order: Number(testForm.sort_order || 1000),
    };
    setSaving(true);
    try {
      if (testForm.editing) {
        await api.patch(`/dsa/admin/problems/${problemId}/test-cases/${testForm.id}`, payload);
      } else {
        await api.post(`/dsa/admin/problems/${problemId}/test-cases`, payload);
      }
      setTestForm({ editing: false, id: null });
      await reload();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to save test case');
    } finally {
      setSaving(false);
    }
  };

  const deleteTestCase = async (testCaseId: string) => {
    if (!(await iosConfirm('Delete this test case?'))) return;
    try {
      await api.delete(`/dsa/admin/problems/${problemId}/test-cases/${testCaseId}`);
      await reload();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to delete test case');
    }
  };

  const submitHint = async () => {
    const payload = {
      title: hintForm.title,
      content: hintForm.content,
      penalty_points: Number(hintForm.penalty_points || 0),
      is_active: hintForm.is_active !== false,
      sort_order: Number(hintForm.sort_order || 1000),
    };
    setSaving(true);
    try {
      if (hintForm.editing) {
        await api.patch(`/dsa/admin/problems/${problemId}/hints/${hintForm.id}`, payload);
      } else {
        await api.post(`/dsa/admin/problems/${problemId}/hints`, payload);
      }
      setHintForm({ editing: false, id: null });
      await reload();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to save hint');
    } finally {
      setSaving(false);
    }
  };

  const deleteHint = async (hintId: string) => {
    if (!(await iosConfirm('Delete this hint?'))) return;
    try {
      await api.delete(`/dsa/admin/problems/${problemId}/hints/${hintId}`);
      await reload();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to delete hint');
    }
  };

  const saveStarter = async () => {
    setSaving(true);
    try {
      await api.post(`/dsa/admin/problems/${problemId}/languages`, {
        language_id: starterLang,
        starter_code: starterForm.starter_code || null,
        solution_code: starterForm.solution_code || null,
        language_hint: starterForm.language_hint || null,
        editor_template: starterForm.editor_template || null,
        points: starterForm.points === '' || starterForm.points === undefined || starterForm.points === null
          ? null
          : Number(starterForm.points),
      });
      await reload();
      iosAlert('Starter code saved.');
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to save starter code');
    } finally {
      setSaving(false);
    }
  };

  const selectStarterLang = (langId: string) => {
    setStarterLang(langId);
    const row = (problem?.language_content || []).find((lc: any) => lc.language_id === langId);
    setStarterForm(row || {});
  };

  const toggleTag = async (tagId: string, add: boolean) => {
    try {
      if (add) {
        await api.post(`/dsa/admin/problems/${problemId}/tags/${tagId}`);
      } else {
        await api.delete(`/dsa/admin/problems/${problemId}/tags/${tagId}`);
      }
      await reload();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to update tag');
    }
  };

  const tagIds = new Set((problem?.tags || []).map((t: any) => t.id));

  const tabLabel: Record<EditorTab, string> = {
    details: 'Details',
    examples: 'Examples',
    tests: 'Test Cases',
    starter: 'Starter Code',
    hints: 'Hints',
    tags: 'Tags',
  };
  const tabIcons: Record<EditorTab, React.ReactNode> = {
    details: <FileCode2 size={14} />,
    examples: <FlaskConical size={14} />,
    tests: <TestTube2 size={14} />,
    starter: <Code2 size={14} />,
    hints: <Lightbulb size={14} />,
    tags: <TagIcon size={14} />,
  };

  const field = (label: string, key: string, hint?: string, textarea = false) => (
    <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
      <span>
        {label}
        {hint && <span style={{ fontWeight: 400, fontSize: '0.72rem', color: 'var(--text-muted)' }}> — {hint}</span>}
      </span>
      {textarea ? (
        <textarea className="input-field" rows={4} value={details[key] ?? ''} onChange={(e) => patchField(key, e.target.value)} />
      ) : (
        <input className="input-field" value={details[key] ?? ''} onChange={(e) => patchField(key, e.target.value)} />
      )}
    </label>
  );

  const sectionTitle = (icon: React.ReactNode, text: string, sub?: string) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <span style={{ width: 30, height: 30, borderRadius: 9, background: 'rgba(38,166,154,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {icon}
      </span>
      <div>
        <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>{text}</div>
        {sub && <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{sub}</div>}
      </div>
    </div>
  );

  const ItemCard = ({ content, actions, icon, title, meta }: {
    content: React.ReactNode;
    actions?: React.ReactNode;
    icon?: React.ReactNode;
    title?: React.ReactNode;
    meta?: React.ReactNode;
  }) => (
    <div style={{ border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', background: 'rgba(38,166,154,0.04)' }}>
        {icon}
        <strong style={{ fontSize: '0.85rem', color: 'var(--text-primary)', flex: '1 1 auto', minWidth: 0 }}>
          {title}
          {meta}
        </strong>
        {actions && <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>{actions}</div>}
      </div>
      <div style={{ padding: '10px 14px', borderTop: '1px solid var(--border-color)', background: 'var(--bg-primary)' }}>
        {content}
      </div>
    </div>
  );

  const formPanel = (titleText: string, onCancel?: () => void, children?: React.ReactNode, footer?: React.ReactNode) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>{titleText}</div>
        {onCancel && <button className="btn-minimal" onClick={onCancel}><X size={15} /></button>}
      </div>
      {children}
      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>{footer}</div>
    </div>
  );

  const counts: Record<EditorTab, number | undefined> = {
    details: undefined,
    examples: problem?.dsa_problem_examples?.length,
    tests: problem?.test_cases?.length,
    starter: undefined,
    hints: problem?.dsa_problem_hints?.length,
    tags: problem?.tags?.length,
  };

  if (loading) {
    return showSkeleton ? (
      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <Skeleton height={40} width={260} />
        <Skeleton height={300} borderRadius={12} />
        <Skeleton height={300} borderRadius={12} />
      </div>
    ) : null;
  }

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <header style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <button className="btn-secondary" onClick={() => navigate(-1)} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px' }}>
            <ArrowLeft size={16} /> Back
          </button>
          <span style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(38,166,154,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Settings2 size={18} color="var(--brand-primary)" />
          </span>
          <div style={{ flex: '1 1 auto', minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {problem?.title || 'Problem'}
            </div>
            <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', textTransform: 'capitalize' }}>
              {problem?.difficulty || 'easy'} · {problem?.points || 0} pts · slug: {problem?.slug || '—'}
            </div>
          </div>
          <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '4px 10px', borderRadius: '999px', background: problem?.is_published ? 'rgba(99,102,241,0.12)' : 'rgba(100,116,139,0.15)', color: problem?.is_published ? '#6366f1' : 'var(--text-secondary)', flexShrink: 0 }}>
            {problem?.is_published ? 'PUBLISHED' : 'DRAFT'}
          </span>
        </div>

        {/* Tab rail */}
        <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', background: 'rgba(38,166,154,0.03)', border: '1px solid var(--border-color)', borderRadius: 12, padding: '10px' }}>
          {(Object.keys(tabLabel) as EditorTab[]).map((t) => {
            const active = tab === t;
            return (
              <button
                key={t}
                onClick={() => setTab(t)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '7px', padding: '8px 14px', borderRadius: '10px',
                  cursor: 'pointer', whiteSpace: 'nowrap', fontSize: '0.8rem', fontWeight: 700,
                  border: `1px solid ${active ? 'var(--brand-primary)' : 'var(--border-color)'}`,
                  background: active ? 'var(--brand-primary)' : 'var(--bg-primary)',
                  color: active ? '#fff' : 'var(--text-secondary)',
                  boxShadow: active ? '0 4px 14px rgba(38,166,154,0.25)' : 'none',
                }}
              >
                {tabIcons[t]} {tabLabel[t]}
                {typeof counts[t] === 'number' && (
                  <span style={{ fontSize: '0.68rem', padding: '2px 7px', borderRadius: '999px', background: active ? 'rgba(255,255,255,0.25)' : 'rgba(38,166,154,0.12)', color: active ? '#fff' : 'var(--brand-primary)' }}>
                    {counts[t]}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Body */}
      <div className="card" style={{ padding: '0', display: 'flex', flexDirection: 'column', gap: '18px', padding: '24px' }}>
        {tab === 'details' && (
          <>
            {sectionTitle(<FileCode2 size={15} color="var(--brand-primary)" />, 'Problem details', 'Core fields shown to students')}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {field('Title', 'title')}
              {field('Short description', 'short_description', 'shown in lists')}
              {field('Problem statement', 'problem_statement', 'main description', true)}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Difficulty
                  <select className="input-field" value={details.difficulty || 'easy'} onChange={(e) => patchField('difficulty', e.target.value)}>
                    {Object.keys(difficultyColors).map(d => <option key={d} value={d}>{d.toUpperCase()}</option>)}
                  </select>
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Points
                  <input className="input-field" type="number" value={details.points ?? 10} onChange={(e) => patchField('points', e.target.value)} />
                </label>
              </div>
              {sectionTitle(<TestTube2 size={15} color="var(--brand-primary)" />, 'Formatting', 'Input / output / constraints / explanation')}
              {field('Input format', 'input_format', 'optional', true)}
              {field('Output format', 'output_format', 'optional', true)}
              {field('Constraints', 'constraints', 'optional', true)}
              {field('Explanation', 'explanation', 'optional', true)}
              <div style={{ display: 'flex', gap: '24px' }}>
                {(['is_active', 'is_published'] as const).map((k) => {
                  const on = details[k] === true;
                  return (
                    <label key={k} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer' }}>
                      <span style={{ width: 34, height: 20, borderRadius: 999, background: on ? 'var(--brand-primary)' : 'rgba(100,116,139,0.25)', position: 'relative', transition: 'background 0.15s', display: 'inline-block' }}>
                        <span style={{ position: 'absolute', top: 2, left: on ? 16 : 2, width: 16, height: 16, borderRadius: '50%', background: '#fff', transition: 'left 0.15s' }} />
                      </span>
                      <input type="checkbox" checked={on} onChange={(e) => patchField(k, e.target.checked)} style={{ display: 'none' }} />
                      {k === 'is_active' ? 'Active' : 'Published'}
                    </label>
                  );
                })}
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                <button className="btn-primary" onClick={saveDetails} disabled={saving} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 22px' }}>
                  <Save size={16} /> {saving ? 'Saving...' : 'Save Details'}
                </button>
              </div>
            </div>
          </>
        )}

        {tab === 'examples' && (
          <>
            {sectionTitle(<FlaskConical size={15} color="var(--brand-primary)" />, 'Examples', 'Public sample I/O shown on the problem page')}
            {(problem.dsa_problem_examples || []).map((ex: any, idx: number) => (
              <ItemCard
                key={ex.id}
                icon={<FlaskConical size={14} color="var(--brand-primary)" />}
                title={
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    Example {idx + 1}
                    <span style={{ fontSize: '0.7rem', fontWeight: 400, color: 'var(--text-muted)' }}>#{ex.sort_order}</span>
                  </span>
                }
                actions={
                  <>
                    <button className="btn-minimal" title="Edit" onClick={() => setExampleForm({ editing: true, id: ex.id, input: ex.input, expected_output: ex.expected_output, explanation: ex.explanation, sort_order: ex.sort_order })}><Pencil size={14} /></button>
                    <button className="btn-minimal" title="Delete" style={{ color: 'var(--error)' }} onClick={() => deleteExample(ex.id)}><Trash2 size={14} /></button>
                  </>
                }
                content={
                  <>
                    {ex.explanation && <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '8px' }}>{ex.explanation}</div>}
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 2 }}>INPUT</div>
                    <div style={{ fontSize: '0.8rem', fontFamily: 'monospace', background: 'rgba(0,0,0,0.04)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '8px 10px', marginBottom: '8px', color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>{ex.input || '—'}</div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 2 }}>EXPECTED OUTPUT</div>
                    <div style={{ fontSize: '0.8rem', fontFamily: 'monospace', background: 'rgba(38,166,154,0.05)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '8px 10px', color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>{ex.expected_output}</div>
                  </>
                }
              />
            ))}
            {(problem.dsa_problem_examples || []).length === 0 && (
              <div style={{ padding: '28px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', border: '1px dashed var(--border-color)', borderRadius: 12 }}>
                No examples yet.
              </div>
            )}
            <div style={{ border: '1px dashed var(--border-color)', borderRadius: 12, padding: '16px' }}>
              {formPanel(
                exampleForm.editing ? 'Edit example' : 'Add example',
                exampleForm.editing ? () => setExampleForm({ editing: false, id: null }) : undefined,
                <>
                  <input className="input-field" placeholder="Input" value={exampleForm.input ?? ''} onChange={(e) => setExampleForm((f: any) => ({ ...f, input: e.target.value }))} />
                  <input className="input-field" placeholder="Expected output *" value={exampleForm.expected_output ?? ''} onChange={(e) => setExampleForm((f: any) => ({ ...f, expected_output: e.target.value }))} />
                  <textarea className="input-field" placeholder="Explanation (optional)" rows={2} value={exampleForm.explanation ?? ''} onChange={(e) => setExampleForm((f: any) => ({ ...f, explanation: e.target.value }))} />
                </>,
                <>
                  <button className="btn-secondary" onClick={() => setExampleForm({ editing: false, id: null })} disabled={saving}>Reset</button>
                  <button className="btn-primary" onClick={submitExample} disabled={saving || !exampleForm.expected_output} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Save size={14} /> {exampleForm.editing ? 'Update' : 'Add'}
                  </button>
                </>,
              )}
            </div>
          </>
        )}

        {tab === 'tests' && (
          <>
            {sectionTitle(<TestTube2 size={15} color="var(--brand-primary)" />, 'Test cases', 'Used to grade submissions. Hidden tests are never shown to students')}
            {(problem.test_cases || []).map((tc: any, idx: number) => (
              <ItemCard
                key={tc.id}
                icon={<TestTube2 size={14} color={tc.is_hidden ? '#f59e0b' : 'var(--brand-primary)'} />}
                title={
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    Test {idx + 1}
                    <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: tc.is_hidden ? 'rgba(245,158,11,0.15)' : 'rgba(38,166,154,0.12)', color: tc.is_hidden ? '#f59e0b' : 'var(--brand-primary)' }}>
                      {tc.is_hidden ? 'HIDDEN' : 'PUBLIC'}
                    </span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 400, color: 'var(--text-muted)' }}>×{tc.weight} {tc.is_active === false ? '· inactive' : ''}</span>
                  </span>
                }
                actions={
                  <>
                    <button className="btn-minimal" title="Edit" onClick={() => setTestForm({ editing: true, id: tc.id, input: tc.input, expected_output: tc.expected_output, is_hidden: tc.is_hidden, weight: tc.weight, is_active: tc.is_active !== false })}><Pencil size={14} /></button>
                    <button className="btn-minimal" title="Delete" style={{ color: 'var(--error)' }} onClick={() => deleteTestCase(tc.id)}><Trash2 size={14} /></button>
                  </>
                }
                content={
                  <>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 2 }}>INPUT</div>
                    <div style={{ fontSize: '0.8rem', fontFamily: 'monospace', background: 'rgba(0,0,0,0.04)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '8px 10px', marginBottom: '8px', color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>{tc.input || '—'}</div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 2 }}>EXPECTED OUTPUT</div>
                    <div style={{ fontSize: '0.8rem', fontFamily: 'monospace', background: 'rgba(38,166,154,0.05)', border: '1px solid var(--border-color)', borderRadius: 8, padding: '8px 10px', color: 'var(--text-primary)', whiteSpace: 'pre-wrap' }}>{tc.expected_output}</div>
                  </>
                }
              />
            ))}
            {(problem.test_cases || []).length === 0 && (
              <div style={{ padding: '28px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', border: '1px dashed var(--border-color)', borderRadius: 12 }}>
                No test cases yet — add at least one to grade submissions.
              </div>
            )}
            <div style={{ border: '1px dashed var(--border-color)', borderRadius: 12, padding: '16px' }}>
              {formPanel(
                testForm.editing ? 'Edit test case' : 'Add test case',
                testForm.editing ? () => setTestForm({ editing: false, id: null }) : undefined,
                <>
                  <input className="input-field" placeholder="Input" value={testForm.input ?? ''} onChange={(e) => setTestForm((f: any) => ({ ...f, input: e.target.value }))} />
                  <input className="input-field" placeholder="Expected output *" value={testForm.expected_output ?? ''} onChange={(e) => setTestForm((f: any) => ({ ...f, expected_output: e.target.value }))} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    {(['is_hidden', 'is_active'] as const).map((k) => {
                      const on = k === 'is_hidden' ? testForm.is_hidden !== false : testForm.is_active !== false;
                      return (
                        <label key={k} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer' }}>
                          <span style={{ width: 34, height: 20, borderRadius: 999, background: on ? 'var(--brand-primary)' : 'rgba(100,116,139,0.25)', position: 'relative', display: 'inline-block' }}>
                            <span style={{ position: 'absolute', top: 2, left: on ? 16 : 2, width: 16, height: 16, borderRadius: '50%', background: '#fff' }} />
                          </span>
                          <input type="checkbox" checked={on} onChange={(e) => setTestForm((f: any) => ({ ...f, [k]: e.target.checked }))} style={{ display: 'none' }} />
                          {k === 'is_hidden' ? 'Hidden' : 'Active'}
                        </label>
                      );
                    })}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      Weight
                      <input className="input-field" type="number" value={testForm.weight ?? 1} onChange={(e) => setTestForm((f: any) => ({ ...f, weight: e.target.value }))} />
                    </label>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      Sort order
                      <input className="input-field" type="number" value={testForm.sort_order ?? 1000} onChange={(e) => setTestForm((f: any) => ({ ...f, sort_order: e.target.value }))} />
                    </label>
                  </div>
                </>,
                <>
                  <button className="btn-secondary" onClick={() => setTestForm({ editing: false, id: null })} disabled={saving}>Reset</button>
                  <button className="btn-primary" onClick={submitTestCase} disabled={saving || !testForm.expected_output} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Save size={14} /> {testForm.editing ? 'Update' : 'Add'}
                  </button>
                </>,
              )}
            </div>
          </>
        )}

        {tab === 'starter' && (
          <>
            {sectionTitle(<Code2 size={15} color="var(--brand-primary)" />, 'Starter code', 'Per-language templates. Solution is never exposed to students')}
            {languages.length === 0 ? (
              <div style={{ padding: '28px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', border: '1px dashed var(--border-color)', borderRadius: 12 }}>
                No languages available — add one in the Languages tab first.
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {languages.map((l) => {
                    const active = starterLang === l.id;
                    const hasRow = (problem?.language_content || []).some((lc: any) => lc.language_id === l.id);
                    return (
                      <button
                        key={l.id}
                        onClick={() => selectStarterLang(l.id)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: '7px', padding: '8px 14px', borderRadius: '10px',
                          cursor: 'pointer', fontSize: '0.82rem', fontWeight: 700,
                          border: `1px solid ${active ? 'var(--brand-primary)' : 'var(--border-color)'}`,
                          background: active ? 'var(--brand-primary)' : 'var(--bg-primary)',
                          color: active ? '#fff' : 'var(--text-secondary)',
                        }}
                      >
                        {l.name}
                        {hasRow && <Check size={13} color={active ? '#fff' : 'var(--brand-primary)'} />}
                      </button>
                    );
                  })}
                </div>
                {starterLang && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {[
                      { key: 'starter_code', label: 'Starter code', rows: 9, hint: 'loaded into the editor' },
                      { key: 'solution_code', label: 'Solution code', rows: 9, hint: 'never shown to students' },
                      { key: 'editor_template', label: 'Editor template', rows: 5, hint: 'optional' },
                    ].map((f) => (
                      <label key={f.key} style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        <span>{f.label} <span style={{ fontWeight: 400, fontSize: '0.72rem', color: 'var(--text-muted)' }}>— {f.hint}</span></span>
                        <textarea className="input-field" rows={f.rows} style={{ fontFamily: 'monospace', fontSize: '0.8rem', lineHeight: 1.45 }} value={starterForm[f.key] ?? ''} onChange={(e) => setStarterForm((s: any) => ({ ...s, [f.key]: e.target.value }))} />
                      </label>
                    ))}
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      Language hint
                      <textarea className="input-field" rows={2} value={starterForm.language_hint ?? ''} onChange={(e) => setStarterForm((s: any) => ({ ...s, language_hint: e.target.value }))} />
                    </label>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      Language points
                      <input
                        className="input-field"
                        type="number"
                        min={0}
                        placeholder={`Leave empty to use problem default (${problem?.points ?? 10} pts)`}
                        value={starterForm.points ?? ''}
                        onChange={(e) => setStarterForm((s: any) => ({ ...s, points: e.target.value }))}
                      />
                    </label>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid var(--border-color)', paddingTop: '16px' }}>
                      <button className="btn-primary" onClick={saveStarter} disabled={saving} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 22px' }}>
                        <Save size={16} /> {saving ? 'Saving...' : 'Save Starter Code'}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {tab === 'hints' && (
          <>
            {sectionTitle(<Lightbulb size={15} color="var(--brand-primary)" />, 'Hints', 'Ordered hints with optional penalty points')}
            {(problem.dsa_problem_hints || []).map((h: any, idx: number) => (
              <ItemCard
                key={h.id}
                icon={<Lightbulb size={14} color="var(--brand-primary)" />}
                title={
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {h.title || `Hint ${idx + 1}`}
                    <span style={{ fontSize: '0.72rem', fontWeight: 400, color: 'var(--text-muted)' }}>−{h.penalty_points} pts {h.is_active === false ? '· inactive' : ''}</span>
                  </span>
                }
                actions={
                  <>
                    <button className="btn-minimal" title="Edit" onClick={() => setHintForm({ editing: true, id: h.id, title: h.title, content: h.content, penalty_points: h.penalty_points, is_active: h.is_active !== false })}><Pencil size={14} /></button>
                    <button className="btn-minimal" title="Delete" style={{ color: 'var(--error)' }} onClick={() => deleteHint(h.id)}><Trash2 size={14} /></button>
                  </>
                }
                content={<div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>{h.content}</div>}
              />
            ))}
            {(problem.dsa_problem_hints || []).length === 0 && (
              <div style={{ padding: '28px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', border: '1px dashed var(--border-color)', borderRadius: 12 }}>
                No hints yet.
              </div>
            )}
            <div style={{ border: '1px dashed var(--border-color)', borderRadius: 12, padding: '16px' }}>
              {formPanel(
                hintForm.editing ? 'Edit hint' : 'Add hint',
                hintForm.editing ? () => setHintForm({ editing: false, id: null }) : undefined,
                <>
                  <input className="input-field" placeholder="Title *" value={hintForm.title ?? ''} onChange={(e) => setHintForm((f: any) => ({ ...f, title: e.target.value }))} />
                  <textarea className="input-field" placeholder="Content *" rows={3} value={hintForm.content ?? ''} onChange={(e) => setHintForm((f: any) => ({ ...f, content: e.target.value }))} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', alignItems: 'center' }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      Penalty points
                      <input className="input-field" type="number" value={hintForm.penalty_points ?? 0} onChange={(e) => setHintForm((f: any) => ({ ...f, penalty_points: e.target.value }))} />
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer', marginTop: 18 }}>
                      <span style={{ width: 34, height: 20, borderRadius: 999, background: hintForm.is_active !== false ? 'var(--brand-primary)' : 'rgba(100,116,139,0.25)', position: 'relative', display: 'inline-block' }}>
                        <span style={{ position: 'absolute', top: 2, left: hintForm.is_active !== false ? 16 : 2, width: 16, height: 16, borderRadius: '50%', background: '#fff' }} />
                      </span>
                      <input type="checkbox" checked={hintForm.is_active !== false} onChange={(e) => setHintForm((f: any) => ({ ...f, is_active: e.target.checked }))} style={{ display: 'none' }} />
                      Active
                    </label>
                  </div>
                </>,
                <>
                  <button className="btn-secondary" onClick={() => setHintForm({ editing: false, id: null })} disabled={saving}>Reset</button>
                  <button className="btn-primary" onClick={submitHint} disabled={saving || !hintForm.title || !hintForm.content} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Save size={14} /> {hintForm.editing ? 'Update' : 'Add'}
                  </button>
                </>,
              )}
            </div>
          </>
        )}

        {tab === 'tags' && (
          <>
            {sectionTitle(<TagIcon size={15} color="var(--brand-primary)" />, 'Tags', 'Click to toggle — these help students discover problems')}
            <input className="input-field" placeholder="Filter tags..." value={tagFilter} onChange={(e) => setTagFilter(e.target.value)} />
            {allTags.length === 0 ? (
              <div style={{ padding: '28px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', border: '1px dashed var(--border-color)', borderRadius: 12 }}>
                No tags defined yet.
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {allTags
                  .filter((t) => !tagFilter || t.name.toLowerCase().includes(tagFilter.toLowerCase()))
                  .map((t) => {
                    const active = tagIds.has(t.id);
                    return (
                      <button
                        key={t.id}
                        onClick={() => toggleTag(t.id, !active)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer',
                          padding: '8px 14px', borderRadius: '999px', fontSize: '0.82rem', fontWeight: 700,
                          border: `1.5px solid ${active ? 'var(--brand-primary)' : 'var(--border-color)'}`,
                          background: active ? 'var(--brand-primary)' : 'var(--bg-primary)',
                          color: active ? '#fff' : 'var(--text-secondary)',
                          boxShadow: active ? '0 4px 14px rgba(38,166,154,0.25)' : 'none',
                        }}
                      >
                        {active ? <Check size={13} /> : <TagIcon size={13} />} {t.name}
                      </button>
                    );
                  })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
