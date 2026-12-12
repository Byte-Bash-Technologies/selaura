import { iosAlert } from '../utils/iosAlerts';
import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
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

const roleHome: Record<string, string> = {
    super_admin: '/super-admin',
    institution: '/institution',
    admin: '/admin',
    teacher: '/teacher',
    student: '/student',
};

export default function Login() {
    const { user, setAuth } = authStore();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const [currentSlide, setCurrentSlide] = useState(0);

    const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login';
    const initialType = searchParams.get('type') === 'hod' ? true : false;

    const [authMode, setAuthMode] = useState<'login'|'register'>(initialMode);
    const [isHodLogin, setIsHodLogin] = useState(initialType);
    
    // Login Fields
    const [loginEmail, setLoginEmail] = useState('');
    const [loginPassword, setLoginPassword] = useState('');

    // Register Fields
    const [regEmail, setRegEmail] = useState('');
    const [regPassword, setRegPassword] = useState('');
    const [regInstitutionName, setRegInstitutionName] = useState('');
    const [regFullName, setRegFullName] = useState('');
    const [regAccessCode, setRegAccessCode] = useState(searchParams.get('code') || '');
    const [regLoading, setRegLoading] = useState(false);
    const [regSuccess, setRegSuccess] = useState('');
    const [invitedDept, setInvitedDept] = useState<{name: string, instName: string} | null>(null);

    useEffect(() => {
        if (user) {
            navigate(roleHome[user.role] || `/${user.role}`, { replace: true });
        }
    }, [user, navigate]);

    useEffect(() => {
        if (isHodLogin && regAccessCode && regAccessCode.length >= 6) {
            api.get(`/public/institutions/departments/resolve-code/${regAccessCode}`)
                .then(res => {
                    if (res.data) {
                        setInvitedDept({
                            name: res.data.name,
                            instName: res.data.institutions?.name || 'Institution'
                        });
                    }
                })
                .catch(() => setInvitedDept(null));
        } else {
            setInvitedDept(null);
        }
    }, [regAccessCode, isHodLogin]);

    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentSlide(s => (s + 1) % slides.length);
        }, 5000);
        return () => clearInterval(timer);
    }, []);

    const handleLoginSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const res = await api.post('/auth/login', { email: loginEmail, password: loginPassword });
            const loggedInRole = res.data.user.role;

            if (loggedInRole === 'super_admin') {
                setAuth(res.data.user, res.data.session.access_token, res.data.session.refresh_token);
                const redirect = searchParams.get('redirect');
                navigate(redirect || '/super-admin', { replace: true });
                return;
            }

            if (loggedInRole === 'teacher' || loggedInRole === 'student') {
                iosAlert('Access Denied: Please use the mobile app to login.');
                return;
            }

            if (isHodLogin && loggedInRole !== 'admin') {
                iosAlert('This account is not a HOD account. Please switch to the Institution portal to login.');
                return;
            }
            if (!isHodLogin && loggedInRole !== 'institution') {
                iosAlert('This account is not an Institution account. Please switch to the HOD portal to login.');
                return;
            }

            setAuth(res.data.user, res.data.session.access_token, res.data.session.refresh_token);
            const redirect = searchParams.get('redirect');
            if (redirect) {
                navigate(redirect);
            } else {
                navigate(roleHome[loggedInRole] || `/${loggedInRole}`);
            }
        } catch (err: any) {
            console.error('Login error:', err);
            let msg = err.response?.data?.message || err.response?.data?.error?.message;
            if (Array.isArray(msg)) {
                msg = msg.join('\\n');
            } else if (typeof msg === 'object') {
                msg = JSON.stringify(msg);
            }
            if (msg === 'USER_NOT_FOUND') {
                if (isHodLogin) {
                    iosAlert('No user found. Please join using your Department Access Code.');
                } else {
                    iosAlert('No user found with this email. Please sign up to create an institution workspace.');
                }
            } else {
                iosAlert(msg || 'Login failed');
            }
        }
    };

    const handleRegisterSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setRegLoading(true);
        try {
            if (isHodLogin) {
                // HOD Registration (Selaura flow): resolve the department
                // access code, create a plain account, then claim the HOD
                // role via POST /institution/departments/hod/join, which
                // sets legacy_role='admin' and activates immediately.
                const resolveRes = await api.get(`/public/institutions/departments/resolve-code/${regAccessCode}`);
                const { institution_id: institutionId, id: departmentId } = resolveRes.data;

                const res = await api.post('/auth/register', {
                    fullName: regFullName,
                    email: regEmail,
                    password: regPassword,
                });

                setAuth(res.data.user, res.data.session.access_token, res.data.session.refresh_token);
                await api.post('/institution/departments/hod/join', {
                    token: regAccessCode,
                    department_id: departmentId,
                });

                // Reflect the HOD membership locally right away: the
                // backend auth cache can lag the role flip by a few
                // seconds, while /auth/me corrects it on next load.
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
            } else {
                // Institution Registration (Selaura flow):
                // POST /auth/register-organization provisions the
                // institution, owner membership and entitlements.
                const [firstName, ...restNames] = (regFullName || 'Admin').trim().split(/\s+/);
                const regRes = await api.post('/auth/register-organization', {
                    organizationName: regInstitutionName,
                    firstName,
                    lastName: restNames.join(' ') || firstName,
                    email: regEmail,
                    password: regPassword,
                });
                setAuth(regRes.data.user, regRes.data.session.access_token, regRes.data.session.refresh_token);
                navigate('/institution');
            }
        } catch (err: any) {
            let msg = err.response?.data?.error?.message || err.response?.data?.message || 'Registration failed.';
            if (Array.isArray(msg)) msg = msg.join('\n');
            iosAlert(msg);
        } finally {
            setRegLoading(false);
        }
    };

    const handleSwitchMode = (mode: 'login' | 'register') => {
        setAuthMode(mode);
        // Optional: Update URL params for shareability without full reload
        setSearchParams({ mode, type: isHodLogin ? 'hod' : 'inst' }, { replace: true });
    };

    const handleSwitchType = (type: 'hod' | 'inst') => {
        setIsHodLogin(type === 'hod');
        setSearchParams({ mode: authMode, type }, { replace: true });
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', minHeight: 'var(--vh-100, 100vh)', padding: '20px', background: 'var(--bg-primary)' }}>
            
            <div className={`card animate-fade-in login-card ${isHodLogin ? 'hod-mode' : ''}`} style={{ 
                display: 'flex', 
                flexDirection: 'row',
                width: '100%', 
                maxWidth: 'clamp(760px, 70vw, 960px)',
                height: 'clamp(520px, 80vh, 640px)',
                background: 'var(--bg-secondary)', 
                borderRadius: '24px',
                overflow: 'hidden',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(0,0,0,0.04)',
                position: 'relative',
                padding: 0
            }}>
                
                {/* Left Column: Form Container */}
                <div className="login-left-col" style={{ 
                    flex: '1 1 50%', 
                    position: 'relative', 
                    overflow: 'hidden', 
                    zIndex: 3, 
                    background: 'var(--bg-secondary)',
                    boxShadow: isHodLogin ? '-12px 0 32px rgba(0,0,0,0.15)' : '12px 0 32px rgba(0,0,0,0.15)'
                }}>
                    
                    {/* Vertical Sliding Viewport */}
                    <div style={{
                        width: '100%',
                        height: '200%',
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        transform: authMode === 'register' ? 'translateY(0)' : 'translateY(-50%)',
                        transition: 'transform 0.6s cubic-bezier(0.77, 0, 0.175, 1)'
                    }}>
                        
                        {/* Top Screen: Register Form */}
                        <div className="login-form-scroll-container" style={{ flex: '1 1 50%', height: '50%', minHeight: 0, padding: '32px 48px', display: 'flex', flexDirection: 'column', justifyContent: 'center', overflowY: 'auto', overflowX: 'hidden' }}>
                            <div className="login-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '8px' }}>
                                <img className="login-logo-img" src="/selaura-logo-full.png" alt="Selaura Logo" style={{ height: '48px', objectFit: 'contain' }} />
                                <span className="login-logo-text" style={{ fontWeight: 800, fontSize: '2.2rem', letterSpacing: '-0.03em', color: 'var(--brand-primary)', fontFamily: "'Outfit', sans-serif" }}>Selaura</span>
                            </div>

                            <h2 className="login-title" style={{ textAlign: 'center', fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '4px', letterSpacing: '-0.02em' }}>
                                {isHodLogin ? 'Join Department' : 'Create Account'}
                            </h2>
                            <p className="login-subtitle" style={{ textAlign: 'center', fontSize: '1.05rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                                <span style={{ display: 'inline-grid', overflow: 'hidden', verticalAlign: 'bottom', justifyItems: 'center' }}>
                                    <span style={{ gridArea: '1/1', transform: isHodLogin ? 'translateX(-100%)' : 'translateX(0)', opacity: isHodLogin ? 0 : 1, transition: 'all 0.4s cubic-bezier(0.85, 0, 0.15, 1)' }}>
                                        Set up your <span style={{ color: 'var(--brand-primary)', fontWeight: 600 }}>institution</span> workspace
                                    </span>
                                    <span style={{ gridArea: '1/1', transform: isHodLogin ? 'translateX(0)' : 'translateX(100%)', opacity: isHodLogin ? 1 : 0, transition: 'all 0.4s cubic-bezier(0.85, 0, 0.15, 1)' }}>
                                        {invitedDept ? (
                                            <>Join <span style={{ color: 'var(--brand-primary)', fontWeight: 600 }}>{invitedDept.name}</span> at {invitedDept.instName}</>
                                        ) : (
                                            <>Set up your <span style={{ color: 'var(--brand-primary)', fontWeight: 600 }}>department</span> workspace</>
                                        )}
                                    </span>
                                </span>
                            </p>

                            {regSuccess ? (
                                <div style={{ padding: '20px', borderRadius: '12px', background: 'rgba(38, 166, 154, 0.08)', border: '1px solid rgba(38, 166, 154, 0.3)', textAlign: 'center' }}>
                                    <h3 style={{ margin: '0 0 8px', fontSize: '1.1rem', color: 'var(--brand-primary)', fontWeight: 700 }}>Request Submitted</h3>
                                    <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.6, fontSize: '0.9rem' }}>{regSuccess}</p>
                                </div>
                            ) : (
                            <form className="login-form" onSubmit={handleRegisterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                                
                                {isHodLogin ? (
                                    <>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                            <input className="login-input" placeholder="Your Name (HOD)" type="text" value={regFullName} onChange={e => setRegFullName(e.target.value)} required style={inputStyle} onFocus={focusStyle} onBlur={blurStyle} />
                                        </div>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                            <input className="login-input" placeholder="Department Access Code" type="text" value={regAccessCode} onChange={e => setRegAccessCode(e.target.value.toUpperCase())} required style={inputStyle} onFocus={focusStyle} onBlur={blurStyle} />
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                            <input className="login-input" placeholder="Institution Name" type="text" value={regInstitutionName} onChange={e => setRegInstitutionName(e.target.value)} required style={inputStyle} onFocus={focusStyle} onBlur={blurStyle} />
                                        </div>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                            <input className="login-input" placeholder="Your Name (Admin)" type="text" value={regFullName} onChange={e => setRegFullName(e.target.value)} required style={inputStyle} onFocus={focusStyle} onBlur={blurStyle} />
                                        </div>
                                    </>
                                )}
                                
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    <input className="login-input" placeholder="Email address" type="email" value={regEmail} onChange={e => setRegEmail(e.target.value)} required style={inputStyle} onFocus={focusStyle} onBlur={blurStyle} />
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    <input className="login-input" placeholder="Password" type="password" value={regPassword} onChange={e => setRegPassword(e.target.value)} required style={inputStyle} onFocus={focusStyle} onBlur={blurStyle} />
                                </div>

                                <button type="submit" disabled={regLoading} className="btn-primary login-btn" style={{ marginTop: '4px', width: '100%', padding: '16px', borderRadius: '12px', fontSize: '1.05rem', fontWeight: 600 }}>
                                    {regLoading ? 'Setting up...' : 'Complete Setup'}
                                </button>
                            </form>
                            )}

                            <div className="login-links" style={{ marginTop: '16px', paddingTop: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '16px' }}>
                                <div style={{ fontSize: '0.95rem', color: 'var(--text-secondary)' }}>
                                    <div style={{ display: 'inline-grid', overflow: 'hidden', verticalAlign: 'bottom', justifyItems: 'center' }}>
                                        <div style={{ gridArea: '1/1', transform: isHodLogin ? 'translateX(-100%)' : 'translateX(0)', opacity: isHodLogin ? 0 : 1, transition: 'all 0.4s cubic-bezier(0.85, 0, 0.15, 1)' }}>
                                            Already have an institution account?{' '}
                                            <button type="button" onClick={() => handleSwitchMode('login')} style={{ background: 'none', border: 'none', color: 'var(--brand-primary)', fontWeight: '600', cursor: 'pointer', padding: 0 }}>
                                                Sign in
                                            </button>
                                        </div>
                                        <div style={{ gridArea: '1/1', transform: isHodLogin ? 'translateX(0)' : 'translateX(100%)', opacity: isHodLogin ? 1 : 0, transition: 'all 0.4s cubic-bezier(0.85, 0, 0.15, 1)' }}>
                                            Already have a department account?{' '}
                                            <button type="button" onClick={() => handleSwitchMode('login')} style={{ background: 'none', border: 'none', color: 'var(--brand-primary)', fontWeight: '600', cursor: 'pointer', padding: 0 }}>
                                                Sign in
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Bottom Screen: Login Form */}
                        <div className="login-form-scroll-container" style={{ flex: '1 1 50%', height: '50%', minHeight: 0, padding: '32px 48px', display: 'flex', flexDirection: 'column', justifyContent: 'center', overflowY: 'auto', overflowX: 'hidden' }}>
                            <div className="login-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '8px' }}>
                                <img className="login-logo-img" src="/selaura-logo-full.png" alt="Selaura Logo" style={{ height: '48px', objectFit: 'contain' }} />
                                <span className="login-logo-text" style={{ fontWeight: 800, fontSize: '2.2rem', letterSpacing: '-0.03em', color: 'var(--brand-primary)', fontFamily: "'Outfit', sans-serif" }}>Selaura</span>
                            </div>

                            <h2 className="login-title" style={{ textAlign: 'center', fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '4px', letterSpacing: '-0.02em' }}>
                                Sign in
                            </h2>
                            <p className="login-subtitle" style={{ textAlign: 'center', fontSize: '1.05rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
                                <span style={{ display: 'inline-grid', overflow: 'hidden', verticalAlign: 'bottom', justifyItems: 'center' }}>
                                    <span style={{ gridArea: '1/1', transform: isHodLogin ? 'translateX(-100%)' : 'translateX(0)', opacity: isHodLogin ? 0 : 1, transition: 'all 0.4s cubic-bezier(0.85, 0, 0.15, 1)' }}>
                                        to your <span style={{ color: 'var(--brand-primary)', fontWeight: 600 }}>institution</span> workspace
                                    </span>
                                    <span style={{ gridArea: '1/1', transform: isHodLogin ? 'translateX(0)' : 'translateX(100%)', opacity: isHodLogin ? 1 : 0, transition: 'all 0.4s cubic-bezier(0.85, 0, 0.15, 1)' }}>
                                        to your <span style={{ color: 'var(--brand-primary)', fontWeight: 600 }}>department</span> workspace
                                    </span>
                                </span>
                            </p>

                            <form className="login-form" onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    <input className="login-input" placeholder="Email address or mobile number" type="text" value={loginEmail} onChange={e => setLoginEmail(e.target.value)} required style={inputStyle} onFocus={focusStyle} onBlur={blurStyle} />
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    <input className="login-input" placeholder="Password" type="password" value={loginPassword} onChange={e => setLoginPassword(e.target.value)} required style={inputStyle} onFocus={focusStyle} onBlur={blurStyle} />
                                </div>

                                <button type="submit" className="btn-primary login-btn" style={{ marginTop: '8px', width: '100%', padding: '16px', borderRadius: '12px', fontSize: '1.05rem', fontWeight: 600 }}>
                                    Next
                                </button>
                            </form>

                            <div className="login-links" style={{ marginTop: '16px', paddingTop: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '16px' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', width: '100%' }}>
                                    <div style={{ position: 'relative', display: 'flex', background: 'var(--bg-primary)', borderRadius: '12px', padding: '4px', width: '100%', maxWidth: '320px' }}>
                                        {/* Sliding Pill Background */}
                                        <div style={{
                                            position: 'absolute',
                                            top: '4px',
                                            bottom: '4px',
                                            left: '4px',
                                            width: 'calc(50% - 4px)',
                                            background: 'var(--bg-secondary)',
                                            borderRadius: '8px',
                                            boxShadow: '0 2px 8px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)',
                                            transform: isHodLogin ? 'translateX(100%)' : 'translateX(0)',
                                            transition: 'transform 0.4s cubic-bezier(0.85, 0, 0.15, 1)',
                                            zIndex: 0
                                        }} />
                                        
                                        <button type="button" onClick={() => handleSwitchType('inst')} style={{ ...segmentBaseStyle, color: !isHodLogin ? 'var(--text-primary)' : 'var(--text-secondary)' }}>Institution</button>
                                        <button type="button" onClick={() => handleSwitchType('hod')} style={{ ...segmentBaseStyle, color: isHodLogin ? 'var(--text-primary)' : 'var(--text-secondary)' }}>Department</button>
                                    </div>
                                    <div style={{ fontSize: '0.95rem', color: 'var(--text-secondary)' }}>
                                        <div style={{ display: 'inline-grid', overflow: 'hidden', verticalAlign: 'bottom', justifyItems: 'center' }}>
                                            <div style={{ gridArea: '1/1', transform: isHodLogin ? 'translateX(-100%)' : 'translateX(0)', opacity: isHodLogin ? 0 : 1, transition: 'all 0.4s cubic-bezier(0.85, 0, 0.15, 1)' }}>
                                                Don't have an institution account?{' '}
                                                <button type="button" onClick={() => handleSwitchMode('register')} style={{ background: 'none', border: 'none', color: 'var(--brand-primary)', fontWeight: '600', cursor: 'pointer', padding: 0 }}>
                                                    Sign up now
                                                </button>
                                            </div>
                                            <div style={{ gridArea: '1/1', transform: isHodLogin ? 'translateX(0)' : 'translateX(100%)', opacity: isHodLogin ? 1 : 0, transition: 'all 0.4s cubic-bezier(0.85, 0, 0.15, 1)' }}>
                                                Don't have a department account?{' '}
                                                <button type="button" onClick={() => handleSwitchMode('register')} style={{ background: 'none', border: 'none', color: 'var(--brand-primary)', fontWeight: '600', cursor: 'pointer', padding: 0 }}>
                                                    Sign up now
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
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
                    zIndex: 1
                }}>
                    {slides.map((slide, idx) => (
                        <div key={idx} style={{
                            position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', 
                            opacity: currentSlide === idx ? 1 : 0, transition: 'opacity 0.8s ease-in-out', zIndex: 0
                        }}>
                            <img src={slide.image} alt={slide.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: 'linear-gradient(to top, rgba(15, 23, 42, 0.95) 0%, rgba(15, 23, 42, 0.4) 40%, transparent 100%)' }} />
                        </div>
                    ))}
                    <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', width: '100%', padding: '48px 32px' }}>
                        <h3 style={{ fontSize: '1.8rem', fontWeight: 800, color: '#ffffff', marginBottom: '16px', letterSpacing: '-0.02em', textShadow: '0 2px 4px rgba(0,0,0,0.3)', transition: 'opacity 0.3s' }}>{slides[currentSlide].title}</h3>
                        <p style={{ fontSize: '1.05rem', color: 'rgba(255,255,255,0.9)', lineHeight: 1.6, maxWidth: '360px', height: '80px', textShadow: '0 1px 2px rgba(0,0,0,0.3)', transition: 'opacity 0.3s' }}>{slides[currentSlide].desc}</p>
                        <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
                            {slides.map((_, idx) => (
                                <button key={idx} onClick={() => setCurrentSlide(idx)} style={{ width: currentSlide === idx ? '32px' : '8px', height: '8px', background: currentSlide === idx ? '#ffffff' : 'rgba(255, 255, 255, 0.4)', borderRadius: '4px', border: 'none', cursor: 'pointer', transition: 'all 0.3s ease', padding: 0 }} aria-label={`Go to slide ${idx + 1}`} />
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

// Helpers for inline styles to reduce clutter
const inputStyle = { width: '100%', padding: '16px 20px', borderRadius: '12px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '1rem', outline: 'none', transition: 'all 0.2s', boxShadow: '0 1px 2px rgba(0,0,0,0.02)' };
const focusStyle = (e: any) => { e.target.style.borderColor = 'var(--brand-primary)'; e.target.style.boxShadow = '0 0 0 3px rgba(38,166,154,0.1)'; };
const blurStyle = (e: any) => { e.target.style.borderColor = 'var(--border-color)'; e.target.style.boxShadow = '0 1px 2px rgba(0,0,0,0.02)'; };
const segmentBaseStyle = { flex: 1, padding: '10px 16px', borderRadius: '8px', border: 'none', fontSize: '0.95rem', fontWeight: 600, cursor: 'pointer', background: 'transparent', transition: 'color 0.3s ease', position: 'relative' as const, zIndex: 1 };