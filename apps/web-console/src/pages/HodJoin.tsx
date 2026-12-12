import { iosAlert } from '../utils/iosAlerts';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { authStore } from '../store';

const slides = [
  {
    image: '/selaura-login1.png',
    title: 'AI-Powered Management',
    desc: 'Move away from manual tracking and experience automated insights and scheduling with Selaura AI.'
  },
  {
    image: '/Selaura-login2.png',
    title: 'Intelligent Analytics',
    desc: 'Gain real-time insights into student performance and institutional growth.'
  },
  {
    image: '/selaura-login3.png',
    title: 'Seamless Collaboration',
    desc: 'Connect teachers, students, and administrators in one unified workspace.'
  }
];

export default function HodJoin() {
    const { user, setAuth } = authStore();
    const navigate = useNavigate();
    const [currentSlide, setCurrentSlide] = useState(0);
    // (Selaura activates HOD memberships immediately on hod/join, so
    // there is no "request sent / awaiting approval" state anymore.)

    useEffect(() => {
        if (user) {
            navigate(`/${user.role}`, { replace: true });
        }
    }, [user, navigate]);

    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentSlide(s => (s + 1) % slides.length);
        }, 5000);
        return () => clearInterval(timer);
    }, []);

    const [fullName, setFullName] = useState('');
    const [accessCode, setAccessCode] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            // 1. Resolve Access Code
            const resolveRes = await api.get(`/public/institutions/departments/resolve-code/${accessCode}`);
            const { institution_id: institutionId, id: departmentId } = resolveRes.data;

            // 2. Register a plain account (Selaura flow), then claim the
            // HOD role for the department. hod/join sets
            // legacy_role='admin' and activates immediately — there is no
            // pending-approval step.
            const res = await api.post('/auth/register', {
                fullName,
                email,
                password,
            });

            setAuth(res.data.user, res.data.session.access_token, res.data.session.refresh_token);
            await api.post('/institution/departments/hod/join', {
                token: accessCode,
                department_id: departmentId,
            });

            // Reflect the HOD membership locally right away; /auth/me
            // corrects it on next load once the backend auth cache expires.
            authStore.getState().setAuth(
                {
                    ...res.data.user,
                    role: 'admin',
                    status: 'active',
                    institution_id: institutionId,
                    department_id: departmentId,
                },
                res.data.session.access_token,
                res.data.session.refresh_token,
            );
            navigate('/admin');
        } catch (err: any) {
            let msg = err.response?.data?.error?.message || err.response?.data?.message || 'HOD registration failed. Please check your access code.';
            if (Array.isArray(msg)) msg = msg.join('\n');
            iosAlert(msg);
        }
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', padding: '20px', background: '#f1f5f9' }}>
            
            <div className="card animate-fade-in login-card" style={{ 
                display: 'flex', 
                flexDirection: 'row',
                width: '100%', 
                maxWidth: '960px',
                minHeight: '720px',
                background: '#ffffff', 
                borderRadius: '24px',
                overflow: 'hidden',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(0,0,0,0.04)',
                position: 'relative'
            }}>
                
                {/* Left Column: Form */}
                <div className="login-left-col" style={{ flex: '1 1 50%', padding: '48px 64px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', zIndex: 1, background: '#fff' }}>
                    <div className="login-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '20px' }}>
                        <img className="login-logo-img" src="/selaura-logo-full.png" alt="Selaura Logo" style={{ height: '48px', objectFit: 'contain' }} />
                        <span className="login-logo-text" style={{ fontWeight: 800, fontSize: '2.2rem', letterSpacing: '-0.03em', color: '#1a9488', fontFamily: "'Outfit', sans-serif" }}>Selaura</span>
                    </div>

                    <h2 className="login-title" style={{ textAlign: 'center', fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '4px', letterSpacing: '-0.02em' }}>
                        Join Department
                    </h2>
                    <p className="login-subtitle" style={{ textAlign: 'center', fontSize: '1.05rem', color: 'var(--text-secondary)', marginBottom: '24px' }}>
                        Set up your <span style={{ color: 'var(--brand-primary)', fontWeight: 600 }}>department</span> workspace
                    </p>

                    <form className="login-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <input
                                className="login-input"
                                placeholder="Your Name (HOD)"
                                type="text"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                required
                                style={{ 
                                    width: '100%', 
                                    padding: '16px 20px', 
                                    borderRadius: '12px', 
                                    border: '1px solid var(--border-color)', 
                                    background: 'var(--bg-primary)', 
                                    color: 'var(--text-primary)', 
                                    fontSize: '1rem',
                                    outline: 'none',
                                    transition: 'all 0.2s',
                                    boxShadow: '0 1px 2px rgba(0,0,0,0.02)'
                                }}
                                onFocus={e => { e.target.style.borderColor = 'var(--brand-primary)'; e.target.style.boxShadow = '0 0 0 3px rgba(38,166,154,0.1)'; }}
                                onBlur={e => { e.target.style.borderColor = 'var(--border-color)'; e.target.style.boxShadow = '0 1px 2px rgba(0,0,0,0.02)'; }}
                            />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <input
                                className="login-input"
                                placeholder="Department Access Code"
                                type="text"
                                value={accessCode}
                                onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                                required
                                style={{ 
                                    width: '100%', 
                                    padding: '16px 20px', 
                                    borderRadius: '12px', 
                                    border: '1px solid var(--border-color)', 
                                    background: 'var(--bg-primary)', 
                                    color: 'var(--text-primary)', 
                                    fontSize: '1rem',
                                    outline: 'none',
                                    transition: 'all 0.2s',
                                    boxShadow: '0 1px 2px rgba(0,0,0,0.02)'
                                }}
                                onFocus={e => { e.target.style.borderColor = 'var(--brand-primary)'; e.target.style.boxShadow = '0 0 0 3px rgba(38,166,154,0.1)'; }}
                                onBlur={e => { e.target.style.borderColor = 'var(--border-color)'; e.target.style.boxShadow = '0 1px 2px rgba(0,0,0,0.02)'; }}
                            />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <input
                                className="login-input"
                                placeholder="Email address"
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                                style={{ 
                                    width: '100%', 
                                    padding: '16px 20px', 
                                    borderRadius: '12px', 
                                    border: '1px solid var(--border-color)', 
                                    background: 'var(--bg-primary)', 
                                    color: 'var(--text-primary)', 
                                    fontSize: '1rem',
                                    outline: 'none',
                                    transition: 'all 0.2s',
                                    boxShadow: '0 1px 2px rgba(0,0,0,0.02)'
                                }}
                                onFocus={e => { e.target.style.borderColor = 'var(--brand-primary)'; e.target.style.boxShadow = '0 0 0 3px rgba(38,166,154,0.1)'; }}
                                onBlur={e => { e.target.style.borderColor = 'var(--border-color)'; e.target.style.boxShadow = '0 1px 2px rgba(0,0,0,0.02)'; }}
                            />
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <input
                                className="login-input"
                                placeholder="Password"
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                style={{ 
                                    width: '100%', 
                                    padding: '16px 20px', 
                                    borderRadius: '12px', 
                                    border: '1px solid var(--border-color)', 
                                    background: 'var(--bg-primary)', 
                                    color: 'var(--text-primary)', 
                                    fontSize: '1rem',
                                    outline: 'none',
                                    transition: 'all 0.2s',
                                    boxShadow: '0 1px 2px rgba(0,0,0,0.02)'
                                }}
                                onFocus={e => { e.target.style.borderColor = 'var(--brand-primary)'; e.target.style.boxShadow = '0 0 0 3px rgba(38,166,154,0.1)'; }}
                                onBlur={e => { e.target.style.borderColor = 'var(--border-color)'; e.target.style.boxShadow = '0 1px 2px rgba(0,0,0,0.02)'; }}
                            />
                        </div>

                        <button type="submit" className="btn-primary login-btn" style={{ marginTop: '4px', width: '100%', padding: '16px', borderRadius: '12px', fontSize: '1.05rem', fontWeight: 600 }}>
                            Complete Setup
                        </button>
                    </form>

                    <div className="login-links" style={{ marginTop: 'auto', paddingTop: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '16px' }}>
                        <div style={{ fontSize: '0.95rem', color: 'var(--text-secondary)' }}>
                            Already have a Selaura account?{' '}
                            <button
                                type="button"
                                onClick={() => navigate('/login?mode=login&type=hod')}
                                style={{ background: 'none', border: 'none', color: 'var(--brand-primary)', fontWeight: '600', cursor: 'pointer', padding: 0 }}
                            >
                                Sign in
                            </button>
                        </div>
                    </div>
                </div>

                {/* Right Column: Graphic/Promo (Hidden on mobile) */}
                <div className="login-right-col" style={{ 
                    flex: '1 1 50%', 
                    position: 'relative',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end',
                    padding: '0',
                    zIndex: 2,
                    boxShadow: '8px 0 24px rgba(0,0,0,0.1)'
                }}>
                    {/* Full-bleed Auto-Sliding Image Carousel */}
                    {slides.map((slide, idx) => (
                        <div key={idx} style={{
                            position: 'absolute', 
                            top: 0, left: 0, 
                            width: '100%', height: '100%', 
                            opacity: currentSlide === idx ? 1 : 0,
                            transition: 'opacity 0.8s ease-in-out',
                            zIndex: 0
                        }}>
                            <img 
                                src={slide.image} 
                                alt={slide.title}
                                style={{ 
                                    width: '100%', height: '100%', 
                                    objectFit: 'cover'
                                }} 
                            />
                            {/* Gradient Overlay for text readability */}
                            <div style={{
                                position: 'absolute',
                                top: 0, left: 0,
                                width: '100%', height: '100%',
                                background: 'linear-gradient(to top, rgba(15, 23, 42, 0.95) 0%, rgba(15, 23, 42, 0.4) 40%, transparent 100%)'
                            }} />
                        </div>
                    ))}

                    <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', width: '100%', padding: '48px 32px' }}>
                        <h3 style={{ fontSize: '1.8rem', fontWeight: 800, color: '#ffffff', marginBottom: '16px', letterSpacing: '-0.02em', textShadow: '0 2px 4px rgba(0,0,0,0.3)', transition: 'opacity 0.3s' }}>
                            {slides[currentSlide].title}
                        </h3>
                        <p style={{ fontSize: '1.05rem', color: 'rgba(255,255,255,0.9)', lineHeight: 1.6, maxWidth: '360px', height: '80px', textShadow: '0 1px 2px rgba(0,0,0,0.3)', transition: 'opacity 0.3s' }}>
                            {slides[currentSlide].desc}
                        </p>
                        
                        {/* Carousel Indicators */}
                        <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
                            {slides.map((_, idx) => (
                                <button 
                                    key={idx} 
                                    onClick={() => setCurrentSlide(idx)}
                                    style={{ 
                                        width: currentSlide === idx ? '32px' : '8px', 
                                        height: '8px', 
                                        background: currentSlide === idx ? '#ffffff' : 'rgba(255, 255, 255, 0.4)', 
                                        borderRadius: '4px',
                                        border: 'none',
                                        cursor: 'pointer',
                                        transition: 'all 0.3s ease',
                                        padding: 0
                                    }}
                                    aria-label={`Go to slide ${idx + 1}`}
                                />
                            ))}
                        </div>
                    </div>
                </div>

            </div>
            
            <div style={{ marginTop: '32px', color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                &copy; 2026, Selaura Inc. All Rights Reserved.
            </div>
        </div>
    );
}