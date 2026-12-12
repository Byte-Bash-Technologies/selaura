import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Check, ChevronDown, ClipboardCheck, Eye, FileText, Save, Send, Users, X } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../api';

type Question = { id: string; section: string; prompt: string; type: 'choice' | 'text' | 'number'; options?: string[]; required?: boolean; scored?: boolean };
type ClassItem = { id: string; name: string; code?: string; teacherId?: string; teacherName?: string; enrolled: number; published: boolean; version?: number; responses: number };
type Analytics = { summary: { publishedClasses: number; responses: number; responseRate: number; averageScore: number | null }; staff: Array<{ teacherId: string | null; teacherName: string; classCount: number; responseCount: number; averageScore: number | null }>; classes: Array<{ id: string; subjectName: string; teacherName: string; version: number; enrolled: number; responseCount: number; responseRate: number; averageScore: number | null; sections: Array<{ section: string; score: number }> }> };
type IndividualResponses = { form: { id: string; subject_name: string; teacher_name: string; version: number; questions: Question[] }; responses: Array<{ id: string; student_id: string | null; answers: Record<string, string | number>; submitted_at: string; users: { full_name: string; email: string } | null }> };

const errorText = (error: any) => error?.response?.data?.message || 'Could not save changes. Try again.';

export default function InstitutionFeedback() {
  const [view, setView] = useState<'publish' | 'analytics'>('publish');
  const [editMode, setEditMode] = useState<'class' | 'template'>('class');
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [responseDetails, setResponseDetails] = useState<IndividualResponses | null>(null);
  const [loadingResponsesId, setLoadingResponsesId] = useState('');
  const selected = classes.find((item) => item.id === selectedId);

  const load = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      const [overview, stats] = await Promise.all([
        api.get('/feedback/institution'),
        api.get('/feedback/institution/analytics'),
      ]);
      setClasses(overview.data.classes);
      setAnalytics(stats.data);
      setQuestions(overview.data.template);
      setSelectedId((current) => current || overview.data.classes[0]?.id || '');
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!selectedId || editMode !== 'class') return;
    api.get(`/feedback/institution/classes/${selectedId}/editor`)
      .then(({ data }) => setQuestions(data.questions))
      .catch((e) => setError(errorText(e)));
  }, [selectedId, editMode]);

  const updateQuestion = (index: number, patch: Partial<Question>) => setQuestions((items) => items.map((q, i) => i === index ? { ...q, ...patch } : q));
  const save = async () => {
    setSaving(true); setError('');
    try {
      if (editMode === 'template') {
        await api.put('/feedback/institution/template', { questions });
        window.dispatchEvent(new CustomEvent('ios-alert', { detail: { message: 'Master template saved' } }));
      } else {
        await api.post(`/feedback/institution/classes/${selectedId}/publish`, { questions });
        window.dispatchEvent(new CustomEvent('ios-alert', { detail: { message: 'Feedback form published' } }));
      }
      await load();
    } catch (e) { setError(errorText(e)); }
    finally { setSaving(false); }
  };

  const responseRate = useMemo(() => analytics?.summary.responseRate ?? 0, [analytics]);
  const score = (value: number | null | undefined) => value == null ? '—' : `${Math.round(value)}%`;
  const viewResponses = async (formId: string) => {
    setLoadingResponsesId(formId); setError('');
    try {
      const { data } = await api.get(`/feedback/institution/forms/${formId}/responses`);
      setResponseDetails(data);
    } catch (e) { setError(errorText(e)); }
    finally { setLoadingResponsesId(''); }
  };

  return <main className="animate-fade-in" style={{ maxWidth: 1180, margin: '0 auto', padding: '28px 24px 60px', color: 'var(--text-primary)' }}>
    <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'end', gap: 20, flexWrap: 'wrap', marginBottom: 24 }}>
      <div><h1 className="dash-header-title" style={{ margin: 0 }}>Faculty feedback</h1><p className="dash-header-subtitle" style={{ margin: '8px 0 0' }}>Publish class forms and review staff feedback across your institution.</p></div>
      <div style={{ display: 'flex', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 12, padding: 4, gap: 4 }}>
        {([['publish', 'Forms', ClipboardCheck], ['analytics', 'Analytics', BarChart3]] as const).map(([id, label, Icon]) => <button key={id} onClick={() => setView(id)} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', border: 0, borderRadius: 9, background: view === id ? 'var(--brand-primary)' : 'transparent', color: view === id ? '#fff' : 'var(--text-secondary)', fontWeight: 700, cursor: 'pointer' }}><Icon size={16}/>{label}</button>)}
      </div>
    </header>
    {error && <div role="alert" style={{ background: 'var(--error-light, #fff1f0)', border: '1px solid var(--error)', borderRadius: 10, padding: 14, marginBottom: 16, color: 'var(--error)' }}>{error}</div>}
    {busy ? <div className="card" style={{ padding: 32, textAlign: 'center' }}>Loading faculty feedback…</div> : view === 'publish' ? <>
      <div style={{ display: 'flex', gap: 12, padding: 16, borderRadius: 12, background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', marginBottom: 20, lineHeight: 1.5 }}><FileText size={20} color="var(--brand-primary)"/><span>Each class gets its own published snapshot. Editing the master template affects forms that have not yet been published.</span></div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
        {([['class', 'Class form'], ['template', 'Master template']] as const).map(([id, label]) => <button key={id} className={editMode === id ? 'btn-primary' : 'btn-secondary'} onClick={() => setEditMode(id)}>{label}</button>)}
      </div>
      {editMode === 'class' && <div style={{ marginBottom: 20 }}><label htmlFor="feedback-class" style={{ display: 'block', fontWeight: 700, marginBottom: 8 }}>Class</label><div style={{ position: 'relative', maxWidth: 560 }}><select id="feedback-class" value={selectedId} onChange={(e) => setSelectedId(e.target.value)} style={{ width: '100%', appearance: 'none', padding: '13px 42px 13px 14px', border: '1px solid var(--border-color)', borderRadius: 10, color: 'var(--text-primary)', background: 'var(--bg-primary)' }}>{classes.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.teacherName || 'Staff not assigned'} · {item.published ? `v${item.version}` : 'Not published'}</option>)}</select><ChevronDown size={16} style={{ position: 'absolute', right: 14, top: 14, pointerEvents: 'none' }}/></div></div>}
      <section className="card" style={{ padding: 22 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', paddingBottom: 16 }}><div><h2 style={{ margin: 0, fontSize: 20 }}>{editMode === 'template' ? 'Master question template' : selected?.name || 'Select a class'}</h2><p style={{ margin: '5px 0 0', color: 'var(--text-secondary)', fontSize: 13 }}>{editMode === 'template' ? 'Changes here will not alter already published class forms.' : `${selected?.teacherName || 'Staff not assigned'} · ${selected?.responses || 0} responses`}</p></div>{selected?.published && editMode === 'class' && <span style={{ color: 'var(--success)', fontWeight: 700, display: 'inline-flex', gap: 6, alignItems: 'center' }}><Check size={16}/> Published v{selected.version}</span>}</div>
        {questions.map((q, i) => <article key={q.id} style={{ borderTop: '1px solid var(--border-color)', padding: '18px 0', display: 'grid', gridTemplateColumns: '42px minmax(0,1fr)', gap: 12 }}>
          <strong style={{ color: 'var(--brand-primary)', paddingTop: 8 }}>{String(i + 1).padStart(2, '0')}</strong><div style={{ display: 'grid', gap: 9 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(140px, 0.6fr) minmax(260px, 1.4fr)', gap: 10 }}><label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Section<input value={q.section} onChange={(e) => updateQuestion(i, { section: e.target.value })} className="input-field"/></label><label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Question<input value={q.prompt} onChange={(e) => updateQuestion(i, { prompt: e.target.value })} className="input-field"/></label></div>
            {q.type === 'choice' && <label style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Choices, in order<input value={(q.options || []).join(', ')} onChange={(e) => updateQuestion(i, { options: e.target.value.split(',').map((x) => x.trimStart()) })} className="input-field"/></label>}
          </div>
        </article>)}
        <button disabled={saving || (editMode === 'class' && (!selectedId || !selected?.teacherId))} onClick={save} className="btn-primary" style={{ minHeight: 46, display: 'inline-flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
          {editMode === 'class' ? <Send size={16}/> : <Save size={16}/>} {saving ? 'Saving…' : editMode === 'class' ? (selected?.published ? 'Publish new version' : 'Publish to this class') : 'Save master template'}
        </button>
        {editMode === 'class' && selected && !selected.teacherId && <p style={{ color: 'var(--error)', fontSize: 13 }}>Assign a staff member to this class before publishing.</p>}
      </section>
    </> : <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 12, marginBottom: 22 }}>
        {[
          ['Published classes', analytics?.summary.publishedClasses ?? 0, ClipboardCheck],
          ['Responses', analytics?.summary.responses ?? 0, Users],
          ['Response rate', `${responseRate}%`, BarChart3],
          ['Average score', score(analytics?.summary.averageScore), Check],
        ].map(([label, value, Icon]: any) => <div key={label} className="card" style={{ padding: 18 }}><Icon size={20} color="var(--brand-primary)"/><div style={{ fontSize: 26, fontWeight: 800, marginTop: 12 }}>{value}</div><div style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{label}</div></div>)}
      </div>
      <section style={{ marginBottom: 24 }}><h2 style={{ fontSize: 20 }}>Staff overview</h2><div className="card" style={{ padding: 18, height: 330 }}><ResponsiveContainer width="100%" height="100%"><BarChart data={analytics?.staff || []} margin={{ top: 10, right: 20, left: 0, bottom: 45 }}><CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)"/><XAxis dataKey="teacherName" angle={-20} textAnchor="end" interval={0} tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}/><YAxis domain={[0, 100]} tick={{ fill: 'var(--text-secondary)', fontSize: 12 }} unit="%"/><Tooltip formatter={(value: any) => [`${Math.round(Number(value))}%`, 'Average score']}/><Bar dataKey="averageScore" name="Average score" fill="var(--brand-primary)" radius={[6, 6, 0, 0]}/></BarChart></ResponsiveContainer>{!analytics?.staff.length && <p style={{ color: 'var(--text-secondary)' }}>Publish a class form to start collecting responses.</p>}</div></section>
      <section><h2 style={{ fontSize: 20 }}>Class analysis</h2><div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(330px,1fr))', gap: 14 }}>{analytics?.classes.map((item) => <article className="card" key={item.id} style={{ padding: 18 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><div><h3 style={{ margin: 0 }}>{item.subjectName}</h3><p style={{ margin: '5px 0', color: 'var(--text-secondary)', fontSize: 13 }}>{item.teacherName} · version {item.version}</p></div><strong style={{ color: 'var(--brand-primary)', fontSize: 20 }}>{score(item.averageScore)}</strong></div><div style={{ display: 'grid', gridTemplateColumns: 'minmax(130px, 0.8fr) minmax(150px, 1.2fr)', gap: 12, alignItems: 'center', marginTop: 12 }}><div style={{ height: 180 }}><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={[{ name: 'Responses', value: item.responseCount }, { name: 'No response', value: Math.max(0, item.enrolled - item.responseCount) }]} dataKey="value" nameKey="name" innerRadius={48} outerRadius={72} paddingAngle={3}><Cell fill="var(--brand-primary)"/><Cell fill="var(--bg-secondary)"/></Pie><Tooltip/></PieChart></ResponsiveContainer></div><div><strong>{item.responseRate}%</strong><div style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{item.responseCount} of {item.enrolled} students responded</div>{item.sections.map((section) => <div key={section.section} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, borderTop: '1px solid var(--border-color)', padding: '8px 0', marginTop: 6, fontSize: 12 }}><span>{section.section}</span><strong>{Math.round(section.score)}%</strong></div>)}</div></div><button className="btn-secondary" disabled={!item.responseCount || loadingResponsesId === item.id} onClick={() => viewResponses(item.id)} style={{ width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8 }}><Eye size={16}/>{loadingResponsesId === item.id ? 'Loading responses…' : 'View individual responses'}</button></article>)}</div></section>
    </>}
    {responseDetails && <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }} onClick={() => setResponseDetails(null)}><div role="dialog" aria-modal="true" aria-labelledby="individual-responses-title" className="card" style={{ width: '100%', maxWidth: 900, maxHeight: '90vh', overflowY: 'auto', padding: 24 }} onClick={(e) => e.stopPropagation()}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 16, marginBottom: 20 }}><div><h2 id="individual-responses-title" style={{ margin: 0 }}>{responseDetails.form.subject_name}</h2><p style={{ margin: '6px 0 0', color: 'var(--text-secondary)' }}>{responseDetails.form.teacher_name} · version {responseDetails.form.version} · {responseDetails.responses.length} responses</p></div><button className="btn-minimal" aria-label="Close individual responses" onClick={() => setResponseDetails(null)}><X size={20}/></button></div>{responseDetails.responses.map((response) => <details key={response.id} style={{ borderTop: '1px solid var(--border-color)', padding: '14px 0' }}><summary style={{ cursor: 'pointer', fontWeight: 700 }}>{response.users?.full_name || 'Deleted student'} <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>· {response.users?.email || 'Email unavailable'} · {new Date(response.submitted_at).toLocaleString()}</span></summary><div style={{ overflowX: 'auto', marginTop: 12 }}><table style={{ width: '100%', borderCollapse: 'collapse' }}><thead><tr><th style={th}>Question</th><th style={th}>Response</th></tr></thead><tbody>{responseDetails.form.questions.map((question) => <tr key={question.id}><td style={td}>{question.prompt}</td><td style={td}>{String(response.answers[question.id] ?? 'Not answered')}</td></tr>)}</tbody></table></div></details>)}</div></div>}
  </main>;
}

const th: React.CSSProperties = { textAlign: 'left', padding: '13px 16px', color: 'var(--text-secondary)', fontSize: 12, borderBottom: '1px solid var(--border-color)' };
const td: React.CSSProperties = { padding: '14px 16px', borderBottom: '1px solid var(--border-color)', fontSize: 14 };
