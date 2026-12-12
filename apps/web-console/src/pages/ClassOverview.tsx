import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Users, Layers, BookOpen, ClipboardList, Target, CheckCircle, Award, Sparkles, ChevronDown, ChevronRight, FileText, Download } from 'lucide-react';
import PageSkeleton from '../components/ui/PageSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import api from '../api';
import { generateOverviewReport } from '../utils/pdfGenerator';
import OverviewCharts from '../components/ui/OverviewCharts';

export default function ClassOverview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [timeFilter, setTimeFilter] = useState('All Time');
  const [expandedSubjects, setExpandedSubjects] = useState<Set<string>>(new Set());

  const basePath = window.location.pathname.startsWith('/admin') ? '/admin' : '/institution';
  const parts = id?.split('-') || [];
  const deptId = parts.length >= 5 ? parts.slice(0, 5).join('-') : '';
  const rawYear = parts.length > 5 ? parts[5] : '';
  const yearName = rawYear && rawYear !== 'General' ? rawYear : '';
  const rawClass = parts.length > 6 ? parts.slice(6).join('-') : '';
  const className = rawClass === 'General Class' ? '' : rawClass;

  const handleStudentsClick = () => {
    navigate(`${basePath}/directory?role=student&departmentId=${deptId}&year=${encodeURIComponent(yearName)}&section=${encodeURIComponent(className)}`);
  };

  const loadedKey = `${id}|${timeFilter}`;
  const cacheRef = useRef(new Map<string, any>());

  useEffect(() => {
    const cached = cacheRef.current.get(loadedKey);
    if (cached) {
      setData(cached);
      setLoading(false);
      return;
    }
    // Guard against the A→B navigation race: a stale response for a previous
    // id must never render over the newly selected node.
    let cancelled = false;
    setLoading(true);
    api.get(`/institution/analytics?nodeType=class&nodeId=${id}`, { params: { timeFilter } })
      .then(res => {
        if (cancelled) return;
        const payload = {
          name: res.data.nodeName || 'Class',
          ...res.data.stats,
          aiInsights: res.data.aiInsights,
          ...res.data.metadata,
          chartData: res.data.chartData
        };
        cacheRef.current.set(loadedKey, payload);
        setData(payload);
      })
      .catch(err => {
        if (cancelled) return;
        console.error(err);
        const payload = { name: 'Class', error: true };
        cacheRef.current.set(loadedKey, payload);
        setData(payload);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [loadedKey, id, timeFilter]);

  if (loading) {
    return showSkeleton ? <PageSkeleton /> : null;
  }

  return (
    <div className="animate-fade-in" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '32px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <h2 className="dash-header-title">{data.name} Overview</h2>
        </div>
        <button className="btn-minimal btn-download-mobile" onClick={() => generateOverviewReport(data, 'Class')} style={{ flexShrink: 0 }}>
            <Download size={18} /> <span className="hide-text-mobile">Download PDF</span>
        </button>
      </header>

      {/* Stats Grid */}
      <div className="stats-grid">
        <div className="card hover-scale stat-card">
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
          onClick={handleStudentsClick}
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
          onClick={() => navigate(`${basePath}/subjects?departmentId=${deptId}&year=${encodeURIComponent(yearName)}&search=${encodeURIComponent(className)}`)}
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

      <div className="card" style={{ padding: '24px', background: 'var(--bg-primary)' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1a9488', marginBottom: '16px', fontSize: '1.2rem' }}>
          <Sparkles size={20} /> Class Insights
        </h3>
        <div style={{ color: 'var(--text-secondary)', lineHeight: 1.6, fontSize: '0.95rem', whiteSpace: 'pre-wrap' }}>
          {data.aiInsights}
        </div>
      </div>
      
      <OverviewCharts chartData={data.chartData} timeFilter={timeFilter} onTimeFilterChange={setTimeFilter} />
    </div>
  );
}
