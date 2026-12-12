import { iosAlert } from '../utils/iosAlerts';
import { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Bell, ChevronLeft, ChevronDown, BookOpen, FileText, ArrowLeft,
  Calendar, Award, AlignLeft, ClipboardList, Send, Loader2,
  TrendingDown, Activity, TrendingUp, Check
} from 'lucide-react';
import api from '../api';
import DateTimePicker from '../components/ui/DateTimePicker';

interface Subject {
  subject_id: string;
  section?: string;
  subjects: { id: string; name: string; code: string; class_name?: string };
}

const DIFFICULTY_OPTIONS = [
  { value: 'easy',   label: 'Easy',   Icon: TrendingDown, colorVar: 'var(--brand-primary)' },
  { value: 'medium', label: 'Medium', Icon: Activity,        colorVar: 'var(--brand-primary)' },
  { value: 'hard',   label: 'Hard',   Icon: TrendingUp,   colorVar: 'var(--brand-primary)'   },
];

const TYPE_OPTIONS = [
  { value: 'theory',      label: 'Theory' },
  { value: 'case_study',  label: 'Case Study' },
  { value: 'research',    label: 'Research' },
  { value: 'file_upload', label: 'File Upload' },
  { value: 'project',     label: 'Project' },
];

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
  const ref = useRef<HTMLDivElement>(null);
  const selected = options.find(o => o.value === value);

  // close on outside click
  useEffect(() => {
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
        className="ios-field"
        onClick={() => !disabled && setOpen(o => !o)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '12px 14px',
          borderRadius: '12px',
          border: `1.5px solid ${open ? 'var(--brand-primary)' : 'var(--border-color)'}`,
          background: disabled ? 'var(--bg-secondary)' : 'var(--bg-tertiary)',
          color: selected ? 'var(--text-primary)' : 'var(--text-muted)',
          fontSize: '0.9rem',
          fontWeight: selected ? 600 : 400,
          cursor: disabled ? 'not-allowed' : 'pointer',
          transition: 'border-color 0.15s ease',
          textAlign: 'left',
          opacity: disabled ? 0.6 : 1
        }}
      >
        {Icon && <Icon size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />}
        <span style={{ flex: 1 }}>{selected?.label ?? placeholder ?? 'Select...'}</span>
        <ChevronDown
          size={16}
          style={{
            color: 'var(--text-muted)',
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s ease',
            flexShrink: 0,
          }}
        />
      </button>

      {open && (
        <div className="animate-dropdown" style={{
          position: 'absolute',
          top: 'calc(100% + 6px)',
          left: 0,
          right: 0,
          zIndex: 100,
          background: 'var(--bg-secondary)',
          border: '1.5px solid var(--border-color)',
          borderRadius: '12px',
          boxShadow: 'var(--shadow-lg)',
          overflow: 'hidden',
        }}>
          {options.map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => { onChange(opt.value); setOpen(false); }}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '11px 16px',
                background: value === opt.value ? 'var(--brand-primary)' : 'transparent',
                color: value === opt.value ? 'white' : 'var(--text-primary)',
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.88rem',
                fontWeight: value === opt.value ? 700 : 500,
                textAlign: 'left',
                transition: 'background 0.12s',
              }}
              onMouseEnter={e => {
                if (value !== opt.value) (e.currentTarget as HTMLButtonElement).style.background = 'var(--bg-tertiary)';
              }}
              onMouseLeave={e => {
                if (value !== opt.value) (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
              }}
            >
              {opt.label}
              {value === opt.value && <Check size={14} />}
            </button>
          ))}
        </div>
      )}

      <style>{`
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
        .btn-active-scale { transition: transform 0.15s cubic-bezier(0.16, 1, 0.3, 1); }
        .btn-active-scale:active { transform: scale(0.96); }
        @keyframes popScale {
          0% { opacity: 0; transform: scale(0.95) translateY(-5px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
    </div>
  );
}


/* ── Field label ──────────────────────────────────────────────────────── */
function FieldLabel({ icon: Icon, children, required }: { icon?: React.ElementType; children: React.ReactNode; required?: boolean }) {
  return (
    <label style={{
      display: 'flex',
      alignItems: 'center',
      gap: '6px',
      fontSize: '0.8rem',
      fontWeight: 700,
      color: 'var(--text-secondary)',
      marginBottom: '8px',
      textTransform: 'uppercase',
      letterSpacing: '0.04em',
    }}>
      {Icon && <Icon size={13} style={{ color: 'var(--brand-primary)' }} />}
      {children}
      {required && <span style={{ color: 'var(--error)', marginLeft: '1px' }}>*</span>}
    </label>
  );
}

/* ── Main page ─────────────────────────────────────────────────────────── */
export default function TeacherAssignmentCreate() {
  const navigate = useNavigate();
  const { classId, id } = useParams<{ classId: string; id?: string }>();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [form, setForm] = useState({
    subjectId: '',
    section: '',
    title: '',
    description: '',
    instructions: '',
    totalMarks: 100,
    difficulty: 'medium',
    assignmentType: 'theory',
    dueDate: '',
  });
  const [loading, setLoading] = useState(false);
  const diffRef = useRef<HTMLDivElement>(null);
  const [diffSlider, setDiffSlider] = useState({ left: 0, width: 0, opacity: 0 });

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!diffRef.current) return;
      const activeBtn = diffRef.current.querySelector('button[data-active="true"]') as HTMLButtonElement;
      if (activeBtn) {
        setDiffSlider({
          left: activeBtn.offsetLeft,
          width: activeBtn.offsetWidth,
          opacity: 1
        });
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [form.difficulty]);

  useEffect(() => {
    api.get('/teacher/subjects').then(res => {
      setSubjects(res.data);
      if (res.data.length > 0 && !id) {
        const s = classId ? res.data.find((sub: any) => sub.subject_id === classId) || res.data[0] : res.data[0];
        setForm(f => ({ ...f, subjectId: s.subject_id, section: s.section || '' }));
      }
    });
  }, [classId, id]);

  useEffect(() => {
    if (id) {
      api.get(`/assignments/${id}`).then(res => {
        const data = res.data;
        setForm({
          subjectId: data.subject_id || '',
          section: data.section || '',
          title: data.title || '',
          description: data.description || '',
          instructions: data.instructions || '',
          totalMarks: data.total_marks || 100,
          difficulty: data.difficulty || 'medium',
          assignmentType: data.assignment_type || 'theory',
          dueDate: data.due_date || '',
        });
      }).catch(() => {
        iosAlert('Failed to load assignment details.');
      });
    }
  }, [id]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title) return iosAlert('Title is required');
    setLoading(true);
    try {
      const payload: any = { ...form };
      if (!payload.dueDate) delete payload.dueDate;
      
      if (id) {
        await api.patch(`/assignments/${id}`, payload);
        iosAlert('Assignment updated successfully!');
      } else {
        payload.status = 'active';
        payload.unitIds = [];
        payload.topicIds = [];
        payload.learningOutcomes = [];
        payload.questions = [];
        await api.post('/assignments', payload);
        iosAlert('Assignment created successfully!');
      }
      navigate(classId ? `/teacher/general/${classId}/assignments` : '/teacher');
    } catch (err: any) {
      iosAlert(err.response?.data?.message || `Failed to ${id ? 'update' : 'create'} assignment`);
    } finally {
      setLoading(false);
    }
  };


  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '12px 14px',
    borderRadius: '12px',
    border: '1.5px solid var(--border-color)',
    background: 'var(--bg-tertiary)',
    color: 'var(--text-primary)',
    fontSize: '0.9rem',
    fontFamily: 'inherit',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.15s ease',
  };

  return (
    <div className="animate-fade-in" style={{ width: '100%', padding: '0 0 48px' }}>

      {/* Back button */}
      <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: 600, cursor: 'pointer', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', padding: 0 }}>
        <ArrowLeft size={16} /> Back
      </button>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '28px' }}>
        <div style={{
          width: '100%', maxWidth: '52px', height: '52px', borderRadius: '16px',
          background: 'var(--brand-primary)', color: 'white',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}>
          <Bell size={24} />
        </div>
        <div>
          <h1 style={{ fontSize: '1.7rem', fontWeight: 900, letterSpacing: '-0.03em', margin: 0, color: 'var(--text-primary)' }}>
            {id ? 'Edit Assignment' : 'Create Assignment'}
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', margin: '3px 0 0' }}>
            {id ? 'Update the details of your assignment below.' : 'Fill in the details to publish a new assignment for your students.'}
          </p>
        </div>
      </div>

      {/* Form card */}
      <div style={{
        background: 'var(--bg-secondary)',
        border: '1px solid var(--border-color)',
        borderRadius: '20px',
        boxShadow: 'var(--shadow-md)',
        padding: '28px',
      }}>
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>

          {/* Subject */}
          <div>
            <FieldLabel icon={BookOpen} required>Subject</FieldLabel>
            <Dropdown
              icon={BookOpen}
              value={form.subjectId}
              onChange={val => {
                const s = subjects.find(s => s.subject_id === val);
                setForm(f => ({ ...f, subjectId: val, section: s?.section || '' }));
              }}
              options={subjects.map(s => ({ value: s.subject_id, label: s.subjects?.name + (s.subjects?.class_name ? ` — ${s.subjects.class_name}` : '') }))}
              disabled={!!classId}
            />
          </div>

          {/* Title */}
          <div>
            <FieldLabel icon={FileText} required>Assignment Title</FieldLabel>
            <input
              style={inputStyle}
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Midterm Project or Chapter 5 Quiz"
              required
              onFocus={e => (e.target.style.borderColor = 'var(--brand-primary)')}
              onBlur={e => (e.target.style.borderColor = 'var(--border-color)')}
            />
          </div>

          {/* Description */}
          <div>
            <FieldLabel icon={AlignLeft}>Description</FieldLabel>
            <textarea
              style={{ ...inputStyle, minHeight: '90px', resize: 'vertical' }}
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="What is this assignment about?"
              onFocus={e => (e.target.style.borderColor = 'var(--brand-primary)')}
              onBlur={e => (e.target.style.borderColor = 'var(--border-color)')}
            />
          </div>

          {/* Instructions */}
          <div>
            <FieldLabel icon={ClipboardList}>Specific Instructions</FieldLabel>
            <textarea
              style={{ ...inputStyle, minHeight: '90px', resize: 'vertical' }}
              value={form.instructions}
              onChange={e => setForm(f => ({ ...f, instructions: e.target.value }))}
              placeholder="Step-by-step instructions for students..."
              onFocus={e => (e.target.style.borderColor = 'var(--brand-primary)')}
              onBlur={e => (e.target.style.borderColor = 'var(--border-color)')}
            />
          </div>

          {/* Total Marks + Due Date */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <FieldLabel icon={Award}>Total Marks</FieldLabel>
              <input
                type="number"
                style={inputStyle}
                value={form.totalMarks}
                onChange={e => setForm(f => ({ ...f, totalMarks: +e.target.value }))}
                onFocus={e => (e.target.style.borderColor = 'var(--brand-primary)')}
                onBlur={e => (e.target.style.borderColor = 'var(--border-color)')}
              />
            </div>
            <div>
              <FieldLabel icon={Calendar}>Due Date</FieldLabel>
              <DateTimePicker
                value={form.dueDate}
                onChange={val => setForm(f => ({ ...f, dueDate: val }))}
              />
            </div>
          </div>

          {/* Difficulty */}
          <div>
            <FieldLabel>Difficulty</FieldLabel>
            <div ref={diffRef} style={{ display: 'flex', gap: '8px', padding: '5px', background: 'var(--bg-secondary)', borderRadius: '999px', position: 'relative', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.02)' }}>
              <div style={{
                position: 'absolute', ...diffSlider, height: 'calc(100% - 12px)', top: '6px',
                background: 'var(--brand-primary)',
                borderRadius: '999px', boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
                transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)', boxSizing: 'border-box'
              }} />
              {DIFFICULTY_OPTIONS.map(({ value, label, Icon }) => {
                const selected = form.difficulty === value;
                return (
                  <button
                    key={value}
                    type="button"
                    data-active={selected}
                    onClick={(e) => {
                      setForm(f => ({ ...f, difficulty: value }));
                      const btn = e.currentTarget;
                      setDiffSlider({ left: btn.offsetLeft, width: btn.offsetWidth, opacity: 1 });
                    }}
                    style={{
                      flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px',
                      padding: '9px 10px', borderRadius: '10px', border: 'none', background: 'transparent',
                      color: selected ? '#ffffff' : 'var(--text-secondary)',
                      fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer',
                      transition: 'color 0.15s ease', position: 'relative', zIndex: 1
                    }}
                  >
                    <Icon size={14} /> {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Type */}
          <div>
            <FieldLabel icon={FileText}>Assignment Type</FieldLabel>
            <Dropdown
              icon={FileText}
              value={form.assignmentType}
              onChange={val => setForm(f => ({ ...f, assignmentType: val }))}
              options={TYPE_OPTIONS}
              placeholder="Select type"
            />
          </div>

          {/* Divider */}
          <div style={{ height: '1px', background: 'var(--border-color)' }} />

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
              padding: '15px', borderRadius: '14px',
              background: loading ? 'var(--text-muted)' : 'var(--brand-primary)',
              color: 'white', border: 'none',
              fontSize: '1rem', fontWeight: 800, cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'opacity 0.2s ease',
              opacity: loading ? 0.7 : 1,
              letterSpacing: '-0.01em',
            }}
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
            {loading ? (id ? 'Saving...' : 'Creating...') : (id ? 'Save Changes' : 'Create Assignment')}
          </button>
        </form>
      </div>

      <style>{`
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
        .btn-active-scale { transition: transform 0.15s cubic-bezier(0.16, 1, 0.3, 1); }
        .btn-active-scale:active { transform: scale(0.96); }
        @keyframes popScale {
          0% { opacity: 0; transform: scale(0.95) translateY(-5px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
    </div>
  );
}

