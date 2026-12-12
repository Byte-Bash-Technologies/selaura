import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, ArrowLeft, Building2 } from 'lucide-react';
import PageSkeleton from '../components/ui/PageSkeleton';
import api from '../api';
import { authStore } from '../store';

export default function InstitutionInsights() {
  const navigate = useNavigate();
  const user = authStore((s) => s.user);
  const [insights, setInsights] = useState('');
  const [pageLoading, setPageLoading] = useState(true);
  const [depts, setDepts] = useState<any[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<string>('');

  useEffect(() => {
    api.get('/institution/departments')
      .then(res => setDepts(Array.isArray(res.data) ? res.data : []))
      .catch(err => console.error(err));

    // HODs see their own department's insights by default
    if (user?.role === 'admin') {
      api.get('/institution/hierarchy')
        .then(res => {
          const hier = res.data || [];
          if (hier.length > 0) setSelectedDeptId(hier[0].id);
        })
        .catch(err => console.error(err));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    const params = selectedDeptId ? { nodeType: 'department', nodeId: selectedDeptId } : {};
    api.get('/institution/analytics', { params })
      .then(res => {
        if (!cancelled) setInsights((res.data && res.data.aiInsights) || '');
      })
      .catch(err => {
        console.error(err);
        if (!cancelled) setInsights('');
      })
      .finally(() => {
        if (!cancelled) setPageLoading(false);
      });
    return () => { cancelled = true; };
  }, [selectedDeptId]);

  if (pageLoading) return <PageSkeleton />;

  const selectedDept = depts.find(d => d.id === selectedDeptId);
  const title = selectedDept ? `${selectedDept.name} Department Insights` : 'Overall Insights';
  const subtitle = selectedDept
    ? `Statistical analysis of ${selectedDept.name}'s academic performance.`
    : "Statistical analysis of your institution's performance.";

  return (
    <div className="animate-fade-in" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div>
          <button onClick={() => navigate(-1)} style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'transparent', border: 'none', color: 'var(--text-secondary)', fontSize: '0.95rem', fontWeight: 600, cursor: 'pointer', padding: 0 }}>
            <ArrowLeft size={18} /> Back
          </button>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '16px', flexWrap: 'wrap' }}>
          <div>
            <h2 className="dash-header-title" style={{ margin: 0 }}>Institutional Insights</h2>
            <p className="dash-header-subtitle" style={{ marginTop: '8px' }}>{subtitle}</p>
          </div>
          {depts.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Building2 size={16} color="var(--text-secondary)" />
              <select
                value={selectedDeptId}
                onChange={(e) => setSelectedDeptId(e.target.value)}
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-secondary)',
                  color: 'var(--text-primary)',
                  outline: 'none',
                  cursor: 'pointer',
                  fontSize: '0.9rem'
                }}
              >
                {user?.role === 'institution' && <option value="">All (Institution)</option>}
                {depts.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      </header>

      <div className="card" style={{ padding: '32px', background: 'var(--bg-primary)' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--brand-primary)', marginBottom: '24px', fontSize: '1.4rem' }}>
          <Sparkles size={24} /> {title}
        </h3>
        {insights ? (
          <div style={{ color: 'var(--text-secondary)', lineHeight: 1.8, fontSize: '1.05rem', whiteSpace: 'pre-wrap' }}>
            {insights}
          </div>
        ) : (
          <div style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '1rem' }}>
            No insights available at the moment.
          </div>
        )}
      </div>
    </div>
  );
}