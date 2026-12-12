import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Calendar, Check, X, UserCheck } from 'lucide-react';
import ListSkeleton from '../components/ui/ListSkeleton';
import { useDelayedLoading } from '../hooks/useDelayedLoading';
import api from '../api';
import { authStore } from '../store';
import { markApprovalsSeen, dispatchApprovalsChanged } from '../utils/approvalSeen';

const STATUS_STYLES: Record<string, { label: string; color: string; bg: string }> = {
  pending: { label: 'Pending', color: '#e08a00', bg: 'rgba(255, 176, 0, 0.15)' },
  active: { label: 'Active', color: 'var(--brand-primary)', bg: 'rgba(38, 166, 154, 0.15)' },
  rejected: { label: 'Rejected', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.12)' },
};

export default function ApprovalRequests() {
  const navigate = useNavigate();
  const currentUserRole = authStore((state) => state.user?.role) || 'admin';

  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const showSkeleton = useDelayedLoading(loading);

  const pending = teachers.filter((t) => t.status === 'pending');

  const load = async () => {
    try {
      const res = await api.get('/admin/users?role=teacher');
      setTeachers(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    markApprovalsSeen();
  }, []);

  const handleReview = async (userId: string, action: 'approve' | 'reject') => {
    if (reviewing) return;
    setReviewing(userId);
    try {
      await api.post(`/auth/users/${userId}/${action}`);
      setTeachers((prev) =>
        prev.map((t) => (t.id === userId ? { ...t, status: action === 'approve' ? 'active' : 'rejected' } : t)),
      );
      markApprovalsSeen();
      dispatchApprovalsChanged();
    } catch (err: any) {
      const msg = err.response?.data?.message || `${action} failed`;
      alert(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setReviewing(null);
    }
  };

  return (
    <div className="animate-fade-in" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '32px' }}>
      <header style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <h2 className="dash-header-title" style={{ margin: 0, fontSize: '2.2rem', fontWeight: 800, letterSpacing: '-0.03em', color: 'var(--text-primary)' }}>
          Teacher Approval
        </h2>
        <p className="dash-header-subtitle" style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-secondary)' }}>
          Review teacher join requests for your department.
        </p>
      </header>

      {loading ? (
        showSkeleton ? <ListSkeleton count={5} /> : null
      ) : pending.length > 0 ? (
        <div className="card" style={{ padding: 0, overflow: 'hidden', background: 'var(--bg-secondary)' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {pending.map((teacher, idx) => (
              <div
                key={teacher.id}
                style={{
                  display: 'flex', alignItems: 'flex-start', gap: '16px', padding: '20px',
                  borderBottom: idx === pending.length - 1 ? 'none' : '1px solid var(--border-color)',
                  background: 'var(--bg-primary)',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ flex: '1 1 200px', display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0 }}>
                  <h3
                    onClick={() => navigate(`/${currentUserRole}/user/${teacher.id}`)}
                    className="hover-underline"
                    style={{ margin: 0, fontSize: '1.1rem', color: 'var(--brand-primary)', fontWeight: 600, cursor: 'pointer' }}
                  >
                    {teacher.full_name}
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Mail size={14} color="var(--brand-primary)" style={{ flexShrink: 0 }} /> {teacher.email}
                    </p>
                    {teacher.created_at && (
                      <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Calendar size={14} color="var(--brand-primary)" style={{ flexShrink: 0 }} />
                        {new Date(teacher.created_at).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                </div>

                <span
                  style={{
                    padding: '6px 12px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px',
                    background: STATUS_STYLES[teacher.status]?.bg, color: STATUS_STYLES[teacher.status]?.color, whiteSpace: 'nowrap',
                  }}
                >
                  {STATUS_STYLES[teacher.status]?.label || teacher.status}
                </span>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '100%' }}>
                  <button
                    onClick={() => handleReview(teacher.id, 'approve')}
                    disabled={reviewing === teacher.id}
                    style={{
                      flex: 1, padding: '10px 16px', borderRadius: '10px', border: 'none', cursor: 'pointer',
                      fontWeight: 600, fontSize: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                      background: 'rgba(38, 166, 154, 0.12)', color: 'var(--brand-primary)',
                    }}
                  >
                    <Check size={16} /> {reviewing === teacher.id ? 'Approving...' : 'Approve'}
                  </button>
                  <button
                    onClick={() => handleReview(teacher.id, 'reject')}
                    disabled={reviewing === teacher.id}
                    style={{
                      flex: 1, padding: '10px 16px', borderRadius: '10px', border: 'none', cursor: 'pointer',
                      fontWeight: 600, fontSize: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
                      background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444',
                    }}
                  >
                    <X size={16} /> {reviewing === teacher.id ? 'Reviewing...' : 'Reject'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="card" style={{ padding: '80px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '20px', background: 'var(--bg-secondary)', border: '1px dashed var(--border-color)', boxShadow: 'none' }}>
          <div style={{ width: '100%', maxWidth: '64px', height: '64px', borderRadius: '16px', background: 'var(--bg-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', marginBottom: '4px', border: '1px solid var(--border-color)' }}>
            <UserCheck size={32} />
          </div>
          <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--text-primary)', fontWeight: 600 }}>All caught up</h3>
          <p style={{ margin: 0, color: 'var(--text-secondary)', maxWidth: '400px', lineHeight: 1.6, fontSize: '0.95rem' }}>
            There are no teacher join requests waiting for review right now.
          </p>
        </div>
      )}
    </div>
  );
}