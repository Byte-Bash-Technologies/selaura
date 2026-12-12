import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Building2, Plus, RefreshCw, Pencil, Trash2 } from 'lucide-react';
import api from '../../api';
import { iosAlert, iosConfirm } from '../../utils/iosAlerts';
import { Skeleton } from '../../components/ui/Skeleton';
import { useDelayedLoading } from '../../hooks/useDelayedLoading';

export default function SuperAdminSubjects() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [subjects, setSubjects] = useState<any[]>([]);
  const [institutions, setInstitutions] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);

  const institutionId = searchParams.get('institutionId') || '';
  const departmentId = searchParams.get('departmentId') || '';
  const search = searchParams.get('q') || '';

  const [showCreate, setShowCreate] = useState(false);
  const [editSubject, setEditSubject] = useState<any>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      if (institutionId) query.set('institutionId', institutionId);
      if (departmentId) query.set('departmentId', departmentId);
      if (search) query.set('search', search);
      const res = await api.get(`/super-admin/subjects?${query.toString()}`);
      setSubjects(res.data || []);
    } catch (err: any) {
      console.error(err);
      iosAlert(err?.response?.data?.message || 'Failed to load subjects');
    } finally {
      setLoading(false);
    }
  }, [institutionId, departmentId, search]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api.get('/super-admin/institutions').then((res) => {
      setInstitutions(res.data || []);
    }).catch(console.error);
  }, []);

  const loadDepartments = async (instId: string) => {
    if (!instId) {
      setDepartments([]);
      return;
    }
    const res = await api.get(`/super-admin/departments?institutionId=${instId}`).catch(() => null);
    setDepartments(res?.data || []);
  };

  useEffect(() => {
    if (institutionId) loadDepartments(institutionId);
  }, [institutionId]);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (key === 'institutionId' && value !== institutionId) next.delete('departmentId');
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  };

  const saveSubject = async (e: React.FormEvent, mode: 'create' | 'edit') => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const data = new FormData(form);
    const payload = {
      institution_id: data.get('institution_id'),
      department_id: data.get('department_id') || null,
      name: data.get('name'),
      code: data.get('code') || null,
      year: data.get('year') || null,
      semester: data.get('semester') || null,
      class_name: data.get('class_name') || null,
    };
    try {
      if (mode === 'create') await api.post('/super-admin/subjects', payload);
      else await api.patch(`/super-admin/subjects/${editSubject.id}`, payload);
      setShowCreate(false);
      setEditSubject(null);
      load();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || `Failed to ${mode === 'create' ? 'create' : 'update'} subject`);
    }
  };

  const deleteSubject = async (s: any) => {
    const ok = await iosConfirm(`Delete subject "${s.name}"?`);
    if (!ok) return;
    try {
      await api.delete(`/super-admin/subjects/${s.id}`);
      load();
    } catch (err: any) {
      iosAlert(err?.response?.data?.message || 'Failed to delete subject');
    }
  };

  const openEdit = async (s: any) => {
    setEditSubject({ ...s });
    setDepartments([]);
    if (s.institution_id) await loadDepartments(s.institution_id);
  };

  const SubjectForm = ({ mode, defaultValues }: { mode: 'create' | 'edit'; defaultValues?: any }) => (
    <form onSubmit={(e) => saveSubject(e, mode)} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <select
        className="input-field"
        name="institution_id"
        required
        defaultValue={defaultValues?.institution_id || ''}
        onChange={async (e) => await loadDepartments(e.target.value)}
      >
        <option value="" disabled>Select institution</option>
        {institutions.map((i: any) => <option key={i.id} value={i.id}>{i.name}</option>)}
      </select>
      <select className="input-field" name="department_id" defaultValue={defaultValues?.department_id || ''}>
        <option value="">No department</option>
        {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
        <input className="input-field" name="name" defaultValue={defaultValues?.name || ''} placeholder="Subject name" required />
        <input className="input-field" name="code" defaultValue={defaultValues?.code || ''} placeholder="Code (e.g. CS101)" />
        <input className="input-field" name="year" defaultValue={defaultValues?.year || ''} placeholder="Year (e.g. 1)" />
        <input className="input-field" name="semester" defaultValue={defaultValues?.semester || ''} placeholder="Semester (e.g. 1)" />
      </div>
      <input className="input-field" name="class_name" defaultValue={defaultValues?.class_name || ''} placeholder="Class name (e.g. CS-1A)" />
      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '8px' }}>
        <button type="button" className="btn-secondary" onClick={() => { setShowCreate(false); setEditSubject(null); }}>Cancel</button>
        <button type="submit" className="btn-primary">{mode === 'create' ? 'Create' : 'Save'}</button>
      </div>
    </form>
  );

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Building2 size={26} color="var(--brand-primary)" />
            <div>
              <h2 className="dash-header-title" style={{ margin: 0 }}>Subjects</h2>
              <p className="dash-header-subtitle" style={{ margin: 0 }}>Subjects across all institutions and departments.</p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={load}><RefreshCw size={15} /> Refresh</button>
            <button className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={() => setShowCreate(true)}><Plus size={16} /> Create</button>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: '360px' }}>
            <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input className="input-field" placeholder="Search subjects..." defaultValue={search} onChange={(e) => setParam('q', e.target.value)} style={{ paddingLeft: '36px', width: '100%' }} />
          </div>
          <select className="input-field" value={institutionId} onChange={(e) => setParam('institutionId', e.target.value)} style={{ width: 'auto', maxWidth: '220px' }}>
            <option value="">All institutions</option>
            {institutions.map((i: any) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
          <select className="input-field" value={departmentId} onChange={(e) => setParam('departmentId', e.target.value)} style={{ width: 'auto', maxWidth: '220px' }} disabled={!institutionId}>
            <option value="">All departments</option>
            {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
      </header>

      {loading ? (showSkeleton ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {[1, 2, 3].map(i => <Skeleton key={i} height={64} borderRadius={10} />)}
        </div>
      ) : null) : subjects.length === 0 ? (
        <div className="card" style={{ padding: '48px', textAlign: 'center', color: 'var(--text-secondary)' }}>No subjects found.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {subjects.map((s) => (
            <div key={s.id} className="card" style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.98rem' }}>{s.name}</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{s.code || 'No code'}</div>
              </div>
              <div style={{ flex: '1 1 200px', minWidth: 0, fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                {s.institution_name || '—'}
                {s.department_name ? ` · ${s.department_name}` : ''}
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                {[s.year && `Year ${s.year}`, s.semester && `Sem ${s.semester}`, s.class_name].filter(Boolean).join(' · ') || '—'}
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button className="btn-minimal" title="Edit" onClick={() => openEdit(s)}><Pencil size={16} /></button>
                <button className="btn-minimal" title="Delete" style={{ color: 'var(--error)' }} onClick={() => deleteSubject(s)}><Trash2 size={16} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', overflowY: 'auto' }} onClick={() => setShowCreate(false)}>
          <div className="card" style={{ padding: '28px', width: '100%', maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '20px', color: 'var(--text-primary)' }}>Create Subject</h3>
            <SubjectForm mode="create" />
          </div>
        </div>
      )}

      {editSubject && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', overflowY: 'auto' }} onClick={() => setEditSubject(null)}>
          <div className="card" style={{ padding: '28px', width: '100%', maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '20px', color: 'var(--text-primary)' }}>Edit Subject</h3>
            <SubjectForm mode="edit" defaultValues={editSubject} />
          </div>
        </div>
      )}
    </div>
  );
}