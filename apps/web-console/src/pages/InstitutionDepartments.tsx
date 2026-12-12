import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Search, Building, Copy, Check, ArrowLeft } from 'lucide-react';
import api from '../api';
import { authStore } from '../store';
import PageSkeleton from '../components/ui/PageSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';

export default function InstitutionDepartments() {
  const navigate = useNavigate();
  const user = authStore((s) => s.user);
  const basePath = user?.role === 'admin' ? '/admin' : '/institution';

  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const showSkeleton = useDelayedLoading(loading);
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedDeptId, setCopiedDeptId] = useState<string | null>(null);

  const handleCopyLink = (e: React.MouseEvent, code: string, id: string) => {
    e.stopPropagation();
    const link = `${window.location.origin}/login?mode=register&type=hod&code=${code}`;
    navigator.clipboard.writeText(link);
    setCopiedDeptId(id);
    setTimeout(() => setCopiedDeptId(null), 2000);
  };

  useEffect(() => {
    loadDepartments();
  }, []);

  const loadDepartments = async () => {
    try {
      setLoading(true);
      const res = await api.get('/institution/departments');
      setDepartments(res.data || []);
    } catch (err) {
      console.error('Failed to load departments', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredDepartments = departments.filter(dept => {
    return dept.name.toLowerCase().includes(searchTerm.toLowerCase());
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
              <Building2 color="var(--brand-primary)" /> Departments Directory
            </h2>
            <p className="dash-header-subtitle" style={{ margin: '8px 0 0 0', fontSize: '1.05rem', color: 'var(--text-secondary)' }}>Overview of all academic departments in the institution.</p>
          </div>
        </div>
      </header>

      {/* Minimal Filters Section */}
      <div className="card" style={{ padding: '16px 20px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ flex: 1, minWidth: 'min(250px, 100%)', position: 'relative' }}>
          <Search size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="Search departments..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ width: '100%', padding: '10px 16px 10px 42px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
          />
        </div>
      </div>

      {/* Departments Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
        {filteredDepartments.length > 0 ? (
          filteredDepartments.map(dept => (
            <div 
              key={dept.id} 
              className="card hover-scale"
              onClick={() => navigate(`${basePath}/department/${dept.id}`)}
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
                position: 'relative'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ padding: '8px', background: 'rgba(38, 166, 154, 0.08)', borderRadius: '10px', color: 'var(--brand-primary)' }}>
                  <Building size={20} />
                </div>
                {dept.access_code && (
                  <button 
                    onClick={(e) => handleCopyLink(e, dept.access_code, dept.id)}
                    className="btn-secondary"
                    style={{ padding: '6px 12px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '6px' }}
                    title="Copy HOD Invite Link"
                  >
                    {copiedDeptId === dept.id ? <Check size={14} /> : <Copy size={14} />}
                    {copiedDeptId === dept.id ? 'Copied' : 'Invite HOD'}
                  </button>
                )}
              </div>
              
              <div>
                <h3 style={{ margin: '0 0 4px 0', fontSize: '1.05rem', color: 'var(--text-primary)', fontWeight: 600, lineHeight: 1.4 }}>
                  {dept.name}
                </h3>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  HOD: {dept.users?.full_name || 'Not Assigned'}
                </p>
              </div>
            </div>
          ))
        ) : (
          <div style={{ gridColumn: '1 / -1', padding: '60px 20px', textAlign: 'center', color: 'var(--text-muted)', background: 'var(--bg-secondary)', borderRadius: '12px', border: '1px dashed var(--border-color)' }}>
            <Building2 size={40} style={{ opacity: 0.3, marginBottom: '16px' }} />
            <p style={{ fontSize: '0.95rem' }}>No departments found matching your search.</p>
          </div>
        )}
      </div>
    </div>
  );
}
