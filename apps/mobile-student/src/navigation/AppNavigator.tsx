import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator, Button, Text, StyleSheet, Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { getStateFromPath, NavigationContainer, StackActions, type NavigatorScreenParams } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { useAuthStore } from '../stores/authStore';
import { useUIStore } from '../stores/uiStore';
import { authService } from '../services/authService';
import api from '../services/api';
import { useNotificationStore } from '../stores/notificationStore';
import { useTheme } from '../theme/ThemeContext';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { usePolling } from '../hooks/usePolling';
import {
  registerForPushNotifications,
  addNotificationResponseListener,
  addNotificationReceivedListener,
  normalizeNotification,
  addPushTokenRefreshListener,
} from '../services/notificationService';
import { resolveNotificationRoute } from '../services/notificationRouting';
import { openDownloadedFile, isDownloadNotification } from '../services/fileDownloadService';
import { AlertBanner } from '../components/ui/AlertBanner';
import { NoInternetBanner } from '../components/ui/NoInternetBanner';
import { Toast } from '../components/ui/Toast';
import { OnboardingModal } from '../components/onboarding/OnboardingModal';
import { AuthStackNavigator } from './AuthStackNavigator';
import {
  HOME_ROUTE,
  findActiveRouteName,
  showApprovalPopup,
} from './pendingApproval';
import { StudentTabNavigator } from './StudentTabNavigator';
import { useIsWebWide } from '../hooks/useIsWebWide';

import { navigationRef } from './navigationRef';
export { navigationRef };

// ─── Web URL linking ─────────────────────────────────────────────────────────
// Each role gets its own config because only one role navigator is mounted at a
// time. This keeps browser URLs (and shared links) meaningful without exposing
// routes from navigators that aren't currently active.
const webLinkingPrefixes =
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? [window.location.origin]
    : [];

// Captured at module load, before React Navigation can rewrite the URL. Used to
// resume a shared link after an unauthenticated visitor logs in.
const initialWebUrl =
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? window.location.href
    : null;
const initialWebPath =
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? `${window.location.pathname}${window.location.search}`
    : null;

const authLinking = {
  prefixes: webLinkingPrefixes,
  config: {
    initialRouteName: 'Login',
    screens: {
      Login: 'login',
      Register: 'register',
    },
  },
};

const studentLinking = {
  prefixes: webLinkingPrefixes,
  config: {
    initialRouteName: 'StudentMain',
    screens: {
      StudentMain: {
        screens: {
          Home: 'home',
          MyClasses: 'classes',
          DSA: 'dsa/:section?',
          Chat: 'chat',
          Activity: 'activity',
          Profile: 'profile',
        },
      },
      ClassView: 'class/:classId/:tab?',
      ClassSettings: 'class/:classId/settings',
      SyllabusList: 'class/:classId/syllabus',
      StudentAssignmentSubmit: 'assignment/:assignmentId',
      StudentAssessmentFlow: 'assessment/:assessmentId',
      ExamMode: 'class/:classId/exam-mode',
      Notifications: 'notifications',
      Settings: 'settings',
      EditorSettings: 'settings/editor',
      HelpCenter: 'help',
      JoinClass: 'join-class',
      DSALevel: 'dsa/chapter/:chapterId',
      DSAProblem: 'dsa/problem/:problemId',
      CodingContests: 'dsa/contests',
      CodingContest: 'dsa/contest/:contestId',
      StudentQuiz: 'quiz',
      QuizWaitingRoom: 'quiz/waiting/:contestId',
      StudentLiveQuiz: 'quiz/live/:contestId',
      StudentQuizResult: 'quiz/result/:contestId',
      StreakCelebration: 'streak',
      Aptitude: 'aptitude',
      AptitudeUnit: 'aptitude/unit/:unitId',
      AptitudeNode: 'aptitude/node/:nodeId',
      AptitudeLeaderboard: 'aptitude/leaderboard/:unitId',
      AptitudePractice: 'aptitude/practice',
      AptitudeMockTests: 'aptitude/mock-tests',
      AptitudeContests: 'aptitude/contests',
      AptitudeSpeed: 'aptitude/speed',
      AptitudeFormulas: 'aptitude/formulas',
      AptitudeMistakes: 'aptitude/mistakes',
      AptitudeAnalytics: 'aptitude/analytics',
    },
  },
};

