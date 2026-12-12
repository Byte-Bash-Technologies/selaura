import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  School, Users, BookOpen, GitBranch, Building2,
  CheckCircle2, Clock, Code2, AlertTriangle, ArrowRight,
} from 'lucide-react';
import api from '../../api';
import { authStore } from '../../store';
import { iosAlert } from '../../utils/iosAlerts';
import { Skeleton } from '../../components/ui/Skeleton';
import { useDelayedLoading } from '../../hooks/useDelayedLoading';

export default function SuperAdminDash() {
  const navigate = useNavigate();
  const user = authStore((s) => s.user);
  const [stats, setStats] = useState<any>(null);
  const [pendingInstitutions, setPendingInstitutions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);

  const load = async () => {
    try {
      const [statsRes, instRes] = await Promise.all([
        api.get('/super-admin/stats'),
        api.get('/super-admin/institutions'),
      ]);
      setStats(statsRes.data);
      setPendingInstitutions(
        (instRes.data || []).filter((i: any) => i.status === 'pending'),
      );
    } catch (err: any) {
      console.error(err);
      iosAlert(err?.response?.data?.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) {
    return showSkeleton ? (
      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
        <header style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Skeleton width={300} height={36} />
          <Skeleton width={220} height={20} />
        </header>
        <div className="stats-grid">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="card stat-card" style={{ display: 'flex', gap: '16px' }}>
              <Skeleton circle width={48} height={48} />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', justifyContent: 'center' }}>
                <Skeleton width="60%" height={16} />
                <Skeleton width="40%" height={28} />
              </div>
            </div>
          ))}
        </div>
      </div>
    ) : null;
  }

  const statCards = [
    { label: 'Institutions', value: stats?.institutions || 0, Icon: School, to: '/super-admin/institutions' },
    { label: 'Total Users', value: stats?.totalUsers || 0, Icon: Users, to: '/super-admin/users' },
    { label: 'Students', value: stats?.students || 0, Icon: Users, to: '/super-admin/users?role=student' },
    { label: 'Teachers', value: stats?.teachers || 0, Icon: Users, to: '/super-admin/users?role=teacher' },
    { label: 'HODs', value: stats?.hods || 0, Icon: Users, to: '/super-admin/users?role=admin' },
    { label: 'Departments', value: stats?.departments || 0, Icon: GitBranch, to: '/super-admin/departments' },
    { label: 'Subjects', value: stats?.subjects || 0, Icon: Building2, to: '/super-admin/subjects' },
    { label: 'DSA Problems', value: stats?.dsaProblems || 0, Icon: Code2, to: '/super-admin/dsa' },
  ];

  const approveInstitution = async (id: string) => {
    try {
      await api.patch(`/super-admin/institutions/${id}/status`, { status: 'verified' });
      load();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to approve institution');
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <h2 className="dash-header-title">Platform Overview</h2>
        <p className="dash-header-subtitle">
          Welcome back, <span style={{ fontWeight: 600, color: 'var(--brand-primary)' }}>{user?.full_name}</span>. Here is the state of your platform.
        </p>
      </header>

      <div className="stats-grid">
        {statCards.map(({ label, value, Icon, to }) => (
          <div key={label} className="card hover-scale stat-card" onClick={() => navigate(to)} style={{ cursor: 'pointer' }}>
            <div className="stat-icon-wrapper" style={{ background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)' }}>
              <Icon size={20} />
            </div>
            <div className="stat-content">
              <p className="stat-title">{label}</p>
              <h3 className="stat-value">{value}</h3>
            </div>
          </div>
        ))}
      </div>

      <div className="dash-content-grid" style={{ alignItems: 'stretch' }}>
        <div className="dash-main-col" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="card" style={{ padding: '24px', flex: 1, display: 'flex', flexDirection: 'column' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.2rem', marginBottom: '20px', color: 'var(--text-primary)' }}>
              <Clock size={20} color="var(--brand-primary)" /> Pending Institution Approvals
              {pendingInstitutions.length > 0 && (
                <span style={{ marginLeft: '4px', fontSize: '0.85rem', padding: '4px 10px', background: 'rgba(245, 158, 11, 0.15)', color: '#d97706', borderRadius: '999px', fontWeight: 700 }}>
                  {pendingInstitutions.length}
                </span>
              )}
            </h3>

            {pendingInstitutions.length === 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: '32px', color: 'var(--text-secondary)', fontSize: '0.95rem', flex: 1 }}>
                <CheckCircle2 size={18} style={{ color: 'var(--brand-primary)' }} /> No pending approvals. All clear!
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', flex: 1 }}>
                {pendingInstitutions.slice(0, 6).map((inst: any) => (
                  <div key={inst.id} className="glass" style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 16px', borderRadius: '12px', flexWrap: 'wrap' }}>
                    <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inst.name}</div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{inst.email}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        {inst.user_count} users · {inst.department_count} depts · created {new Date(inst.created_at).toLocaleDateString()}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <button className="btn-primary" style={{ padding: '8px 14px', fontSize: '0.85rem' }} onClick={() => approveInstitution(inst.id)}>Approve</button>
                      <button className="btn-secondary" style={{ padding: '8px 14px', fontSize: '0.85rem' }} onClick={() => navigate(`/super-admin/institutions/${inst.id}`)}>Review</button>
                    </div>
                  </div>
                ))}
                {pendingInstitutions.length > 6 && (
                  <button className="btn-secondary" onClick={() => navigate('/super-admin/institutions?status=pending')}>
                    View all pending <ArrowRight size={16} />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="dash-side-col" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px', flex: 1 }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.1rem', color: 'var(--text-primary)' }}>
              <AlertTriangle size={18} color="var(--brand-primary)" /> Quick Actions
            </h3>
            {[
              { label: 'Manage Institutions', to: '/super-admin/institutions' },
              { label: 'Manage Users', to: '/super-admin/users' },
              { label: 'Manage DSA Content', to: '/super-admin/dsa' },
              { label: 'Manage Departments', to: '/super-admin/departments' },
              { label: 'Manage Subjects', to: '/super-admin/subjects' },
            ].map(({ label, to }) => (
              <button key={to} className="glass" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderRadius: '10px', border: '1px solid var(--border-color)', cursor: 'pointer', color: 'var(--text-primary)', fontSize: '0.95rem', fontWeight: 600 }} onClick={() => navigate(to)}>
                <span><School size={16} style={{ marginRight: '8px', verticalAlign: 'text-bottom' }} />{label}</span>
                <ArrowRight size={16} style={{ color: 'var(--text-secondary)' }} />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}