import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Sun, Moon, LogOut,
  Building2, Users, School, GitBranch, Code2, Trophy, Settings,
} from 'lucide-react';
import { authStore, themeStore } from '../store';
import NotificationBell from './NotificationBell';
import MobileHeader from './ui/MobileHeader';

export default function SuperAdminNavbarDesktop() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = authStore();
  const { theme, toggleTheme } = themeStore();

  const [isDesktop, setIsDesktop] = useState(window.innerWidth > 768);
  const [isOpen, setIsOpen] = useState(window.innerWidth > 768);

  const navRef = useRef<HTMLElement>(null);
  const [sliderStyle, setSliderStyle] = useState({ top: 0, left: 0, height: 0, width: 0, opacity: 0 });

  useEffect(() => {
    const handleResize = () => {
      const desktop = window.innerWidth > 768;
      setIsDesktop(desktop);
      if (desktop) setIsOpen(true);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const updateSlider = () => {
      if (!navRef.current) return;
      const activeBtns = Array.from(navRef.current.querySelectorAll('button[data-active="true"]'));
      const activeBtn = activeBtns[activeBtns.length - 1] as HTMLButtonElement;

      if (activeBtn) {
        const navRect = navRef.current.getBoundingClientRect();
        const btnRect = activeBtn.getBoundingClientRect();
        setSliderStyle(prev => {
          const newTop = btnRect.top - navRect.top + navRef.current!.scrollTop;
          const newLeft = btnRect.left - navRect.left;
          const newHeight = btnRect.height;
          const newWidth = btnRect.width;
          if (prev.top === newTop && prev.left === newLeft && prev.height === newHeight && prev.width === newWidth && prev.opacity === 1) return prev;
          return { top: newTop, left: newLeft, height: newHeight, width: newWidth, opacity: 1 };
        });
      } else {
        setSliderStyle(prev => prev.opacity === 0 ? prev : { ...prev, opacity: 0 });
      }
    };

    updateSlider();
    const timer = setTimeout(updateSlider, 100);

    let resizeObserver: ResizeObserver | null = null;
    if (navRef.current) {
      resizeObserver = new ResizeObserver(updateSlider);
      resizeObserver.observe(navRef.current);
      if (navRef.current.parentElement) {
        resizeObserver.observe(navRef.current.parentElement);
      }
    }

    return () => {
      clearTimeout(timer);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [location.pathname]);

  const isActive = (path: string) => {
    if (path === '/super-admin') return location.pathname === '/super-admin' || location.pathname === '/super-admin/';
    if (path === '/super-admin/users') return location.pathname.startsWith('/super-admin/users');
    if (path === '/super-admin/contests') return location.pathname.startsWith('/super-admin/contests');
    return location.pathname === path;
  };

  const navItems = [
    { path: '/super-admin', label: 'Home', Icon: LayoutDashboard },
    { path: '/super-admin/institutions', label: 'Institutions', Icon: School },
    { path: '/super-admin/users', label: 'Users', Icon: Users },
    { path: '/super-admin/departments', label: 'Departments', Icon: GitBranch },
    { path: '/super-admin/subjects', label: 'Subjects', Icon: Building2 },
    { path: '/super-admin/dsa', label: 'DSA Content', Icon: Code2 },
    { path: '/super-admin/contests', label: 'Contests', Icon: Trophy },
    { path: '/super-admin/dsa/insights', label: 'DSA Insights', Icon: Trophy },
    { path: '/super-admin/settings', label: 'Settings', Icon: Settings },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!user) return null;

  return (
    <>
      <div className={`sidebar-overlay ${!isDesktop && isOpen ? 'open' : ''}`} onClick={() => setIsOpen(false)} />

      <MobileHeader isOpen={isOpen} setIsOpen={setIsOpen} isDesktop={isDesktop} />

      <aside style={{
        position: 'fixed', top: isDesktop ? 0 : '60px', left: 0, bottom: 0, zIndex: 100,
        width: 'clamp(210px, 18vw, 240px)',
        transform: isDesktop || isOpen ? 'translateX(0)' : 'translateX(-100%)',
        transition: 'transform 0.4s cubic-bezier(0.25, 1, 0.3, 1)',
        display: 'flex'
      }}>
        <div className="sidebar-panel" style={{
          flex: 1, height: '100%',
          display: 'flex', flexDirection: 'column',
          padding: '20px 16px',
          overflowY: 'auto',
          position: 'relative',
          zIndex: 2,
          borderRadius: 0
        }}>
          {isDesktop && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', padding: '0 8px 20px', borderBottom: '1px solid var(--border-color)', marginBottom: '20px' }}>
              <img src="/selaura-logo-full.png" alt="Selaura" onClick={() => navigate('/super-admin')} style={{ height: '36px', objectFit: 'contain', cursor: 'pointer', flexShrink: 0, transform: 'translateY(3px)' }} />
              <span style={{ fontWeight: 800, fontSize: '1.4rem', letterSpacing: '-0.02em', color: '#1a9488' }}>Selaura</span>
            </div>
          )}

          <nav ref={navRef} style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, position: 'relative', alignItems: 'stretch' }}>
            <div style={{
              position: 'absolute',
              top: sliderStyle.top,
              left: sliderStyle.left,
              height: sliderStyle.height,
              width: sliderStyle.width,
              opacity: sliderStyle.opacity,
              background: 'var(--brand-primary)',
              borderRadius: '12px',
              transition: 'all 0.3s cubic-bezier(0.25, 1, 0.3, 1)',
              zIndex: 0,
              pointerEvents: 'none'
            }} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {navItems.map(({ path, label, Icon }) => {
                const active = isActive(path);
                return (
                  <button
                    key={path}
                    data-active={active}
                    onClick={() => {
                      navigate(path);
                      if (!isDesktop) setIsOpen(false);
                    }}
                    style={{
                      position: 'relative', zIndex: 1,
                      padding: '12px 16px',
                      borderRadius: '12px',
                      border: 'none',
                      background: 'transparent',
                      color: active ? '#ffffff' : 'var(--text-secondary)',
                      fontWeight: 600,
                      fontSize: '0.95rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      transition: 'all 0.2s ease',
                      textAlign: 'left',
                      width: '100%',
                    }}
                  >
                    <Icon size={20} />
                    {label}
                  </button>
                );
              })}
            </div>
          </nav>

          <div style={{ paddingTop: '16px', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '0 8px' }}>
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {user.full_name}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Super Admin</div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <NotificationBell />
              <button onClick={toggleTheme} className="glass" style={{
                flex: 1, width: '100%', height: '40px', borderRadius: '10px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', border: '1px solid var(--border-color)',
                color: 'var(--brand-primary)'
              }}>
                {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
              </button>
              <button onClick={handleLogout} className="glass" style={{
                flex: 1, width: '100%', height: '40px', borderRadius: '10px', border: '1px solid var(--border-color)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'var(--error)', cursor: 'pointer'
              }}>
                <LogOut size={18} />
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}