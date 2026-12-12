import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Code2, Trophy, Search, RefreshCw } from 'lucide-react';
import { dsaInsightsApi } from '../api/dsa';
import type { DsaLeaderboardEntry } from '../api/dsa';
import { iosAlert } from '../utils/iosAlerts';
import { Skeleton } from '../components/ui/Skeleton';

export default function DSAInsights() {
  const navigate = useNavigate();
  const [leaderboard, setLeaderboard] = useState<DsaLeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [studentId, setStudentId] = useState('');

  const load = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const rows = await dsaInsightsApi.getLeaderboard({ limit: 20 });
      setLeaderboard(rows);
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to load DSA leaderboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openStudent = (id: string) => {
    const clean = id.trim();
    if (!clean) return;
    // Preserve role prefix (/institution, /admin, /teacher, /super-admin)
    const prefix = window.location.pathname.startsWith('/admin')
      ? '/admin'
      : window.location.pathname.startsWith('/teacher')
        ? `/teacher/general/${window.location.pathname.split('/')[3] ?? ''}`
        : window.location.pathname.startsWith('/super-admin')
          ? '/super-admin'
          : '/institution';
    navigate(`${prefix}/dsa/student/${clean}`);
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Code2 size={24} className="text-brand" /> DSA Insights
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Practice happens in the mobile app — monitor points, solves and history here.
          </p>
        </div>
        <button className="btn-secondary" onClick={() => load()} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <div className="card" style={{ padding: '16px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: '240px' }}>
          <Search size={18} style={{ color: 'var(--text-muted)' }} />
          <input
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && openStudent(studentId)}
            placeholder="Paste student ID to inspect detail…"
            style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', color: 'var(--text-primary)' }}
          />
        </div>
        <button className="btn-primary" onClick={() => openStudent(studentId)} disabled={!studentId.trim()}>
          View student
        </button>
      </div>

      <div className="card" style={{ padding: '20px' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
          <Trophy size={18} className="text-brand" /> Leaderboard (top 20)
        </h3>
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} width="100%" height="44px" borderRadius="8px" />
            ))}
          </div>
        ) : leaderboard.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)' }}>No DSA activity yet in your institution.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {leaderboard.map((row, idx) => (
              <button
                key={row.student_id}
                onClick={() => openStudent(row.student_id)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '12px',
                  padding: '12px 16px', borderRadius: '12px',
                  border: '1px solid var(--border-color)', background: 'transparent',
                  cursor: 'pointer', textAlign: 'left', width: '100%',
                }}
              >
                <span style={{ fontWeight: 800, width: '28px', color: 'var(--brand-primary)' }}>#{idx + 1}</span>
                <span style={{ flex: 1, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {row.full_name ?? row.student_id.slice(0, 8)}
                </span>
                <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{row.problems_solved} solved</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{row.total_points} pts</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
