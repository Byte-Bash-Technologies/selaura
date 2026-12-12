import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Search, Filter, BookOpenCheck, ArrowLeft } from 'lucide-react';
import api from '../api';
import { authStore } from '../store';
import PageSkeleton from '../components/ui/PageSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';

export default function InstitutionSubjects() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const user = authStore((s) => s.user);
  const basePath = user?.role === 'admin' ? '/admin' : '/institution';
  const isInstitution = user?.role === 'institution';

  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '');
  const [selectedDept, setSelectedDept] = useState(searchParams.get('department') || 'All');
  const [selectedYear, setSelectedYear] = useState(searchParams.get('year') || 'All');

  useEffect(() => {
    loadSubjects();
  }, []);

  const loadSubjects = async () => {
    try {
      setLoading(true);
      const res = await api.get('/institution/subjects');
      const fetchedSubjects = res.data || [];
      setSubjects(fetchedSubjects);
      
      const deptId = searchParams.get('departmentId');
      if (deptId && isInstitution) {
        const matchingDept = fetchedSubjects.find((s: any) => s.department_id === deptId)?.departments?.name;
        if (matchingDept) setSelectedDept(matchingDept);
      }
    } catch (err) {
      console.error('Failed to load subjects', err);
    } finally {
      setLoading(false);
    }
  };

  // Derive unique departments and years for filters
  const departments = Array.from(new Set(subjects.map(s => s.departments?.name).filter(Boolean)));
  const years = Array.from(new Set(subjects.map(s => s.year).filter(Boolean)));

  const filteredSubjects = subjects.filter(subject => {
    const matchesSearch = 
      subject.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
      (subject.code && subject.code.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (subject.class_name && subject.class_name.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesDept = selectedDept === 'All' || subject.departments?.name === selectedDept;
    const matchesYear = selectedYear === 'All' || subject.year === selectedYear;

    return matchesSearch && matchesDept && matchesYear;
  });

  if (loading) return showSkeleton ? <PageSkeleton /> : null;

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
              display: 'flex', alignItems: 'center', gap: '12px',
              fontSize: '2.2rem', 
              fontWeight: 800, 
              fontFamily: "'Inter', 'Segoe UI', sans-serif",
              letterSpacing: '-0.03em',
              color: 'var(--text-primary)'
            }}>
              <BookOpen color="var(--brand-primary)" /> Subjects Directory
            </h2>
            <p className="dash-header-subtitle" style={{ margin: '8px 0 0 0', fontSize: '1.05rem', color: 'var(--text-secondary)' }}>Overview of all active subjects and classes.</p>
          </div>
        </div>
      </header>

      {/* Minimal Filters Section */}
      <div className="card" style={{ padding: '16px 20px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ flex: 1, minWidth: 'min(250px, 100%)', position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="Search subjects..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ width: '100%', padding: '10px 16px 10px 42px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
          />
        </div>
        
        {isInstitution && departments.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Filter size={16} color="var(--text-muted)" />
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              style={{ padding: '10px 16px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
            >
              <option value="All">All Departments</option>
              {departments.map((dept: any) => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
          </div>
        )}

        {years.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Filter size={16} color="var(--text-muted)" />
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              style={{ padding: '10px 16px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
            >
              <option value="All">All Years</option>
              {years.map((year: any) => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Subjects Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
        {filteredSubjects.length > 0 ? (
          filteredSubjects.map(subject => (
            <div 
              key={subject.id} 
              className="card hover-scale"
              onClick={() => navigate(`${basePath}/subject/${subject.id}`)}
              style={{ 
                padding: '20px', 
                cursor: 'pointer', 
                background: 'var(--bg-primary)', 
                border: '1px solid var(--border-color)',
                borderRadius: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                transition: 'all 0.2s ease',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ padding: '8px', background: 'rgba(38, 166, 154, 0.08)', borderRadius: '10px', color: 'var(--brand-primary)' }}>
                  <BookOpenCheck size={20} />
                </div>
                {subject.code && (
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '4px 8px', background: 'var(--bg-secondary)', borderRadius: '6px', color: 'var(--text-secondary)' }}>
                    {subject.code}
                  </span>
                )}
              </div>
              
              <div>
                <h3 style={{ margin: '0 0 4px 0', fontSize: '1.05rem', color: 'var(--text-primary)', fontWeight: 600, lineHeight: 1.4 }}>
                  {subject.name}
                </h3>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  {subject.class_name || 'General Class'}
                </p>
              </div>

              <div style={{ marginTop: 'auto', paddingTop: '16px', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                <span>{subject.departments?.name || 'General'}</span>
                <span>{subject.year || 'All Years'}</span>
              </div>
            </div>
          ))
        ) : (
          <div style={{ gridColumn: '1 / -1', padding: '60px 20px', textAlign: 'center', color: 'var(--text-muted)', background: 'var(--bg-secondary)', borderRadius: '12px', border: '1px dashed var(--border-color)' }}>
            <BookOpen size={40} style={{ opacity: 0.3, marginBottom: '16px' }} />
            <p style={{ fontSize: '0.95rem' }}>No subjects found matching your filters.</p>
          </div>
        )}
      </div>
    </div>
  );
}
