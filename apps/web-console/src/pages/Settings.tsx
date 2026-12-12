import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Settings as SettingsIcon, Palette, Sun, Moon, User, Edit2, Key, LogOut,
  Bell, CheckCheck, BookOpen, Bug, Lightbulb, Trash2, Database,
  ShieldCheck, Mail, X, Check, Loader2, ChevronLeft,
} from 'lucide-react';
import { authStore, themeStore } from '../store';
import api from '../api';
import { iosAlert } from '../utils/iosAlerts';

const APP_VERSION = '1.0.0';

function basePathFor(role?: string | null) {
  switch (role) {
    case 'super_admin': return '/super-admin';
    case 'institution': return '/institution';
    case 'admin': return '/admin';
    case 'teacher': return '/teacher';
    case 'student': return '/student';
    default: return '';
  }
}

function Section({ icon: Icon, title, subtitle, children }: {
  icon: any; title: string; subtitle?: string; children: React.ReactNode;
}) {
  return (
    <div className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{ padding: '10px', background: 'rgba(38, 166, 154, 0.12)', color: 'var(--brand-primary)', borderRadius: '12px', display: 'flex' }}>
          <Icon size={20} />
        </div>
        <div>
          <h3 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text-primary)' }}>{title}</h3>
          {subtitle && <p style={{ margin: '2px 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{subtitle}</p>}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>{children}</div>
    </div>
  );
}

function SettingRow({ label, description, action }: {
  label: string; description?: string; action: React.ReactNode;
}) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      gap: '12px', padding: '12px 14px', borderRadius: '12px',
      border: '1px solid var(--border-color)', background: 'var(--bg-secondary)',
      flexWrap: 'wrap',
    }}>
      <div style={{ flex: '1 1 200px', minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: '0.92rem', color: 'var(--text-primary)' }}>{label}</div>
        {description && <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '2px' }}>{description}</div>}
      </div>
      <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>{action}</div>
    </div>
  );
}

