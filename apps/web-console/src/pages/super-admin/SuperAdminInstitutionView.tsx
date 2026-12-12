import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { School, Users, GitBranch, Building2, ArrowLeft, CreditCard, Mail } from 'lucide-react';
import api from '../../api';
import { iosAlert, iosPrompt } from '../../utils/iosAlerts';
import { Skeleton } from '../../components/ui/Skeleton';
import { useDelayedLoading } from '../../hooks/useDelayedLoading';

const statusConfig: Record<string, { label: string; color: string; bg: string }> = {
  verified: { label: 'Verified', color: 'var(--brand-primary)', bg: 'rgba(38, 166, 154, 0.15)' },
  pending: { label: 'Pending', color: '#d97706', bg: 'rgba(245, 158, 11, 0.15)' },
  rejected: { label: 'Rejected', color: 'var(--error)', bg: 'rgba(239, 68, 68, 0.12)' },
};

const roleLabel: Record<string, string> = {
  super_admin: 'Super Admin',
  institution: 'Institution',
  admin: 'HOD',
  teacher: 'Teacher',
  student: 'Student',
};

export default function SuperAdminInstitutionView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/super-admin/institutions/${id}`);
      setData(res.data);
    } catch (err: any) {
      console.error(err);
      iosAlert(err?.response?.data?.message || 'Failed to load institution');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const editSubscription = async () => {
    const value = await iosPrompt('Subscription status (active / trial / expired / inactive)', data?.subscription_status || 'inactive');
    if (!value) return;
    try {
      await api.patch(`/super-admin/institutions/${id}/subscription`, { subscription_status: value });
      load();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to update subscription');
    }
  };

  if (loading) {
    return showSkeleton ? (
      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <Skeleton height={40} width={260} />
        <Skeleton height={300} borderRadius={12} />
      </div>
    ) : null;
  }

  if (!data) return null;

  const st = statusConfig[data.status] || statusConfig.pending;
  const stats = data.stats || {};

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <button className="btn-minimal" style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.9rem' }} onClick={() => navigate('/super-admin/institutions')}>
          <ArrowLeft size={16} /> Back to Institutions
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <h2 className="dash-header-title">{data.name}</h2>
          <span style={{ fontSize: '0.8rem', fontWeight: 700, padding: '5px 12px', borderRadius: '999px', background: st.bg, color: st.color, letterSpacing: '0.02em' }}>
            {st.label.toUpperCase()}
          </span>
          {data.subscription_status && data.subscription_status !== 'inactive' && (
            <span style={{ fontSize: '0.8rem', fontWeight: 700, padding: '5px 12px', borderRadius: '999px', background: 'rgba(99, 102, 241, 0.15)', color: '#6366f1', letterSpacing: '0.02em' }}>
              {data.subscription_status.toUpperCase()}
            </span>
          )}
          <button className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '0.85rem' }} onClick={editSubscription}>
            <CreditCard size={15} /> Manage Billing
          </button>
        </div>
        <p className="dash-header-subtitle" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Mail size={15} /> {data.email || 'No contact email'}
          {data.subscription_end_date && <> · Subscription ends {new Date(data.subscription_end_date).toLocaleDateString()}</>}
        </p>
      </header>

      <div className="stats-grid">
        {[
          { label: 'Total Users', value: stats.users || 0, Icon: Users, to: `/super-admin/users?institutionId=${id}` },
          { label: 'Departments', value: stats.departments || 0, Icon: GitBranch, to: `/super-admin/departments?institutionId=${id}` },
          { label: 'Subjects', value: stats.subjects || 0, Icon: Building2, to: `/super-admin/subjects?institutionId=${id}` },
        ].map(({ label, value, Icon, to }) => (
          <div key={label} className="card hover-scale stat-card" style={{ cursor: 'pointer' }} onClick={() => navigate(to)}>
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
          <div className="card" style={{ padding: '24px', flex: 1 }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.1rem', marginBottom: '16px', color: 'var(--text-primary)' }}>
              <School size={19} color="var(--brand-primary)" /> Recently Joined Users
            </h3>
            {(data.recentUsers || []).length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>No users yet.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {(data.recentUsers || []).map((u: any) => (
                  <div key={u.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border-color)', fontSize: '0.9rem' }}>
                    <div>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{u.full_name}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{u.email}</div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' }}>
                      <span style={{ fontSize: '0.78rem', fontWeight: 700, padding: '3px 8px', borderRadius: '999px', background: 'rgba(38, 166, 154, 0.12)', color: 'var(--brand-primary)' }}>
                        {roleLabel[u.role] || u.role}
                      </span>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{new Date(u.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="dash-side-col" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
            <h3 style={{ fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: '8px' }}>Institution Details</h3>
            {[
              ['Plan', data.plan || '—'],
              ['Status', st.label],
              ['Subscription', data.subscription_status || 'inactive'],
              ['Joined', new Date(data.created_at).toLocaleDateString()],
            ].map(([k, v]) => (
              <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', padding: '4px 0' }}>
                <span style={{ color: 'var(--text-secondary)' }}>{k}</span>
                <span style={{ fontWeight: 600, color: 'var(--text-primary)', textAlign: 'right' }}>{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}