import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, GitBranch, Plus, RefreshCw, Pencil, Trash2 } from 'lucide-react';
import api from '../../api';
import { iosAlert, iosConfirm } from '../../utils/iosAlerts';
import { Skeleton } from '../../components/ui/Skeleton';
import { useDelayedLoading } from '../../hooks/useDelayedLoading';

export default function SuperAdminDepartments() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [departments, setDepartments] = useState<any[]>([]);
  const [institutions, setInstitutions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);

  const institutionId = searchParams.get('institutionId') || '';
  const search = searchParams.get('q') || '';

  const [showCreate, setShowCreate] = useState(false);
  const [editDept, setEditDept] = useState<any>(null);
  const [teachers, setTeachers] = useState<any[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      if (institutionId) query.set('institutionId', institutionId);
      if (search) query.set('search', search);
      const res = await api.get(`/super-admin/departments?${query.toString()}`);
      setDepartments(res.data || []);
    } catch (err: any) {
      console.error(err);
      iosAlert(err?.response?.data?.message || 'Failed to load departments');
    } finally {
      setLoading(false);
    }
  }, [institutionId, search]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api.get('/super-admin/institutions').then((res) => {
      setInstitutions(res.data || []);
    }).catch(console.error);
  }, []);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  };

  const createDept = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const data = new FormData(form);
    try {
      await api.post('/super-admin/departments', {
        institution_id: data.get('institution_id'),
        name: data.get('name'),
      });
      setShowCreate(false);
      load();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to create department');
    }
  };

  const openEdit = async (dept: any) => {
    setEditDept({ ...dept });
    setTeachers([]);
    if (dept.institution_id) {
      const res = await api.get(`/super-admin/users?role=teacher&institutionId=${dept.institution_id}`).catch(() => null);
      setTeachers(res?.data || []);
    }
  };

  const saveDept = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const data = new FormData(form);
    try {
      await api.patch(`/super-admin/departments/${editDept.id}`, {
        name: data.get('name'),
        hod_id: data.get('hod_id') || null,
      });
      setEditDept(null);
      load();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to update department');
    }
  };

  const deleteDept = async (dept: any) => {
    const ok = await iosConfirm(`Delete department "${dept.name}"? Only empty departments can be deleted.`);
    if (!ok) return;
    try {
      await api.delete(`/super-admin/departments/${dept.id}`);
      load();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to delete department');
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <GitBranch size={26} color="var(--brand-primary)" />
            <div>
              <h2 className="dash-header-title" style={{ margin: 0 }}>Departments</h2>
              <p className="dash-header-subtitle" style={{ margin: 0 }}>Departments across all institutions.</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={load}><RefreshCw size={15} /> Refresh</button>
            <button className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={() => setShowCreate(true)}><Plus size={16} /> Create</button>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: '380px' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input className="input-field" placeholder="Search departments..." defaultValue={search} onChange={(e) => setParam('q', e.target.value)} style={{ paddingLeft: '36px', width: '100%' }} />
          </div>
          <select className="input-field" value={institutionId} onChange={(e) => setParam('institutionId', e.target.value)} style={{ width: 'auto', maxWidth: '240px' }}>
            <option value="">All institutions</option>
            {institutions.map((i: any) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
        </div>
      </header>

      {loading ? (showSkeleton ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {[1, 2, 3].map(i => <Skeleton key={i} height={64} borderRadius={10} />)}
        </div>
      ) : null) : departments.length === 0 ? (
        <div className="card" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-secondary)' }}>No departments found.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {departments.map((d) => (
            <div key={d.id} className="card" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1rem' }}>{d.name}</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{d.institution_name || 'Unknown institution'}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  HOD: {d.hod_name || 'None'} · Access code: {d.access_code}
                </div>
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
                <strong style={{ color: 'var(--text-primary)', display: 'block', fontSize: '1.05rem' }}>{d.user_count}</strong>
                users
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', textAlign: 'center' }}>
                <strong style={{ color: 'var(--text-primary)', display: 'block', fontSize: '1.05rem' }}>{d.subject_count}</strong>
                subjects
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button className="btn-minimal" title="Edit" onClick={() => openEdit(d)}><Pencil size={16} /></button>
                <button className="btn-minimal" title="Delete" style={{ color: 'var(--error)' }} onClick={() => deleteDept(d)}><Trash2 size={16} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }} onClick={() => setShowCreate(false)}>
          <div className="card" style={{ padding: '28px', width: '100%', maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '20px', color: 'var(--text-primary)' }}>Create Department</h3>
            <form onSubmit={createDept} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <select className="input-field" name="institution_id" required defaultValue="">
                <option value="" disabled>Select institution</option>
                {institutions.map((i: any) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </select>
              <input className="input-field" name="name" placeholder="Department name" required />
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '8px' }}>
                <button type="button" className="btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editDept && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }} onClick={() => setEditDept(null)}>
          <div className="card" style={{ padding: '28px', width: '100%', maxWidth: '440px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '20px', color: 'var(--text-primary)' }}>Edit Department</h3>
            <form onSubmit={saveDept} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input className="input-field" name="name" defaultValue={editDept.name} placeholder="Department name" required />
              <select className="input-field" name="hod_id" defaultValue={editDept.hod_id || ''}>
                <option value="">No HOD</option>
                {teachers.map((t: any) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
              </select>
              <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '8px' }}>
                <button type="button" className="btn-secondary" onClick={() => setEditDept(null)}>Cancel</button>
                <button type="submit" className="btn-primary">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}