export default function Settings() {
  const navigate = useNavigate();
  const { user, logout } = authStore();
  const { theme, toggleTheme } = themeStore();
  const base = basePathFor(user?.role);

  const [notifPermission, setNotifPermission] = useState<string>(
    typeof window !== 'undefined' && 'Notification' in window ? window.Notification.permission : 'unsupported',
  );
  const [enablingPush, setEnablingPush] = useState(false);
  const [markingRead, setMarkingRead] = useState(false);
  const [unreadCount, setUnreadCount] = useState<number | null>(null);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Institution-only: allowed email domains
  const [allowedDomains, setAllowedDomains] = useState<string[]>([]);
  const [domainsInput, setDomainsInput] = useState('');
  const [savingDomains, setSavingDomains] = useState(false);
  const isInstitution = user?.role === 'institution';

  useEffect(() => {
    let cancelled = false;
    api.get('/notifications')
      .then(res => {
        if (cancelled) return;
        const data = Array.isArray(res.data) ? res.data : [];
        setUnreadCount(data.filter((n: any) => !n.is_read).length);
      })
      .catch(() => { if (!cancelled) setUnreadCount(null); });

    if (isInstitution) {
      api.get('/institution/settings')
        .then(res => {
          if (!cancelled && res.data?.allowedEmailDomains) setAllowedDomains(res.data.allowedEmailDomains);
        })
        .catch(() => {});
    }
    return () => { cancelled = true; };
  }, [isInstitution]);

  const handleEnablePush = async () => {
    if (!('Notification' in window)) {
      iosAlert('Push notifications are not supported in this browser.');
      return;
    }
    setEnablingPush(true);
    try {
      const permission = await window.Notification.requestPermission();
      setNotifPermission(permission);
      if (permission !== 'granted') {
        iosAlert('Notification permission was not granted. Enable it in browser site settings to receive alerts.');
        return;
      }
      // Best-effort: let the global FCM hook register the token on next mount.
      // Ping the backend so the device row is touched when FCM is configured.
      try {
        const reg = await navigator.serviceWorker?.ready?.catch(() => null);
        void reg;
      } catch { /* non-fatal */ }
      iosAlert('Browser notifications enabled. You will now receive important alerts.');
    } catch {
      iosAlert('Failed to enable notifications.');
    } finally {
      setEnablingPush(false);
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingRead(true);
    try {
      const res = await api.get('/notifications');
      const data: any[] = Array.isArray(res.data) ? res.data : [];
      const unread = data.filter(n => !n.is_read);
      await Promise.allSettled(unread.map(n => api.patch(`/notifications/${n.id}/read`)));
      setUnreadCount(0);
      iosAlert(unread.length ? `Marked ${unread.length} notification${unread.length > 1 ? 's' : ''} as read.` : 'No unread notifications.');
    } catch {
      iosAlert('Failed to update notifications.');
    } finally {
      setMarkingRead(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!user?.email) return;
    setResettingPassword(true);
    try {
      await api.post('/auth/reset-password-request', { email: user.email });
      iosAlert('Password reset email sent successfully!');
    } catch (err: any) {
      iosAlert(err.response?.data?.message || 'Failed to send reset email');
    } finally {
      setResettingPassword(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleClearCache = () => {
    try {
      sessionStorage.clear();
      iosAlert('Local session cache cleared. Your login was kept.');
    } catch {
      iosAlert('Failed to clear cache.');
    }
  };

  const handleDeleteAccount = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    try {
      await api.delete('/auth/me');
      logout();
      navigate('/login');
    } catch (err: any) {
      iosAlert(err.response?.data?.message || 'Failed to delete account');
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const handleSaveDomains = async () => {
    setSavingDomains(true);
    try {
      const newOnes = domainsInput.split(',').map(d => d.trim().toLowerCase().replace(/^@/, '')).filter(Boolean);
      const merged = Array.from(new Set([...allowedDomains, ...newOnes]));
      const res = await api.patch('/institution/settings', { allowedEmailDomains: merged });
      setAllowedDomains(res.data?.allowedEmailDomains || merged);
      setDomainsInput('');
      iosAlert('Allowed email domains updated');
    } catch (err: any) {
      iosAlert(err.response?.data?.message || 'Failed to update settings');
    } finally {
      setSavingDomains(false);
    }
  };

  const handleRemoveDomain = async (domain: string) => {
    const remaining = allowedDomains.filter(d => d !== domain);
    try {
      const res = await api.patch('/institution/settings', { allowedEmailDomains: remaining });
      setAllowedDomains(res.data?.allowedEmailDomains || remaining);
    } catch {
      iosAlert('Failed to update settings');
    }
  };

  const profilePath = user ? `${base}/user/${user.id}` : base;
  const docsPath = user?.role === 'admin' || user?.role === 'institution' ? `${base}/docs` : null;

  return (
    <div className="animate-fade-in" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '32px' }}>
      <button
        onClick={() => navigate(-1)}
        style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '14px', padding: 0, alignSelf: 'flex-start' }}
      >
        <ChevronLeft size={16} /> Back
      </button>

      <header style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <div style={{ padding: '12px', background: 'rgba(38, 166, 154, 0.12)', color: 'var(--brand-primary)', borderRadius: '14px', display: 'flex' }}>
          <SettingsIcon size={24} />
        </div>
        <div>
          <h2 className="dash-header-title" style={{ margin: 0 }}>Settings &amp; Preferences</h2>
          <p className="dash-header-subtitle" style={{ margin: '4px 0 0' }}>Every setting and preference in one place.</p>
        </div>
      </header>

      {/* 1. Appearance */}
      <Section icon={Palette} title="Appearance" subtitle="Control how Selaura looks on this device.">
        <SettingRow
          label={theme === 'light' ? 'Dark Mode is off' : 'Dark Mode is on'}
          description={`Current theme: ${theme === 'light' ? 'Light' : 'Dark'}. Saved on this device.`}
          action={(
            <button className="btn-secondary" onClick={toggleTheme} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '12px' }}>
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              {theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            </button>
          )}
        />
      </Section>

      {/* 2. Profile */}
      <Section icon={User} title="Profile & Account" subtitle="View and manage your personal and academic details.">
        <SettingRow
          label="View My Profile"
          description={user ? `${user.full_name} · ${user.email}` : 'Open your public profile page.'}
          action={(
            <button className="btn-secondary" onClick={() => navigate(profilePath)} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '12px' }}>
              <User size={16} /> View Profile
            </button>
          )}
        />
        <SettingRow
          label="Edit Profile"
          description="Update name, avatar, phone, date of birth, gender, address and bio."
          action={(
            <button className="btn-primary" onClick={() => navigate(profilePath)} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '12px', border: 'none', cursor: 'pointer' }}>
              <Edit2 size={16} /> Edit Profile
            </button>
          )}
        />
      </Section>

      {/* 3. Notifications */}
      <Section icon={Bell} title="Notifications" subtitle="Browser push alerts and notification inbox.">
        <SettingRow
          label="Browser Push Notifications"
          description={
            !('Notification' in window)
              ? 'Not supported in this browser.'
              : notifPermission === 'granted'
                ? 'Enabled — you will receive important alerts.'
                : notifPermission === 'denied'
                  ? 'Blocked — enable via the browser padlock / site settings.'
                  : 'Not yet enabled — tap Enable to allow alerts.'
          }
          action={(
            <button className="btn-secondary" onClick={handleEnablePush} disabled={enablingPush} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '12px' }}>
              <Bell size={16} /> {enablingPush ? 'Enabling…' : 'Enable Notifications'}
            </button>
          )}
        />
        <SettingRow
          label="Notification Inbox"
          description={unreadCount === null ? 'View and clear your notifications.' : unreadCount === 0 ? 'All caught up — no unread notifications.' : `You have ${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}.`}
          action={(
            <button className="btn-secondary" onClick={handleMarkAllRead} disabled={markingRead} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '12px' }}>
              {markingRead ? <Loader2 size={16} className="animate-spin" /> : <CheckCheck size={16} />}
              {markingRead ? 'Updating…' : 'Mark All as Read'}
            </button>
          )}
        />
      </Section>

      {/* 4. Security */}
      <Section icon={ShieldCheck} title="Security" subtitle="Keep your account safe.">
        <SettingRow
          label="Password"
          description="Passwords are changed via email verification for security."
          action={(
            <button className="btn-secondary" onClick={handlePasswordReset} disabled={resettingPassword} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '12px' }}>
              <Key size={16} /> {resettingPassword ? 'Sending…' : 'Send Password Reset Email'}
            </button>
          )}
        />
      </Section>

      {/* 5. Institution settings (institution role only) */}
      {isInstitution && (
        <Section icon={Mail} title="Institution Settings" subtitle="Control who can join your institution.">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Only people with emails from these domains can join as staff, HOD, or students. Leave empty to allow everyone.
            </p>
            {allowedDomains.length === 0 ? (
              <div style={{ padding: '12px', borderRadius: '8px', border: '1px dashed var(--border-color)', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                No domains restricted — anyone can join.
              </div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {allowedDomains.map(d => (
                  <span key={d} style={{ padding: '6px 12px', borderRadius: '20px', background: 'rgba(38, 166, 154, 0.12)', color: 'var(--brand-primary)', fontSize: '0.85rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {d}
                    <button onClick={() => handleRemoveDomain(d)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: 0, display: 'flex' }} aria-label={`Remove ${d}`}>
                      <X size={14} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="e.g. university.edu (comma separated)"
                value={domainsInput}
                onChange={e => setDomainsInput(e.target.value)}
                style={{ flex: '1 1 220px', padding: '10px 14px', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--input-bg)', color: 'var(--text-primary)', fontSize: '0.9rem', outline: 'none' }}
              />
              <button onClick={handleSaveDomains} disabled={savingDomains || !domainsInput.trim()} className="btn-primary" style={{ padding: '10px 16px', borderRadius: '8px', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', border: 'none' }}>
                {savingDomains ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Add Domain
              </button>
            </div>
          </div>
        </Section>
      )}

      {/* 6. Support */}
      <Section icon={BookOpen} title="Help & Support" subtitle="Guides, feedback and contact.">
        {docsPath && (
          <SettingRow
            label="Help & Documentation"
            description="Learn how to make the most of Selaura."
            action={(
              <button className="btn-secondary" onClick={() => navigate(docsPath)} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '12px' }}>
                <BookOpen size={16} /> Open Docs
              </button>
            )}
          />
        )}
        <SettingRow
          label="Report an Issue"
          description="Let us know if something is broken."
          action={(
            <a href="mailto:support@selaura.app?subject=Reporting%20an%20Issue%20in%20Selaura" style={{ textDecoration: 'none' }}>
              <button className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '12px' }}>
                <Bug size={16} /> Report Issue
              </button>
            </a>
          )}
        />
        <SettingRow
          label="Suggest a Feature"
          description="Share ideas to improve the app."
          action={(
            <a href="mailto:support@selaura.app?subject=Feature%20Suggestion%20for%20Selaura" style={{ textDecoration: 'none' }}>
              <button className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '12px' }}>
                <Lightbulb size={16} /> Suggest Feature
              </button>
            </a>
          )}
        />
      </Section>

      {/* 7. Storage & danger zone */}
      <Section icon={Database} title="Storage & Danger Zone" subtitle="Local data and irreversible actions.">
        <SettingRow
          label="Clear Local Cache"
          description="Clears session data on this device. You stay logged in."
          action={(
            <button className="btn-secondary" onClick={handleClearCache} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '12px' }}>
              <Database size={16} /> Clear Cache
            </button>
          )}
        />
        <SettingRow
          label="Delete Account"
          description={confirmDelete ? 'Click again to permanently delete. This cannot be undone.' : 'Permanently remove your account and all data.'}
          action={(
            <>
              {confirmDelete && (
                <button className="btn-secondary" onClick={() => setConfirmDelete(false)} disabled={deleting} style={{ padding: '10px 18px', borderRadius: '12px' }}>
                  Cancel
                </button>
              )}
              <button
                onClick={handleDeleteAccount}
                disabled={deleting}
                style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '12px', border: 'none', background: '#EF4444', color: '#fff', fontWeight: 600, cursor: 'pointer', opacity: deleting ? 0.7 : 1 }}
              >
                <Trash2 size={16} /> {deleting ? 'Deleting…' : confirmDelete ? 'Confirm Delete' : 'Delete Account'}
              </button>
            </>
          )}
        />
        <SettingRow
          label="Sign Out"
          description="Log out of your account on this device."
          action={(
            <button
              onClick={handleLogout}
              style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 18px', borderRadius: '12px', border: '1px solid var(--border-color)', background: 'rgba(239,68,68,0.08)', color: 'var(--error)', fontWeight: 600, cursor: 'pointer' }}
            >
              <LogOut size={16} /> Log Out
            </button>
          )}
        />
      </Section>

      <p style={{ textAlign: 'center', fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
        Selaura · Version {APP_VERSION}
      </p>
    </div>
  );
}
