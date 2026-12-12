import React, { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock } from 'lucide-react';
import api from '../api';
import { authStore } from '../store';

export default function ApprovalGate() {
    const navigate = useNavigate();
    const { user, logout } = authStore();

    // Fired once the institution approves. Optimistically marks the account
    // active in the store so the gate drops immediately and stays dropped even
    // though the reload below aborts the follow-up /auth/me request.
    const approveNow = useCallback(() => {
        const { user: current, token } = authStore.getState();
        if (current) {
            authStore.getState().setAuth({ ...current, status: 'active' }, token ?? '');
        }
        api.get('/auth/me')
            .then(({ data }) => {
                if (data?.user) {
                    authStore.getState().setAuth(data.user, authStore.getState().token ?? '');
                }
            })
            .catch(() => {});
        window.location.reload();
    }, []);

    const rejectNow = useCallback(() => {
        const { user: current, token } = authStore.getState();
        if (current) {
            authStore.getState().setAuth({ ...current, status: 'rejected' }, token ?? '');
        }
        logout();
        navigate('/pending-approval', { replace: true });
    }, [logout, navigate]);

    // Cross-tab: the institution page writes a localStorage signal on
    // approve/reject so this tab updates instantly without waiting on polling.
    useEffect(() => {
        if (user?.status !== 'pending') return;
        const onStorage = (e: StorageEvent) => {
            if (e.key !== 'edumind-approval-gate' || !e.newValue) return;
            try {
                const v = JSON.parse(e.newValue);
                if (v?.action === 'approve' || v?.action === 'approved') approveNow();
                else if (v?.action === 'reject' || v?.action === 'rejected') rejectNow();
            } catch {
                // ignore malformed signals
            }
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, [user?.status, approveNow, rejectNow]);

    // Fallback poll so the gate dismisses even without the cross-tab signal.
    useEffect(() => {
        if (user?.status !== 'pending') return;

        let cancelled = false;
        const check = () => {
            api.get('/auth/me/status')
                .then(res => {
                    if (cancelled) return;
                    const s = res.data?.status;
                    if (s === 'active') {
                        approveNow();
                    } else if (s === 'rejected') {
                        rejectNow();
                    }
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
    }, [user?.status, approveNow, rejectNow]);

    if (user?.status !== 'pending' && user?.status !== 'rejected') return null;

    if (user?.status === 'rejected') {
        return null;
    }

    const roleLabel = user?.role === 'admin' ? 'HOD' : user?.role || 'staff';

    return (
        <div style={{
            position: 'fixed',
            inset: 0,
            zIndex: 100000,
            background: 'rgba(0, 0, 0, 0.55)',
            backdropFilter: 'blur(6px)',
            WebkitBackdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
        }}>
            <div
                role="dialog"
                aria-modal="true"
                className="card animate-fade-in"
                style={{
                    maxWidth: '440px',
                    width: '100%',
                    textAlign: 'center',
                    padding: '48px 32px',
                    background: 'var(--bg-primary)',
                    boxShadow: '0 24px 60px rgba(0,0,0,0.35)',
                }}
            >
                <div style={{ width: '72px', height: '72px', margin: '0 auto 24px', borderRadius: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255, 176, 0, 0.12)', color: '#f5a623' }}>
                    <Clock size={34} />
                </div>
                <h2 style={{ margin: '0 0 12px', fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    Awaiting Approval
                </h2>
                <p style={{ margin: '0 0 8px', color: 'var(--text-secondary)', lineHeight: 1.6, fontSize: '0.95rem' }}>
                    Your {roleLabel} registration has been received and is waiting for approval from your institution admin.
                </p>
                <p style={{ margin: '0 0 24px', color: 'var(--text-muted)', lineHeight: 1.6, fontSize: '0.9rem' }}>
                    You will be signed in automatically the moment your request is approved. This page refreshes on its own.
                </p>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                    <span className="spinning" style={{ display: 'inline-block', width: 14, height: 14, border: '2px solid var(--border)', borderTopColor: 'var(--brand-primary)', borderRadius: '50%' }} />
                    Checking for approval...
                </div>
            </div>
        </div>
    );
}