import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Users, BookOpen, ClipboardList, ArrowLeft } from 'lucide-react';
import ListSkeleton from '../components/ui/ListSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import api from '../api';

export default function InstitutionActivity() {
  const navigate = useNavigate();
  const [activities, setActivities] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);

  useEffect(() => {
    api.get('/institution/activity')
      .then(res => {
        setActivities(res.data);
      })
      .catch(err => {
        console.error(err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  if (showSkeleton) return <ListSkeleton />;

  return (
    <div className="animate-fade-in" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div>
          <button 
            onClick={() => navigate(-1)}
            style={{ 
              display: 'flex', alignItems: 'center', gap: '8px', 
              background: 'transparent', border: 'none', 
              color: 'var(--text-secondary)', fontSize: '0.95rem', fontWeight: 600, 
              cursor: 'pointer', padding: 0 
            }}
          >
            <ArrowLeft size={18} /> Back
          </button>
        </div>
        <div>
          <h2 className="dash-header-title" style={{ margin: 0 }}>Recent Activity</h2>
          <p className="dash-header-subtitle" style={{ marginTop: '8px' }}>A timeline of recent events across your institution.</p>
        </div>
      </header>

      <div className="card" style={{ padding: '32px' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.3rem', marginBottom: '24px', color: 'var(--text-primary)' }}>
          <Activity size={24} className="text-muted" /> Activity Log
        </h3>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {activities.length > 0 ? activities.map(act => (
            <div key={`${act.type}-${act.id}`} style={{ display: 'flex', gap: '16px', alignItems: 'flex-start', paddingBottom: '20px', borderBottom: '1px solid var(--border-color)' }}>
              <div style={{ padding: '10px', borderRadius: '50%', background: 'var(--bg-secondary)', color: 'var(--brand-primary)' }}>
                {act.type === 'user' ? <Users size={20} /> : act.type === 'subject' ? <BookOpen size={20} /> : <ClipboardList size={20} />}
              </div>
              <div style={{ flex: 1 }}>
                <p style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)', fontWeight: 500 }}>{act.text}</p>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{new Date(act.date).toLocaleString()}</span>
              </div>
            </div>
          )) : (
            <p style={{ color: 'var(--text-muted)', fontSize: '1rem', textAlign: 'center', padding: '20px' }}>No recent activity.</p>
          )}
        </div>
      </div>
    </div>
  );
}
