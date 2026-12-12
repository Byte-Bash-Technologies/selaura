import { useState, useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import {
  House, Briefcase, MessageSquare, Trophy, Sparkles, ChevronDown, ChevronRight,
  ChevronLeft, Megaphone, CalendarDays, LibraryBig, GraduationCap, Star, List,
  Presentation, ClipboardList, BookOpen, Calendar, Code2, Settings, Download, Users
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { authStore } from '../store';
import { useLocation, useNavigate } from 'react-router-dom';
import NotificationBell from './NotificationBell';
import MobileHeader from './ui/MobileHeader';
import SpriteAvatar from './ui/SpriteAvatar';
import { iosAlert } from '../utils/iosAlerts';
import api from '../api';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

interface SubjectRow {
  subject_id: string;
  subjects?: {
    code?: string | null;
    name?: string | null;
    class_name?: string | null;
  } | null;
}

interface SidebarNavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  isExpandable?: boolean;
}

export default function TeacherNavbarDesktop() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = authStore();

  const [expandedGeneral, setExpandedGeneral] = useState(false);
  const [expandedExam, setExpandedExam] = useState(false);
  const [expandedClasses, setExpandedClasses] = useState(true);
  const [isDesktop, setIsDesktop] = useState(window.innerWidth > 768);
  const [isOpen, setIsOpen] = useState(window.innerWidth > 768);
  const [subjects, setSubjects] = useState<SubjectRow[]>([]);
  const [institutionName, setInstitutionName] = useState<string>(user?.institution_name || '');
  const [navCollapsed, setNavCollapsed] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(
    () => window.matchMedia?.('(display-mode: standalone)').matches ?? false
  );

  useEffect(() => {
    const handleResize = () => {
      const desktop = window.innerWidth > 768;
      setIsDesktop(desktop);
      if (desktop) setIsOpen(true);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Extract classId from URL if we are in a general context
  const classIdMatch = location.pathname.match(/\/teacher\/general\/([^/]+)/);
  const classId = classIdMatch ? classIdMatch[1] : '';

  useEffect(() => {
    api.get('/teacher/subjects')
       .then(res => setSubjects(res.data))
       .catch(err => console.error("Failed to load classes for sidebar", err));
  }, [location.pathname]);

  useEffect(() => {
    if (!user || user.institution_name) return;
    let cancelled = false;
    api.get('/auth/institution')
      .then(res => {
        if (!cancelled) setInstitutionName(res.data?.name || '');
      })
      .catch(() => { /* sidebar falls back to a generic label */ });
    return () => { cancelled = true; };
  }, [user]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    const p = location.pathname;
    const isGeneralSub = p.includes('/stream') || p.includes('/people') || p.includes('/calendar') || p.includes('/resources') || p.includes('/exam-mode') || p.includes('/chat');
    const isOtherMain = p.includes('/assessments') || p.includes('/assignments') || p.includes('/scheduling');

    if (isGeneralSub) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setExpandedGeneral(true);
    } else if (isOtherMain) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setExpandedGeneral(false);
    }

    if (p.includes('/exam-mode')) {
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
  }, [location.pathname, location.search, navCollapsed, expandedClasses, expandedGeneral, expandedExam]);

  const navItemsTop: SidebarNavItem[] = [
    { path: '/teacher', label: 'Home', icon: House, exact: true },
    { path: '/teacher/classes', label: 'My Classes', icon: Briefcase, isExpandable: !classId },
  ];

  const classSpecificNavItems: SidebarNavItem[] = [
    { path: `/teacher/general/${classId}/assessments`, label: 'Assessments', icon: ClipboardList },
    { path: `/teacher/general/${classId}/assignments`, label: 'Assignments', icon: BookOpen },
    { path: `/teacher/general/${classId}/scheduling`, label: 'Scheduling', icon: Calendar },
    { path: `/teacher/general/${classId}/dsa`, label: 'DSA Insights', icon: Code2 },
  ];

  const generalSubItems: SidebarNavItem[] = [
    { path: `/teacher/general/${classId}/stream`, label: 'Stream', icon: Megaphone },
    { path: `/teacher/general/${classId}/chat`, label: 'Chat', icon: MessageSquare },
    { path: `/teacher/general/${classId}/people`, label: 'People', icon: Users },
    { path: `/teacher/general/${classId}/calendar`, label: 'Calendar', icon: CalendarDays },
    { path: `/teacher/general/${classId}/resources`, label: 'Resources', icon: LibraryBig },
  ];

  const examSubItems: SidebarNavItem[] = [
    { path: `/teacher/general/${classId}/exam-mode`, label: 'Spaces', icon: List, exact: true },
    { path: `/teacher/general/${classId}/exam-mode?tab=important`, label: 'Important Topics', icon: Star, exact: true },
  ];

  const isActive = (path: string, exact = false) => {
    if (exact) {
      return location.pathname + location.search === path;
    }
    if (path === '/teacher') return location.pathname === '/teacher';
    return location.pathname.startsWith(path.split('?')[0]);
  };

  const handleInstall = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      await installPrompt.userChoice.catch(() => null);
      setInstallPrompt(null);
      setIsStandalone(true);
      return;
    }
    if (isStandalone) {
      iosAlert('Selaura is already installed on this device.');
      return;
    }
    iosAlert('To install Selaura, open your browser menu and choose "Install app" or "Add to Home Screen".');
  };

  const go = (path: string) => {
    navigate(path);
    if (!isDesktop) setIsOpen(false);
  };

  // Sidebar Chat / Activity are class-scoped: use the open class, otherwise
  // the teacher's first class, otherwise fall back to the classes page.
  const scopedClassId = classId || subjects[0]?.subject_id || '';
  const chatPath = scopedClassId ? `/teacher/general/${scopedClassId}/chat` : '/teacher/classes';
  const activityPath = scopedClassId ? `/teacher/general/${scopedClassId}/stream` : '/teacher/classes';

  const handleGeneralClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!expandedGeneral) {
      setExpandedGeneral(true);
      const isGeneralSub = location.pathname.includes('/stream') || location.pathname.includes('/people') || location.pathname.includes('/calendar') || location.pathname.includes('/resources') || location.pathname.includes('/exam-mode') || location.pathname.includes('/chat');
      if (!isGeneralSub) {
        navigate(`/teacher/general/${classId}/stream`);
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
        navigate(`/teacher/general/${classId}/exam-mode`);
        if (!isDesktop) setIsOpen(false);
      }
    } else {
      setExpandedExam(false);
    }
  };

  const itemStyle = (active: boolean, isSubItem = false): CSSProperties => ({
    position: 'relative', zIndex: 1,
    padding: isSubItem ? '9px 14px' : '11px 14px',
    borderRadius: '12px',
    border: 'none',
    background: 'transparent',
    color: active ? '#ffffff' : 'var(--text-secondary)',
    fontWeight: isSubItem ? 500 : 600,
    fontSize: isSubItem ? '0.86rem' : '0.92rem',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    transition: 'color 0.2s ease',
    textAlign: 'left',
    width: '100%',
  });

  const renderNavItem = (item: SidebarNavItem, isSubItem = false) => {
    const active = isActive(item.path, item.exact);
    return (
      <button
        key={item.path}
        data-active={active}
        onClick={(e) => {
          e.stopPropagation();
          go(item.path);
        }}
        style={itemStyle(active, isSubItem)}
      >
        <item.icon size={isSubItem ? 17 : 19} />
        <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {item.label}
        </span>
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
        width: 'clamp(220px, 18vw, 252px)',
        transform: isDesktop || isOpen ? 'translateX(0)' : 'translateX(-100%)',
        transition: 'transform 0.4s cubic-bezier(0.25, 1, 0.3, 1)',
        display: 'flex'
      }}>
        <div className="sidebar-panel" style={{
          flex: 1, height: '100%',
          display: 'flex', flexDirection: 'column',
          padding: '18px 14px',
          overflowY: 'auto',
          position: 'relative',
          zIndex: 2,
          borderRadius: 0
        }}>
          {isDesktop && (
            <>
              {/* Brand */}
              <div
                onClick={() => go('/teacher')}
                style={{
                  display: 'flex', alignItems: 'center', gap: '10px',
                  padding: '2px 8px 16px', cursor: 'pointer'
                }}
              >
                <img
                  src="/selaura-logo-full.png"
                  alt="Selaura"
                  style={{ height: '34px', objectFit: 'contain', flexShrink: 0, transform: 'translateY(2px)' }}
                />
                <span style={{ fontWeight: 800, fontSize: '1.3rem', letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
                  Selaura
                </span>
              </div>

              {/* Classroom / institution card */}
              <div style={{
                padding: '12px',
                borderRadius: '16px',
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-color)',
                boxShadow: 'var(--shadow-sm)',
                marginBottom: '18px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: '6px',
                    background: 'var(--brand-primary)', color: '#ffffff',
                    borderRadius: '9999px', padding: '5px 11px',
                    fontSize: '0.7rem', fontWeight: 700, letterSpacing: '0.01em'
                  }}>
                    <GraduationCap size={13} />
                    Classroom
                  </span>
                  <button
                    title="Settings"
                    onClick={() => go('/teacher/settings')}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      width: '26px', height: '26px', borderRadius: '8px',
                      border: 'none', background: 'var(--bg-tertiary)',
                      color: 'var(--text-muted)', cursor: 'pointer', flexShrink: 0
                    }}
                  >
                    <Settings size={14} />
                  </button>
                </div>
                <div
                  title={institutionName || 'Your institution'}
                  style={{
                    marginTop: '9px',
                    fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)',
                    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
                  }}
                >
                  {institutionName || user.institution_name || 'Your Institution'}
                </div>
              </div>
            </>
          )}

          {/* Navigation label + collapse */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '0 8px 8px'
          }}>
            <span style={{
              fontSize: '0.66rem', fontWeight: 800, letterSpacing: '0.14em',
              color: 'var(--text-muted)'
            }}>
              NAVIGATION
            </span>
            <button
              title={navCollapsed ? 'Show navigation' : 'Hide navigation'}
              onClick={() => setNavCollapsed(v => !v)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                width: '24px', height: '24px', borderRadius: '7px',
                border: 'none', background: 'transparent',
                color: 'var(--text-muted)', cursor: 'pointer'
              }}
            >
              <ChevronLeft
                size={15}
                style={{
                  transform: navCollapsed ? 'rotate(180deg)' : 'none',
                  transition: 'transform 0.25s ease'
                }}
              />
            </button>
          </div>

          {!navCollapsed && (
            <nav ref={navRef} style={{ display: 'flex', flexDirection: 'column', gap: '3px', position: 'relative', alignItems: 'stretch' }}>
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
                    data-active={isActive(item.path, item.exact)}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (item.path === '/teacher/classes' && classId) {
                        go(item.path);
                      } else if (!classId && item.isExpandable) {
                        setExpandedClasses(!expandedClasses);
                      } else {
                        go(item.path);
                      }
                    }}
                    style={itemStyle(isActive(item.path, item.exact))}
                  >
                    <item.icon size={19} />
                    <span style={{ flex: 1 }}>{item.label}</span>
                    {item.isExpandable && (
                      expandedClasses ? <ChevronDown size={15} /> : <ChevronRight size={15} />
                    )}
                  </button>

                  {item.isExpandable && expandedClasses && subjects.length > 0 && !classId && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '2px', paddingLeft: '24px' }}>
                      {subjects.map(s => renderNavItem({
                        path: `/teacher/general/${s.subject_id}/stream`,
                        label: s.subjects?.code || s.subjects?.name || 'Unnamed Class',
                        icon: Presentation,
                        exact: false
                      }, true))}
                    </div>
                  )}

                  {classId && subjects.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '2px', paddingLeft: '24px' }}>
                      <div style={{
                        padding: '8px 14px',
                        borderRadius: '12px',
                        color: 'var(--text-primary)',
                        fontWeight: 700,
                        fontSize: '0.86rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        whiteSpace: 'nowrap',
                        width: '100%',
                        background: 'var(--bg-tertiary)'
                      }}>
                        <Presentation size={17} style={{ color: 'var(--brand-primary)', flexShrink: 0 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {subjects.find(s => s.subject_id === classId)?.subjects?.code ||
                           subjects.find(s => s.subject_id === classId)?.subjects?.name || 'Current Class'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {/* Global entries */}
              <button onClick={() => go(chatPath)} style={itemStyle(false)}>
                <MessageSquare size={19} />
                <span style={{ flex: 1 }}>Chat</span>
              </button>
              <button onClick={() => go(activityPath)} style={itemStyle(false)}>
                <Trophy size={19} />
                <span style={{ flex: 1 }}>Activity</span>
              </button>
              <NotificationBell variant="nav" />

              {classId && (
                <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '3px', width: '100%' }}>
                  {/* General Accordion */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <button
                      onClick={handleGeneralClick}
                      style={{
                        position: 'relative', zIndex: 1,
                        padding: '11px 14px', borderRadius: '12px', border: 'none',
                        background: 'transparent',
                        color: 'var(--text-secondary)',
                        fontWeight: 600, fontSize: '0.92rem', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: '12px',
                        transition: 'color 0.2s ease', textAlign: 'left', width: '100%'
                      }}
                    >
                      <Sparkles size={19} />
                      <span style={{ flex: 1 }}>General</span>
                      {expandedGeneral ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                    </button>

                    {expandedGeneral && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '2px', paddingLeft: '24px' }}>
                        {generalSubItems.map(item => renderNavItem(item, true))}

                        {/* Exam Mode Accordion within General */}
                        <button
                          onClick={handleExamClick}
                          style={{
                            position: 'relative', zIndex: 1,
                            padding: '9px 14px', borderRadius: '12px', border: 'none',
                            background: 'transparent',
                            color: 'var(--text-secondary)',
                            fontWeight: 500, fontSize: '0.86rem', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', gap: '12px',
                            transition: 'color 0.3s ease', textAlign: 'left', width: '100%'
                          }}
                        >
                          <GraduationCap size={17} />
                          <span style={{ flex: 1 }}>Exam Mode</span>
                          {expandedExam ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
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
            </nav>
          )}

          <div style={{ flex: 1 }} />

          {/* Footer */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '16px' }}>
            <button
              onClick={handleInstall}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                width: '100%', padding: '11px 12px', borderRadius: '12px',
                background: 'transparent', border: 'none',
                boxShadow: 'inset 0 0 0 1px var(--border-color)',
                color: 'var(--text-primary)', fontWeight: 700, fontSize: '0.84rem',
                cursor: 'pointer',
              }}
            >
              <Download size={15} />
              {isStandalone ? 'Selaura Installed' : 'Install Selaura'}
            </button>

            <button
              onClick={() => go('/teacher/settings')}
              style={{
                display: 'flex', alignItems: 'center', gap: '10px',
                width: '100%', padding: '10px 11px', borderRadius: '14px',
                background: 'var(--bg-secondary)', border: 'none',
                boxShadow: 'inset 0 0 0 1px var(--border-color)',
                cursor: 'pointer', textAlign: 'left',
              }}
            >
              <SpriteAvatar index={user.avatar_no || 1} role="teacher" size={34} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{
                  fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)',
                  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
                }}>
                  {user.full_name}
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Teacher</div>
              </div>
              <ChevronRight size={16} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
