import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Users, Building2, BookOpen, ClipboardList, Activity, Sparkles, Plus, HeartPulse, Building, X, Check, UserCheck, UserX, ShieldCheck, Mail, Loader2 } from 'lucide-react';
import api from '../../api';
import { authStore } from '../../store';
import { iosAlert } from '../../utils/iosAlerts';
import InstitutionCharts from './InstitutionCharts';

interface InstitutionOverviewProps {
  stats: any;
  load: () => void;
  timeFilter?: string;
  setTimeFilter?: (val: string) => void;
}

export default function InstitutionOverview({ stats, load, timeFilter, setTimeFilter }: InstitutionOverviewProps) {
  const navigate = useNavigate();
  const user = authStore((s) => s.user);
  const [newDept, setNewDept] = useState('');
  const basePath = user?.role === 'admin' ? '/admin' : '/institution';
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState('');
  const [showDeptSelector, setShowDeptSelector] = useState(false);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loadingDepts, setLoadingDepts] = useState(false);
  const [pendingUsers, setPendingUsers] = useState<any[]>([]);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [allowedDomains, setAllowedDomains] = useState<string[]>([]);
  const [domainsInput, setDomainsInput] = useState('');
  const [savingDomains, setSavingDomains] = useState(false);
  const isInstitution = user?.role === 'institution';

  useEffect(() => {
    const loadPending = () => {
      api.get('/institution/users?role=staff&status=pending')
        .then(res => setPendingUsers(Array.isArray(res.data) ? res.data : []))
        .catch(() => setPendingUsers([]));
    };

    const loadSettings = () => {
      api.get('/institution/settings')
        .then(res => {
          if (res.data?.allowedEmailDomains) setAllowedDomains(res.data.allowedEmailDomains);
        })
        .catch(() => {});
    };

    loadPending();
    loadSettings();

    const poll = setInterval(loadPending, 5000);
    const onFocus = () => loadPending();
    const onInvalidate = () => loadPending();
    window.addEventListener('focus', onFocus);
    window.addEventListener('dashboard-invalidate', onInvalidate);
    return () => {
      clearInterval(poll);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('dashboard-invalidate', onInvalidate);
    };
  }, []);

  const handleReviewUser = async (userId: string, action: 'approve' | 'reject') => {
    if (reviewingId) return;
    setReviewingId(userId);
    try {
      await api.post(`/auth/users/${userId}/${action}`);
      setPendingUsers(prev => prev.filter(u => u.id !== userId));
      window.dispatchEvent(new Event('dashboard-invalidate'));
      // Signal any HOD/staff tab still awaiting approval so its gate dismisses instantly.
      try {
        localStorage.setItem('edumind-approval-gate', JSON.stringify({ action, userId, at: Date.now() }));
      } catch { /* storage unavailable — polling covers it */ }
      if (action === 'approve') iosAlert('Approved! The member can now sign in.');
    } catch (err: any) {
      const msg = err.response?.data?.message || `${action} failed`;
      iosAlert(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setReviewingId(null);
    }
  };

  const handleSaveDomains = async () => {
    setSavingDomains(true);
    try {
      const newOnes = domainsInput.split(',').map(d => d.trim().toLowerCase().replace(/^@/, '')).filter(Boolean);
      const merged = Array.from(new Set([...allowedDomains, ...newOnes]));
      const res = await api.patch('/institution/settings', { allowedEmailDomains: merged });
      setAllowedDomains(res.data?.allowedEmailDomains || merged);
      setDomainsInput('');
      iosAlert('Allowed email domains updated');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to update settings';
      iosAlert(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setSavingDomains(false);
    }
  };

  const handleRemoveDomain = async (domain: string) => {
    const remaining = allowedDomains.filter(d => d !== domain);
    try {
      const res = await api.patch('/institution/settings', { allowedEmailDomains: remaining });
      setAllowedDomains(res.data?.allowedEmailDomains || remaining);
    } catch (err: any) {
      iosAlert('Failed to update settings');
    }
  };

  const openDeptSelector = () => {
    setShowDeptSelector(true);
    setLoadingDepts(true);
    api.get('/institution/hierarchy').then(res => {
      setDepartments(res.data);
    }).catch(err => {
      console.error(err);
      iosAlert('Failed to load departments');
    }).finally(() => {
      setLoadingDepts(false);
    });
  };

  const handleAddDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDept.trim()) return;
    setIsAdding(true);
    setError('');
    try {
      const res = await api.post('/institution/departments', { name: newDept });
      const newDeptId: string | undefined = res.data?.id;
      setNewDept('');
      iosAlert('Department added successfully!');
      load();
      // Invalidate both caches so new dept appears instantly everywhere
      window.dispatchEvent(new Event('hierarchy-updated'));
      window.dispatchEvent(new Event('dashboard-invalidate'));
      // Fire department-new with the new dept ID so navbar can show the indicator
      if (newDeptId) {
        window.dispatchEvent(new CustomEvent('department-new', { detail: { id: newDeptId } }));
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to create department';
      setError(msg);
      iosAlert(msg);
    } finally {
      setIsAdding(false);
    }
  };


  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <h2 className="dash-header-title">Institution Overview</h2>
        <p className="dash-header-subtitle">Welcome back, <span style={{ fontWeight: 600, color: 'var(--brand-primary)' }}>{user?.full_name}</span>.</p>
      </header>

      {/* Stats Grid */}
      <div className="stats-grid">
        <div 
          className="card hover-scale stat-card" 
          onClick={() => navigate(`${basePath}/directory?role=staff`)}
          style={{ cursor: 'pointer' }}
        >
          <div className="stat-icon-wrapper" style={{ background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)' }}>
            <Users size={20} />
          </div>
          <div className="stat-content">
            <p className="stat-title">Total Staffs</p>
            <h3 className="stat-value">{stats?.totalStaff || 0}</h3>
          </div>
        </div>
        <div 
          className="card hover-scale stat-card"
          onClick={() => navigate(`${basePath}/directory?role=student`)}
          style={{ cursor: 'pointer' }}
        >
          <div className="stat-icon-wrapper" style={{ background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)' }}>
            <Users size={20} />
          </div>
          <div className="stat-content">
            <p className="stat-title">Students</p>
            <h3 className="stat-value">{stats?.totalStudents || 0}</h3>
          </div>
        </div>
        <div 
          className="card hover-scale stat-card"
          onClick={() => navigate(`${basePath}/departments`)}
          style={{ cursor: 'pointer' }}
        >
          <div className="stat-icon-wrapper" style={{ background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)' }}>
            <Building2 size={20} />
          </div>
          <div className="stat-content">
            <p className="stat-title">Departments</p>
            <h3 className="stat-value">{stats?.totalDepts || 0}</h3>
          </div>
        </div>
        <div 
          className="card hover-scale stat-card"
          onClick={() => navigate(`${basePath}/subjects`)}
          style={{ cursor: 'pointer' }}
        >
          <div className="stat-icon-wrapper" style={{ background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)' }}>
            <BookOpen size={20} />
          </div>
          <div className="stat-content">
            <p className="stat-title">Total Subjects</p>
            <h3 className="stat-value">{stats?.totalSubjects || 0}</h3>
          </div>
        </div>
      </div>

      <div className="dash-content-grid" style={{ alignItems: 'stretch' }}>
        <div className="dash-main-col" style={{ display: 'flex', flexDirection: 'column' }}>
          {/* Add Department Form */}
          <div className="card" style={{ padding: '24px', flex: 1, display: 'flex', flexDirection: 'column' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.2rem', marginBottom: '20px', color: 'var(--text-primary)' }}>
              <Building2 size={20} color="#1a9488" /> Add Department
            </h3>
            
            <div style={{ flex: 1 }}>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '20px', fontSize: '0.9rem', lineHeight: 1.5 }}>
                Create a new department to organize your students, staff, and subjects under a single academic umbrella.
              </p>
            </div>

            {error && (
              <div style={{ padding: '12px', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', borderRadius: '8px', marginBottom: '16px', fontSize: '0.9rem' }}>
                {error}
              </div>
            )}
            
            <form onSubmit={handleAddDepartment} style={{ display: 'flex', gap: '12px', marginTop: 'auto' }}>
              <input
                type="text"
                placeholder="e.g. Computer Science"
                value={newDept}
                onChange={e => setNewDept(e.target.value)}
                style={{ flex: 1, padding: '12px 16px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--input-bg)', color: 'var(--text-primary)' }}
              />
              <button type="submit" disabled={isAdding || !newDept.trim()} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 24px' }}>
                <Plus size={18} /> {isAdding ? 'Adding...' : 'Add'}
              </button>
            </form>
          </div>
        </div>

        <div className="dash-side-col" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="card" style={{ padding: '24px', flex: 1, display: 'flex', flexDirection: 'column' }}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)' }}>
              <Sparkles size={20} color="#1a9488" /> Onboard Department Heads
            </h3>
            <div style={{ flex: 1 }}>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '20px', fontSize: '0.9rem', lineHeight: 1.5 }}>
                To invite a new Head of Department (HOD), navigate to the specific <strong>Department's Overview</strong> page using the sidebar. There you will find the unique 6-digit <strong>Access Code</strong> for that department to share with the HOD.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '8px', marginTop: 'auto' }}>
              <button 
                className="btn-secondary"
                style={{ width: '100%', padding: '12px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                onClick={openDeptSelector}
              >
                How to find access codes?
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: '28px', background: 'var(--bg-primary)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
          <div style={{ padding: '10px', background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)', borderRadius: '12px' }}>
            <ShieldCheck size={24} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-primary)' }}>Joining & Approvals</h3>
            <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
              New staff/HOD registrations wait for approval before they can sign in.
            </p>
          </div>
        </div>

        <div className="dash-content-grid" style={{ alignItems: 'stretch' }}>
          <div className="dash-main-col" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {pendingUsers.length === 0 ? (
              <div style={{ padding: '20px', borderRadius: '12px', border: '1px dashed var(--border-color)', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                No pending join requests. When someone registers with a department access code, they'll appear here for approval.
              </div>
            ) : (
              pendingUsers.map(u => (
                <div key={u.id} style={{ padding: '16px', borderRadius: '12px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '1rem' }}>{u.full_name}</div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Mail size={12} /> {u.email} &middot; {u.departments?.name || 'Department'}
                      </div>
                    </div>
                    <span style={{ padding: '4px 12px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', background: u.role === 'admin' ? 'rgba(255, 152, 0, 0.15)' : 'rgba(38, 166, 154, 0.15)', color: u.role === 'admin' ? '#f57c00' : 'var(--brand-primary)' }}>
                      {u.role === 'admin' ? 'HOD' : u.role}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                      onClick={() => handleReviewUser(u.id, 'approve')}
                      disabled={reviewingId === u.id}
                      className="btn-primary"
                      style={{ flex: 1, padding: '10px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '0.9rem', cursor: 'pointer', border: 'none' }}
                    >
                      {reviewingId === u.id ? <Loader2 size={16} className="spinning" /> : <UserCheck size={16} />}
                      Approve
                    </button>
                    <button
                      onClick={() => handleReviewUser(u.id, 'reject')}
                      disabled={reviewingId === u.id}
                      style={{ flex: 1, padding: '10px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '0.9rem', cursor: 'pointer', border: 'none', background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', fontWeight: 600 }}
                    >
                      <UserX size={16} /> Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="dash-side-col" style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '18px', borderRadius: '12px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', flex: 1 }}>
              <h4 style={{ margin: '0 0 8px', fontSize: '1rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Mail size={16} color="var(--brand-primary)" /> Allowed Email Domains
              </h4>
              <p style={{ margin: '0 0 16px', fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                {isInstitution
                  ? 'Only people with emails from these domains can join as staff, HOD, or students. Leave empty to allow everyone.'
                  : 'Only the institution can change this. New staff/HOD and students must use an email from these domains to join.'}
              </p>

              {allowedDomains.length === 0 ? (
                <div style={{ padding: '12px', borderRadius: '8px', border: '1px dashed var(--border-color)', color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '12px' }}>
                  No domains restricted — anyone can join.
                </div>
              ) : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                  {allowedDomains.map(d => (
                    <span key={d} style={{ padding: '6px 12px', borderRadius: '20px', background: 'rgba(38, 166, 154, 0.12)', color: 'var(--brand-primary)', fontSize: '0.85rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {d}
                      {isInstitution && (
                        <button onClick={() => handleRemoveDomain(d)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: 0, display: 'flex' }} aria-label={`Remove ${d}`}>
                          <X size={14} />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              )}

              {isInstitution && (
                <>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      placeholder="e.g. university.edu (comma separated)"
                      value={domainsInput}
                      onChange={e => setDomainsInput(e.target.value)}
                      style={{ flex: 1, padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--input-bg)', color: 'var(--text-primary)', fontSize: '0.9rem', outline: 'none' }}
                    />
                    <button onClick={handleSaveDomains} disabled={savingDomains || !domainsInput.trim()} className="btn-primary" style={{ padding: '10px 16px', borderRadius: '8px', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', border: 'none' }}>
                      {savingDomains ? <Loader2 size={16} className="spinning" /> : <Check size={16} />} Add
                    </button>
                  </div>
                  <p style={{ margin: '10px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Use the bare domain without '@'. Applies to future registrations and enrollments.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <InstitutionCharts stats={stats} timeFilter={timeFilter} setTimeFilter={setTimeFilter} />

      <div className="card" style={{ padding: '32px', background: 'var(--bg-primary)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
          <div style={{ padding: '10px', background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)', borderRadius: '12px' }}>
            <HeartPulse size={24} />
          </div>
          <h3 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-primary)' }}>Quick Links</h3>
        </div>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '24px', fontSize: '0.95rem' }}>
          Quick access to your management tools.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '16px' }}>
          <div className="card hover-scale" style={{ padding: '20px', cursor: 'pointer', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }} onClick={() => navigate(`${basePath}/insights`)}>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--brand-primary)', margin: '0 0 12px 0' }}>
              <Activity size={18} /> View Insights
            </h4>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>Analyze your institution's performance with Selaura AI.</p>
          </div>
          
          <div className="card hover-scale" style={{ padding: '20px', cursor: 'pointer', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }} onClick={() => navigate(`${basePath}/activity`)}>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--brand-primary)', margin: '0 0 12px 0' }}>
              <ClipboardList size={18} /> Recent Activity Log
            </h4>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>Track recent changes, new users, and syllabus updates.</p>
          </div>
          
          <div className="card hover-scale" style={{ padding: '20px', cursor: 'pointer', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }} onClick={() => navigate(`${basePath}/docs`)}>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--brand-primary)', margin: '0 0 12px 0' }}>
              <BookOpen size={18} /> Help & Documentation
            </h4>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>Learn how to make the most out of the Selaura Platform.</p>
          </div>
        </div>
      </div>

      {/* Department Selector Modal */}
      {showDeptSelector && createPortal(
        <div onClick={() => setShowDeptSelector(false)} style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div onClick={(e) => e.stopPropagation()} className="card animate-fade-in" style={{ width: '90%', maxWidth: '500px', background: 'var(--bg-primary)', padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-primary)' }}>Which department are you looking for?</h3>
              <button onClick={() => setShowDeptSelector(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '400px', overflowY: 'auto' }}>
              {loadingDepts ? (
                <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>Loading departments...</div>
              ) : departments.length > 0 ? (
                departments.map(dept => (
                  <div 
                    key={dept.id} 
                    className="card hover-scale"
                    onClick={() => {
                      setShowDeptSelector(false);
                      navigate(`${basePath}/department/${dept.id}`);
                    }}
                    style={{ padding: '16px', display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}
                  >
                    <div style={{ padding: '8px', borderRadius: '8px', background: 'rgba(38, 166, 154, 0.1)', color: 'var(--brand-primary)' }}>
                      <Building size={20} />
                    </div>
                    <span style={{ fontSize: '1.05rem', fontWeight: 500, color: 'var(--text-primary)' }}>{dept.name}</span>
                  </div>
                ))
              ) : (
                <div style={{ textAlign: 'center', padding: '20px', color: 'var(--text-muted)' }}>No departments found. Please add a department first.</div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
