import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { deviceService } from './dataService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { AppNotification } from '../types';

// expo-notifications is Android/iOS only (per docs). On web these calls are
// no-ops that log warnings (e.g. "Listening to push token changes is not
// yet fully supported on web"), so skip them entirely there.
if (Platform.OS !== 'web') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
    console.log('expo-notifications handler registered successfully');
  } catch (error) {
    console.error('Failed to register expo-notifications handler:', error);
  }
}

const VALID_TYPES = new Set<AppNotification['type']>([
  'assignment',
  'assessment',
  'exam',
  'grade',
  'submission_pending',
  'student_enrolled',
  'new_question',
  'approval_request',
  'general',
  'chat_message',
]);

const pick = (obj: Record<string, any> | undefined | null, keys: string[]): any => {
  if (!obj) return undefined;
  for (const key of keys) {
    const value = obj[key];
    if (value !== undefined && value !== null && value !== '') return value;
  }
  return undefined;
};

const toType = (raw: unknown): AppNotification['type'] => {
  const value = String(raw ?? '').trim() as AppNotification['type'];
  return VALID_TYPES.has(value) ? value : 'general';
};

export const toBool = (raw: unknown): boolean => {
  if (raw === true || raw === 1 || raw === '1' || raw === 'true') return true;
  return false;
};

/**
 * Single source of truth for converting raw notification payloads (socket events,
 * push notification data, or API rows) into a validated AppNotification.
 */
export function normalizeNotification(
  raw: Record<string, any> | undefined | null,
  fallback?: { title?: string; body?: string }
): AppNotification {
  const id = String(pick(raw, ['id', '_id', 'notification_id']) ?? Date.now());
  const created_at = String(
    pick(raw, ['created_at', 'createdAt', 'timestamp']) ?? new Date().toISOString()
  );

  return {
    id,
    institution_id: String(pick(raw, ['institution_id', 'institutionId']) ?? ''),
    user_id: pick(raw, ['user_id', 'userId', 'recipient_id', 'recipientId']) ?? null,
    subject_id: pick(raw, ['subject_id', 'subjectId', 'class_id', 'classId']) ?? null,
    section: pick(raw, ['section']) ?? null,
    type: toType(pick(raw, ['type', 'notification_type'])),
    title: String(pick(raw, ['title']) ?? fallback?.title ?? 'Notification'),
    body: String(pick(raw, ['body', 'message']) ?? fallback?.body ?? ''),
    reference_id: pick(raw, ['reference_id', 'referenceId']) ?? null,
    read: toBool(pick(raw, ['read', 'is_read', 'isRead'])),
    created_at,
  };
}

let registerInFlight: Promise<string | null> | null = null;

export async function registerForPushNotifications(): Promise<string | null> {
  if (registerInFlight) return registerInFlight;

  registerInFlight = doRegisterForPushNotifications().finally(() => {
    registerInFlight = null;
  });
  return registerInFlight;
}


async function doRegisterForPushNotifications(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  if (Platform.OS === 'ios') {
    console.log('iOS push notifications via FCM require @react-native-firebase/messaging. Gating out.');
    return null; // TODO: Implement iOS FCM
  }

  try {
    if (Device.isDevice === false) {
      console.log('Push notifications require a physical device');
      return null;
    }
  } catch {
    // Proceed anyway — device detection may not be available
  }

  try {
    if (Platform.OS === 'android') {
      const channels = [
        { id: 'default', name: 'Default' },
        { id: 'assignments', name: 'Assignments' },
        { id: 'chat_messages', name: 'Messages' },
        { id: 'assessment', name: 'Assessments' },
        { id: 'general', name: 'Announcements' },
      ];
      for (const channel of channels) {
        await Notifications.setNotificationChannelAsync(channel.id, {
          name: channel.name,
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#5B2BE4',
        });
      }
    }
  } catch {
    console.warn('Failed to create notification channels');
  }

  let permissionStatus = 'granted';
  try {
    const { status } = await Notifications.requestPermissionsAsync();
    permissionStatus = status;
  } catch {
    // Permission API may not be available, proceed anyway
  }

  if (permissionStatus !== 'granted') {
    console.log('Push notification permission not granted:', permissionStatus);
    return null;
  }

  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    if (!projectId) {
      console.warn('Push notifications: projectId not found in app config');
      return null;
    }

    // SERVICE_NOT_AVAILABLE is a transient FCM failure (service/network hiccup)
    // that usually succeeds on retry — so retry a few times before giving up.
    // Retrieve or generate a stable device ID
    let deviceId = await AsyncStorage.getItem('device_id');
    if (!deviceId) {
      try {
        deviceId = Crypto.randomUUID();
      } catch (e) {
        deviceId = Math.random().toString(36).substring(2, 15);
      }
      await AsyncStorage.setItem('device_id', deviceId);
    }

    const MAX_ATTEMPTS = 4;
    let token: string | null = null;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        // Use direct device push token for FCM/APNs
        const tokenData = await Notifications.getDevicePushTokenAsync();
        // On Android, tokenData.data is the FCM token.
        // On iOS, tokenData.data is the APNs token (which won't work with pure FCM backend without APNs certs configured in Firebase).
        // Since we are moving to direct FCM, this assumes iOS is either not needed now or configured with APNs properly in Firebase.
        token = tokenData.data;
        break;
      } catch (e: any) {
        const msg = e?.message || String(e);
        const isTransient = /SERVICE_NOT_AVAILABLE|UNAVAILABLE|timeout|timed out|deadline/i.test(msg);
        if (!isTransient || attempt >= MAX_ATTEMPTS) {
          console.log(`Push token fetch failed (attempt ${attempt}/${MAX_ATTEMPTS}, non-critical):`, msg);
          break;
        }
        // Exponential backoff: 2s, 4s, 8s
        const backoffMs = 2000 * Math.pow(2, attempt - 1);
        console.log(`Push token fetch retry (${attempt}/${MAX_ATTEMPTS})...`);
        await new Promise(resolve => setTimeout(resolve, backoffMs));
      }
    }

    if (!token) {
      console.log('Push token: no token data');
      return null;
    }

    const platform = Platform.OS as 'ios' | 'android';
    await deviceService.registerToken(token, platform, deviceId).catch(() => {
      console.warn('Failed to register push token with backend');
    });

    console.log('Push token registered:', token);
    return token;
  } catch (error) {
    console.error('Error getting push token:', error);
    return null;
  }
}

const noopSubscription = () => ({ remove: () => { } });

export function addNotificationReceivedListener(
  callback: (notification: Notifications.Notification) => void
) {
  if (Platform.OS === 'web') return noopSubscription();
  try {
    return Notifications.addNotificationReceivedListener(callback);
  } catch {
    console.warn('addNotificationReceivedListener not available');
    return noopSubscription();
  }
}

export function addNotificationResponseListener(
  callback: (response: Notifications.NotificationResponse) => void
) {
  if (Platform.OS === 'web') return noopSubscription();
  try {
    return Notifications.addNotificationResponseReceivedListener(callback);
  } catch {
    console.warn('addNotificationResponseListener not available');
    return noopSubscription();
  }
}


export function addPushTokenRefreshListener(callback: (token: Notifications.DevicePushToken) => void) {
  if (Platform.OS === 'web') return noopSubscription();
  try {
    return Notifications.addPushTokenListener(callback);
  } catch {
    console.warn('addPushTokenListener not available');
    return noopSubscription();
  }
}

export const notificationService = {
  addPushTokenRefreshListener,
  registerForPushNotifications,
  addNotificationReceivedListener,
  addNotificationResponseListener,
};
