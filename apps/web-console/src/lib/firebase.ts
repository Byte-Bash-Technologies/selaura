import { initializeApp } from 'firebase/app';
import { getMessaging, getToken, onMessage } from 'firebase/messaging';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

let app: ReturnType<typeof initializeApp> | null = null;
let messaging: ReturnType<typeof getMessaging> | null = null;

export function initFirebase() {
  if (!firebaseConfig.apiKey) return null;
  app = initializeApp(firebaseConfig);
  messaging = getMessaging(app);
  return messaging;
}

export function getFirebaseMessaging() {
  return messaging;
}

export async function requestFcmToken(): Promise<string | null> {
  if (!messaging) return null;

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      console.warn('FCM: Notification permission denied');
      return null;
    }

    const rawKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
    if (!rawKey) {
      console.warn('FCM: VITE_FIREBASE_VAPID_KEY is not set');
      return null;
    }

    // Pass the key as a plain string — Firebase SDK handles conversion internally
    const token = await getToken(messaging, { vapidKey: rawKey.trim() });
    return token;
  } catch (err) {
    console.error('FCM: Failed to get token', err);
    return null;
  }
}

export function onForegroundMessage(cb: (payload: any) => void) {
  if (!messaging) return () => {};
  const unsubscribe = onMessage(messaging, (payload) => {
    cb(payload);
  });
  return unsubscribe;
}
