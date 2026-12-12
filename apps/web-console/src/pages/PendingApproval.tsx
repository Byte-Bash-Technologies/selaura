import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, ShieldX, LogOut } from 'lucide-react';
import api from '../api';
import { authStore } from '../store';

export default function PendingApproval() {
    const navigate = useNavigate();
    const { user, logout } = authStore();
    const [status, setStatus] = useState<'pending' | 'rejected' | 'active' | 'unknown'>('pending');

    useEffect(() => {
        let cancelled = false;
        const check = () => {
            api.get('/auth/me/status')
                .then(res => {
                    if (cancelled) return;
                    setStatus(res.data?.status || 'unknown');
                })
                .catch(() => {});
        };
        check();
        const poll = setInterval(check, 4000);
        const onFocus = () => check();
        window.addEventListener('focus', onFocus);
        return () => {
            cancelled = true;
            clearInterval(poll);
            window.removeEventListener('focus', onFocus);
        };
    }, []);

    useEffect(() => {
        if (status === 'active') {
            navigate(`/${user?.role || 'institution'}`, { replace: true });
        } else if (status === 'rejected') {
            // Ensure store reflects rejection while showing the UI
            if (user && user.status !== 'rejected') {
                const token = authStore.getState().token;
                authStore.getState().setAuth({ ...user, status: 'rejected' } as any, token ?? '');
            }
        }
    }, [status, navigate, user]);

    const rejected = status === 'rejected';

    return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', background: 'var(--bg-secondary)' }}>
            <div className="card animate-fade-in" style={{ maxWidth: '480px', width: '100%', textAlign: 'center', padding: '48px 32px', background: 'var(--bg-primary)' }}>
                <div style={{ width: '72px', height: '72px', margin: '0 auto 24px', borderRadius: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: rejected ? 'rgba(239, 68, 68, 0.12)' : 'rgba(255, 176, 0, 0.12)', color: rejected ? '#ef4444' : '#f5a623' }}>
                    {rejected ? <ShieldX size={34} /> : <Clock size={34} />}
                </div>
                <h2 style={{ margin: '0 0 12px', fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    {rejected ? 'Request Declined' : 'Awaiting Approval'}
                </h2>
                <p style={{ margin: '0 0 8px', color: 'var(--text-secondary)', lineHeight: 1.6, fontSize: '0.95rem' }}>
                    {rejected
                        ? 'Your join request was declined by the institution. Contact them directly if you believe this was a mistake.'
                        : `Your ${user?.role === 'admin' ? 'HOD' : user?.role || 'staff'} registration has been received and is waiting for approval from the institution.`}
                </p>
                <p style={{ margin: '0 0 28px', color: 'var(--text-muted)', lineHeight: 1.6, fontSize: '0.9rem' }}>
                    {rejected
                        ? 'Once confirmed, an authorized member of the institution can re-invite you using a fresh access code.'
                        : 'You will be able to sign in as soon as an authorized member approves your request.'}
                </p>
                <button
                    className="btn-primary"
                    style={{ width: '100%', padding: '14px', borderRadius: '12px', fontSize: '1rem', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer' }}
                    onClick={() => {
                        logout();
                        navigate('/login');
                    }}
                >
                    <LogOut size={18} /> Back to Login
                </button>
            </div>
        </div>
    );
}