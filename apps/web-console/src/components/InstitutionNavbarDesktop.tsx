import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Sun, Moon, ClipboardCheck,
  ChevronRight, Building2, Calendar, BookOpen, ChevronDown, Code2, Settings
} from 'lucide-react';
import { authStore, themeStore } from '../store';
import NotificationBell from './NotificationBell';
import MobileHeader from './ui/MobileHeader';
import api from '../api';
import { Loader2 } from 'lucide-react';
import { cacheGet, cacheGetWithAge, cacheSet, cacheDelete, CACHE_KEYS, TTL } from '../utils/cache';
import { iosAlert } from '../utils/iosAlerts';

// ---- localStorage helpers for new-dept indicators ----
const UNSEEN_KEY = 'selaura-new-dept-ids';

function loadUnseenIds(): Set<string> {
  try {
    const raw = localStorage.getItem(UNSEEN_KEY);
    if (raw) return new Set(JSON.parse(raw));
  } catch {}
  return new Set();
}

function saveUnseenIds(ids: Set<string>) {
  try {
    localStorage.setItem(UNSEEN_KEY, JSON.stringify([...ids]));
  } catch {}
}

// Small pulsing dot indicator
function NewDot() {
  return (
    <span style={{
      display: 'inline-block',
      width: '100%', maxWidth: '8px',
      height: '8px',
      borderRadius: '50%',
      background: 'var(--brand-primary)',
      boxShadow: '0 0 0 2px rgba(20,184,166,0.25)',
      flexShrink: 0,
      animation: 'newDotPulse 1.8s ease-in-out infinite',
    }} />
  );
}

