import { iosAlert } from '../utils/iosAlerts';
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Users, ExternalLink, Copy, Check } from 'lucide-react';
import api, { API_BASE_URL } from '../api';

export default function TeacherClasses() {
  const [subjects, setSubjects] = useState<any[]>([]);
  const [invitingId, setInvitingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const navigate = useNavigate();

  const load = async () => {
    try {
      const res = await api.get('/teacher/subjects');
      setSubjects(res.data);
    } catch (err) {
      console.error('Failed to load classes', err);
    }
  };

  useEffect(() => { load(); }, []);

  const copyLink = async (subjectId: string, section?: string) => {
    const url = `${API_BASE_URL}/invite/student/${subjectId}${section ? `?section=${section}` : ''}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(subjectId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      iosAlert('Failed to copy link');
    }
  };

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '4px' }}>My Classes</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Select a class to enter its workspace</p>
        </div>
      </div>

      {subjects.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '60px 24px' }}>
          <img src="/no-classes.png" alt="No classes yet" style={{ maxWidth: '220px', width: '100%', height: 'auto', marginBottom: '16px' }} />
          <h3 style={{ marginBottom: '8px' }}>No classes yet</h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>Create your first class to get started.</p>
          <Link to="/teacher/classes/new" className="btn-primary">Create Class</Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '16px', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, ), 1fr))' }}>
          <div 
            onClick={() => navigate('/teacher/classes/new')} 
            className="card hover:shadow-lg" 
            style={{ 
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', 
              minHeight: '200px', cursor: 'pointer', border: '2px dashed var(--border-color)', background: 'transparent',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--brand-primary)'}
            onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-color)'}
          >
             <div style={{ width: '100%', maxWidth: '48px', height: '48px', borderRadius: '50%', background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
                 <Plus size={24} />
             </div>
             <div style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>Create New Class</div>
          </div>
          {subjects.map((s) => (
            <div 
              key={s.id} 
              className="card hover:shadow-lg" 
              onClick={() => navigate(`/teacher/general/${s.subject_id}/stream`)}
              style={{ display: 'flex', flexDirection: 'column', gap: '14px', cursor: 'pointer', transition: 'all 0.2s ease', minHeight: '200px' }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-4px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <strong style={{ fontSize: '1.2rem', color: 'var(--brand-primary)' }}>{s.subjects?.code || s.subjects?.name}</strong>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '4px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      {s.subjects?.name && <span>{s.subjects.name}</span>}
                      {s.subjects?.class_name && <span>Batch: {s.subjects.class_name}</span>}
                      {s.subjects?.course_id && <span>Course ID: {s.subjects.course_id}</span>}
                      {s.section && <span>Section: {s.section}</span>}
                    </div>
                  </div>
                </div>
                <div style={{ marginTop: '16px', fontSize: '0.8rem', padding: '8px 12px', background: 'var(--bg-secondary)', borderRadius: '8px', display: 'inline-block' }}>
                  {s.approvedSyllabus ? (
                    <span style={{ color: 'var(--success)', fontWeight: 600 }}>✓ Syllabus Published</span>
                  ) : (
                    <span style={{ color: 'var(--warning)', fontWeight: 600 }}>
                      ⚠ No published syllabus
                    </span>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', borderTop: '1px solid var(--border-color)', paddingTop: '12px', marginTop: 'auto' }}>
                <button
                  onClick={(e) => { e.stopPropagation(); navigate(`/teacher/classes/${s.subject_id}/edit`); }}
                  className="btn-secondary"
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '0.85rem', padding: '8px 12px' }}
                >
                  <ExternalLink size={14} /> Edit Class
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setInvitingId(invitingId === s.subject_id ? null : s.subject_id);
                  }}
                  className="btn-secondary"
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '0.85rem', padding: '8px 12px' }}
                >
                  <Users size={14} /> {invitingId === s.subject_id ? 'Hide Link' : 'Invite Students'}
                </button>
              </div>

              {invitingId === s.subject_id && (
                <div onClick={e => e.stopPropagation()} className="glass" style={{ padding: '12px', borderRadius: '10px', border: '1px solid var(--border-color)', marginTop: '8px' }}>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '8px' }}>Share this link with students:</p>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      readOnly
                      value={`${API_BASE_URL}/invite/student/${s.subject_id}${s.section ? `?section=${s.section}` : ''}`}
                      className="input-field"
                      style={{ fontSize: '0.75rem', padding: '8px', flex: 1, minWidth: 0 }}
                      onClick={(e) => (e.target as HTMLInputElement).select()}
                    />
                    <button
                      onClick={(e) => { e.stopPropagation(); copyLink(s.subject_id, s.section); }}
                      className="btn-primary"
                      style={{ padding: '8px 12px', flexShrink: 0 }}
                    >
                      {copiedId === s.subject_id ? <Check size={16} /> : <Copy size={16} />}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
