import { useEffect, useRef } from 'react';
import { initFirebase, requestFcmToken, onForegroundMessage } from './firebase';
import api from '../api';

export function useFcm(userId: string | undefined, onNotification?: (payload: any) => void) {
  const registered = useRef(false);

  useEffect(() => {
    if (!userId) return;
    if (registered.current) return;
    if (!import.meta.env.VITE_FIREBASE_API_KEY) {
      console.warn('FCM: Firebase config missing — skipping init');
      return;
    }

    const cleanup: (() => void)[] = [];

    const setup = async () => {
      // 1. Init Firebase
      initFirebase();

      // 2. Register service worker
      try {
        await navigator.serviceWorker.register('/firebase-messaging-sw.js');
        await navigator.serviceWorker.ready;
      } catch (err) {
        console.error('FCM: Service worker registration failed', err);
        return;
      }

      // 3. Request permission and get FCM token
      const token = await requestFcmToken();
      if (!token) return;

      // 4. Register token with backend
      try {
        await api.post('/device-tokens', { token, platform: 'web' });
        registered.current = true;
      } catch (err) {
        console.error('FCM: Failed to register token with backend', err);
      }

      // 5. Listen for foreground messages
      const unsub = onForegroundMessage((payload) => {
        onNotification?.(payload);
      });
      cleanup.push(unsub);
    };

    setup();

    return () => {
      cleanup.forEach((fn) => fn());
    };
  }, [userId, onNotification]);
}
