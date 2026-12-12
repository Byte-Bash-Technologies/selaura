import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  Book,
  Target,
  GraduationCap,
  UserCheck,
  MessageSquare,
  Building2,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import api from '../api';
import { authStore } from '../store';
import { useNavigate } from 'react-router-dom';

type NotificationType =
  | 'assignment'
  | 'assessment'
  | 'exam'
  | 'grade'
  | 'submission_pending'
  | 'student_enrolled'
  | 'new_question';

interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  reference_id: string;
  user_id: string | null;
  subject_id: string | null;
  institution_id: string | null;
  is_read: boolean;
  created_at: string;
}

interface NotifGroup {
  key: string;
  label: string;
  scope: 'direct' | 'subject' | 'institution';
  items: Notification[];
}

// ---- helpers ----

function iconForType(type: NotificationType, size = 15) {
  switch (type) {
    case 'assessment':       return <Target size={size} />;
    case 'assignment':       return <Book size={size} />;
    case 'exam':             return <GraduationCap size={size} />;
    case 'grade':            return <GraduationCap size={size} />;
    case 'student_enrolled': return <UserCheck size={size} />;
    case 'new_question':     return <MessageSquare size={size} />;
    default:                 return <Bell size={size} />;
  }
}

function colorForType(type: NotificationType): { bg: string; color: string } {
  switch (type) {
    case 'assessment':       return { bg: 'rgba(245,158,11,0.12)',  color: 'var(--warning)' };
    case 'assignment':       return { bg: 'rgba(38,166,154,0.15)',  color: 'var(--success)' };
    case 'exam':             return { bg: 'rgba(139,92,246,0.12)',  color: '#8b5cf6' };
    case 'grade':            return { bg: 'rgba(59,130,246,0.12)', color: '#3b82f6' };
    case 'student_enrolled': return { bg: 'rgba(16,185,129,0.12)', color: 'var(--success)' };
    case 'new_question':     return { bg: 'rgba(249,115,22,0.12)', color: '#f97316' };
    default:                 return { bg: 'rgba(100,116,139,0.12)', color: 'var(--text-muted)' };
  }
}

function navRouteForNotif(notif: Notification, role: string): string | null {
  if (!notif.reference_id) return null;
  switch (notif.type) {
    case 'assessment': return `/${role}/assessment/${notif.reference_id}`;
    case 'assignment':
      return role === 'student'
        ? `/student/assignment/${notif.reference_id}`
        : `/teacher/assignment/${notif.reference_id}`;
    case 'submission_pending':
      return `/teacher/assignment/${notif.reference_id}`;
    case 'grade':
      return `/student/assignment/${notif.reference_id}`;
    case 'exam': return `/${role}/exam/${notif.reference_id}`;
    default:     return null;
  }
}

function timeAgo(isoDate: string): string {
  const diff = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1)  return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24)  return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

/**
 * Group notifications into hierarchical tree:
 *  1. Direct     — user_id is set
 *  2. Subject    — subject_id is set, user_id is null
 *  3. Institution-wide — both null
 */
function buildGroups(notifications: Notification[]): NotifGroup[] {
  const direct: Notification[] = [];
  const bySubject: Record<string, Notification[]> = {};
  const institution: Notification[] = [];

  for (const n of notifications) {
    if (n.user_id) {
      direct.push(n);
    } else if (n.subject_id) {
      if (!bySubject[n.subject_id]) bySubject[n.subject_id] = [];
      bySubject[n.subject_id].push(n);
    } else {
      institution.push(n);
    }
  }

  const groups: NotifGroup[] = [];

  if (direct.length > 0) {
    groups.push({ key: 'direct', label: 'Direct', scope: 'direct', items: direct });
  }

  for (const [subjectId, items] of Object.entries(bySubject)) {
    groups.push({
      key: `subject:${subjectId}`,
      label: `Subject · ${subjectId.slice(0, 8)}…`,
      scope: 'subject',
      items,
    });
  }

  if (institution.length > 0) {
    groups.push({ key: 'institution', label: 'Institution-wide', scope: 'institution', items: institution });
  }

  return groups;
}

