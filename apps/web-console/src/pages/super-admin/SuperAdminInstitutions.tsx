import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Search, School, Plus, RefreshCw, Trash2, Eye, CreditCard } from 'lucide-react';
import api from '../../api';
import { iosAlert, iosConfirm, iosPrompt } from '../../utils/iosAlerts';
import { Skeleton } from '../../components/ui/Skeleton';
import { useDelayedLoading } from '../../hooks/useDelayedLoading';

const statusConfig: Record<string, { label: string; color: string; bg: string }> = {
  verified: { label: 'Verified', color: 'var(--brand-primary)', bg: 'rgba(38, 166, 154, 0.15)' },
  pending: { label: 'Pending', color: '#d97706', bg: 'rgba(245, 158, 11, 0.15)' },
  rejected: { label: 'Rejected', color: 'var(--error)', bg: 'rgba(239, 68, 68, 0.12)' },
};

export default function SuperAdminInstitutions() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [institutions, setInstitutions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [showCreate, setShowCreate] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/super-admin/institutions');
      let list = res.data || [];
      if (search) {
        list = list.filter((i: any) => (i.name || '').toLowerCase().includes(search.toLowerCase()) || (i.email || '').toLowerCase().includes(search.toLowerCase()));
      }
      if (statusFilter) list = list.filter((i: any) => i.status === statusFilter);
      setInstitutions(list);
    } catch (err: any) {
      console.error(err);
      iosAlert(err?.response?.data?.message || 'Failed to load institutions');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (id: string, status: string, name: string) => {
    const ok = await iosConfirm(`Set "${name}" status to ${status}?`);
    if (!ok) return;
    try {
      await api.patch(`/super-admin/institutions/${id}/status`, { status });
      load();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to update status');
    }
  };

  const editSubscription = async (inst: any) => {
    const value = await iosPrompt('Subscription status (e.g. active / trial / expired / inactive)', inst.subscription_status || 'inactive');
    if (!value) return;
    try {
      await api.patch(`/super-admin/institutions/${inst.id}/subscription`, { subscription_status: value });
      load();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to update subscription');
    }
  };

  const deleteInstitution = async (inst: any) => {
    const ok = await iosConfirm(`Delete "${inst.name}"? This removes all users, departments, subjects and associated data. This CANNOT be undone.`);
    if (!ok) return;
    try {
      await api.delete(`/super-admin/institutions/${inst.id}`);
      load();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to delete institution');
    }
  };

  const createInstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const data = new FormData(form);
    try {
      await api.post('/super-admin/institutions', {
        name: data.get('name'),
        email: data.get('email'),
        status: data.get('status') || 'pending',
      });
      setShowCreate(false);
      load();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to create institution');
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <School size={26} color="var(--brand-primary)" />
            <div>
              <h2 className="dash-header-title" style={{ margin: 0 }}>Institutions</h2>
              <p className="dash-header-subtitle" style={{ margin: 0 }}>All registered institutions on the platform.</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={load}><RefreshCw size={15} /> Refresh</button>
            <button className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={() => setShowCreate(true)}><Plus size={16} /> Add Institution</button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '380px' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              className="input-field"
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setSearchParams({ q: e.target.value, status: statusFilter }); }}
              style={{ paddingLeft: '36px', width: '100%' }}
            />
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {['', 'pending', 'verified', 'rejected'].map(s => (
              <button
                key={s}
                onClick={() => { setStatusFilter(s); setSearchParams({ q: search, status: s }); }}
                className={statusFilter === s ? 'btn-primary' : 'btn-secondary'}
                style={{ padding: '8px 14px', fontSize: '0.85rem' }}
              >
                {s === '' ? 'All' : s[0].toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </header>

      {loading ? (showSkeleton ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {[1, 2, 3].map(i => <Skeleton key={i} height={84} borderRadius={12} />)}
        </div>
      ) : null) : institutions.length === 0 ? (
        <div className="card" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-secondary)' }}>
          No institutions found.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {institutions.map((inst) => {
            const st = statusConfig[inst.status] || statusConfig.pending;
            return (
              <div key={inst.id} className="card" style={{ padding: '18px 20px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1.05rem' }}>{inst.name}</span>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '4px 10px', borderRadius: '999px', background: st.bg, color: st.color, letterSpacing: '0.02em' }}>
                      {st.label.toUpperCase()}
                    </span>
                    {inst.subscription_status && inst.subscription_status !== 'inactive' && (
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, padding: '4px 10px', borderRadius: '999px', background: 'rgba(99, 102, 241, 0.15)', color: '#6366f1', letterSpacing: '0.02em' }}>
                        {inst.subscription_status.toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{inst.email}</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {inst.user_count} users · {inst.department_count} departments · {inst.subject_count} subjects · joined {new Date(inst.created_at).toLocaleDateString()}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <button className="btn-minimal" title="View" onClick={() => navigate(`/super-admin/institutions/${inst.id}`)}><Eye size={16} /></button>
                  {inst.status !== 'verified' && (
                    <button className="btn-secondary" style={{ padding: '7px 12px', fontSize: '0.83rem' }} onClick={() => updateStatus(inst.id, 'verified', inst.name)}>Approve</button>
                  )}
                  {inst.status !== 'rejected' && (
                    <button className="btn-secondary" style={{ padding: '7px 12px', fontSize: '0.83rem' }} onClick={() => updateStatus(inst.id, 'rejected', inst.name)}>Reject</button>
                  )}
                  <button className="btn-secondary" style={{ padding: '7px 12px', fontSize: '0.83rem', display: 'flex', alignItems: 'center', gap: '5px' }} onClick={() => editSubscription(inst)}>
                    <CreditCard size={14} /> Billing
                  </button>
                  <button className="btn-danger" style={{ padding: '7px 12px', fontSize: '0.83rem', display: 'flex', alignItems: 'center', gap: '5px' }} onClick={() => deleteInstitution(inst)}>
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showCreate && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }} onClick={() => setShowCreate(false)}>
          <div className="card" style={{ padding: '28px', width: '100%', maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '20px', color: 'var(--text-primary)' }}>Add Institution</h3>
            <form onSubmit={createInstitution} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input className="input-field" name="name" placeholder="Institution name" required />
              <input className="input-field" name="email" type="email" placeholder="Contact email" required />
              <select className="input-field" name="status" defaultValue="pending">
                <option value="pending">Pending</option>
                <option value="verified">Verified</option>
                <option value="rejected">Rejected</option>
              </select>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '8px' }}>
                <button type="button" className="btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}