type StudentTabs = { [Tab in keyof typeof studentLinking.config.screens.StudentMain.screens]: undefined };
type StudentRoutes = {
  [Screen in keyof typeof studentLinking.config.screens]:
    Screen extends 'StudentMain' ? NavigatorScreenParams<StudentTabs> : undefined;
};

function parseClassInvite(url: string | null): string | undefined {
  if (!url) return;
  try {
    const { path, hostname, queryParams } = Linking.parse(url);
    if ((path === 'join' || hostname === 'join') && queryParams?.role === 'student'
      && typeof queryParams.classId === 'string') {
      return queryParams.classId;
    }
  } catch {
    // Ignore malformed links.
  }
}

export const AppNavigator = () => {
  const { token, user, isLoading, setUser } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const { colors } = useTheme();
  const deepLinkHandledRef = useRef(false);
  const pendingNotificationRef = useRef<{ screen: string; params?: Record<string, string> } | null>(null);
  const processedNotificationId = useRef<string | null>(null);
  const [navReady, setNavReady] = useState(false);
  const pendingWebPathRef = useRef<string | null>(initialWebPath);
  const hadSessionAtReadyRef = useRef(false);

  // An account awaiting approval lands on its normal Home page — so the app
  // looks like the app — but is confined to it. Any attempt to open another
  // page pops the approval message instead (see handleStateChange). Declared
  // before the effects below because the deep-link and push-notification
  // handlers must refuse to route anywhere while gated — a deep link must not
  // be a way around the restriction.
  // Check both role and persona to handle cases where role mapping might not work correctly.
  const isStudent = !!token && (user?.role === 'student' || user?.persona === 'student');

  const isGated = isStudent && user.status === 'pending';
  const logout = useAuthStore((s) => s.logout);

  // Single boot sync: GET /auth/me now returns profile + institution_name
  // + department_name + basic progression (level/xp/streak), so this is the
  // only profile request needed. Screens read the snapshot from the store
  // with 0 extra requests (see ProfileScreen/StudentDashboard fast paths).
  const studentId = isStudent ? user.id : null;
  useEffect(() => {
    if (!studentId) return;
    let cancelled = false;
    authService.getMe()
      .then(({ user: freshUser }) => {
        if (!cancelled && useAuthStore.getState().user?.id === studentId) setUser(freshUser);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [studentId, setUser]);

  // A waiting account is confined to Home, and the backend blocks its page data
  // until approval. Keep a light poll on the status endpoint — the one thing a
  // pending account may call — so approval drops them into the full app with no
  // action, and a rejection signs them out.
  usePolling(
    async () => {
      const { status } = await authService.getStatus();
      if (status === 'active') {
        try {
          const { user: fresh } = await authService.getMe();
          setUser(fresh);
        } catch {
          const current = useAuthStore.getState().user;
          if (current) setUser({ ...(current as any), status: 'active' });
        }
        return;
      }
      if (status === 'rejected') {
        useUIStore.getState().showAlert(
          'Your request was not approved. Please contact your HOD.',
          'error',
        );
        logout();
      }
    },
    5000,
    isGated,
  );

  // Greet the waiting account with the approval popup as soon as it lands on
  // Home.
  const shownApprovalPopupRef = useRef(false);
  useEffect(() => {
    if (isGated && navReady && !shownApprovalPopupRef.current) {
      shownApprovalPopupRef.current = true;
      showApprovalPopup();
    }
    if (!isGated) shownApprovalPopupRef.current = false;
  }, [isGated, navReady]);

  // Confinement: any navigation off Home re-pops the approval message and sends
  // the account back, so the tabs stay visible but every other page is closed.
  const handleStateChange = useCallback(
    (state: any) => {
      if (!isGated) return;
      const active = findActiveRouteName(state);
      if (!active || active === HOME_ROUTE) return;
      showApprovalPopup();
      // Defer so we are not re-entering the navigator mid-dispatch. Pop any
      // pushed screen first (quick actions open stack screens), then land on the
      // Home tab.
      setTimeout(() => {
        if (!navigationRef.isReady()) return;
        navigationRef.dispatch(StackActions.popToTop());
        navigationRef.navigate(HOME_ROUTE);
      }, 0);
    },
    [isGated],
  );

  useEffect(() => {
    // Route to the notification that launched the app (cold start). Read
    // imperatively instead of `Notifications.useLastNotificationResponse()`,
    // which eagerly throws `UnavailabilityError` on web where the native
    // notification module is not linked. Incoming taps while the app runs are
    // handled separately by `addNotificationResponseListener` below.
    if (Platform.OS === 'web' || !isStudent) return;

    let cancelled = false;

    Notifications.getLastNotificationResponseAsync()
      .then(response => {
        if (cancelled || !response) return;
        const data = ((response.notification?.request?.content?.data) || (response.notification?.request?.trigger as any)?.remoteMessage?.data || {}) as Record<string, any>;
        const content = response.notification?.request?.content;

        // Download-complete notification -> open the downloaded file, not navigate
        if (isDownloadNotification(data)) {
          if (data.downloadUri) {
            openDownloadedFile(data.downloadUri, data.mimeType);
          }
          return;
        }

        const normalized = normalizeNotification(data, {
          title: content?.title ?? undefined,
          body: content?.body ?? undefined,
        });
        // Chat messages are held in the chat store, not the notification centre
        if (normalized.type !== 'chat_message') addNotification(normalized);
        // A gated account is confined to Home; drop the route so a notification
        // cannot be used to slip past the restriction.
        const target = isGated ? null : resolveNotificationRoute(normalized, 'student');
        if (target) {
          if (navigationRef.isReady()) {
            navigationRef.navigate(target.screen, target.params ?? {});
          } else {
            pendingNotificationRef.current = target;
          }
        }
      })
      .catch(err => {
        console.warn('Failed to get last notification response', err);
      });

    return () => {
      cancelled = true;
    };
  }, [addNotification, isStudent, isGated]);

  // Flush queued cold start notifications
  useEffect(() => {
    // Drop anything queued while gated: those routes point at pages this
    // account cannot open.
    if ((!isStudent || isGated) && pendingNotificationRef.current) {
      pendingNotificationRef.current = null;
    }
  }, [isGated, isStudent]);



  useEffect(() => {
    if (navReady && isStudent && !isGated && pendingNotificationRef.current) {
      const target = pendingNotificationRef.current;
      navigationRef.navigate(target.screen, target.params ?? {});
      pendingNotificationRef.current = null;
    }
  }, [navReady, isStudent, isGated]);

  useEffect(() => {
    // Skip push while gated: every notification would point at a page this
    // account cannot open. The pending screen polls for approval instead.
    if (isStudent && !isGated) {
      useNotificationStore.getState().fetch().catch(() => { });

      registerForPushNotifications();

      const unsubReceived = addNotificationReceivedListener((notification) => {
        const data = ((notification.request?.content?.data) || (notification.request?.trigger as any)?.remoteMessage?.data || {}) as Record<string, any>;
        const normalized = normalizeNotification(data, {
          title: notification.request.content.title ?? undefined,
          body: notification.request.content.body ?? undefined,
        });
        if (normalized.type !== 'chat_message') addNotification(normalized);
      });

      const unsubToken = addPushTokenRefreshListener((_refreshedToken) => {
        // Re-register when FCM rotates the token while the user is logged in
        registerForPushNotifications();
      });

      const unsubResponse = addNotificationResponseListener((response) => {
        const data = ((response?.notification?.request?.content?.data) || (response?.notification?.request?.trigger as any)?.remoteMessage?.data || {}) as Record<string, any>;
        const content = response?.notification?.request?.content;

        // Download-complete notification -> open the downloaded file, not navigate
        if (isDownloadNotification(data)) {
          if (data.downloadUri) {
            openDownloadedFile(data.downloadUri, data.mimeType);
          }
          return;
        }

        const normalized = normalizeNotification(data, {
          title: content?.title ?? undefined,
          body: content?.body ?? undefined,
        });
        if (normalized.type !== 'chat_message') addNotification(normalized);
        const target = isGated ? null : resolveNotificationRoute(normalized, 'student');
        if (target) {
          if (navigationRef.isReady()) {
            navigationRef.navigate(target.screen, target.params ?? {});
          } else {
            pendingNotificationRef.current = target;
          }
        }
      });

      return () => {
        if (unsubReceived && typeof unsubReceived.remove === 'function') unsubReceived.remove();
        if (unsubResponse && typeof unsubResponse.remove === 'function') unsubResponse.remove();
        if (unsubToken && typeof unsubToken.remove === 'function') unsubToken.remove();
      };
    }
  }, [studentId, isStudent, isGated, addNotification]);

  const handleDeepLink = useCallback((url: string | null) => {
    const classId = parseClassInvite(url);
    if (!classId || isGated || !navigationRef.isReady()) return;

    if (!token || !user) {
      navigationRef.navigate('Register', { inviteClassId: classId });
      return;
    }
    if (!isStudent) return;

    api.post(`/student/enroll/${encodeURIComponent(classId)}`)
      .then(() => useUIStore.getState().showAlert('Successfully joined class!', 'success'))
      .catch((err) => {
        const message = err.response?.data?.message;
        useUIStore.getState().showAlert(typeof message === 'string' ? message : 'Failed to join class', 'error');
      });
  }, [token, user, isStudent, isGated]);

  // Handle cold-start deep link (the URL that launched the app)
  useEffect(() => {
    if (isLoading || !navReady) return;
    if (deepLinkHandledRef.current) return;
    deepLinkHandledRef.current = true;

    // On web the initial URL is captured at module load — React Navigation's
    // linking may already have replaced the address bar by the time this runs.
    const initialUrl =
      Platform.OS === 'web' && initialWebUrl
        ? Promise.resolve(initialWebUrl)
        : Linking.getInitialURL();

    initialUrl.then((url) => {
      handleDeepLink(url);
    }).catch(() => {});
  }, [handleDeepLink, isLoading, navReady]);

  // Handle warm-start deep links (app is already running)
  useEffect(() => {
    const subscription = Linking.addEventListener('url', (event) => {
      handleDeepLink(event.url);
    });
    return () => subscription.remove();
  }, [handleDeepLink]);

  // Resume a shared web URL after an unauthenticated visitor logs in. React
  // Navigation handles the URL directly when a session already exists; this
  // covers the login-then-return flow.
  useEffect(() => {
    if (Platform.OS !== 'web' || !navReady || !isStudent || isGated) return;
    const path = pendingWebPathRef.current;
    if (!path) return;
    pendingWebPathRef.current = null;
    if (hadSessionAtReadyRef.current) return;
    if (
      path === '/' ||
      path.startsWith('/login') ||
      path.startsWith('/register')
    ) {
      return;
    }
    try {
      const state = getStateFromPath<StudentRoutes>(path.replace(/^\//, ''), studentLinking.config);
      if (state) navigationRef.resetRoot(state);
    } catch {
      // Invalid shared URL — leave the user on the default screen.
    }
  }, [navReady, isStudent, isGated]);

  const { isConnected } = useNetworkStatus();
  const isWebWide = useIsWebWide();

  if (isLoading) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.brand} />
      </View>
    );
  }

  if (token && user && !isStudent) {
    return (
      <View style={[styles.loading, styles.wrongAccount, { backgroundColor: colors.bg }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
          Selaura Student
        </Text>
        <Text style={{ color: colors.textSecondary }}>Sign in with a student account.</Text>
        <Button title="Sign out" onPress={logout} />
      </View>
    );
  }

  const linking = Platform.OS === 'web' ? (isStudent ? studentLinking : authLinking) : undefined;

  return (
    <NavigationContainer
      ref={navigationRef}
      linking={linking}
      onReady={() => {
        hadSessionAtReadyRef.current = !!useAuthStore.getState().token;
        setNavReady(true);
      }}
      onStateChange={handleStateChange}
    >
      <View style={[styles.container, { backgroundColor: colors.bg }, isWebWide && styles.webRoot]}>
        {isConnected === false && <NoInternetBanner />}
        <View style={isWebWide ? styles.webInner : styles.mobileInner}>
          {isStudent ? <StudentTabNavigator /> : <AuthStackNavigator />}
        </View>
        <AlertBanner />
        <Toast />
        {isStudent && !isGated && <OnboardingModal />}
      </View>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, overflow: 'hidden' },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  wrongAccount: { gap: 16, padding: 24 },
  title: { fontSize: 24, fontWeight: '600' },
  // Desktop web: let the app shell fill the viewport at every zoom level.
  // Individual pages keep their own readable max-widths, so the background
  // and sidebar line up edge to edge without stretching the content itself.
  webRoot: { alignItems: 'stretch' },
  webInner: { flex: 1, width: '100%' },
  mobileInner: { flex: 1 },
});
