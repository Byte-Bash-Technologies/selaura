import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Sun, Moon,
  ChevronRight, Building2, Calendar, BookOpen, ChevronDown, Code2, Settings, ClipboardCheck
} from 'lucide-react';
import { authStore, themeStore } from '../store';
import NotificationBell from './NotificationBell';
import MobileHeader from './ui/MobileHeader';
import api from '../api';
import { Loader2 } from 'lucide-react';
import { cacheGetWithAge, cacheSet, cacheDelete, CACHE_KEYS, TTL } from '../utils/cache';
import { iosAlert } from '../utils/iosAlerts';
import { loadApprovalsLastSeen, markApprovalsSeen, APPROVALS_CHANGED_EVENT } from '../utils/approvalSeen';

export default function AdminNavbarDesktop() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = authStore();
  const { theme, toggleTheme } = themeStore();

  const [isDesktop, setIsDesktop] = useState(window.innerWidth > 768);
  const [isOpen, setIsOpen] = useState(window.innerWidth > 768);
  const [hierarchy, setHierarchy] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Pending-approvals pulse: shows while there are un-reviewed teacher join
  // requests and the Approvals page hasn't been visited since they arrived.
  const [pendingSince, setPendingSince] = useState(0);
  const [approvalsLastSeen, setApprovalsLastSeen] = useState(loadApprovalsLastSeen);

  const showApprovalsPulse = pendingSince > 0 && pendingSince > approvalsLastSeen;

  useEffect(() => {
    const fetchPending = () => {
      api.get('/admin/users?role=teacher').then(res => {
        const items = Array.isArray(res.data) ? res.data : [];
        const latest = items.reduce((max: number, u: any) => {
          if (u.status !== 'pending') return max;
          const t = Date.parse(u.created_at);
          return Number.isFinite(t) && t > max ? t : max;
        }, 0);
        setPendingSince(latest);
      }).catch(() => {});
    };

    fetchPending();
    const timer = setInterval(fetchPending, 60000);
    const onFocus = () => fetchPending();
    const onApprovalsChanged = () => fetchPending();
    window.addEventListener('focus', onFocus);
    window.addEventListener(APPROVALS_CHANGED_EVENT, onApprovalsChanged);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener(APPROVALS_CHANGED_EVENT, onApprovalsChanged);
    };
  }, []);

  // Visiting the Approvals page clears the pulse (and stays cleared on reload
  // until a new request arrives after the visit).
  useEffect(() => {
    if (location.pathname.startsWith('/admin/approvals')) {
      setApprovalsLastSeen(markApprovalsSeen());
    }
  }, [location.pathname]);
  
  // Accordion state
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const getAbbreviation = (name: string) => {
    if (!name) return '';
    
    // If it's already a short acronym or single word, return as is
    if (name.length <= 4 && name === name.toUpperCase()) return name;

    const stopWords = ['and', 'of', 'in', 'the', '&', 'for'];
    const words = name.split(/[\s-]+/).filter(w => w.length > 0 && !stopWords.includes(w.toLowerCase()));
    
    if (words.length > 1) {
      return words.map(w => w[0].toUpperCase()).join('');
    }
    
    return name; // If it's a single word, leave it as is
  };

  useEffect(() => {
    const handleResize = () => {
      const desktop = window.innerWidth > 768;
      setIsDesktop(desktop);
      if (desktop) setIsOpen(true);
    };
    window.addEventListener('resize', handleResize);
    
    // Stale-while-revalidate: serve cached data instantly, fetch fresh in background
    const fetchHierarchy = (invalidateCache = false) => {
      if (invalidateCache) cacheDelete(CACHE_KEYS.hierarchy);

      const cached = cacheGetWithAge<any[]>(CACHE_KEYS.hierarchy, TTL.hierarchy);

      if (cached) {
        setHierarchy(cached.data);
        setLoading(false);
        if (!cached.stale) return;
      }

      api.get('/institution/hierarchy').then(res => {
        setHierarchy(res.data);
        cacheSet(CACHE_KEYS.hierarchy, res.data);
      }).catch(err => {
        console.error(err);
      }).finally(() => {
        setLoading(false);
      });
    };

    fetchHierarchy();

    const handleHierarchyUpdated = () => fetchHierarchy(true);
    window.addEventListener('hierarchy-updated', handleHierarchyUpdated);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('hierarchy-updated', handleHierarchyUpdated);
    };
  }, []);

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

  useEffect(() => {
    if (hierarchy.length === 0) return;

    let pathIds: string[] = [];
    const p = location.pathname;
    
    // Auto-expand 'departments' if we are in any department sub-page
    if (p.includes('/admin/department') || p.includes('/admin/year') || p.includes('/admin/class') || p.includes('/admin/subject')) {
      pathIds.push('departments');
    }

    let found = false;
    for (const dept of hierarchy) {
      if (p === `/admin/department/${dept.id}`) {
        pathIds.push(dept.id);
        found = true;
        break;
      }
      for (const year of dept.years || []) {
        if (p === `/admin/year/${year.id}`) {
          pathIds.push(dept.id, year.id);
          found = true;
          break;
        }
        for (const cls of year.classes || []) {
          if (p === `/admin/class/${cls.id}`) {
            pathIds.push(dept.id, year.id, cls.id);
            found = true;
            break;
          }
          for (const sub of cls.subjects || []) {
            if (p === `/admin/subject/${sub.id}`) {
              pathIds.push(dept.id, year.id, cls.id, sub.id);
              found = true;
              break;
            }
          }
          if (found) break;
        }
        if (found) break;
      }
      if (found) break;
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
    setExpanded(new Set(pathIds));
  }, [location.pathname, hierarchy]);

  const isActive = (path: string) => {
    if (path === '/admin') return location.pathname === '/admin' || location.pathname === '/admin/';
    return location.pathname === path;
  };

  const toggleExpand = (id: string, siblings: string[]) => {
    const next = new Set(expanded);
    if (next.has(id)) {
      next.delete(id);
    } else {
      // Accordion logic: collapse siblings
      for (const sib of siblings) {
        if (sib !== id) next.delete(sib);
      }
      next.add(id);
    }
    setExpanded(next);
  };

  const renderNavItem = (path: string, label: string, Icon: any, level = 0, isExpandable = false, isExpanded = false, onToggle?: () => void, overrideClick?: () => void, overrideActive?: boolean) => {
    const active = overrideActive !== undefined ? overrideActive : isActive(path);
    return (
      <button
        key={path}
          data-active={active}
          onClick={(e) => { 
            e.stopPropagation(); 
            if (overrideClick) {
              overrideClick();
              if (!isDesktop) setIsOpen(false);
              return;
            }
            if (onToggle) onToggle();
            if (path !== '#') {
              navigate(path);
              if (!isExpandable && !isDesktop) setIsOpen(false);
            }
          }}
          style={{
            position: 'relative', zIndex: 1,
            padding: `${12}px 16px ${12}px ${16 + level * 16}px`,
            borderRadius: '12px',
            border: 'none',
            background: 'transparent',
            color: active ? '#ffffff' : 'var(--text-secondary)',
            fontWeight: level > 0 ? 500 : 600,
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
          {isExpandable && (
            <div style={{ marginLeft: '4px', display: 'flex' }}>
              {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </div>
          )}
        </button>
    );
  };

  if (!user) return null;

  const isDeptSection = location.pathname.startsWith('/admin/department') || location.pathname.startsWith('/admin/year') || location.pathname.startsWith('/admin/class') || location.pathname.startsWith('/admin/subject');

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
          overflow: 'hidden',
          position: 'relative',
          zIndex: 2,
          borderRadius: 0
        }}>
          {isDesktop && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', padding: '0 8px 16px', borderBottom: '1px solid var(--border-color)', marginBottom: '12px', flexShrink: 0 }}>
              <img src="/selaura-logo-full.png" alt="Selaura" onClick={() => navigate('/admin')} style={{ height: '36px', objectFit: 'contain', cursor: 'pointer', flexShrink: 0, transform: 'translateY(3px)' }} />
              <span style={{ fontWeight: 800, fontSize: '1.4rem', letterSpacing: '-0.02em', color: '#1a9488' }}>Selaura</span>
            </div>
          )}

          {/* Scrollable — Home + Department hierarchy */}
          <nav ref={navRef} style={{ display: 'flex', flexDirection: 'column', gap: '4px', position: 'relative', alignItems: 'stretch', flex: 1, minHeight: 0, overflowY: 'auto' }}>
            {renderNavItem('/admin', 'Home', LayoutDashboard, 0, false, false, () => toggleExpand('dashboard', []))}
            <button
            onClick={() => { markApprovalsSeen(); setApprovalsLastSeen(Date.now()); navigate('/admin/approvals'); }}
            data-active={isActive('/admin/approvals')}
            style={{
              position: 'relative', zIndex: 1,
              padding: '12px 16px',
              borderRadius: '12px',
              border: 'none',
              background: 'transparent',
              color: isActive('/admin/approvals') ? '#ffffff' : 'var(--text-secondary)',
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
            <ClipboardCheck size={20} />
            <span style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '12px' }}>
              Approvals
              {showApprovalsPulse && (
                <span style={{
                  width: 8, height: 8, borderRadius: '50%',
                  background: 'var(--brand-primary)',
                  boxShadow: '0 0 0 2px rgba(20,184,166,0.25)',
                  flexShrink: 0,
                  marginLeft: 'auto',
                  animation: 'newDotPulse 1.8s ease-in-out infinite',
                }} />
              )}
            </span>
          </button>
            {renderNavItem('/admin/dsa', 'DSA Insights', Code2, 0, false, false, () => toggleExpand('dashboard', []))}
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

              {/* Department Hierarchy */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '8px' }}>
                {renderNavItem(
                  hierarchy.length > 0 ? `/admin/department/${hierarchy[0].id}` : '#', 
                  'Department', 
                  Building2, 
                  0, 
                  true, 
                  expanded.has('departments'), 
                  () => {
                    console.log("Departments clicked! Loading:", loading, "Hierarchy length:", hierarchy.length, "Expanded:", expanded.has('departments'));
                    if (!expanded.has('departments') && !loading && hierarchy.length === 0) {
                      iosAlert('No departments found. Please create a department first from the Home overview.');
                    } else {
                      toggleExpand('departments', []);
                    }
                  },
                  undefined,
                  (isDeptSection && !expanded.has('departments')) || location.pathname === (hierarchy.length > 0 ? `/admin/department/${hierarchy[0].id}` : '#')
                )}
                
                {expanded.has('departments') && (
                  loading ? (
                    <div style={{ display: 'flex', justifyContent: 'center', padding: '20px', width: '100%' }}>
                      <Loader2 size={24} className="animate-spin" style={{ color: 'var(--text-secondary)' }} />
                    </div>
                  ) : hierarchy.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '8px' }}>                
                      {hierarchy[0].years?.map((year: any) => {
                        const isYearExpanded = expanded.has(year.id);
                        const yearSiblings = hierarchy[0].years.map((y: any) => y.id);
                        
                        return (
                          <div key={year.id} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            {renderNavItem(
                              `/admin/year/${year.id}`, 
                              isNaN(Number(year.name)) ? year.name : `${year.name} Year`, 
                              Calendar, 
                              1, 
                              !!year.classes?.length, 
                              isYearExpanded, 
                              () => toggleExpand(year.id, yearSiblings)
                            )}
                            
                            {isYearExpanded && year.classes?.map((cls: any) => {
                              return cls.subjects?.map((sub: any) => (
                                <div key={sub.id} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                  {renderNavItem(`/admin/subject/${sub.id}`, getAbbreviation(sub.name), BookOpen, 2, false)}
                                </div>
                              ));
                            })}
                          </div>
                        );
                      })}
                    </div>
                  )
                )}
              </div>
          </nav>

          <div style={{ paddingTop: '16px', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '0 8px' }}>
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {user.full_name}
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--brand-primary)' }}>HOD</div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <NotificationBell />
              <button onClick={toggleTheme} className="glass" style={{
                flex: 1, height: '44px', borderRadius: '12px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', border: '1px solid var(--border-color)',
                color: 'var(--brand-primary)'
              }}>
                {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
              </button>
              <button onClick={() => navigate('/admin/settings')} aria-label="Settings" title="Settings" style={{
                flex: 1, height: '44px', borderRadius: '12px', border: 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer',
                background: isActive('/admin/settings') ? 'var(--brand-primary)' : 'rgba(38, 166, 154, 0.12)',
                color: isActive('/admin/settings') ? '#ffffff' : 'var(--brand-primary)',
                transition: 'background 0.2s ease, color 0.2s ease',
              }}>
                <Settings size={18} />
              </button>
            </div>
          </div>
        </div>

      </aside>
    </>
  );
}
