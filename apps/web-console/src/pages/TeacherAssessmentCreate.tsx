import { iosAlert } from '../utils/iosAlerts';
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Sparkles, Loader2, CheckCircle, Edit, Trash2, Info, ChevronLeft, BookOpen, TrendingDown, Activity, TrendingUp, Award, ChevronDown, ArrowLeft } from 'lucide-react';
import api from '../api';
import { SchedulePublishCard } from '../components/ui/scheduling';

type Difficulty = 'easy' | 'medium' | 'hard' | 'mixed';
type QuestionStatus = 'draft' | 'approved' | 'rejected';

interface Question {
    id: string;
    question: string;
    options: string[];
    answer: string;
    explanation: string;
    difficulty: string;
    type: string;
    status: QuestionStatus;
    teacher_edited: boolean;
}

interface Subject {
    subject_id: string;
    subjects: { id: string; name: string; code: string; class_name?: string };
    approvedSyllabus?: any;
}

interface SyllabusTopic {
    id: string;
    name: string;
    unit_id: string;
    sort_order: number;
    approved: boolean;
    confidence?: number;
}

interface SyllabusUnit {
    id: string;
    name: string;
    sort_order: number;
    syllabus_version_id: string;
    topics: SyllabusTopic[];
}

interface SyllabusData {
    id: string;
    version_number: number;
    status: string;
    subject_name?: string;
    units: SyllabusUnit[];
}