const scopeStyle: Record<string, { bg: string; color: string }> = {
  direct:      { bg: 'rgba(99,102,241,0.12)',  color: '#6366f1' },
  subject:     { bg: 'rgba(20,184,166,0.12)',  color: 'var(--brand-primary)' },
  institution: { bg: 'rgba(245,158,11,0.12)', color: 'var(--warning)' },
};

// ---- component ----

export default function NotificationBell({ variant = 'default' }: { variant?: 'default' | 'nav' }) {
  const isNav = variant === 'nav';
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const dropdownRef    = useRef<HTMLDivElement>(null);
  const dropdownMenuRef = useRef<HTMLDivElement>(null);
  const buttonRef      = useRef<HTMLButtonElement>(null);
  const [coords, setCoords] = useState({ bottom: 0, left: 0 });
  const { user } = authStore();
  const navigate = useNavigate();

  const updateCoords = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setCoords(
        isNav
          ? { bottom: 16, left: rect.right + 12 }
          : { bottom: window.innerHeight - rect.top + 8, left: rect.left }
      );
    }
  };

  useEffect(() => {
    if (showDropdown) {
      updateCoords();
      window.addEventListener('resize', updateCoords);
      window.addEventListener('scroll', updateCoords, true);
    }
    return () => {
      window.removeEventListener('resize', updateCoords);
      window.removeEventListener('scroll', updateCoords, true);
    };
  }, [showDropdown, isNav]);

  useEffect(() => {
    setUnreadCount(notifications.filter(n => !n.is_read).length);
  }, [notifications]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    // Cursor for incremental sync (a `created_at` timestamp).
    let cursor: string | null = null;

    const fetchNotifications = async () => {
      try {
        // No subjectIds param — backend resolves them from user enrollments
        const res = await api.get('/notifications');
        const data = Array.isArray(res.data) ? res.data : [];
        setNotifications(data);
        // Seed the cursor from the newest row so the first poll only picks up
        // what arrives after this page.
        const newest = data.reduce<Notification | null>(
          (acc, n) => (acc === null || n.created_at > acc.created_at ? n : acc),
          null,
        );
        cursor = newest ? newest.created_at : new Date().toISOString();
      } catch (err) {
        console.error('Failed to fetch notifications', err);
      }
    };

    // Poll for new notifications. Replaces the `newNotification` socket event;
    // the cursor keeps each request to only the rows created since the last one.
    const pollNewNotifications = async () => {
      try {
        const res = await api.get('/notifications/sync', {
          params: { since: cursor ?? undefined, limit: 50 },
        });
        if (cancelled) return;
        const incoming: Notification[] = Array.isArray(res.data?.notifications)
          ? res.data.notifications
          : [];
        cursor = res.data?.cursor ?? cursor;
        if (incoming.length === 0) return;

        const fresh: Notification[] = [];
        setNotifications(prev => {
          const byId = new Map(prev.map(n => [n.id, n]));
          for (const n of incoming) {
            if (!byId.has(n.id)) fresh.push(n);
            byId.set(n.id, { ...byId.get(n.id), ...n } as Notification);
          }
          return Array.from(byId.values()).sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
          );
        });

        for (const n of fresh) {
          if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
            new window.Notification(n.title, { body: n.body });
          }
        }
      } catch (err) {
        console.error('Notification sync failed', err);
      }
    };

    fetchNotifications().then(pollNewNotifications);
    const interval = window.setInterval(pollNewNotifications, 20000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [user]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!dropdownRef.current?.contains(target) && !dropdownMenuRef.current?.contains(target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAsRead = async (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    try { await api.patch(`/notifications/${id}/read`); }
    catch (err) { console.error('Failed to mark as read', err); }
  };

  const markAllRead = async () => {
    const unread = notifications.filter(n => !n.is_read);
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    await Promise.allSettled(unread.map(n => api.patch(`/notifications/${n.id}/read`)));
  };

  const handleNotificationClick = (notif: Notification) => {
    markAsRead(notif.id);
    setShowDropdown(false);
    const route = navRouteForNotif(notif, user?.role ?? 'student');
    if (route) navigate(route);
  };

  const toggleGroup = (key: string) => {
    setExpandedGroups(prev => ({ ...prev, [key]: !(prev[key] !== false) }));
  };

  if (!user) return null;

  const groups = buildGroups(notifications);
  const isEmpty = notifications.length === 0;

  return (
    <div style={{ position: 'relative', flex: isNav ? undefined : 1, width: '100%' }} ref={dropdownRef}>
      {/* Bell button */}
      <button
        ref={buttonRef}
        onClick={() => setShowDropdown(!showDropdown)}
        className={isNav ? undefined : 'glass'}
        style={isNav ? {
          position: 'relative', zIndex: 1,
          width: '100%', padding: '11px 14px', borderRadius: '12px',
          display: 'flex', alignItems: 'center', gap: '12px',
          cursor: 'pointer', border: 'none', background: 'transparent',
          color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.92rem',
          textAlign: 'left',
        } : {
          width: '100%', height: '40px', borderRadius: '10px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', border: '1px solid var(--border-color)',
          color: 'var(--brand-primary)', position: 'relative',
        }}
      >
        {isNav ? (
          <>
            <Bell size={19} />
            <span style={{ flex: 1, minWidth: 0 }}>Notifications</span>
            {unreadCount > 0 && (
              <span style={{
                background: 'var(--error)', color: '#ffffff',
                fontSize: '10px', fontWeight: 800,
                minWidth: '18px', height: '18px', padding: '0 5px', borderRadius: '9999px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
              }}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </>
        ) : (
          <>
            <Bell size={18} />
            {unreadCount > 0 && (
              <span style={{
                position: 'absolute', top: '-4px', right: '-4px',
                background: 'var(--error)', color: 'white',
                fontSize: '10px', fontWeight: 800,
                width: '100%', maxWidth: '18px', height: '18px', borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                border: '2px solid var(--bg-secondary)', boxShadow: 'var(--shadow-sm)',
              }}>
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </>
        )}
      </button>

      {/* Dropdown */}
      {showDropdown && createPortal(
        <div
          ref={dropdownMenuRef}
          className="glass animate-fade-in"
          style={{
            position: 'fixed',
            bottom: `${coords.bottom}px`,
            left: `${coords.left}px`,
            width: '100%', maxWidth: '340px',
            maxHeight: '520px',
            overflowY: 'auto',
            borderRadius: '16px',
            boxShadow: 'var(--shadow-lg)',
            zIndex: 10000,
            border: '1px solid var(--border-color)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Header */}
          <div style={{
            padding: '14px 16px', flexShrink: 0,
            borderBottom: '1px solid var(--border-color)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Bell size={15} color="var(--brand-primary)" />
              <h4 style={{ margin: 0, fontSize: '0.92rem' }}>Notifications</h4>
              {unreadCount > 0 && (
                <span style={{
                  fontSize: '0.68rem', color: 'var(--brand-primary)', fontWeight: 700,
                  background: 'rgba(20,184,166,0.12)', padding: '2px 7px', borderRadius: '9999px',
                }}>
                  {unreadCount} new
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  fontSize: '0.7rem', color: 'var(--text-muted)',
                  padding: '4px 8px', borderRadius: '6px',
                }}
                onMouseEnter={e => (e.currentTarget.style.color = 'var(--brand-primary)')}
                onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
              >
                Mark all read
              </button>
            )}
          </div>

          {/* Body */}
          <div style={{ flex: 1 }}>
            {isEmpty ? (
              <div style={{ padding: '48px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
                <Bell size={30} style={{ opacity: 0.2, display: 'block', margin: '0 auto 12px' }} />
                <p style={{ margin: 0, fontSize: '0.88rem' }}>No notifications yet</p>
              </div>
            ) : (
              groups.map((group, gi) => {
                const isExpanded = expandedGroups[group.key] !== false;
                const unreadInGroup = group.items.filter(n => !n.is_read).length;
                const ss = scopeStyle[group.scope];

                return (
                  <div key={group.key}>
                    {/* Group header */}
                    <button
                      onClick={() => toggleGroup(group.key)}
                      style={{
                        width: '100%', display: 'flex', alignItems: 'center', gap: '7px',
                        padding: '9px 14px', background: 'none', border: 'none',
                        borderBottom: '1px solid var(--border-color)',
                        cursor: 'pointer', textAlign: 'left',
                      }}
                    >
                      <span style={{ color: 'var(--text-muted)', flexShrink: 0 }}>
                        {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      </span>
                      {group.scope === 'institution' && <Building2 size={12} style={{ color: ss.color, flexShrink: 0 }} />}
                      {group.scope === 'subject'     && <Book      size={12} style={{ color: ss.color, flexShrink: 0 }} />}
                      {group.scope === 'direct'      && <UserCheck size={12} style={{ color: ss.color, flexShrink: 0 }} />}
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)', flex: 1 }}>
                        {group.label}
                      </span>
                      {unreadInGroup > 0 && (
                        <span style={{
                          fontSize: '0.63rem', fontWeight: 800,
                          background: ss.bg, color: ss.color,
                          padding: '2px 6px', borderRadius: '9999px',
                        }}>
                          {unreadInGroup}
                        </span>
                      )}
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                        {group.items.length}
                      </span>
                    </button>

                    {/* Notification items with tree lines */}
                    {isExpanded && group.items.map((notif, ni) => {
                      const { bg, color } = colorForType(notif.type);
                      const isLast = ni === group.items.length - 1;

                      return (
                        <div
                          key={notif.id}
                          onClick={() => handleNotificationClick(notif)}
                          style={{
                            padding: '11px 14px 11px 36px',
                            borderBottom: (isLast && gi === groups.length - 1) ? 'none' : '1px solid var(--border-color)',
                            cursor: 'pointer',
                            display: 'flex', gap: '10px',
                            background: notif.is_read ? 'transparent' : 'rgba(20,184,166,0.04)',
                            transition: 'background 0.15s',
                            position: 'relative',
                          }}
                          onMouseEnter={e => (e.currentTarget.style.background = 'rgba(0,0,0,0.025)')}
                          onMouseLeave={e => (e.currentTarget.style.background = notif.is_read ? 'transparent' : 'rgba(20,184,166,0.04)')}
                        >
                          {/* Vertical tree line */}
                          <span style={{
                            position: 'absolute', left: '24px', top: 0,
                            bottom: isLast ? '50%' : 0,
                            width: '100%', maxWidth: '1px', background: 'var(--border-color)',
                          }} />
                          {/* Horizontal connector */}
                          <span style={{
                            position: 'absolute', left: '24px', top: '50%',
                            width: '100%', maxWidth: '9px', height: '1px', background: 'var(--border-color)',
                          }} />

                          {/* Icon */}
                          <div style={{
                            width: '100%', maxWidth: '28px', height: '28px', borderRadius: '7px',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            background: bg, color, flexShrink: 0,
                          }}>
                            {iconForType(notif.type)}
                          </div>

                          {/* Text */}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '4px' }}>
                              <span style={{
                                fontWeight: notif.is_read ? 500 : 700,
                                fontSize: '0.82rem',
                                color: 'var(--text-primary)',
                                lineHeight: 1.3,
                              }}>
                                {notif.title}
                              </span>
                              {!notif.is_read && (
                                <div style={{
                                  width: '100%', maxWidth: '6px', height: '6px', borderRadius: '50%',
                                  background: 'var(--brand-primary)', marginTop: '4px', flexShrink: 0,
                                }} />
                              )}
                            </div>
                            {notif.body && (
                              <p style={{
                                margin: '3px 0 0', fontSize: '0.72rem',
                                color: 'var(--text-secondary)', lineHeight: 1.4,
                                overflow: 'hidden', display: '-webkit-box',
                                WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
                              }}>
                                {notif.body}
                              </p>
                            )}
                            <span style={{ fontSize: '0.63rem', color: 'var(--text-muted)', marginTop: '5px', display: 'block' }}>
                              {timeAgo(notif.created_at)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
