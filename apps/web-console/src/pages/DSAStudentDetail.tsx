import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Code2, ArrowLeft } from 'lucide-react';
import { dsaInsightsApi } from '../api/dsa';
import type { DsaSummary } from '../api/dsa';
import { iosAlert } from '../utils/iosAlerts';
import { Skeleton } from '../components/ui/Skeleton';

export default function DSAStudentDetail() {
  const { id: studentId } = useParams<{ id: string }>();
  const [summary, setSummary] = useState<DsaSummary | null>(null);
  const [progress, setProgress] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [courseId, setCourseId] = useState('');
  const [chapters, setChapters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!studentId) return;
    const load = async () => {
      setLoading(true);
      try {
        const [sum, prog, subs, courseList] = await Promise.all([
          dsaInsightsApi.getStudentSummary(studentId),
          dsaInsightsApi.getStudentProgress(studentId),
          dsaInsightsApi.getStudentSubmissions(studentId, 1, 20),
          dsaInsightsApi.listCourses().catch(() => []),
        ]);
        setSummary(sum);
        setProgress(prog);
        setSubmissions(subs.submissions ?? []);
        setCourses(courseList);
        if (courseList.length > 0) setCourseId(courseList[0].id);
      } catch (err: any) {
        iosAlert(err?.response?.data?.message || 'Failed to load student DSA detail');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [studentId]);

  useEffect(() => {
    if (!studentId || !courseId) return;
    dsaInsightsApi
      .getStudentChapterProgress(studentId, courseId)
      .then(setChapters)
      .catch(() => setChapters([]));
  }, [studentId, courseId]);

  if (loading) {
    return (
      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Skeleton width="40%" height="28px" />
        <Skeleton width="100%" height="120px" borderRadius="12px" />
        <Skeleton width="100%" height="200px" borderRadius="12px" />
      </div>
    );
  }

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <button className="btn-secondary" onClick={() => window.history.back()} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <ArrowLeft size={16} /> Back
        </button>
        <h2 style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Code2 size={24} className="text-brand" /> Student DSA Detail
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', wordBreak: 'break-all' }}>{studentId}</p>
      </div>

      {summary && (
        <div className="card" style={{ padding: '20px', display: 'flex', gap: '24px', flexWrap: 'wrap' }}>
          <div><div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Total points</div><div style={{ fontSize: '1.4rem', fontWeight: 800 }}>{summary.total_points}</div></div>
          <div><div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Solved</div><div style={{ fontSize: '1.4rem', fontWeight: 800 }}>{summary.problems_solved}</div></div>
          <div><div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Best score</div><div style={{ fontSize: '1.4rem', fontWeight: 800 }}>{summary.highest_score}</div></div>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Best language</div>
            <div style={{ fontWeight: 700 }}>
              {summary.best_language ? `${summary.best_language.name ?? summary.best_language.slug} (${summary.best_language.points} pts)` : '—'}
            </div>
          </div>
        </div>
      )}

      {courses.length > 0 && (
        <div className="card" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap' }}>
            <h3 style={{ margin: 0 }}>Chapter progress</h3>
            <select value={courseId} onChange={(e) => setCourseId(e.target.value)} style={{ padding: '8px 12px', borderRadius: '8px' }}>
              {courses.map((c: any) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
          </div>
          {chapters.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)' }}>No chapters found for this course.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {chapters.map((ch: any) => (
                <div key={ch.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 600 }}>{ch.title}</span>
                    <span style={{ color: 'var(--text-secondary)' }}>{ch.solved_problems}/{ch.total_problems} · {ch.progress_pct}%</span>
                  </div>
                  <div style={{ height: '8px', borderRadius: '4px', background: 'var(--border-color)', overflow: 'hidden' }}>
                    <div style={{ width: `${ch.progress_pct}%`, height: '100%', background: 'var(--brand-primary)' }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="card" style={{ padding: '20px' }}>
        <h3>Recent progress rows ({progress.length})</h3>
        {progress.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)' }}>No attempts yet.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead><tr style={{ textAlign: 'left', color: 'var(--text-muted)' }}>
                <th style={{ padding: '8px' }}>Problem</th><th style={{ padding: '8px' }}>Status</th>
                <th style={{ padding: '8px' }}>Attempts</th><th style={{ padding: '8px' }}>Best</th>
              </tr></thead>
              <tbody>
                {progress.slice(0, 50).map((p: any) => (
                  <tr key={`${p.problem_id}-${p.language_id ?? 'all'}`} style={{ borderTop: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '8px', wordBreak: 'break-all' }}>{p.problem_id.slice(0, 8)}…</td>
                    <td style={{ padding: '8px' }}>{p.status}</td>
                    <td style={{ padding: '8px' }}>{p.attempt_count}</td>
                    <td style={{ padding: '8px' }}>{p.best_score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card" style={{ padding: '20px' }}>
        <h3>Latest submissions ({submissions.length})</h3>
        {submissions.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)' }}>No submissions yet.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
              <thead><tr style={{ textAlign: 'left', color: 'var(--text-muted)' }}>
                <th style={{ padding: '8px' }}>Status</th><th style={{ padding: '8px' }}>Passed</th>
                <th style={{ padding: '8px' }}>Score</th><th style={{ padding: '8px' }}>At</th>
              </tr></thead>
              <tbody>
                {submissions.map((s: any) => (
                  <tr key={s.id} style={{ borderTop: '1px solid var(--border-color)' }}>
                    <td style={{ padding: '8px' }}>{s.status}</td>
                    <td style={{ padding: '8px' }}>{s.passed_test_cases}/{s.total_test_cases}</td>
                    <td style={{ padding: '8px' }}>{s.score}</td>
                    <td style={{ padding: '8px' }}>{new Date(s.submitted_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