/* ── Reusable styled custom dropdown ─────────────────────────────────── */
function Dropdown({
  value, onChange, options, placeholder, icon: Icon, disabled
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  icon?: React.ElementType;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const selected = options.find(o => o.value === value);

  React.useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        type="button"
        
        onClick={() => !disabled && setOpen(o => !o)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: '10px',
          padding: '12px 14px', borderRadius: '12px',
          border: `1.5px solid ${open ? 'var(--brand-primary)' : 'var(--border-color)'}`,
          background: disabled ? 'var(--bg-secondary)' : 'var(--bg-tertiary)',
          color: selected ? 'var(--text-primary)' : 'var(--text-muted)',
          fontSize: '0.9rem', fontWeight: selected ? 600 : 400,
          cursor: disabled ? 'not-allowed' : 'pointer', transition: 'border-color 0.15s ease',
          textAlign: 'left', opacity: disabled ? 0.6 : 1
        }}
      >
        {Icon && <Icon size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />}
        <span style={{ flex: 1 }}>{selected?.label ?? placeholder ?? 'Select...'}</span>
        <ChevronDown size={16} style={{ color: 'var(--text-muted)', transform: open ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease', flexShrink: 0 }} />
      </button>

      {open && !disabled && (
        <div className="animate-dropdown" style={{
          position: 'absolute', top: 'calc(100% + 6px)', left: 0, right: 0, zIndex: 100,
          background: 'var(--bg-secondary)', border: '1.5px solid var(--border-color)',
          borderRadius: '12px', boxShadow: 'var(--shadow-lg)', overflow: 'hidden',
          maxHeight: '250px', overflowY: 'auto'
        }}>
          {options.length === 0 ? (
            <div style={{ padding: '11px 16px', fontSize: '0.88rem', color: 'var(--text-muted)' }}>No options available</div>
          ) : options.map(opt => (
            <button
              key={opt.value} type="button"
              onClick={() => { onChange(opt.value); setOpen(false); }}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                gap: '10px', padding: '11px 16px', background: value === opt.value ? 'var(--brand-primary)' : 'transparent',
                color: value === opt.value ? 'white' : 'var(--text-primary)', border: 'none',
                cursor: 'pointer', fontSize: '0.88rem', fontWeight: value === opt.value ? 700 : 500,
                textAlign: 'left', transition: 'background 0.12s',
              }}
              onMouseEnter={e => { if (value !== opt.value) (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-tertiary)'; }}
              onMouseLeave={e => { if (value !== opt.value) (e.currentTarget as HTMLButtonElement).style.background = 'transparent'; }}
            >
              {opt.label}
              {value === opt.value && <CheckCircle size={14} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Field label ──────────────────────────────────────────────────────── */
function FieldLabel({ icon: Icon, children, required }: { icon?: React.ElementType; children: React.ReactNode; required?: boolean }) {
  return (
    <label style={{
      display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', fontWeight: 700,
      color: 'var(--text-secondary)', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em',
    }}>
      {Icon && <Icon size={13} style={{ color: 'var(--brand-primary)' }} />}
      {children}
      {required && <span style={{ color: 'var(--error)', marginLeft: '1px' }}>*</span>}
    </label>
  );
}

export default function TeacherAssessmentCreate() {
    const navigate = useNavigate();
    const { id, classId } = useParams<{ id?: string; classId?: string }>();
    const [step, setStep] = useState(1);

    const [subjects, setSubjects] = useState<Subject[]>([]);
    const [syllabus, setSyllabus] = useState<SyllabusData | null>(null);
    const [syllabusLoading, setSyllabusLoading] = useState(false);
    const diffRef = React.useRef<HTMLDivElement>(null);
    const [diffSlider, setDiffSlider] = useState({ left: 0, width: 0, opacity: 0 });

    React.useEffect(() => {
        const timer = setTimeout(() => {
            if (diffRef.current) {
                const activeBtn = diffRef.current.querySelector(`button[data-active="true"]`) as HTMLButtonElement;
                if (activeBtn) {
                    setDiffSlider({ left: activeBtn.offsetLeft, width: activeBtn.offsetWidth, opacity: 1 });
                }
            }
        }, 50);
        return () => clearTimeout(timer);
    }, [step]);
    

    const [form, setForm] = useState({
        subjectId: '',
        subjectName: '',
        unitId: '',
        unitName: '',
        topicName: '',
        topicId: '',
        assessmentName: '',
        difficulty: 'mixed' as Difficulty,
        count: 10,
        durationMinutes: 30,
    });

    const [assessment, setAssessment] = useState<any>(null);
    const [questions, setQuestions] = useState<Question[]>([]);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editForm, setEditForm] = useState({ question: '', options: ['', '', '', ''], answer: '', explanation: '' });
    const [generating, setGenerating] = useState(false);

    const currentUnit = syllabus?.units?.find(u => u.id === form.unitId) ?? null;
    const availableTopics = currentUnit?.topics ?? [];

    const loadSyllabus = async (subjectId: string) => {
        setSyllabus(null);
        setForm(f => ({ ...f, unitId: '', unitName: '', topicName: '', topicId: '' }));
        if (!subjectId) return;
        setSyllabusLoading(true);
        try {
            const res = await api.get(`/teacher/subjects/${subjectId}/syllabus`);
            setSyllabus(res.data);
            setSyllabus(null);
        } finally {
            setSyllabusLoading(false);
        }
    };

    useEffect(() => {
        api.get('/teacher/subjects').then(res => {
            setSubjects(res.data);
            if (res.data.length > 0 && !id) {
                const s = classId ? res.data.find((sub: any) => sub.subject_id === classId) || res.data[0] : res.data[0];
                setForm(f => ({ ...f, subjectId: s.subject_id, subjectName: s.subjects?.name || '' }));
                loadSyllabus(s.subject_id);
            }
        });
        if (id) {
            api.get(`/assessments/${id}/detail`).then(res => {
                setAssessment(res.data);
                setQuestions(res.data.flashcards || []);
                setStep(2);
            }).catch(() => {
                iosAlert('Failed to load assessment');
                navigate(classId ? `/teacher/general/${classId}/assessments` : '/teacher');
            });
        }
    }, [id]);

    const handleGenerate = async () => {
        if (!form.topicName.trim()) return iosAlert('Please select or enter a topic name');
        setGenerating(true);
        try {
            const res = await api.post('/assessments/create-topic', {
                subjectId: form.subjectId,
                subjectName: form.subjectName,
                unitId: form.unitId,
                unitName: form.unitName,
                topicName: form.topicName,
                assessmentName: form.assessmentName || `${form.topicName} Assessment`,
                difficulty: form.difficulty,
                count: form.count,
                durationMinutes: form.durationMinutes,
            });
            setAssessment(res.data);
            setQuestions(res.data.flashcards || []);
            setStep(2);
        } catch (err: any) {
            iosAlert(err.response?.data?.message || 'Failed to generate assessment');
        } finally {
            setGenerating(false);
        }
    };

    const handleApprove = async (qId: string) => {
        try {
            const res = await api.patch(`/assessments/${assessment.id}/questions/${qId}/approve`);
            setQuestions(res.data.flashcards);
        } catch { iosAlert('Failed to approve'); }
    };

    const handleReject = async (qId: string) => {
        try {
            const res = await api.delete(`/assessments/${assessment.id}/questions/${qId}`);
            setQuestions(res.data.flashcards);
        } catch { iosAlert('Failed to remove'); }
    };

    const startEdit = (q: Question) => {
        setEditingId(q.id);
        setEditForm({ question: q.question, options: q.options || ['', '', '', ''], answer: q.answer, explanation: q.explanation || '' });
    };

    const handleEdit = async (qId: string) => {
        try {
            const res = await api.patch(`/assessments/${assessment.id}/questions/${qId}/edit`, editForm);
            setQuestions(res.data.flashcards);
            setEditingId(null);
        } catch { iosAlert('Failed to edit'); }
    };

    const handleApproveAll = async () => {
        try {
            const res = await api.post(`/assessments/${assessment.id}/approve-all`);
            setQuestions(res.data.flashcards);
        } catch { iosAlert('Failed to approve all'); }
    };

    const approvedCount = questions.filter(q => q.status === 'approved').length;
    const draftCount = questions.filter(q => !q.status || q.status === 'draft').length;
    const rejectedCount = questions.filter(q => q.status === 'rejected').length;

    return (
        <div className="animate-fade-in" style={{ width: '100%' }}>
            <style>{`.btn-active-scale:active { transform: scale(0.97); transition: transform 0.1s ease; }`}</style>
            <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: 600, cursor: 'pointer', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', padding: 0 }}>
              <ArrowLeft size={16} /> Back
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '8px' }}>
                <div style={{ width: '100%', maxWidth: '48px', height: '48px', borderRadius: '14px', background: 'var(--brand-gradient)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', flexShrink: 0 }}>
                    <Sparkles size={24} />
                </div>
                <div>
                    <h1 style={{ fontSize: '1.8rem', fontWeight: 900, letterSpacing: '-0.03em', margin: 0 }}>Assessment Creator</h1>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '2px' }}>Generate, review, and publish AI-powered assessments</p>
                </div>
            </div>

            {step === 1 && (
                <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                    <div>
                        <h2 style={{ fontSize: '1.3rem', fontWeight: 800, marginBottom: '4px' }}>Assessment Setup</h2>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Select a subject and topic from your syllabus, then let AI generate questions.</p>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, ), 1fr))', gap: '20px' }}>
                        <div>
                            <FieldLabel icon={BookOpen} required>Subject</FieldLabel>
                            <Dropdown
                                icon={BookOpen}
                                value={form.subjectId}
                                onChange={val => {
                                    const s = subjects.find(s => s.subject_id === val);
                                    setForm(f => ({ ...f, subjectId: val, subjectName: s?.subjects?.name || '' }));
                                    loadSyllabus(val);
                                }}
                                options={subjects.map(s => ({ value: s.subject_id, label: s.subjects?.name + (s.subjects?.class_name ? ` — ${s.subjects.class_name}` : '') }))}
                                placeholder="Select a subject"
                                disabled={!!classId}
                            />
                        </div>
                        <div>
                            <FieldLabel required={false}>Assessment Name <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(optional)</span></FieldLabel>
                            <input 
                                style={{ width: '100%', padding: '12px 14px', borderRadius: '12px', border: '1.5px solid var(--border-color)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)', fontSize: '0.9rem', outline: 'none', transition: 'border-color 0.15s ease' }} 
                                placeholder="e.g. Deadlocks Quiz — Unit 3" 
                                value={form.assessmentName} 
                                onChange={e => setForm(f => ({ ...f, assessmentName: e.target.value }))}
                                onFocus={e => (e.target.style.borderColor = 'var(--brand-primary)')}
                                onBlur={e => (e.target.style.borderColor = 'var(--border-color)')}
                            />
                        </div>
                        {syllabusLoading ? (
                            <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: '10px', padding: '20px', justifyContent: 'center', color: 'var(--text-muted)' }}>
                                <Loader2 size={18} className="animate-spin" /> Loading syllabus...
                            </div>
                        ) : syllabus && syllabus.units?.length > 0 ? (
                            <>
                                <div>
                                    <FieldLabel required>Unit</FieldLabel>
                                    <Dropdown
                                        value={form.unitId}
                                        onChange={val => {
                                            const u = syllabus.units.find(u => u.id === val);
                                            setForm(f => ({ ...f, unitId: val, unitName: u?.name || '', topicName: '', topicId: '' }));
                                        }}
                                        options={syllabus.units.map(u => ({ value: u.id, label: u.name }))}
                                        placeholder="Select a unit"
                                    />
                                </div>
                                <div>
                                    <FieldLabel required>Topic</FieldLabel>
                                    <Dropdown
                                        value={form.topicId}
                                        onChange={val => {
                                            const t = availableTopics.find(t => t.id === val);
                                            setForm(f => ({ ...f, topicId: val, topicName: t?.name || '' }));
                                        }}
                                        options={availableTopics.map(t => ({ value: t.id, label: t.name }))}
                                        placeholder={form.unitId ? 'Select a topic' : 'Select a unit first'}
                                        disabled={!form.unitId}
                                    />
                                </div>
                            </>
                        ) : (
                            <>
                                <div>
                                    <FieldLabel>Unit</FieldLabel>
                                    <Dropdown
                                        value={form.unitId}
                                        onChange={val => {
                                            const idx = parseInt(val.replace('u', ''));
                                            setForm(f => ({ ...f, unitId: val, unitName: `Unit ${idx}` }));
                                        }}
                                        options={['u1', 'u2', 'u3', 'u4', 'u5'].map((u, i) => ({ value: u, label: `Unit ${i + 1}` }))}
                                        placeholder="Select a unit"
                                    />
                                </div>
                                <div>
                                    <FieldLabel required>Topic Name</FieldLabel>
                                    <input 
                                        style={{ width: '100%', padding: '12px 14px', borderRadius: '12px', border: '1.5px solid var(--border-color)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)', fontSize: '0.9rem', outline: 'none', transition: 'border-color 0.15s ease' }}
                                        placeholder="e.g. Deadlocks and Prevention" 
                                        value={form.topicName} 
                                        onChange={e => setForm(f => ({ ...f, topicName: e.target.value }))}
                                        onFocus={e => (e.target.style.borderColor = 'var(--brand-primary)')}
                                        onBlur={e => (e.target.style.borderColor = 'var(--border-color)')}
                                    />
                                </div>
                            </>
                        )}
                    </div>

                    <div>
                        <FieldLabel>Difficulty Level</FieldLabel>
                        <div ref={diffRef} style={{ display: 'flex', gap: '8px', padding: '5px', background: 'var(--bg-secondary)', borderRadius: '999px', position: 'relative', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.02)' }}>
                            <div style={{
                                position: 'absolute', ...diffSlider, height: 'calc(100% - 12px)', top: '6px',
                                background: 'var(--brand-primary)',
                                borderRadius: '999px', boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
                                transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)', boxSizing: 'border-box'
                            }} />
                            {['easy', 'medium', 'hard', 'mixed'].map(level => {
                                const selected = form.difficulty === level;
                                const Icon = level === 'easy' ? TrendingDown : level === 'medium' ? Activity : level === 'hard' ? TrendingUp : Sparkles;
                                return (
                                    <button
                                        key={level} type="button" data-active={selected}
                                        onClick={(e) => {
                                            setForm(f => ({ ...f, difficulty: level as Difficulty }));
                                            const btn = e.currentTarget;
                                            setDiffSlider({ left: btn.offsetLeft, width: btn.offsetWidth, opacity: 1 });
                                        }}
                                        style={{
                                            flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px', padding: '9px 10px', borderRadius: '10px', border: 'none', background: 'transparent',
                                            color: selected ? '#ffffff' : 'var(--text-secondary)',
                                            fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', transition: 'color 0.15s ease', position: 'relative', zIndex: 1
                                        }}
                                    >
                                        <Icon size={14} />
                                        {level.charAt(0).toUpperCase() + level.slice(1)}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, ), 1fr))', gap: '20px' }}>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>Questions: <strong style={{ color: 'var(--brand-primary)' }}>{form.count}</strong></label>
                            <input type="range" min={5} max={20} value={form.count} onChange={e => setForm(f => ({ ...f, count: +e.target.value }))} style={{ width: '100%', accentColor: 'var(--brand-primary)' }} />
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}><span>5</span><span>20</span></div>
                        </div>
                        <div>
                            <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>Duration: <strong style={{ color: 'var(--brand-primary)' }}>{form.durationMinutes} min</strong></label>
                            <input type="range" min={5} max={120} step={5} value={form.durationMinutes} onChange={e => setForm(f => ({ ...f, durationMinutes: +e.target.value }))} style={{ width: '100%', accentColor: 'var(--brand-primary)' }} />
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}><span>5 min</span><span>2 hrs</span></div>
                        </div>
                    </div>

                    <button className="btn-primary" onClick={handleGenerate} disabled={generating || !form.topicName.trim()} style={{ alignSelf: 'flex-start', padding: '14px 28px', fontSize: '1rem', opacity: generating || !form.topicName.trim() ? 0.6 : 1 }}>
                        {generating ? <><Loader2 size={18} className="animate-spin" /> Generating {form.count} Questions...</> : <><Sparkles size={18} /> Generate AI Questions</>}
                    </button>
                </div>
            )}

            {step === 2 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <div className="card" style={{ padding: '20px 24px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Review Questions — <span style={{ color: 'var(--brand-primary)' }}>{form.topicName}</span></h3>
                                <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Approve, edit, or remove each question before publishing.</p>
                            </div>
                            <div style={{ display: 'flex', gap: '8px' }}>
                                {draftCount > 0 && (
                                    <button className="btn-secondary" onClick={handleApproveAll} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', padding: '8px 16px' }}>
                                        <CheckCircle size={14} /> Approve All
                                    </button>
                                )}
                            </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginTop: '16px' }}>
                            {[
                                { label: 'Total', value: questions.length, color: 'var(--brand-primary)' },
                                { label: 'Approved', value: approvedCount, color: 'var(--success)' },
                                { label: 'Pending', value: draftCount, color: 'var(--warning)' },
                                { label: 'Removed', value: rejectedCount, color: 'var(--error)' },
                            ].map(stat => (
                                <div key={stat.label} className="glass" style={{ textAlign: 'center', padding: '14px 8px', borderRadius: '10px', border: '1px solid var(--border-color)' }}>
                                    <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)' }}>{stat.value}</div>
                                    <div style={{ fontSize: '0.65rem', fontWeight: 700, color: stat.color, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{stat.label}</div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {questions.filter(q => q.status !== 'rejected').map((q, idx) => {
                            const isEditing = editingId === q.id;
                            
                            return (
                                <div key={q.id} className="card" style={{
                                    padding: '20px 24px', transition: 'all 0.2s', border: '1px solid var(--border-color)'
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
                                        <div style={{
                                            width: '100%', maxWidth: '32px', height: '32px', borderRadius: '50%', background: 'var(--bg-tertiary)',
                                            color: 'var(--text-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                            fontWeight: 800, fontSize: '0.8rem', flexShrink: 0,
                                            border: '1px solid var(--border-color)'
                                        }}>
                                            {idx + 1}
                                        </div>

                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            {isEditing ? (
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                                    <div>
                                                        <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>Question</label>
                                                        <textarea style={{ width: '100%', padding: '12px 14px', borderRadius: '12px', border: '1.5px solid var(--border-color)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)', fontSize: '0.9rem', outline: 'none', transition: 'border-color 0.15s ease', resize: 'vertical' }} value={editForm.question} onChange={e => setEditForm(f => ({ ...f, question: e.target.value }))} rows={2} onFocus={e => (e.target.style.borderColor = 'var(--brand-primary)')} onBlur={e => (e.target.style.borderColor = 'var(--border-color)')} />
                                                    </div>
                                                    <div>
                                                        <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>Options (select the correct one)</label>
                                                        {editForm.options.map((opt, i) => (
                                                            <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '6px', alignItems: 'center' }}>
                                                                <input type="radio" name={`correct-${q.id}`} checked={editForm.answer === opt && opt !== ''} onChange={() => setEditForm(f => ({ ...f, answer: opt }))} style={{ accentColor: 'var(--brand-primary)' }} />
                                                                <input style={{ flex: 1, width: '100%', padding: '12px 14px', borderRadius: '12px', border: '1.5px solid var(--border-color)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)', fontSize: '0.9rem', outline: 'none', transition: 'border-color 0.15s ease' }} value={opt} onChange={e => {
                                                                    const newOptions = [...editForm.options];
                                                                    newOptions[i] = e.target.value;
                                                                    setEditForm(f => ({ ...f, options: newOptions, answer: f.answer === opt ? e.target.value : f.answer }));
                                                                }} placeholder={`Option ${i + 1}`} />
                                                            </div>
                                                        ))}
                                                    </div>
                                                    <div>
                                                        <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>Explanation</label>
                                                        <input style={{ width: '100%', padding: '12px 14px', borderRadius: '12px', border: '1.5px solid var(--border-color)', background: 'var(--bg-tertiary)', color: 'var(--text-primary)', fontSize: '0.9rem', outline: 'none', transition: 'border-color 0.15s ease' }} value={editForm.explanation} onChange={e => setEditForm(f => ({ ...f, explanation: e.target.value }))} placeholder="Why is this the answer?" onFocus={e => (e.target.style.borderColor = 'var(--brand-primary)')} onBlur={e => (e.target.style.borderColor = 'var(--border-color)')} />
                                                    </div>
                                                    <div style={{ display: 'flex', gap: '8px' }}>
                                                        <button className="btn-primary" onClick={() => handleEdit(q.id)} style={{ padding: '8px 20px', fontSize: '0.85rem' }}>Save & Approve</button>
                                                        <button className="btn-secondary" onClick={() => setEditingId(null)} style={{ padding: '8px 20px', fontSize: '0.85rem' }}>Cancel</button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', flexWrap: 'wrap' }}>
                                                        <span className="glass" style={{
                                                            padding: '2px 8px', borderRadius: '999px', fontSize: '0.65rem', fontWeight: 700,
                                                            background: 'var(--bg-tertiary)', color: 'var(--text-secondary)',
                                                            border: '1px solid var(--border-color)'
                                                        }}>
                                                            {q.difficulty || 'medium'}
                                                        </span>
                                                        <span className="glass" style={{
                                                            padding: '2px 8px', borderRadius: '999px', fontSize: '0.65rem', fontWeight: 700,
                                                            background: q.status === 'approved' ? 'var(--brand-primary)' : 'var(--bg-tertiary)',
                                                            color: q.status === 'approved' ? '#fff' : 'var(--text-secondary)',
                                                            border: `1px solid ${q.status === 'approved' ? 'var(--brand-primary)' : 'var(--border-color)'}`,
                                                            display: 'flex', alignItems: 'center', gap: '4px'
                                                        }}>
                                                            {q.status === 'approved' ? <CheckCircle size={10} /> : q.teacher_edited ? <Edit size={10} /> : <Info size={10} />}
                                                            {q.status === 'approved' ? 'Approved' : q.teacher_edited ? 'Edited' : 'Draft'}
                                                        </span>
                                                    </div>

                                                    <p style={{ margin: '0 0 10px', fontSize: '0.95rem', fontWeight: 600, lineHeight: 1.5 }}>{q.question}</p>

                                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, ), 1fr))', gap: '8px', marginBottom: '12px' }}>
                                                        {q.options?.map((opt, i) => (
                                                            <div key={i} className="glass" style={{
                                                                padding: '10px 14px', borderRadius: '8px',
                                                                border: `1.5px solid ${opt === q.answer ? 'var(--brand-primary)' : 'var(--border-color)'}`,
                                                                background: opt === q.answer ? 'var(--bg-tertiary)' : 'transparent',
                                                                color: opt === q.answer ? 'var(--brand-primary)' : 'var(--text-primary)',
                                                                fontWeight: opt === q.answer ? 700 : 500, fontSize: '0.85rem'
                                                            }}>
                                                                {opt === q.answer && <CheckCircle size={12} style={{ display: 'inline', marginRight: '6px' }} />}
                                                                {opt}
                                                            </div>
                                                        ))}
                                                    </div>

                                                    {q.explanation && (
                                                        <div className="glass" style={{ padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-tertiary)', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                                                            <span style={{ fontWeight: 800, color: 'var(--brand-primary)', fontSize: '0.75rem', textTransform: 'uppercase' }}>Explanation: </span>
                                                            {q.explanation}
                                                        </div>
                                                    )}
                                                </>
                                            )}
                                        </div>

                                        {!isEditing && (
                                            <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                                                {q.status !== 'approved' && (
                                                    <button className="btn-primary" onClick={() => handleApprove(q.id)} title="Approve" style={{ padding: '6px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}>
                                                        <CheckCircle size={14} /> Approve
                                                    </button>
                                                )}
                                                <button className="btn-secondary" onClick={() => startEdit(q)} title="Edit" style={{ padding: '6px 10px' }}>
                                                    <Edit size={14} />
                                                </button>
                                                <button className="btn-secondary" onClick={() => handleReject(q.id)} title="Remove" style={{ padding: '6px 10px', color: 'var(--error)', borderColor: 'var(--error)' }}>
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {assessment && assessment.id && (
                        <SchedulePublishCard
                            assessmentId={assessment.id}
                            topicName={form.topicName}
                            approvedCount={approvedCount}
                            onPublished={() => setStep(3)}
                        />
                    )}
                </div>
            )}

            {step === 3 && (
                <div className="card" style={{ textAlign: 'center', padding: '48px 32px' }}>
                    <div style={{ width: '100%', maxWidth: '72px', height: '72px', borderRadius: '20px', background: 'var(--brand-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', color: 'white' }}>
                        <Award size={36} />
                    </div>
                    <h2 style={{ fontSize: '1.8rem', fontWeight: 900, marginBottom: '8px' }}>Assessment Published!</h2>
                    <p style={{ color: 'var(--text-secondary)', maxWidth: '480px', margin: '0 auto 28px', fontSize: '0.95rem' }}>
                        Your assessment on <strong>"{form.topicName}"</strong> has been published. Students enrolled in <strong>{form.subjectName}</strong> can now take it.
                    </p>
                    <div className="glass" style={{ display: 'inline-flex', flexDirection: 'column', gap: '10px', padding: '20px 28px', borderRadius: '14px', border: '1px solid var(--border-color)', marginBottom: '28px', minWidth: 'min(280px, 100%)', textAlign: 'left' }}>
                        {[
                            { label: 'Subject', value: form.subjectName },
                            { label: 'Topic', value: form.topicName },
                            { label: 'Questions', value: `${approvedCount} approved` },
                            { label: 'Duration', value: `${form.durationMinutes} minutes` },
                        ].map(item => (
                            <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', gap: '24px' }}>
                                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{item.label}</span>
                                <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>{item.value}</span>
                            </div>
                        ))}
                    </div>
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
                        <button className="btn-secondary" onClick={() => navigate(classId ? `/teacher/general/${classId}/assessments` : '/teacher')} style={{ padding: '12px 24px' }}>
                            Back to Assessments
                        </button>
                        <button className="btn-secondary" onClick={() => { setStep(1); setAssessment(null); setQuestions([]); setForm(f => ({ ...f, topicName: '', assessmentName: '' })); }} style={{ padding: '12px 24px' }}>
                            Create Another
                        </button>
                    </div>
                </div>
            )}

            <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .btn-active-scale { transition: transform 0.15s cubic-bezier(0.16, 1, 0.3, 1); }
        .btn-active-scale:active { transform: scale(0.96); }
        .ios-field {
          transition: transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275), background-color 0.2s ease, border-color 0.2s ease;
        }
        .ios-field:active {
          transform: scale(0.98);
          background-color: var(--bg-secondary) !important;
        }
        .animate-dropdown {
          animation: popScale 0.2s cubic-bezier(0.16, 1, 0.3, 1);
          transform-origin: top;
        }
        @keyframes popScale {
          0% { opacity: 0; transform: scale(0.95) translateY(-5px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
        </div>
    );
}
