import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Users, User, ArrowLeft, Building2, Calendar, Mail, Check, X, Clock } from 'lucide-react';
import ListSkeleton from '../components/ui/ListSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import api from '../api';
import { authStore } from '../store';

function BubbleTabs({ tabs, activeTab, onChange, className }: { tabs: { id: string, label: string }[], activeTab: string, onChange: (id: string) => void, className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [sliderStyle, setSliderStyle] = useState({ top: 0, left: 0, width: 0, height: 0, opacity: 0 });

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!containerRef.current) return;
      const activeBtn = containerRef.current.querySelector('button[data-active="true"]') as HTMLButtonElement;
      if (activeBtn) {
        activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        setSliderStyle({
          top: activeBtn.offsetTop,
          left: activeBtn.offsetLeft,
          width: activeBtn.offsetWidth,
          height: activeBtn.offsetHeight,
          opacity: 1
        });
      } else {
        setSliderStyle(prev => ({ ...prev, opacity: 0 }));
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [activeTab, tabs]);

  if (tabs.length <= 1) return null; // No need to show tabs if there's only 1 option (e.g. "All")

  return (
    <div ref={containerRef} className={className} style={{ position: 'relative', display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '4px', scrollbarWidth: 'none' }}>
      <div 
        style={{
          position: 'absolute',
          background: 'var(--brand-primary)',
          borderRadius: '12px',
          transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          ...sliderStyle,
          zIndex: 0
        }}
      />
      {tabs.map(tab => {
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            data-active={active}
            onClick={() => onChange(tab.id)}
            style={{
              position: 'relative',
              zIndex: 1,
              padding: '8px 16px',
              borderRadius: '12px',
              border: 'none',
              background: 'transparent',
              color: active ? '#fff' : 'var(--text-secondary)',
              fontWeight: 600,
              fontSize: '0.9rem',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'color 0.3s ease'
            }}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export default function UserDirectory() {
  const navigate = useNavigate();
  const currentUserRole = authStore((state) => state.user?.role) || 'institution';
  const [searchParams, setSearchParams] = useSearchParams();
  const role = searchParams.get('role');
  const departmentId = searchParams.get('departmentId');
  const statusQuery = searchParams.get('status');
  
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const yearQuery = searchParams.get('year');
  const sectionQuery = searchParams.get('section');
  const [selectedDept, setSelectedDept] = useState<string>('All');
  const [selectedYear, setSelectedYear] = useState<string>(
    yearQuery ? (yearQuery.endsWith(' Year') ? yearQuery : `${yearQuery} Year`) : 'All'
  );
  const [selectedSection, setSelectedSection] = useState<string>(
    sectionQuery ? (sectionQuery.startsWith('Section ') ? sectionQuery : `Section ${sectionQuery}`) : 'All'
  );

  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    let url = `/institution/users?role=${role || ''}`;
    if (departmentId) url += `&departmentId=${departmentId}`;
    if (statusQuery) url += `&status=${statusQuery}`;
    
    api.get(url)
      .then(res => setUsers(res.data))
      .catch(err => console.error(err))
      .finally(() => setLoading(false));
  }, [role, departmentId, statusQuery]);

  const isPendingFilter = statusQuery === 'pending';
  const canApprove = currentUserRole === 'institution' || currentUserRole === 'admin';

  const handleReview = async (userId: string, action: 'approve' | 'reject') => {
    if (reviewing) return;
    setReviewing(userId);
    try {
      await api.post(`/auth/users/${userId}/${action}`);
      setUsers(prev => prev.filter(u => u.id !== userId));
    } catch (err: any) {
      const msg = err.response?.data?.message || `${action} failed`;
      alert(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setReviewing(null);
    }
  };

  const isStudentView = role === 'student';

  const getUserEnrollments = (user: any) => {
    return user.student_enrollments?.map((e: any) => {
      if (!e.subjects) return null;
      return { ...e.subjects, section: e.section };
    }).filter(Boolean) || [];
  };

  const getDepts = () => {
    if (departmentId) return [];
    const depts = new Set<string>();
    users.forEach(u => {
      const enrs = getUserEnrollments(u);
      if (enrs.length === 0) depts.add('Unassigned');
      enrs.forEach((sub: any) => depts.add(sub.departments?.name || 'Unassigned'));
    });
    return ['All', ...Array.from(depts).sort()];
  };

  const getYears = () => {
    const years = new Set<string>();
    users.forEach(u => {
      const enrs = getUserEnrollments(u);
      const relevantEnrs = (!departmentId && selectedDept !== 'All') 
        ? enrs.filter((sub: any) => (sub.departments?.name || 'Unassigned') === selectedDept)
        : enrs;
      
      if (relevantEnrs.length === 0) {
        if (selectedDept === 'All' || selectedDept === 'Unassigned') years.add('Unassigned');
      }
      relevantEnrs.forEach((sub: any) => years.add(sub.year ? `${sub.year} Year` : 'Unassigned'));
    });
    return ['All', ...Array.from(years).sort()];
  };

  const getSections = () => {
    const sections = new Set<string>();
    users.forEach(u => {
      const enrs = getUserEnrollments(u);
      const relevantEnrs = enrs.filter((sub: any) => {
        const dMatch = departmentId || selectedDept === 'All' || (sub.departments?.name || 'Unassigned') === selectedDept;
        const yMatch = selectedYear === 'All' || (sub.year ? `${sub.year} Year` : 'Unassigned') === selectedYear;
        return dMatch && yMatch;
      });

      if (relevantEnrs.length === 0) {
        if (selectedYear === 'All' || selectedYear === 'Unassigned') sections.add('Unassigned');
      }
      relevantEnrs.forEach((sub: any) => sections.add(sub.section ? `Section ${sub.section}` : 'Unassigned'));
    });
    return ['All', ...Array.from(sections).sort()];
  };

  const depts = isStudentView ? getDepts() : [];
  const years = isStudentView ? getYears() : [];
  const sections = isStudentView ? getSections() : [];

  useEffect(() => {
    if (!loading && depts.length > 0 && !depts.includes(selectedDept)) setSelectedDept('All');
  }, [depts, selectedDept, loading]);
  useEffect(() => {
    if (!loading && years.length > 0 && !years.includes(selectedYear)) setSelectedYear('All');
  }, [years, selectedYear, loading]);
  useEffect(() => {
    if (!loading && sections.length > 0 && !sections.includes(selectedSection)) setSelectedSection('All');
  }, [sections, selectedSection, loading]);

  const filteredUsers = isStudentView ? users.filter(u => {
    const enrs = getUserEnrollments(u);
    if (enrs.length === 0) {
       const dMatch = departmentId || selectedDept === 'All' || selectedDept === 'Unassigned';
       const yMatch = selectedYear === 'All' || selectedYear === 'Unassigned';
       const sMatch = selectedSection === 'All' || selectedSection === 'Unassigned';
       return dMatch && yMatch && sMatch;
    }
    return enrs.some((sub: any) => {
      const dMatch = departmentId || selectedDept === 'All' || (sub.departments?.name || 'Unassigned') === selectedDept;
      const yMatch = selectedYear === 'All' || (sub.year ? `${sub.year} Year` : 'Unassigned') === selectedYear;
      const sMatch = selectedSection === 'All' || (sub.section ? `Section ${sub.section}` : 'Unassigned') === selectedSection;
      return dMatch && yMatch && sMatch;
    });
  }) : users;

  const roleTitle = role === 'staff' ? 'Staff Directory' : role === 'student' ? 'Student Directory' : 'User Directory';

  return (
    <div className="animate-fade-in" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '32px' }}>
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
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h2 className="dash-header-title" style={{ 
              margin: 0, 
              fontSize: '2.2rem', 
              fontWeight: 800, 
              fontFamily: "'Inter', 'Segoe UI', sans-serif",
              letterSpacing: '-0.03em',
              color: 'var(--text-primary)'
            }}>
              {roleTitle}
            </h2>
            {loading || !showSkeleton ? null : (
              <p className="dash-header-subtitle" style={{ margin: '8px 0 0 0', fontSize: '1.05rem', color: 'var(--text-secondary)' }}>Viewing {filteredUsers.length} registered {role || 'user'}s</p>
            )}
          </div>
        </div>
      </header>

      {!isStudentView && (
        <div className="card" style={{ padding: '8px', display: 'flex', gap: '8px', background: 'var(--bg-secondary)', width: 'fit-content' }}>
          <button
            onClick={() => { if (statusQuery) setSearchParams(prev => { const next = new URLSearchParams(prev); next.delete('status'); return next; }); }}
            data-active={!statusQuery}
            style={{
              padding: '8px 20px', borderRadius: '10px', border: 'none', cursor: 'pointer',
              fontWeight: 600, fontSize: '0.9rem', whiteSpace: 'nowrap',
              background: !statusQuery ? 'var(--brand-primary)' : 'transparent',
              color: !statusQuery ? '#fff' : 'var(--text-secondary)'
            }}
          >
            All Members
          </button>
          <button
            onClick={() => { if (statusQuery !== 'pending') setSearchParams({ role: role || 'staff', status: 'pending' }); }}
            data-active={isPendingFilter}
            style={{
              padding: '8px 20px', borderRadius: '10px', border: 'none', cursor: 'pointer',
              fontWeight: 600, fontSize: '0.9rem', whiteSpace: 'nowrap',
              display: 'flex', alignItems: 'center', gap: '6px',
              background: isPendingFilter ? 'rgba(255, 176, 0, 0.2)' : 'transparent',
              color: isPendingFilter ? '#e08a00' : 'var(--text-secondary)'
            }}
          >
            <Clock size={14} /> Pending Approval
          </button>
        </div>
      )}

      {isStudentView && (depts.length > 2 || years.length > 2 || sections.length > 2) && (
        <div className="card" style={{ padding: '16px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {!departmentId && depts.length > 2 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', fontWeight: 600, minWidth: 'min(80px, 100%)' }}>Department:</span>
              <BubbleTabs tabs={depts.map(d => ({ id: d, label: d }))} activeTab={selectedDept} onChange={setSelectedDept} />
            </div>
          )}
          {years.length > 2 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', fontWeight: 600, minWidth: 'min(80px, 100%)' }}>Year:</span>
              <BubbleTabs tabs={years.map(y => ({ id: y, label: y }))} activeTab={selectedYear} onChange={setSelectedYear} />
            </div>
          )}
          {sections.length > 2 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', fontWeight: 600, minWidth: 'min(80px, 100%)' }}>Section:</span>
              <BubbleTabs tabs={sections.map(s => ({ id: s, label: s }))} activeTab={selectedSection} onChange={setSelectedSection} />
            </div>
          )}
        </div>
      )}

      {loading ? (showSkeleton ? <ListSkeleton count={5} /> : null) : filteredUsers.length > 0 ? (
        <div className="card" style={{ padding: 0, overflow: 'hidden', background: 'var(--bg-secondary)' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {filteredUsers.map((user, idx) => (
              <div 
                key={user.id} 
                style={{ 
                  display: 'flex', alignItems: 'flex-start', gap: '16px', padding: '20px', 
                  borderBottom: idx === filteredUsers.length - 1 ? 'none' : '1px solid var(--border-color)',
                  background: 'var(--bg-primary)',
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ flex: '1 1 200px', display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0 }}>
                  <h3 
                    onClick={() => navigate(`/${currentUserRole}/user/${user.id}`)}
                    className="hover-underline"
                    style={{ margin: 0, fontSize: '1.1rem', color: 'var(--brand-primary)', fontWeight: 600, cursor: 'pointer' }}
                  >
                    {user.full_name}
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                      <Mail size={14} color="var(--brand-primary)" style={{ flexShrink: 0 }} /> <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</span>
                    </p>
                    {user.departments && (
                      <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Building2 size={14} color="var(--brand-primary)" style={{ flexShrink: 0 }} /> {isMobile && user.departments.name ? user.departments.name.split(' ').map((w: string) => w[0]).join('').toUpperCase() : (user.departments?.name || 'Department')}
                      </p>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ 
                    padding: '6px 12px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px',
                    background: user.role === 'admin' ? 'rgba(255, 152, 0, 0.15)' : 'rgba(38, 166, 154, 0.15)',
                    color: user.role === 'admin' ? '#f57c00' : 'var(--brand-primary)'
                  }}>
                    {user.role === 'admin' ? 'HOD' : user.role}
                  </span>
                  {user.status === 'pending' && (
                    <span style={{ 
                      padding: '6px 12px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px',
                      background: 'rgba(255, 176, 0, 0.15)', color: '#e08a00', whiteSpace: 'nowrap'
                    }}>
                      Pending
                    </span>
                  )}
                </div>

                {user.status === 'pending' && canApprove && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
                    <button
                      onClick={() => handleReview(user.id, 'approve')}
                      disabled={reviewing === user.id}
                      style={{
                        flex: 1, padding: '10px 16px', borderRadius: '10px', border: 'none', cursor: 'pointer',
                        fontWeight: 600, fontSize: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                        background: 'rgba(38, 166, 154, 0.12)', color: 'var(--brand-primary)'
                      }}
                    >
                      <Check size={16} /> {reviewing === user.id ? 'Approving...' : 'Approve'}
                    </button>
                    <button
                      onClick={() => handleReview(user.id, 'reject')}
                      disabled={reviewing === user.id}
                      style={{
                        flex: 1, padding: '10px 16px', borderRadius: '10px', border: 'none', cursor: 'pointer',
                        fontWeight: 600, fontSize: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                        background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444'
                      }}
                    >
                      <X size={16} /> {reviewing === user.id ? 'Reviewing...' : 'Reject'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="card" style={{ padding: '80px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '20px', background: 'var(--bg-secondary)', border: '1px dashed var(--border-color)', boxShadow: 'none' }}>
          <div style={{ width: '100%', maxWidth: '64px', height: '64px', borderRadius: '16px', background: 'var(--bg-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', marginBottom: '4px', border: '1px solid var(--border-color)' }}>
            <Users size={32} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--text-primary)', fontWeight: 600 }}>{isPendingFilter ? 'No pending approvals' : `No ${role}s found`}</h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)', maxWidth: '400px', lineHeight: 1.6, fontSize: '0.95rem' }}>
              {isPendingFilter
                ? 'There are no join requests waiting for review right now.'
                : `It looks like there are no users matching these criteria yet. When new ${role}s join, they will appear here automatically.`}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