export default function InstitutionNavbarDesktop() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = authStore();
  const { theme, toggleTheme } = themeStore();

  const [isDesktop, setIsDesktop] = useState(window.innerWidth > 768);
  const [isOpen, setIsOpen] = useState(window.innerWidth > 768);
  const [hierarchy, setHierarchy] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Accordion state
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  // ---- New-dept indicator state ----
  const [unseenDeptIds, setUnseenDeptIds] = useState<Set<string>>(loadUnseenIds);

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
        // Serve cached data immediately — no loading spinner
        setHierarchy(cached.data);
        setLoading(false);

        if (!cached.stale) return; // still fresh, skip network call
        // stale — revalidate silently in background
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

    // On hierarchy-updated: invalidate cache and refetch so new data shows instantly
    const handleHierarchyUpdated = () => fetchHierarchy(true);
    window.addEventListener('hierarchy-updated', handleHierarchyUpdated);

    // Listen for new-department events to update the unseen indicator
    const handleNewDept = (e: Event) => {
      const id = (e as CustomEvent<{ id: string }>).detail?.id;
      if (id) {
        setUnseenDeptIds(prev => {
          const next = new Set(prev);
          next.add(id);
          saveUnseenIds(next);
          return next;
        });
      }
    };
    window.addEventListener('department-new', handleNewDept);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('hierarchy-updated', handleHierarchyUpdated);
      window.removeEventListener('department-new', handleNewDept);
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
    if (p.includes('/institution/department') || p.includes('/institution/year') || p.includes('/institution/class') || p.includes('/institution/subject')) {
      pathIds.push('departments');
    }

    let found = false;
    for (const dept of hierarchy) {
      if (p === `/institution/department/${dept.id}`) {
        pathIds.push(dept.id);
        found = true;
      } else {
        for (const year of dept.years || []) {
          if (p === `/institution/year/${year.id}`) {
            pathIds.push(dept.id, year.id);
            found = true;
            break;
          }
          for (const cls of year.classes || []) {
            if (p === `/institution/class/${cls.id}`) {
              pathIds.push(dept.id, year.id, cls.id);
              found = true;
              break;
            }
            for (const sub of cls.subjects || []) {
              if (p === `/institution/subject/${sub.id}`) {
                pathIds.push(dept.id, year.id, cls.id, sub.id);
                found = true;
                break;
              }
            }
            if (found) break;
          }
          if (found) break;
        }
      }

      if (found) {
        setUnseenDeptIds(prev => {
          if (!prev.has(dept.id)) return prev;
          const next = new Set(prev);
          next.delete(dept.id);
          saveUnseenIds(next);
          return next;
        });
        break;
      }
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
    setExpanded(new Set(pathIds));
  }, [location.pathname, hierarchy]);

  const isActive = (path: string) => {
    if (path === '/institution') return location.pathname === '/institution' || location.pathname === '/institution/';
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

  // Mark a specific dept as seen (clears its indicator)
  const markDeptSeen = (deptId: string) => {
    setUnseenDeptIds(prev => {
      if (!prev.has(deptId)) return prev;
      const next = new Set(prev);
      next.delete(deptId);
      saveUnseenIds(next);
      return next;
    });
  };

  const handleViewDepartmentsClick = () => {
    if (!loading && hierarchy.length === 0) {
      iosAlert('No departments found. Please create a department first from the Home overview.');
      return;
    }
    
    if (!expanded.has('departments')) {
      toggleExpand('departments', []);
      if (!location.pathname.includes('/institution/department') && hierarchy.length > 0) {
        navigate(`/institution/department/${hierarchy[0].id}`);
      }
    } else {
      toggleExpand('departments', []);
      navigate('/institution');
    }
  };

  const renderNavItem = (
    path: string,
    label: string,
    Icon: any,
    level = 0,
    isExpandable = false,
    isExpanded = false,
    onToggle?: () => void,
    overrideClick?: () => void,
    showNewDot = false,
    overrideActive?: boolean
  ) => {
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
          <Icon size={20} />
          {label}
          {/* Hierarchical new-dept indicator */}
          {showNewDot && <NewDot />}
        </div>
        {isExpandable && (
          isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />
        )}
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
          overflow: 'hidden',
          position: 'relative',
          zIndex: 2,
          borderRadius: 0
        }}>
          {isDesktop && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px', padding: '0 8px 16px', borderBottom: '1px solid var(--border-color)', marginBottom: '12px', flexShrink: 0 }}>
              <img src="/selaura-logo-full.png" alt="Selaura" onClick={() => navigate('/institution')} style={{ height: '36px', objectFit: 'contain', cursor: 'pointer', flexShrink: 0, transform: 'translateY(3px)' }} />
              <span style={{ fontWeight: 800, fontSize: '1.4rem', letterSpacing: '-0.02em', color: '#1a9488' }}>Selaura</span>
            </div>
          )}

          {/* Scrollable — Home + Departments hierarchy */}
          <nav ref={navRef} style={{ display: 'flex', flexDirection: 'column', gap: '4px', position: 'relative', alignItems: 'stretch', flex: 1, minHeight: 0, overflowY: 'auto' }}>
            {renderNavItem('/institution', 'Home', LayoutDashboard, 0, false, false, () => toggleExpand('dashboard', []))}
            {renderNavItem('/institution/dsa', 'DSA Insights', Code2, 0, false, false, () => toggleExpand('dashboard', []))}
            {renderNavItem('/institution/feedback', 'Faculty Feedback', ClipboardCheck)}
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

              {/* Departments Hierarchy */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '8px' }}>
                {/* 
                  Hierarchical indicator logic:
                  - When departments group is CLOSED → show NewDot on the 'Departments' button if any unseen dept
                  - When group is OPEN → dot disappears from parent, appears on the specific unseen dept rows instead
                */}
                {renderNavItem(
                  '#',
                  'Departments',
                  Building2,
                  0,
                  true,
                  expanded.has('departments'),
                  undefined,
                  handleViewDepartmentsClick,
                  // Show on parent only when dropdown is CLOSED and there are unseen depts
                  !expanded.has('departments') && unseenDeptIds.size > 0,
                )}
                
                {expanded.has('departments') && (
                  loading ? (
                    <div style={{ display: 'flex', justifyContent: 'center', padding: '20px', width: '100%' }}>
                      <Loader2 size={24} className="animate-spin" style={{ color: 'var(--text-secondary)' }} />
                    </div>
                  ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '8px' }}>                
                  {hierarchy.map(dept => {
                    const isDeptExpanded = expanded.has(dept.id);
                    const deptSiblings = hierarchy.map(d => d.id);
                    const isNewDept = unseenDeptIds.has(dept.id);
                    
                    return (
                      <div key={dept.id} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        {renderNavItem(
                          `/institution/department/${dept.id}`,
                          getAbbreviation(dept.name),
                          Building2,
                          1,
                          !!dept.years?.length,
                          isDeptExpanded,
                          () => toggleExpand(dept.id, deptSiblings),
                          // Override click: mark as seen THEN navigate
                          () => {
                            markDeptSeen(dept.id);
                            toggleExpand(dept.id, deptSiblings);
                            navigate(`/institution/department/${dept.id}`);
                            if (!isDesktop) setIsOpen(false);
                          },
                          // Show NewDot on individual dept row when dropdown is open and this dept is unseen
                          isNewDept,
                        )}
                        
                        {isDeptExpanded && dept.years?.map((year: any) => {
                          const isYearExpanded = expanded.has(year.id);
                          const yearSiblings = dept.years.map((y: any) => y.id);
                          
                          return (
                            <div key={year.id} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                              {renderNavItem(`/institution/year/${year.id}`, isNaN(Number(year.name)) ? year.name : `${year.name} Year`, Calendar, 2, !!year.classes?.length, isYearExpanded, () => toggleExpand(year.id, yearSiblings))}
                              
                              {isYearExpanded && year.classes?.map((cls: any) => {
                                return cls.subjects?.map((sub: any) => (
                                  <div key={sub.id} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                    {renderNavItem(`/institution/subject/${sub.id}`, getAbbreviation(sub.name), BookOpen, 3, false)}
                                  </div>
                                ));
                              })}
                            </div>
                          );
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
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--brand-primary)' }}>Institution</div>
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
              <button onClick={() => navigate('/institution/settings')} aria-label="Settings" title="Settings" style={{
                flex: 1, height: '44px', borderRadius: '12px', border: 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer',
                background: isActive('/institution/settings') ? 'var(--brand-primary)' : 'rgba(38, 166, 154, 0.12)',
                color: isActive('/institution/settings') ? '#ffffff' : 'var(--brand-primary)',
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
