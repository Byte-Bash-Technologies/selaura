import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Users, BookOpen, Layers, Target, Activity, Calendar, Sparkles, ClipboardList, Download, Copy, Check, ArrowLeft, Link2 } from 'lucide-react';
import { authStore } from '../store';
import api from '../api';
import PageSkeleton from '../components/ui/PageSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import { generateOverviewReport } from '../utils/pdfGenerator';
import OverviewCharts from '../components/ui/OverviewCharts';

export default function DepartmentOverview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [timeFilter, setTimeFilter] = useState('All Time');
  const [copiedLink, setCopiedLink] = useState(false);
  const user = authStore(s => s.user);
  const basePath = user?.role === 'admin' ? '/admin' : '/institution';

  const inviteLink = user?.role === 'institution'
    ? `${window.location.origin}/login?mode=register&type=hod&code=${data.accessCode}`
    : `${window.location.origin}/teacher-join?code=${data.accessCode}`;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setData({ name: 'Department' });
    Promise.all([
      api.get(`/institution/analytics?nodeType=department&nodeId=${id}`, { params: { timeFilter } }),
      api.get(`/institution/departments`)
    ])
      .then(([analyticsRes, deptsRes]) => {
        if (cancelled) return;
        const dept = deptsRes.data.find((d: any) => d.id === id);
        setData({
          name: dept?.name || 'Department',
          accessCode: dept?.access_code || 'Pending...',
          ...analyticsRes.data.stats,
          aiInsights: analyticsRes.data.aiInsights,
          ...analyticsRes.data.metadata,
          chartData: analyticsRes.data.chartData
        });
      })
      .catch(err => {
        if (cancelled) return;
        console.error(err);
        setData({ name: 'Department', error: true });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [id, timeFilter]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inviteLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  if (loading) {
    return showSkeleton ? <PageSkeleton /> : null;
  }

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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <h2 className="dash-header-title">{data.name} Overview</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  Access Code: <strong style={{ color: 'var(--brand-primary)', letterSpacing: '1px' }}>{data.accessCode}</strong>
                </span>
                <button 
                  onClick={handleCopyLink}
                  className="btn-secondary"
                  style={{ padding: '4px 10px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                  title={user?.role === 'institution' ? 'Copy HOD Invite Link' : 'Copy Teacher Invite Link'}
                >
                  {copiedLink ? <Check size={14} /> : <Copy size={14} />}
                  {copiedLink ? 'Copied' : (user?.role === 'institution' ? 'Invite HOD' : 'Invite Teacher')}
                </button>
              </div>
          </div>
          <button className="btn-minimal btn-download-mobile" onClick={() => generateOverviewReport(data, 'Department')} style={{ flexShrink: 0 }}>
              <Download size={18} /> <span className="hide-text-mobile">Download PDF</span>
          </button>
        </div>
      </header>

      {/* Stats Grid */}
      <div className="stats-grid">
        <div 
          className="card hover-scale stat-card"
          onClick={() => navigate(`${basePath}/directory?role=staff&departmentId=${id}`)}
          style={{ cursor: 'pointer' }}
        >
          <div className="stat-icon-wrapper" style={{ background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)' }}>
            <Users size={20} />
          </div>
          <div className="stat-content">
            <p className="stat-title">Total Staff</p>
            <h3 className="stat-value">{data.totalStaff || 0}</h3>
          </div>
        </div>
        
        <div 
          className="card hover-scale stat-card"
          onClick={() => navigate(`${basePath}/directory?role=student&departmentId=${id}`)}
          style={{ cursor: 'pointer' }}
        >
          <div className="stat-icon-wrapper" style={{ background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)' }}>
            <Users size={20} />
          </div>
          <div className="stat-content">
            <p className="stat-title">Students</p>
            <h3 className="stat-value">{data.totalStudents || 0}</h3>
          </div>
        </div>

        <div 
          className="card hover-scale stat-card"
          onClick={() => navigate(`${basePath}/subjects?departmentId=${id}`)}
          style={{ cursor: 'pointer' }}
        >
          <div className="stat-icon-wrapper" style={{ background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)' }}>
            <BookOpen size={20} />
          </div>
          <div className="stat-content">
            <p className="stat-title">Subjects</p>
            <h3 className="stat-value">{data.totalSubjects || 0}</h3>
          </div>
        </div>

        <div className="card hover-scale stat-card">
          <div className="stat-icon-wrapper" style={{ background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)' }}>
            <ClipboardList size={20} />
          </div>
          <div className="stat-content">
            <p className="stat-title">Assessments</p>
            <h3 className="stat-value">{data.totalAssessments || 0}</h3>
          </div>
        </div>

        <div className="card hover-scale stat-card">
          <div className="stat-icon-wrapper" style={{ background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)' }}>
            <Target size={20} />
          </div>
          <div className="stat-content">
            <p className="stat-title">Assignments</p>
            <h3 className="stat-value">{data.totalAssignments || 0}</h3>
          </div>
        </div>
        

      </div>

      <div className="dash-content-grid">
        {/* Access Code Card */}
        <div className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px', fontSize: '1.1rem', color: 'var(--text-primary)', fontWeight: 600 }}>
            <Sparkles size={18} color="#1a9488" />
            Onboarding Access Code
          </h3>
          
          <p style={{ color: 'var(--text-secondary)', marginBottom: '20px', fontSize: '0.9rem', lineHeight: 1.5, flex: 1 }}>
            Share this secure code with your Head of Department (HOD) or Teachers. They'll use it to register and automatically join <strong>{data.name}</strong>.
          </p>
          
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <div style={{ 
              flex: 1,
              background: 'var(--bg-secondary)', 
              border: '1px solid var(--border-color)',
              padding: '12px 16px', 
              borderRadius: '8px', 
              fontSize: '1.25rem', 
              fontWeight: 700,
              letterSpacing: '0.1em',
              color: 'var(--text-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: 'monospace'
            }}>
              {data.accessCode || 'N/A'}
            </div>
            
            {data.accessCode && data.accessCode !== 'Pending...' && (
              <button 
                onClick={async () => {
                  await navigator.clipboard.writeText(data.accessCode);
                  import('../utils/iosAlerts').then(m => m.iosAlert('Access Code copied to clipboard!'));
                }}
                className="btn-secondary"
                style={{ 
                  height: '100%',
                  padding: '0 16px', 
                  borderRadius: '8px', 
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                title="Copy Access Code"
              >
                <ClipboardList size={18} />
              </button>
            )}
          </div>
        </div>

        {/* Invite Link Card */}
        <div className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)', marginBottom: '12px', fontSize: '1.1rem', fontWeight: 600 }}>
            <Link2 size={18} color="#1a9488" />
            {user?.role === 'institution' ? 'HOD Invite Link' : 'Teacher Invite Link'}
          </h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', fontSize: '0.9rem', lineHeight: 1.5, flex: 1 }}>
            Share this link with your {user?.role === 'institution' ? 'Head of Department' : 'Teacher'}. The access code is pre-filled, so they can join <strong>{data.name}</strong> in one click.
          </p>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'stretch' }}>
            <div style={{
              flex: 1,
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              padding: '12px 16px',
              borderRadius: '8px',
              fontSize: '0.8rem',
              color: 'var(--text-primary)',
              wordBreak: 'break-all',
              display: 'flex',
              alignItems: 'center',
              lineHeight: 1.4
            }}>
              {inviteLink}
            </div>
            {data.accessCode && data.accessCode !== 'Pending...' && (
              <button
                onClick={handleCopyLink}
                className="btn-secondary"
                style={{ padding: '0 18px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                title="Copy Invite Link"
              >
                {copiedLink ? <Check size={16} /> : <Copy size={16} />}
              </button>
            )}
          </div>
        </div>
      </div>
      
      <OverviewCharts chartData={data.chartData} timeFilter={timeFilter} onTimeFilterChange={setTimeFilter} />
    </div>
  );
}
