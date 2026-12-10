import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ArrowClockwise, DownloadSimple, CheckCircle, X } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
interface PwaState {
  canInstall: boolean;
  installed: boolean;
  offlineReady: boolean;
  updateReady: boolean;
  updating: boolean;
  error: string;
  install: () => Promise<void>;
  update: () => void;
}
const PwaContext = createContext<PwaState>({ canInstall: false, installed: false, offlineReady: false, updateReady: false, updating: false, error: '', install: async () => {}, update: () => {} });

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const { colors, isDark } = useTheme();
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const requestedUpdate = useRef(false);

  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#0B3B36' : '#0F766E');
  }, [isDark]);

  useEffect(() => {
    const displayMode = window.matchMedia('(display-mode: standalone)');
    const checkInstalled = () => setInstalled(displayMode.matches || !!(navigator as Navigator & { standalone?: boolean }).standalone);
    const beforeInstall = (event: Event) => { event.preventDefault(); setPrompt(event as InstallEvent); };
    const didInstall = () => { setInstalled(true); setPrompt(null); };
    checkInstalled();
    displayMode.addEventListener('change', checkInstalled);
    window.addEventListener('beforeinstallprompt', beforeInstall);
    window.addEventListener('appinstalled', didInstall);

    let stopped = false;
    let registration: ServiceWorkerRegistration | undefined;
    const observeWorker = () => {
      if (!registration || stopped) return;
      setOfflineReady(!!registration.active);
      if (registration.waiting) { setWaiting(registration.waiting); setDismissed(false); }
      const installing = registration.installing;
      installing?.addEventListener('statechange', () => {
        if (stopped) return;
        if (installing.state === 'installed') {
          setOfflineReady(true);
          if (navigator.serviceWorker.controller) { setWaiting(registration?.waiting || installing); setDismissed(false); }
        }
      });
    };
    const controlled = () => {
      if (requestedUpdate.current) window.location.reload();
      else setOfflineReady(true);
    };
    const checkUpdates = () => {
      if (!document.hidden && navigator.onLine) registration?.update().catch(() => {});
    };
    if (!__DEV__ && window.isSecureContext && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', controlled);
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then(value => {
          if (stopped) return;
          registration = value;
          observeWorker();
          registration.addEventListener('updatefound', observeWorker);
        })
        .catch(() => { if (!stopped) setError('Offline startup is unavailable. Reconnect and reopen the app to try again.'); });
      document.addEventListener('visibilitychange', checkUpdates);
      window.addEventListener('online', checkUpdates);
    }
    return () => {
      stopped = true;
      displayMode.removeEventListener('change', checkInstalled);
      window.removeEventListener('beforeinstallprompt', beforeInstall);
      window.removeEventListener('appinstalled', didInstall);
      navigator.serviceWorker?.removeEventListener('controllerchange', controlled);
      registration?.removeEventListener('updatefound', observeWorker);
      document.removeEventListener('visibilitychange', checkUpdates);
      window.removeEventListener('online', checkUpdates);
    };
  }, []);

  const install = async () => {
    if (!prompt) return;
    setError('');
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') setInstalled(true);
    } catch { setError('Installation could not start. Try your browser’s Install app menu.'); }
    finally { setPrompt(null); }
  };
  const update = () => {
    if (!waiting || updating) return;
    requestedUpdate.current = true;
    setUpdating(true);
    waiting.postMessage({ type: 'ACTIVATE_UPDATE' });
  };
  return <PwaContext.Provider value={{ canInstall: !!prompt && !installed, installed, offlineReady, updateReady: !!waiting, updating, error, install, update }}>
    {children}
    {!!waiting && !dismissed && <View accessibilityRole="alert" style={[s.updateNotice, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
      <View style={{ flex: 1 }}>
        <Text style={[s.title, { color: colors.textPrimary }]}>A Selaura update is ready</Text>
        <Text style={[s.body, { color: colors.textSecondary }]}>Finish your current work, then refresh to update.</Text>
      </View>
      <TouchableOpacity accessibilityRole="button" disabled={updating} onPress={update} style={[s.button, { backgroundColor: colors.brand }]}><Text style={s.buttonText}>{updating ? 'Updating…' : 'Refresh'}</Text></TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Remind me about the update later" onPress={() => setDismissed(true)}><X size={20} color={colors.textMuted} /></TouchableOpacity>
    </View>}
  </PwaContext.Provider>;
}

export function PwaInstallButton({ tone = 'dark' }: { tone?: 'light' | 'dark' }) {
  const pwa = useContext(PwaContext);
  if (!pwa.canInstall) return null;
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel="Install Selaura" onPress={pwa.install} style={[s.sidebarInstall, tone === 'light' && s.sidebarInstallLight]}>
    <DownloadSimple size={18} color={tone === 'light' ? '#1E8C81' : '#FFFFFF'} /><Text style={[s.sidebarText, tone === 'light' && s.sidebarTextLight]}>Install Selaura</Text>
  </TouchableOpacity>;
}

export function PwaSettingsCard() {
  const pwa = useContext(PwaContext);
  const { colors } = useTheme();
  return <View style={[s.settingsCard, { backgroundColor: colors.cardBg, borderColor: colors.border }]}>
    <View style={s.settingsHeading}>
      {pwa.installed ? <CheckCircle size={26} color={colors.brand} /> : <DownloadSimple size={26} color={colors.brand} />}
      <Text style={[s.title, { color: colors.textPrimary }]}>{pwa.installed ? 'Selaura is installed' : 'Install Selaura'}</Text>
    </View>
    <Text style={[s.body, { color: colors.textSecondary }]}>{pwa.installed ? 'Open Selaura from your apps for a dedicated learning workspace.' : 'Keep Selaura in your apps and open it in its own window.'}</Text>
    {pwa.canInstall ? <TouchableOpacity accessibilityRole="button" onPress={pwa.install} style={[s.button, { backgroundColor: colors.brand }]}><Text style={s.buttonText}>Install app</Text></TouchableOpacity>
      : !pwa.installed && <Text style={[s.body, { color: colors.textMuted }]}>Choose “Install app” from your browser menu. On iPhone or iPad, use Share → Add to Home Screen.</Text>}
    <Text style={[s.body, { color: colors.textMuted }]}>{pwa.offlineReady ? 'Ready to open offline. Classes, messages, and submissions still need a connection.' : 'Connect to the internet to prepare offline startup.'}</Text>
    {pwa.updateReady && <TouchableOpacity accessibilityRole="button" disabled={pwa.updating} onPress={pwa.update} style={[s.button, { backgroundColor: colors.brand }]}><ArrowClockwise size={18} color="#FFFFFF" /><Text style={s.buttonText}>{pwa.updating ? 'Updating…' : 'Refresh to update'}</Text></TouchableOpacity>}
    {!!pwa.error && <Text accessibilityRole="alert" style={[s.body, { color: colors.error }]}>{pwa.error}</Text>}
  </View>;
}

const s = StyleSheet.create({
  settingsCard: { padding: 20, borderRadius: 24, borderWidth: 1, gap: 12, marginBottom: 12, alignItems: 'flex-start' },
  settingsHeading: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontFamily: 'Outfit-Bold', fontSize: 16 },
  body: { fontFamily: 'Outfit-Regular', fontSize: 14, lineHeight: 21 },
  button: { minHeight: 42, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonText: { color: '#FFFFFF', fontFamily: 'Outfit-Bold', fontSize: 14 },
  sidebarInstall: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 12, marginTop: 12 },
  sidebarInstallLight: { backgroundColor: 'rgba(30,140,129,0.10)', borderWidth: 1, borderColor: 'rgba(30,140,129,0.18)' },
  sidebarText: { color: '#FFFFFF', fontFamily: 'Outfit-Medium', fontSize: 13 },
  sidebarTextLight: { color: '#1E8C81', fontFamily: 'Outfit-Bold' },
  updateNotice: { position: 'absolute', bottom: 20, right: 20, left: 20, maxWidth: 560, marginLeft: 'auto', padding: 18, borderRadius: 18, borderWidth: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14, boxShadow: '0 8px 30px rgba(0,0,0,0.16)', zIndex: 1000 },
});
