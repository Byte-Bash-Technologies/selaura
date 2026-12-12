import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen, ClipboardList, FileText, Sun, Moon, LogOut,
  ChevronDown, ChevronRight, Megaphone, CalendarDays,
  LibraryBig, GraduationCap, Star, List, Presentation, MessageSquare, Users, Settings
} from 'lucide-react';
import { authStore, themeStore } from '../store';
import NotificationBell from './NotificationBell';
import MobileHeader from './ui/MobileHeader';
import api from '../api';

export default function StudentNavbarDesktop() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = authStore();
  const { theme, toggleTheme } = themeStore();

  const [expandedGeneral, setExpandedGeneral] = useState(false);
  const [expandedExam, setExpandedExam] = useState(false);
  const [expandedClasses, setExpandedClasses] = useState(true);
  const [isDesktop, setIsDesktop] = useState(window.innerWidth > 768);
  const [isOpen, setIsOpen] = useState(window.innerWidth > 768);
  const [enrollments, setEnrollments] = useState<any[]>([]);

  useEffect(() => {
    const handleResize = () => {
      const desktop = window.innerWidth > 768;
      setIsDesktop(desktop);
      if (desktop) setIsOpen(true);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Extract classId from URL if we are in a class context
  const match = location.pathname.match(/\/student\/(?:general|classes)\/([^\/]+)/);
  const classId = (match && match[1] !== 'classes') ? match[1] : '';

  useEffect(() => {
    api.get('/student/enrollments')
       .then(res => setEnrollments(res.data))
       .catch(err => console.error("Failed to load enrollments for sidebar", err));
  }, [location.pathname]);

  useEffect(() => {
    const p = location.pathname;
    const isGeneralSub = p.includes('/stream') || p.includes('/people') || p.includes('/calendar') || p.includes('/resources') || p.includes('/exam-mode') || p.includes('/chat');
    const isOtherMain = p.includes('/assessment') || p.includes('/assignment');

    if (isGeneralSub) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setExpandedGeneral(true);
    } else if (isOtherMain) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setExpandedGeneral(false);
    }
    
    if (p.includes('/exam-mode')) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setExpandedExam(true);
    }
  }, [location.pathname]);

  const navRef = useRef<HTMLElement>(null);
  const [sliderStyle, setSliderStyle] = useState({ top: 0, left: 0, height: 0, width: 0, opacity: 0 });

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
    let mutationObserver: MutationObserver | null = null;

    if (navRef.current) {
      resizeObserver = new ResizeObserver(updateSlider);
      resizeObserver.observe(navRef.current);
      if (navRef.current.parentElement) {
        resizeObserver.observe(navRef.current.parentElement);
      }

      mutationObserver = new MutationObserver(updateSlider);
      mutationObserver.observe(navRef.current, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-active', 'style', 'class']
      });
    }

    return () => {
      clearTimeout(timer);
      if (resizeObserver) resizeObserver.disconnect();
      if (mutationObserver) mutationObserver.disconnect();
    };
  }, [location.pathname, location.search]);

  const navItemsTop = [
    { path: '/student/classes', label: 'My Classes', icon: BookOpen, isExpandable: !classId },
  ];

  const classSpecificNavItems = [
    { path: `/student/general/${classId}/assessments`, label: 'Assessments', icon: ClipboardList },
    { path: `/student/general/${classId}/assignments`, label: 'Assignments', icon: FileText },
  ];

  const generalSubItems = [
    { path: `/student/general/${classId}/stream`, label: 'Stream', icon: Megaphone },
    { path: `/student/general/${classId}/chat`, label: 'Chat', icon: MessageSquare },
    { path: `/student/general/${classId}/people`, label: 'People', icon: Users },
    { path: `/student/general/${classId}/calendar`, label: 'Calendar', icon: CalendarDays },
    { path: `/student/general/${classId}/resources`, label: 'Resources', icon: LibraryBig },
  ];

  const examSubItems = [
    { path: `/student/general/${classId}/exam-mode`, label: 'Spaces', icon: List, exact: true },
    { path: `/student/general/${classId}/exam-mode?tab=important`, label: 'Important Topics', icon: Star, exact: true },
  ];

  const isActive = (path: string, exact = false) => {
    if (exact) {
      return location.pathname + location.search === path;
    }
    if (path === '/student') return location.pathname === '/student';
    const mainPath = path.split('?')[0];
    if (mainPath.endsWith('/assessments') && location.pathname.includes('/assessment/')) {
      return true;
    }
    if (mainPath.endsWith('/assignments') && location.pathname.includes('/assignment/')) {
      return true;
    }
    return location.pathname.startsWith(mainPath);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleGeneralClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!expandedGeneral) {
      setExpandedGeneral(true);
      const isGeneralSub = location.pathname.includes('/stream') || location.pathname.includes('/people') || location.pathname.includes('/calendar') || location.pathname.includes('/resources') || location.pathname.includes('/exam-mode') || location.pathname.includes('/chat');
      if (!isGeneralSub) {
        navigate(`/student/general/${classId}/stream`);
        if (!isDesktop) setIsOpen(false);
      }
    } else {
      setExpandedGeneral(false);
    }
  };

  const handleExamClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!expandedExam) {
      setExpandedExam(true);
      if (!location.pathname.includes('/exam-mode')) {
        navigate(`/student/general/${classId}/exam-mode`);
        if (!isDesktop) setIsOpen(false);
      }
    } else {
      setExpandedExam(false);
    }
  };

  const renderNavItem = (item: any, isSubItem = false) => {
    const active = isActive(item.path, item.exact);
    return (
      <button
        key={item.path}
        data-active={active}
        onClick={(e) => { 
          e.stopPropagation(); 
          navigate(item.path); 
          if (!isDesktop) setIsOpen(false); 
        }}
        style={{
          position: 'relative', zIndex: 1,
          padding: isSubItem ? '10px 16px' : '12px 16px',
          borderRadius: '12px',
          border: 'none',
          background: 'transparent',
          color: active ? '#ffffff' : 'var(--text-secondary)',
          fontWeight: isSubItem ? 500 : 600,
          fontSize: isSubItem ? '0.9rem' : '0.95rem',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          transition: 'all 0.2s ease',
          textAlign: 'left',
          width: '100%',
        }}
      >
        <item.icon size={isSubItem ? 18 : 20} />
        {item.label}
      </button>
    );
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
              <img src="/selaura-logo-full.png" alt="Selaura" onClick={() => navigate('/student')} style={{ height: '36px', objectFit: 'contain', cursor: 'pointer', flexShrink: 0, transform: 'translateY(3px)' }} />
              <span style={{ fontWeight: 800, fontSize: '1.4rem', letterSpacing: '-0.02em', color: '#1a9488' }}>Selaura</span>
            </div>
          )}

          <nav ref={navRef} style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, position: 'relative', alignItems: 'flex-start' }}>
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
            {navItemsTop.map(item => (
              <div key={item.path} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <button
                  data-active={isActive(item.path)}
                  onClick={(e) => { 
                    e.stopPropagation(); 
                    if (item.path === '/student/classes' && classId) {
                      navigate(item.path);
                      if (!isDesktop) setIsOpen(false);
                    } else if (!classId) {
                      setExpandedClasses(!expandedClasses);
                    }
                  }}
                  style={{
                    position: 'relative', zIndex: 1,
                    padding: '12px 16px',
                    borderRadius: '12px',
                    border: 'none',
                    background: 'transparent',
                    color: isActive(item.path) ? '#ffffff' : 'var(--text-secondary)',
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
                  <item.icon size={20} />
                  {item.label}
                  {item.isExpandable && (
                    expandedClasses ? <ChevronDown size={16} /> : <ChevronRight size={16} />
                  )}
                </button>
                
                {item.isExpandable && expandedClasses && enrollments.length > 0 && !classId && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '2px', paddingLeft: '24px' }}>
                    {enrollments.map(e => renderNavItem({
                      path: `/student/general/${e.subject_id}/stream`,
                      label: e.subjects?.class_name || e.subjects?.name || 'Unnamed Class',
                      icon: Presentation,
                      exact: false
                    }, true))}
                  </div>
                )}

                {classId && enrollments.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '2px', paddingLeft: '24px' }}>
                    <button
                      onClick={() => navigate(`/student/classes/${classId}`)}
                      style={{
                        padding: '8px 16px',
                        borderRadius: '12px',
                        color: 'var(--text-primary)',
                        fontWeight: 700,
                        fontSize: '0.9rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        whiteSpace: 'nowrap',
                        width: '100%',
                        background: 'rgba(30, 58, 138, 0.2)',
                        border: 'none',
                        cursor: 'pointer',
                        textAlign: 'left'
                      }}
                    >
                      <Presentation size={18} style={{ color: 'var(--brand-primary)' }} />
                      {enrollments.find(e => e.subject_id === classId)?.subjects?.class_name || 
                       enrollments.find(e => e.subject_id === classId)?.subjects?.name || 'Current Class'}
                    </button>
                  </div>
                )}
              </div>
            ))}

            {classId && (
              <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '4px', width: '100%' }}>
                {/* General Accordion */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <button
                    onClick={handleGeneralClick}
                    style={{
                      position: 'relative', zIndex: 1,
                      padding: '12px 16px', borderRadius: '12px', border: 'none',
                      background: 'transparent',
                      color: 'var(--text-secondary)',
                      fontWeight: 600, fontSize: '0.95rem', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', gap: '12px',
                      transition: 'all 0.2s ease', textAlign: 'left', width: '100%'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <Star size={20} />
                      General
                    </div>
                    {expandedGeneral ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </button>
                  
                  {expandedGeneral && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '2px', paddingLeft: '24px' }}>
                      {generalSubItems.map(item => renderNavItem(item, true))}
                      
                      {/* Exam Mode Accordion within General */}
                      <button
                        onClick={handleExamClick}
                        style={{
                          position: 'relative', zIndex: 1,
                          padding: '10px 16px', borderRadius: '12px', border: 'none',
                          background: 'transparent',
                          color: 'var(--text-secondary)',
                          fontWeight: 500, fontSize: '0.9rem', cursor: 'pointer',
                          display: 'flex', alignItems: 'center', gap: '12px',
                          transition: 'color 0.3s ease', textAlign: 'left', width: '100%'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <GraduationCap size={18} />
                          Exam Mode
                        </div>
                        {expandedExam ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                      </button>

                      {expandedExam && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', paddingLeft: '24px' }}>
                          {examSubItems.map(item => renderNavItem(item, true))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {classSpecificNavItems.map(item => renderNavItem(item))}
              </div>
            )}

            {renderNavItem({ path: '/student/settings', label: 'Settings', icon: Settings })}
          </nav>

          <div style={{ paddingTop: '16px', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '0 8px' }}>
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {user.full_name}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Student</div>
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
                flex: 1, width: '100%', height: '40px', borderRadius: '10px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', border: '1px solid var(--border-color)',
                color: 'var(--error)'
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