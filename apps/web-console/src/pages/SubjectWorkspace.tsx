import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { BookOpen, ClipboardList, Target, FileText, CheckCircle, Users, MessageSquare, Sparkles, Eye, Download } from 'lucide-react';
import ListSkeleton from '../components/ui/ListSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import api from '../api';
import { generateOverviewReport } from '../utils/pdfGenerator';
import OverviewCharts from '../components/ui/OverviewCharts';
import PageSkeleton from '../components/ui/PageSkeleton';

export default function SubjectWorkspace() {
  const { id } = useParams();
  const [data, setData] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [timeFilter, setTimeFilter] = useState('All Time');
  const [activeTab, setActiveTab] = useState('overview');
  const tabsRef = useRef<HTMLDivElement>(null);
  const [sliderStyle, setSliderStyle] = useState({ left: 0, width: 0, opacity: 0 });
  const navigate = useNavigate();

  const [assignments, setAssignments] = useState<any[]>([]);
  const [assessments, setAssessments] = useState<any[]>([]);
  const [loadingAssignments, setLoadingAssignments] = useState(false);
  const [loadingAssessments, setLoadingAssessments] = useState(false);
  const showAssignmentsSkeleton = useDelayedLoading(loadingAssignments);
  const showAssessmentsSkeleton = useDelayedLoading(loadingAssessments);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!tabsRef.current) return;
      const activeBtn = tabsRef.current.querySelector('button[data-active="true"]') as HTMLButtonElement;
      if (activeBtn) {
        setSliderStyle({
          left: activeBtn.offsetLeft,
          width: activeBtn.offsetWidth,
          opacity: 1
        });
        const container = tabsRef.current;
        const scrollLeft = activeBtn.offsetLeft - (container.offsetWidth / 2) + (activeBtn.offsetWidth / 2);
        container.scrollTo({ left: scrollLeft, behavior: 'smooth' });
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [activeTab]);

  useEffect(() => {
    let cancelled = false;
    api.get(`/institution/analytics?nodeType=subject&nodeId=${id}`, { params: { timeFilter } })
      .then(res => {
        if (cancelled) return;
        setData({
          name: res.data.nodeName || 'Subject',
          ...res.data.stats,
          aiInsights: res.data.aiInsights,
          ...res.data.metadata,
          chartData: res.data.chartData
        });
      })
      .catch(err => {
        if (cancelled) return;
        console.error(err);
        setData({ name: 'Subject', error: true });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [id, timeFilter]);

  useEffect(() => {
    let cancelled = false;
    if (activeTab === 'assignments' && assignments.length === 0) {
      setLoadingAssignments(true);
      api.get(`/assignments/subject/${id}`)
        .then(res => { if (!cancelled) setAssignments(res.data); })
        .finally(() => { if (!cancelled) setLoadingAssignments(false); });
    } else if (activeTab === 'assessments' && assessments.length === 0) {
      setLoadingAssessments(true);
      api.get(`/assessments/subject/${id}`)
        .then(res => { if (!cancelled) setAssessments(res.data); })
        .finally(() => { if (!cancelled) setLoadingAssessments(false); });
    }
    return () => { cancelled = true; };
  }, [activeTab, id]);

  const tabs = [
    { id: 'overview', label: 'Overview', icon: <BookOpen size={16} /> },
    { id: 'assignments', label: 'Assignments', icon: <ClipboardList size={16} /> },
    { id: 'assessments', label: 'Assessments', icon: <Target size={16} /> },
  ];

  return (
    <div className="animate-fade-in" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <h2 className="dash-header-title">{data.name} Overview</h2>
        </div>
        <button className="btn-minimal btn-download-mobile" onClick={() => generateOverviewReport(data, 'Subject')} style={{ flexShrink: 0 }}>
            <Download size={18} /> <span className="hide-text-mobile">Download PDF</span>
        </button>
      </header>

      {/* Tabs */}
      <div style={{ paddingBottom: '16px' }}>
        <div ref={tabsRef} style={{ display: 'inline-flex', width: 'max-content', background: 'var(--bg-secondary)', padding: '6px', borderRadius: '16px', maxWidth: '100%', overflowX: 'auto', WebkitOverflowScrolling: 'touch', scrollbarWidth: 'none', msOverflowStyle: 'none', gap: '8px', position: 'relative' }}>
          <div style={{
            position: 'absolute', top: 6, height: 'calc(100% - 12px)', left: sliderStyle.left, width: sliderStyle.width, opacity: sliderStyle.opacity,
            background: 'var(--brand-primary)', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', transition: 'all 0.4s cubic-bezier(0.25, 1, 0.3, 1)', zIndex: 0
          }} />
          {tabs.map(tab => (
            <button
              key={tab.id}
              data-active={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                position: 'relative', zIndex: 1, padding: '8px 16px', borderRadius: '12px', background: 'transparent',
                color: activeTab === tab.id ? '#ffffff' : 'var(--text-secondary)', border: 'none', cursor: 'pointer',
                fontWeight: 600, transition: 'color 0.3s ease', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: '6px'
              }}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (showSkeleton ? <ListSkeleton count={4} /> : null) : activeTab === 'overview' && (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
          {/* Stats Bar */}
          <div className="card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', padding: '20px 24px', background: 'var(--bg-primary)', gap: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ padding: '8px', background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)', borderRadius: '10px' }}>
                <Users size={18} />
              </div>
              <div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '2px' }}>Faculty</p>
                <p style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{data.facultyNames && data.facultyNames.length > 0 ? data.facultyNames.join(', ') : (data.totalStaff ? `${data.totalStaff} Staff` : 'No assigned staff')}</p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ padding: '8px', background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)', borderRadius: '10px' }}>
                <Users size={18} />
              </div>
              <div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '2px' }}>Students</p>
                <p style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{data.totalStudents || 0} Enrolled</p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ padding: '8px', background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)', borderRadius: '10px' }}>
                <ClipboardList size={18} />
              </div>
              <div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '2px' }}>Assignments</p>
                <p style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{data.totalAssignments || 0} Active</p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ padding: '8px', background: 'rgba(38, 166, 154, 0.15)', color: 'var(--brand-primary)', borderRadius: '10px' }}>
                <Target size={18} />
              </div>
              <div>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '2px' }}>Assessments</p>
                <p style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{data.totalAssessments || 0} Scheduled</p>
              </div>
            </div>
          </div>

          {/* AI Insights Card */}
          <div className="card" style={{ padding: '24px', background: 'var(--bg-primary)' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--brand-primary)', marginBottom: '16px', fontSize: '1.2rem' }}>
              <Sparkles size={20} /> Subject Insights
            </h3>
            <div style={{ color: 'var(--text-secondary)', lineHeight: 1.6, fontSize: '0.95rem', whiteSpace: 'pre-wrap' }}>
              {data.aiInsights}
            </div>
          </div>
          <OverviewCharts chartData={data.chartData} timeFilter={timeFilter} onTimeFilterChange={setTimeFilter} />
        </div>
      )}
      
      {activeTab === 'assignments' && (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {loadingAssignments ? (showAssignmentsSkeleton ? <ListSkeleton /> : null) : assignments.length === 0 ? (
            <div className="card" style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
              No assignments found for this subject.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {assignments.map(a => (
                <div key={a.id} className="card" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                    <div style={{ width: '100%', maxWidth: '48px', height: '48px', borderRadius: '12px', background: 'rgba(38, 166, 154, 0.1)', color: 'var(--brand-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <ClipboardList size={24} />
                    </div>
                    <div>
                      <strong style={{ fontSize: '1.05rem', color: 'var(--text-primary)', display: 'block' }}>{a.title}</strong>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                        <span>Marks: {a.total_marks}</span>
                        {a.due_date && <span>Due: {new Date(a.due_date).toLocaleDateString()}</span>}
                      </div>
                    </div>
                  </div>
                  <button onClick={() => navigate(`/admin/subject/${id}/assignments/${a.id}`)} className="btn-secondary" style={{ padding: '8px 20px', display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap' }}>
                    <Eye size={16} /> View Progress
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'assessments' && (
        <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {loadingAssessments ? (showAssessmentsSkeleton ? <ListSkeleton /> : null) : assessments.length === 0 ? (
            <div className="card" style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
              No assessments found for this subject.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {assessments.map(a => (
                <div key={a.id} className="card" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                    <div style={{ width: '100%', maxWidth: '48px', height: '48px', borderRadius: '12px', background: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Target size={24} />
                    </div>
                    <div>
                      <strong style={{ fontSize: '1.05rem', color: 'var(--text-primary)', display: 'block' }}>{a.topic_name}</strong>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                        <span>{a.totalQuestions} Questions</span>
                        {a.scheduled_at && <span>Scheduled: {new Date(a.scheduled_at).toLocaleDateString()}</span>}
                        <span style={{ textTransform: 'capitalize' }}>Status: {a.status}</span>
                      </div>
                    </div>
                  </div>
                  <button onClick={() => navigate(`/admin/subject/${id}/assessments/${a.id}`)} className="btn-secondary" style={{ padding: '8px 20px', display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap' }}>
                    <Eye size={16} /> View Analytics
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      
      {(activeTab !== 'overview' && activeTab !== 'assignments' && activeTab !== 'assessments') && (
        <div className="card animate-fade-in" style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <h3 style={{ marginBottom: '8px' }}>{tabs.find(t => t.id === activeTab)?.label} Data</h3>
          <p>Detailed {activeTab} data for {data.name} will be displayed here.</p>
        </div>
      )}
    </div>
  );
}
