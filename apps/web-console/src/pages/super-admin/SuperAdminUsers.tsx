import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Users, RefreshCw, Pencil, Trash2, KeyRound } from 'lucide-react';
import api from '../../api';
import { iosAlert, iosConfirm, iosPrompt } from '../../utils/iosAlerts';
import { Skeleton } from '../../components/ui/Skeleton';
import { useDelayedLoading } from '../../hooks/useDelayedLoading';

const roles = [
  { value: 'institution', label: 'Institution' },
  { value: 'admin', label: 'HOD' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'student', label: 'Student' },
  { value: 'super_admin', label: 'Super Admin' },
];

const roleLabel: Record<string, string> = {
  super_admin: 'Super Admin',
  institution: 'Institution',
  admin: 'HOD',
  teacher: 'Teacher',
  student: 'Student',
};

export default function SuperAdminUsers() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [users, setUsers] = useState<any[]>([]);
  const [institutions, setInstitutions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);

  const roleFilter = searchParams.get('role') || '';
  const institutionFilter = searchParams.get('institutionId') || '';
  const search = searchParams.get('q') || '';

  const [editingUser, setEditingUser] = useState<any>(null);
  const [editInstitution, setEditInstitution] = useState('');
  const [editDepartments, setEditDepartments] = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      if (roleFilter) query.set('role', roleFilter);
      if (institutionFilter) query.set('institutionId', institutionFilter);
      if (search) query.set('search', search);
      const res = await api.get(`/super-admin/users?${query.toString()}`);
      setUsers(res.data || []);
    } catch (err: any) {
      console.error(err);
      iosAlert(err?.response?.data?.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, institutionFilter, search]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api.get('/super-admin/institutions').then((res) => {
      setInstitutions(res.data || []);
    }).catch(console.error);
  }, []);

  const loadDepartments = async (institutionId: string) => {
    if (!institutionId) {
      setEditDepartments([]);
      return;
    }
    const res = await api.get(`/super-admin/departments?institutionId=${institutionId}`).catch(() => null);
    setEditDepartments(res?.data || []);
  };

  const openEdit = async (u: any) => {
    setEditingUser({ ...u });
    setEditInstitution(u.institution_id || '');
    setEditDepartments([]);
    if (u.institution_id) {
      const res = await api.get(`/super-admin/departments?institutionId=${u.institution_id}`).catch(() => null);
      setEditDepartments(res?.data || []);
    }
  };

  const saveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const data = new FormData(form);
    const payload: any = {
      full_name: data.get('full_name'),
      role: data.get('role'),
      institution_id: data.get('institution_id') || null,
      department_id: data.get('department_id') || null,
    };
    const email = String(data.get('email') || '').trim();
    if (email) payload.email = email;
    const password = String(data.get('password') || '');
    if (password) payload.password = password;
    try {
      await api.patch(`/super-admin/users/${editingUser.id}`, payload);
      setEditingUser(null);
      load();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to update user');
    }
  };

  const resetPassword = async (u: any) => {
    const password = await iosPrompt(`New password for ${u.full_name} (min 8 characters)`);
    if (!password) return;
    try {
      await api.post(`/super-admin/users/${u.id}/reset-password`, { password });
      iosAlert(`Password reset for ${u.full_name}`);
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to reset password');
    }
  };

  const deleteUser = async (u: any) => {
    const ok = await iosConfirm(`Delete "${u.full_name}"? This permanently removes their account and data.`);
    if (!ok) return;
    try {
      await api.delete(`/super-admin/users/${u.id}`);
      load();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to delete user');
    }
  };

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Users size={26} color="var(--brand-primary)" />
            <div>
              <h2 className="dash-header-title" style={{ margin: 0 }}>Users</h2>
              <p className="dash-header-subtitle" style={{ margin: 0 }}>Every account across all institutions.</p>
            </div>
          </div>
          <button className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={load}><RefreshCw size={15} /> Refresh</button>
        </div>

        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '380px' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              className="input-field"
              placeholder="Search by name or email..."
              defaultValue={search}
              onChange={(e) => setParam('q', e.target.value)}
              style={{ paddingLeft: '36px', width: '100%' }}
            />
          </div>
          <select className="input-field" value={roleFilter} onChange={(e) => setParam('role', e.target.value)} style={{ width: 'auto' }}>
            <option value="">All roles</option>
            {roles.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <select className="input-field" value={institutionFilter} onChange={(e) => setParam('institutionId', e.target.value)} style={{ width: 'auto', maxWidth: '240px' }}>
            <option value="">All institutions</option>
            {institutions.map((i: any) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
        </div>
      </header>

      {loading ? (showSkeleton ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {[1, 2, 3, 4].map(i => <Skeleton key={i} height={64} borderRadius={10} />)}
        </div>
      ) : null) : users.length === 0 ? (
        <div className="card" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-secondary)' }}>No users found.</div>
      ) : (
        <div className="card" style={{ overflowX: 'auto', padding: 0 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '720px' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                <th style={{ padding: '14px 16px' }}>User</th>
                <th style={{ padding: '14px 12px' }}>Role</th>
                <th style={{ padding: '14px 12px' }}>Institution</th>
                <th style={{ padding: '14px 12px' }}>Department</th>
                <th style={{ padding: '14px 12px' }}>Joined</th>
                <th style={{ padding: '14px 12px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.92rem' }}>{u.full_name}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{u.email}</div>
                  </td>
                  <td style={{ padding: '12px' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, padding: '4px 10px', borderRadius: '999px', background: 'rgba(38, 166, 154, 0.12)', color: 'var(--brand-primary)' }}>
                      {roleLabel[u.role] || u.role}
                    </span>
                  </td>
                  <td style={{ padding: '12px', fontSize: '0.87rem', color: 'var(--text-secondary)' }}>{u.institution_name || '—'}</td>
                  <td style={{ padding: '12px', fontSize: '0.87rem', color: 'var(--text-secondary)' }}>{u.department_name || '—'}</td>
                  <td style={{ padding: '12px', fontSize: '0.82rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{u.created_at ? new Date(u.created_at).toLocaleDateString() : '—'}</td>
                  <td style={{ padding: '12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <span style={{ display: 'inline-flex', gap: '6px' }}>
                      <button className="btn-minimal" title="Edit" onClick={() => openEdit(u)}><Pencil size={16} /></button>
                      <button className="btn-minimal" title="Reset password" onClick={() => resetPassword(u)}><KeyRound size={16} /></button>
                      <button className="btn-minimal" title="Delete" style={{ color: 'var(--error)' }} onClick={() => deleteUser(u)}><Trash2 size={16} /></button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editingUser && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', overflowY: 'auto' }} onClick={() => setEditingUser(null)}>
          <div className="card" style={{ padding: '28px', width: '100%', maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '20px', color: 'var(--text-primary)' }}>Edit User</h3>
            <form onSubmit={saveUser} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input className="input-field" name="full_name" defaultValue={editingUser.full_name} placeholder="Full name" required />
              <input className="input-field" name="email" type="email" defaultValue={editingUser.email} placeholder="Email" />
              <select className="input-field" name="role" defaultValue={editingUser.role}>
                {roles.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
              <select
                className="input-field"
                name="institution_id"
                value={editInstitution}
                onChange={async (e) => { setEditInstitution(e.target.value); await loadDepartments(e.target.value); }}
              >
                <option value="">No institution</option>
                {institutions.map((i: any) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
              <select className="input-field" name="department_id" defaultValue={editingUser.department_id || ''}>
                <option value="">No department</option>
                {editDepartments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <input className="input-field" name="password" type="password" placeholder="New password (optional)" />
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '8px' }}>
                <button type="button" className="btn-secondary" onClick={() => setEditingUser(null)}>Cancel</button>
                <button type="submit" className="btn-primary">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}