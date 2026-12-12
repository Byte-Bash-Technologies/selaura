import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Clock, ChevronLeft, ChevronRight, Flag, Loader2, CheckCircle2, TimerReset } from 'lucide-react';
import api from '../api';

function formatTime(secs: number) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function answerFor(q: any): any {
  return { questionId: q.id ?? q.questionId ?? q._id ?? null, option: q.selectedOption ?? null, text: q.answerText ?? q.text ?? '' };
}

export default function ExamView() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [phase, setPhase] = useState<'loading' | 'exam' | 'submitted' | 'error'>('loading');
  const [error, setError] = useState('');
  const [submissionId, setSubmissionId] = useState('');
  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<number, any>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const finishedRef = useRef(false);

  const submit = useCallback(async (auto = false) => {
    if (finishedRef.current || !submissionId) return;
    finishedRef.current = true;
    try {
      setSubmitting(true);
      const answerArray = questions.map((q, i) => answerFor({ ...q, ...answers[i] }));
      await api.post(`/exams/submissions/${submissionId}/submit`, {
        answers: answerArray,
        autoSubmitted: auto,
      }, { params: { auto } });
      setPhase('submitted');
    } catch (err) {
      console.error('Submit failed', err);
      setError('Your answers may not have been saved. Please contact your teacher.');
      setPhase('error');
    } finally {
      setSubmitting(false);
    }
  }, [submissionId, questions, answers]);

  // Start the exam on mount
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await api.post(`/exams/${id}/start`);
        if (cancelled) return;
        setSubmissionId(res.data.submissionId);
        setQuestions(res.data.questions || []);
        setSecondsLeft((res.data.durationMinutes || 10) * 60);
        setPhase('exam');
      } catch (err: any) {
        if (cancelled) return;
        setError(err?.response?.data?.message || 'Exam is not available right now.');
        setPhase('error');
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  // Countdown + auto-submit
  useEffect(() => {
    if (phase !== 'exam' || secondsLeft <= 0) return;
    const t = setTimeout(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          submit(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearTimeout(t);
  }, [phase, secondsLeft, submit]);

  // Integrity monitoring — log blur/hidden so teachers can review tab switches
  useEffect(() => {
    if (phase !== 'exam' || !submissionId) return;
    const log = (event: 'blur' | 'focus' | 'visibility_hidden') => {
      api.post(`/exams/submissions/${submissionId}/integrity`, { event }).catch(() => {});
    };
    const onBlur = () => log('blur');
    const onFocus = () => log('focus');
    const onVis = () => {
      if (document.visibilityState === 'hidden') log('visibility_hidden');
    };
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [phase, submissionId]);

  if (phase === 'loading') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: '16px', color: 'var(--text-secondary)' }}>
        <Loader2 size={40} className="spin" style={{ animation: 'spin 1s linear infinite', color: 'var(--brand-primary)' }} />
        <p>Starting your exam...</p>
      </div>
    );
  }

  if (phase === 'error') {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '60px 24px', maxWidth: 480, margin: '48px auto' }}>
        <Flag size={40} style={{ color: 'var(--error)', marginBottom: '16px' }} />
        <h3 style={{ marginBottom: '8px' }}>Cannot start the exam</h3>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>{error || 'Something went wrong.'}</p>
        <button className="btn-primary" style={{ padding: '10px 24px', borderRadius: '8px' }} onClick={() => navigate(-1)}>
          Go Back
        </button>
      </div>
    );
  }

  if (phase === 'submitted') {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '60px 24px', maxWidth: 480, margin: '48px auto' }}>
        <CheckCircle2 size={48} style={{ color: 'var(--success)', marginBottom: '16px' }} />
        <h3 style={{ marginBottom: '8px' }}>Exam Submitted</h3>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
          Your answers have been recorded. You can close this page.
        </p>
        <button className="btn-primary" style={{ padding: '10px 24px', borderRadius: '8px' }} onClick={() => navigate('/student/dashboard')}>
          Back to Dashboard
        </button>
      </div>
    );
  }

  const q = questions[currentIdx];
  const totalAnswered = Object.keys(answers).length;
  const isLast = currentIdx === questions.length - 1;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', maxWidth: 860, margin: '0 auto', padding: '24px 0' }}>
      {/* Top bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <TimerReset size={20} color="var(--brand-primary)" />
          <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>Live Exam</span>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            {totalAnswered}/{questions.length} answered
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: secondsLeft <= 60 ? 'rgba(239,68,68,0.12)' : 'var(--bg-secondary)', padding: '8px 16px', borderRadius: '12px' }}>
          <Clock size={18} color={secondsLeft <= 60 ? 'var(--error)' : 'var(--brand-primary)'} />
          <span style={{ fontSize: '1.2rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: secondsLeft <= 60 ? 'var(--error)' : 'var(--text-primary)' }}>
            {formatTime(secondsLeft)}
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div style={{ height: 6, background: 'var(--bg-secondary)', borderRadius: 999, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${((currentIdx + 1) / questions.length) * 100}%`, background: 'var(--brand-primary)', transition: 'width 0.3s ease' }} />
      </div>

      {/* Question card */}
      {q && (
        <div className="card" style={{ padding: '32px', background: 'var(--bg-primary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', marginBottom: '20px' }}>
            <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--text-primary)', lineHeight: 1.5 }}>
              <span style={{ color: 'var(--brand-primary)', fontWeight: 700, marginRight: '8px' }}>Q{currentIdx + 1}.</span>
              {typeof q === 'string' ? q : (q.question ?? q.text ?? q.title ?? 'Question')}
            </h3>
            <button
              onClick={() => setFlagged(prev => { const n = new Set(prev); if (n.has(currentIdx)) n.delete(currentIdx); else n.add(currentIdx); return n; })}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: flagged.has(currentIdx) ? 'var(--warning)' : 'var(--text-muted)', flexShrink: 0 }}
              title="Flag for review"
            >
              <Flag size={20} fill={flagged.has(currentIdx) ? 'currentColor' : 'none'} />
            </button>
          </div>

          {typeof q === 'object' && Array.isArray(q.options) ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {(q.options as any[]).map((opt, oi) => {
                const label = typeof opt === 'string' ? opt : (opt.label ?? opt.text ?? String(opt));
                const selected = answers[currentIdx]?.selectedOption === oi || answers[currentIdx]?.selectedOption === label;
                return (
                  <button
                    key={oi}
                    onClick={() => setAnswers(prev => ({ ...prev, [currentIdx]: { selectedOption: oi } }))}
                    style={{
                      textAlign: 'left', padding: '14px 18px', borderRadius: '12px', cursor: 'pointer', fontSize: '1rem',
                      border: `1.5px solid ${selected ? 'var(--brand-primary)' : 'var(--border-color)'}`,
                      background: selected ? 'rgba(38,166,154,0.1)' : 'var(--bg-secondary)',
                      color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '12px'
                    }}
                  >
                    <span style={{ width: 28, height: 28, borderRadius: '50%', border: `1.5px solid ${selected ? 'var(--brand-primary)' : 'var(--border-color)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.9rem', fontWeight: 700, color: selected ? 'var(--brand-primary)' : 'var(--text-secondary)', flexShrink: 0 }}>
                      {String.fromCharCode(65 + oi)}
                    </span>
                    {label}
                  </button>
                );
              })}
            </div>
          ) : typeof q === 'object' && (q.answerText !== undefined) ? (
            <textarea
              value={answers[currentIdx]?.text ?? ''}
              onChange={(e) => setAnswers(prev => ({ ...prev, [currentIdx]: { text: e.target.value } }))}
              placeholder="Type your answer..."
              rows={6}
              style={{ width: '100%', padding: '16px', borderRadius: '12px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '1rem', resize: 'vertical', outline: 'none' }}
            />
          ) : (
            <textarea
              value={answers[currentIdx]?.text ?? ''}
              onChange={(e) => setAnswers(prev => ({ ...prev, [currentIdx]: { text: e.target.value } }))}
              placeholder="Type your answer..."
              rows={6}
              style={{ width: '100%', padding: '16px', borderRadius: '12px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '1rem', resize: 'vertical', outline: 'none' }}
            />
          )}
        </div>
      )}

      {/* Question navigator */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {questions.map((_, i) => {
          const done = answers[i] && (answers[i].selectedOption !== undefined || (answers[i].text ?? '') !== '');
          return (
            <button
              key={i}
              onClick={() => setCurrentIdx(i)}
              style={{
                width: 40, height: 40, borderRadius: '10px', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 700,
                border: `1.5px solid ${currentIdx === i ? 'var(--brand-primary)' : 'var(--border-color)'}`,
                background: done ? 'rgba(38,166,154,0.15)' : currentIdx === i ? 'rgba(38,166,154,0.08)' : 'var(--bg-secondary)',
                color: done ? 'var(--brand-primary)' : 'var(--text-secondary)'
              }}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      {/* Prev / Next / Submit */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
        <button className="btn-secondary" style={{ padding: '10px 20px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }} disabled={currentIdx === 0} onClick={() => setCurrentIdx(i => Math.max(0, i - 1))}>
          <ChevronLeft size={18} /> Previous
        </button>
        {isLast ? (
          <button
            className="btn-primary"
            style={{ padding: '10px 24px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}
            onClick={() => submit(false)}
            disabled={submitting}
          >
            {submitting ? <Loader2 size={18} className="spin" style={{ animation: 'spin 1s linear infinite' }} /> : <Flag size={18} />}
            Submit Exam
          </button>
        ) : (
          <button className="btn-primary" style={{ padding: '10px 20px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }} onClick={() => setCurrentIdx(i => Math.min(questions.length - 1, i + 1))}>
            Next <ChevronRight size={18} />
          </button>
        )}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}