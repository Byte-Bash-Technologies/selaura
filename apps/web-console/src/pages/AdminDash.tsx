import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, UserPlus, Sparkles, ClipboardList, Activity, BookOpen, HeartPulse, Building, Link as LinkIcon, UserCheck } from 'lucide-react';
import api, { API_BASE_URL } from '../api';
import { authStore } from '../store';
import { iosAlert } from '../utils/iosAlerts';
import { Loader2 } from 'lucide-react';
import { Skeleton } from '../components/ui/Skeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import OverviewCharts from '../components/ui/OverviewCharts';

export default function AdminDash() {
  const navigate = useNavigate();
  const user = authStore((s) => s.user);
  
  const [data, setData] = useState<any>(null);
  const [department, setDepartment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [timeFilter, setTimeFilter] = useState('All Time');
  const [pendingTeachers, setPendingTeachers] = useState<any[]>([]);

  const load = async () => {
    try {
      const [analyticsRes, deptRes, teachersRes] = await Promise.all([
        api.get('/institution/analytics?nodeType=institution', { params: { timeFilter } }),
        api.get('/admin/my-department'),
        api.get('/admin/users?role=teacher')
      ]);
      setData({
        ...analyticsRes.data.stats,
        chartData: analyticsRes.data.chartData
      });
      setDepartment(deptRes.data);
      setPendingTeachers((teachersRes.data || []).filter((t: any) => t.status === 'pending'));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [timeFilter]);

  if (loading) {
    return showSkeleton ? (
      <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
        <header style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Skeleton width={300} height={36} />
          <Skeleton width={200} height={20} />
        </header>

        <div className="stats-grid">
          {[1, 2, 3].map(i => (
            <div key={i} className="card stat-card" style={{ display: 'flex', gap: '16px' }}>
              <Skeleton circle width={48} height={48} />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', justifyContent: 'center' }}>
                <Skeleton width="60%" height={16} />
                <Skeleton width="40%" height={28} />
              </div>
            </div>
          ))}
        </div>

        <div className="dash-content-grid" style={{ alignItems: 'stretch' }}>
          <div className="card dash-main-col" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Skeleton width="40%" height={28} />
            <Skeleton width="100%" height={16} />
            <Skeleton width="90%" height={16} />
            <Skeleton width="100%" height={48} borderRadius={8} />
          </div>
          <div className="card dash-side-col" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Skeleton width="50%" height={28} />
            <Skeleton width="100%" height={16} />
            <Skeleton width="80%" height={16} />
            <Skeleton width="100%" height={48} borderRadius={8} />
          </div>
        </div>
      </div>
    ) : null;
  }

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <h2 className="dash-header-title">{department?.name ? `${department.name} Overview` : 'HOD Workspace'}</h2>
          {department?.name && (
            <span style={{ 
              fontSize: '0.9rem', 
              padding: '6px 14px', 
              background: 'rgba(38, 166, 154, 0.15)', 
              color: 'var(--brand-primary)', 
              border: '1px solid rgba(38, 166, 154, 0.3)',
              borderRadius: '999px', 
              fontWeight: 700, 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '6px',
              letterSpacing: '0.02em'
            }}>
              <Building size={16} /> HOD Workspace
            </span>
          )}
        </div>
        <p className="dash-header-subtitle">
          Welcome back, <span style={{ fontWeight: 600, color: 'var(--brand-primary)' }}>{user?.full_name}</span>.
        </p>
      </header>

      {/* Stats Grid */}
      <div className="stats-grid">
        <div 
          className="card hover-scale stat-card" 
          onClick={() => navigate(`/admin/directory?role=staff`)}
          style={{ cursor: 'pointer' }}
        >
          <div className="stat-icon-wrapper" style={{ background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)' }}>
            <Users size={20} />
          </div>
          <div className="stat-content">
            <p className="stat-title">Total Staffs</p>
            <h3 className="stat-value">{data?.totalStaff || 0}</h3>
          </div>
        </div>
        <div 
          className="card hover-scale stat-card"
          onClick={() => navigate(`/admin/directory?role=student`)}
          style={{ cursor: 'pointer' }}
        >
          <div className="stat-icon-wrapper" style={{ background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)' }}>
            <Users size={20} />
          </div>
          <div className="stat-content">
            <p className="stat-title">Students</p>
            <h3 className="stat-value">{data?.totalStudents || 0}</h3>
          </div>
        </div>
        <div 
          className="card hover-scale stat-card"
          onClick={() => navigate(`/admin/subjects`)}
          style={{ cursor: 'pointer' }}
        >
          <div className="stat-icon-wrapper" style={{ background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)' }}>
            <BookOpen size={20} />
          </div>
          <div className="stat-content">
            <p className="stat-title">Total Subjects</p>
            <h3 className="stat-value">{data?.totalSubjects || 0}</h3>
          </div>
        </div>
      </div>

      <div className="dash-content-grid" style={{ alignItems: 'stretch' }}>
        <div className="dash-main-col" style={{ display: 'flex', flexDirection: 'column' }}>
          {/* Onboard Teachers Card */}
          <div className="card" style={{ padding: '24px', flex: 1, display: 'flex', flexDirection: 'column' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.2rem', marginBottom: '20px', color: 'var(--text-primary)' }}>
              <UserPlus size={20} color="var(--brand-primary)" /> Onboard Teachers
            </h3>
            
            <div style={{ flex: 1 }}>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '20px', fontSize: '0.9rem', lineHeight: 1.5 }}>
                Invite teachers to join your department. Share your unique <strong>Teacher Code</strong> with them. They will use this code during registration to automatically join your department and start managing classes.
              </p>
            </div>
            
            <div style={{ display: 'flex', gap: '8px', marginTop: 'auto' }}>
              <div style={{ 
                flex: 1, 
                padding: '12px', 
                background: 'var(--input-bg)', 
                color: 'var(--text-primary)', 
                borderRadius: '8px', 
                fontSize: '1.2rem', 
                fontWeight: 700,
                letterSpacing: '0.1em',
                textAlign: 'center',
                border: '1px solid var(--border-color)',
                opacity: department?.teacher_code ? 1 : 0.5
              }}>
                {department?.teacher_code || 'Not Set'}
              </div>
              <button 
                onClick={async () => {
                  if (!department?.teacher_code) return;
                  await navigator.clipboard.writeText(department.teacher_code);
                  iosAlert('Teacher Code copied to clipboard!');
                }}
                className="btn-secondary"
                style={{ padding: '12px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                title="Copy Teacher Code"
                disabled={!department?.teacher_code}
              >
                <ClipboardList size={18} />
              </button>
            </div>
          </div>
        </div>

        <div className="dash-side-col" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="card" style={{ padding: '24px', flex: 1, display: 'flex', flexDirection: 'column' }}>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)' }}>
              <LinkIcon size={20} color="var(--brand-primary)" /> Teacher Invite Link
            </h3>
            <div style={{ flex: 1 }}>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '20px', fontSize: '0.9rem', lineHeight: 1.5 }}>
                Share this direct link with teachers. When they click it, they will be automatically prompted to join your department.
              </p>
            </div>
            
            <div style={{ display: 'flex', gap: '8px', marginTop: 'auto' }}>
              <div style={{ 
                flex: 1,
                padding: '12px', 
                background: 'var(--input-bg)', 
                color: 'var(--text-primary)', 
                borderRadius: '8px', 
                fontSize: '0.85rem', 
                border: '1px solid var(--border-color)',
                wordBreak: 'break-all',
                display: 'flex',
                alignItems: 'center',
                opacity: department?.teacher_code ? 1 : 0.5
              }}>
                {department?.teacher_code ? `${API_BASE_URL}/invite/teacher?code=${department.teacher_code}` : 'Invite link not available'}
              </div>
              <button 
                onClick={async () => {
                  if (!department?.teacher_code) return;
                  const link = `${API_BASE_URL}/invite/teacher?code=${department.teacher_code}`;
                  await navigator.clipboard.writeText(link);
                  iosAlert('Teacher Invite Link copied to clipboard!');
                }}
                className="btn-secondary"
                style={{ padding: '12px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                title="Copy Invite Link"
                disabled={!department?.access_code}
              >
                <ClipboardList size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Platform Resources & Quick Actions */}
      <div className="card" style={{ padding: '32px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px' }}>
          <div style={{ padding: '10px', background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)', borderRadius: '12px' }}>
            <HeartPulse size={24} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--text-primary)' }}>Quick Links</h3>
            <p style={{ margin: '4px 0 0 0', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Quick access to your department management tools.</p>
          </div>
        </div>
        
        <div className="dash-content-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px' }}>
          <div className="card hover-scale" style={{ padding: '20px', cursor: 'pointer' }} onClick={() => navigate('/admin/approvals')}>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1a9488', margin: '0 0 8px 0' }}>
              <UserCheck size={18} /> Approval Requests
              {pendingTeachers.length > 0 && (
                <span style={{
                  marginLeft: 'auto', padding: '2px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700,
                  background: 'rgba(255, 176, 0, 0.15)', color: '#e08a00'
                }}>
                  {pendingTeachers.length}
                </span>
              )}
            </h4>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Review and approve teacher join requests.</p>
          </div>

          <div className="card hover-scale" style={{ padding: '20px', cursor: 'pointer' }} onClick={() => navigate(`/admin/insights`)}>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1a9488', margin: '0 0 8px 0' }}>
              <Activity size={18} /> View Insights
            </h4>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Analyze your department's performance with Selaura AI.</p>
          </div>
          
          <div className="card hover-scale" style={{ padding: '20px', cursor: 'pointer' }} onClick={() => navigate(`/admin/activity`)}>
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1a9488', margin: '0 0 8px 0' }}>
              <ClipboardList size={18} /> Recent Activity Log
            </h4>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Track recent changes, new users, and syllabus updates.</p>
          </div>

          <div 
            className="card hover-scale" 
            style={{ padding: '20px', cursor: 'pointer' }}
            onClick={() => navigate(`/admin/docs`)}
          >
            <h4 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1a9488', margin: '0 0 8px 0' }}>
              <BookOpen size={18} /> Help & Documentation
            </h4>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Learn how to make the most out of the Selaura Platform.</p>
          </div>
        </div>
      </div>
      <OverviewCharts chartData={data?.chartData} timeFilter={timeFilter} onTimeFilterChange={setTimeFilter} />
    </div>
  );
}
