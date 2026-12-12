import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Smartphone, Building2 } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api';

export default function TeacherJoin() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const code = searchParams.get('code');
    const [showStores, setShowStores] = useState(false);
    const [invitedDept, setInvitedDept] = useState<{name: string, instName: string} | null>(null);

    useEffect(() => {
        if (code && code.length >= 6) {
            api.get(`/public/institutions/departments/resolve-code/${code}`)
                .then(res => {
                    if (res.data) {
                        setInvitedDept({
                            name: res.data.name,
                            instName: res.data.institutions?.name || 'Institution'
                        });
                    }
                })
                .catch(() => setInvitedDept(null));
        }
    }, [code]);

    useEffect(() => {
        const attemptDeepLink = () => {
            const userAgent = navigator.userAgent || navigator.vendor || (window as any).opera;
            const isIOS = /iPad|iPhone|iPod/.test(userAgent) && !(window as any).MSStream;
            const isAndroid = /android/i.test(userAgent);
            
            // Try to open app
            const appUrl = `selaura://join?role=teacher${code ? `&code=${code}` : ''}`;
            window.location.href = appUrl;
            
            // Show store links if not opened quickly
            setTimeout(() => {
                setShowStores(true);
            }, 2500);
        };
        attemptDeepLink();
    }, [code]);

    const content = (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, zIndex: 999999, backgroundColor: 'var(--bg-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
            <div className="card animate-fade-in" style={{ maxWidth: '500px', width: '100%', textAlign: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '24px', opacity: 0.9 }}>
                    <img src="/selaura-logo-full.png" alt="Selaura Logo" style={{ height: '40px', objectFit: 'contain' }} />
                    <span style={{ fontWeight: 800, fontSize: '1.8rem', letterSpacing: '-0.03em', color: 'var(--brand-primary)', fontFamily: "'Outfit', sans-serif" }}>Selaura</span>
                </div>
                <h3 style={{ color: 'var(--text-secondary)', marginBottom: '24px', fontSize: '1.1rem', fontWeight: 500 }}>Welcome to Selaura</h3>

                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px' }}>
                    <div style={{ width: '100%', maxWidth: '64px', height: '64px', borderRadius: '50%', backgroundColor: 'rgba(38,166,154,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Smartphone size={32} color="var(--brand-primary)" />
                    </div>
                </div>
                <h2>{invitedDept ? `Join ${invitedDept.name}` : 'Join as a Teacher'}</h2>
                <p style={{ color: 'var(--text-secondary)', marginTop: '12px', marginBottom: '24px', lineHeight: 1.6 }}>
                    {invitedDept ? (
                        <>You've been invited to join the <strong>{invitedDept.name}</strong> department at <strong>{invitedDept.instName}</strong>.<br/><br/>Teacher web access has been disabled. Opening the Selaura mobile app...</>
                    ) : (
                        <>Teacher web access has been disabled. Opening the Selaura mobile app...</>
                    )}
                </p>
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '24px' }}>
                    <a href={`selaura://join?role=teacher${code ? `&code=${code}` : ''}`} className="btn-primary" style={{ textDecoration: 'none', width: '100%' }}>
                        Open in Selaura App
                    </a>
                </div>

                {showStores && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px' }}>
                        <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>If the app didn't open automatically, please install it:</p>
                        <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                            <a href="https://apps.apple.com/app/selaura" target="_blank" rel="noreferrer" className="btn-primary" style={{ textDecoration: 'none', background: 'var(--bg-secondary)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>App Store</a>
                            <a href="https://play.google.com/store/apps/details?id=com.selaura.app" target="_blank" rel="noreferrer" className="btn-primary" style={{ textDecoration: 'none', background: 'var(--bg-secondary)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' }}>Google Play</a>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
    
    return createPortal(content, document.body);
}
