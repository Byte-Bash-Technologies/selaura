import React, { useEffect, useRef, useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, KeyboardAvoidingView,
    Platform, TouchableOpacity, Pressable, ActivityIndicator, useWindowDimensions,
    TextInput, Linking, AccessibilityInfo,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeContext';
import { SelauraLogo } from '../../components/ui/SelauraLogo';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { useOnboardingStore } from '../../stores/onboardingStore';
import { authService } from '../../services/authService';
import { signInWithGoogleNative } from '../../services/googleNativeAuth';
import {
    getWebAuthReturnUrl,
    startWebAuthNavigation,
    takePendingGoogleError,
} from '../../services/webAuthCallback';
import { Input } from '../../components/ui/Input';
import { WebAuthLayout, useIsWebWide } from '../../components/ui/WebAuthLayout';
import { spacing } from '../../theme/tokens';
import { neuRaised } from '../../theme/neuTheme';
import { API_BASE_URL } from '../../config/api';
import { Mail, Lock, Eye, EyeOff, X, Check, AlertCircle } from 'lucide-react-native';
import { AuthBackground } from '../../components/ui/AuthBackground';
import { ConfirmModal } from '../../components/ui/ConfirmModal';

WebBrowser.maybeCompleteAuthSession();

const GoogleG: React.FC<{ size?: number }> = ({ size = 18 }) => (    <Svg width={size} height={size} viewBox="0 0 48 48">
        <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
);

const SERIF_FONT = Platform.select({
    ios: 'Georgia',
    android: 'serif',
    web: 'Georgia, "Times New Roman", serif',
});

export const LoginScreen: React.FC<{ navigation: any; route?: any }> = ({ navigation, route }) => {
    const { colors, isDark } = useTheme();
    const { height, width } = useWindowDimensions();
    const isWebWide = useIsWebWide();
    const insets = useSafeAreaInsets();
    const compact = height < 720;
    const tiny = height < 640;
    const basePad = tiny ? 12 : compact ? 18 : spacing['2xl'];
    const { setAuth, setKeepSignedIn } = useAuthStore();
    const storeKeepSignedIn = useAuthStore((s) => s.keepSignedIn);
    const { showAlert } = useUIStore();

    const inviteClassId = route?.params?.inviteClassId as string | undefined;

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [googleLoading, setGoogleLoading] = useState(false);
    const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
    const [keepMe, setKeepMe] = useState(storeKeepSignedIn);
    const [reduceMotion, setReduceMotion] = useState(false);
    const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
    const [loginState, setLoginState] = useState<'idle' | 'loading' | 'error' | 'success'>('idle');
    const [loginError, setLoginError] = useState<string | null>(null);
    const emailRef = useRef<TextInput>(null);
    const passwordRef = useRef<TextInput>(null);
    const scrollRef = useRef<ScrollView>(null);
    const fieldY = useRef<{ email: number; password: number }>({ email: 0, password: 0 });

    // Google sign-in, first time only. `pendingGoogleToken` is held in memory
    // for the lifetime of this screen and is deliberately never persisted: if
    // the user backs out of the dialog the token dies with the screen and the
    // backend never sees it, so no account row is created and the next sign-in
    // starts as a brand new user.
    const [pendingGoogleToken, setPendingGoogleToken] = useState<string | null>(null);
    // 'native' = we hold a Google ID token and can call /auth/google/native.
    // 'browser' = the OAuth round trip owns the session, so the role has to be
    // sent as query params on a second pass through /auth/google.
    const [pendingGoogleMode, setPendingGoogleMode] = useState<'none' | 'native' | 'browser'>('none');
    // Only set on the browser path. The first round trip had already verified
    // the account before the role turned out to be missing, so this finishes
    // the sign-in in one POST rather than another trip through Google.
    const [pendingResume, setPendingResume] = useState<{ token: string; refresh?: string } | null>(null);
    // Set when this sign-up creates the account, so the details wizard opens
    // exactly once. A returning user's stored role is reused and they edit
    // these details from their profile instead.
    const isNewAccountRef = useRef(false);
    const [roleSubmitting, setRoleSubmitting] = useState(false);
    const [roleError, setRoleError] = useState<string | null>(null);

    const entrance = useSharedValue(0);

    useEffect(() => {
        let mounted = true;
        AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
            if (mounted) setReduceMotion(enabled);
        }).catch(() => { });
        const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
            setReduceMotion(enabled);
        });
        return () => {
            mounted = false;
            sub.remove();
        };
    }, []);

    useEffect(() => {
        if (reduceMotion) {
            entrance.value = 1;
        } else {
            entrance.value = withTiming(1, { duration: 480, easing: Easing.out(Easing.cubic) });
        }
    }, [entrance, reduceMotion]);

    // Keep the checkbox in sync with the persisted preference.
    useEffect(() => {
        setKeepMe(storeKeepSignedIn);
    }, [storeKeepSignedIn]);

    // Don't leave the password in memory after leaving the screen.
    useEffect(() => {
        return () => {
            setPassword('');
        };
    }, []);

    const animStyle = useAnimatedStyle(() => ({
        opacity: entrance.value,
        transform: [{ translateY: (1 - entrance.value) * 18 }],
    }));

    const REMEMBERED_EMAIL_KEY = 'selaura:login-email';

    useEffect(() => {
        AsyncStorage.getItem(REMEMBERED_EMAIL_KEY)
            .then((saved) => {
                if (saved) setEmail(saved);
            })
            .catch(() => { });
    }, []);

    const handleKeepMeToggle = () => {
        const next = !keepMe;
        setKeepMe(next);
        setKeepSignedIn(next);
        if (!next) AsyncStorage.removeItem(REMEMBERED_EMAIL_KEY).catch(() => {});
    };

    const persistRememberedEmail = (address: string) => {
        if (keepMe && address) {
            AsyncStorage.setItem(REMEMBERED_EMAIL_KEY, address).catch(() => { });
        } else {
            AsyncStorage.removeItem(REMEMBERED_EMAIL_KEY).catch(() => { });
        }
    };

    const handleForgotPassword = () => {
        const address = email.trim();
        const subject = 'Password reset request';
        const body = address
            ? `Hi Selaura team,\\n\\nPlease help me reset the password for ${address}.`
            : 'Hi Selaura team,\\n\\nPlease help me reset my password.';
        Linking.openURL(
            `mailto:support@selaura.app?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
        ).catch(() => {
            showAlert('No email app found. Please contact support@selaura.app.', 'error');
        });
    };

    const clearLoginError = () => {
        if (loginState === 'error') {
            setLoginState('idle');
            setLoginError(null);
        }
    };

    const validate = () => {
        const errs: typeof errors = {};
        if (!email.trim()) errs.email = 'Email is required';
        else if (!/\S+@\S+\.\S+/.test(email)) errs.email = 'Invalid email';
        if (!password) errs.password = 'Password is required';
        else if (password.length < 8) errs.password = 'Password must be at least 8 characters';
        setErrors(errs);
        return Object.keys(errs).length === 0;
    };

    const handleLogin = async () => {
        if (loading || loginState === 'success') return;
        setLoginError(null);
        if (!validate()) {
            setLoginState('idle');
            return;
        }
        setLoading(true);
        setLoginState('loading');
        try {
            const response = await authService.login(email.trim(), password);
            persistRememberedEmail(email.trim());
            setLoginState('success');
            await new Promise((resolve) => setTimeout(resolve, 500));
            setAuth(response.user, response.accessToken, response.refreshToken, keepMe);
            // Don't keep the password in memory after a successful sign-in.
            setPassword('');
        } catch (error: any) {
            const data = error.response?.data;
            const status = error.response?.status;
            const retryAfter = error.response?.headers?.['retry-after'];
            // Support a few common backend error shapes so the real reason
            // (e.g. "User not found") reaches the UI instead of a generic
            // fallback.
            let raw =
                data?.error?.message ||
                (typeof data?.error === 'string' ? data.error : undefined) ||
                data?.message ||
                data?.detail ||
                data?.msg ||
                error?.message;
            if (!status && error?.request) {
                raw = 'Could not reach Selaura Student. Check your connection and try again.';
            }
            if (status === 429) {
                raw = raw || (retryAfter
                    ? `Too many attempts. Try again in ${retryAfter} seconds.`
                    : 'Too many attempts. Please try again later.');
            }
            if (!raw) raw = 'Invalid email or password';
            // Never reveal whether an account exists: collapse "user not found"
            // (and similar) into a generic message.
            if (typeof raw === 'string' && /user[_\s]*not[_\s]*found|not[_\s]*found|no[_\s]*user|unknown[_\s]*user/i.test(raw)) {
                raw = 'Invalid email or password';
            }
            if (status === 404) raw = 'Invalid email or password';
            const msg = Array.isArray(raw) ? raw[0] : raw;
            setLoginError(msg);
            setLoginState('error');
            setLoading(false);
            // Clear the password so the user re-types it after a failure.
            setPassword('');
        }
    };

    // Web: the OAuth round trip is a full page reload back to this origin, so
    // the result is read at auth rehydration (see authStore.onRehydrateStorage)
    // rather than here — a persisted session would keep this screen from ever
    // mounting. A successful session is applied there too; only the
    // "still needs a role" result is handed on to us.
    useEffect(() => {
        const pending = takePendingGoogleError();
        if (!pending) return;

        // Brand-new account: same role prompt as the native path. The session
        // captured before the role check is carried along so the choice can be
        // applied directly.
        isNewAccountRef.current = true;
        setRoleError(null);
        setPendingGoogleToken(null);
        setPendingResume(
            pending.resumeToken
                ? { token: pending.resumeToken, refresh: pending.resumeRefresh }
                : null,
        );
        setPendingGoogleMode('browser');
    }, []);

    type BrowserGoogleOutcome =
        | { type: 'dismissed' }
        | { type: 'needRole' }
        | { type: 'error'; message: string }
        | {
              type: 'success';
              user: any;
              token: string;
              refreshToken?: string;
          };

    /**
     * Browser OAuth round trip through the backend.
     *
     * The backend verifies Google and redirects back with either a session
     * (`?token=&refreshToken=&user=`) or `?google_error=...` when the account is
     * brand new and still needs a role. That second case is not an error: we
     * collect the role and call this again with it.
     */
    const runBrowserGoogle = async (
        createStudent = false,
    ): Promise<BrowserGoogleOutcome | null> => {
        const params = new URLSearchParams({ redirect: getWebAuthReturnUrl() });
        if (createStudent) params.set('role_intent', 'student');
        const authUrl = `${API_BASE_URL}/auth/google?${params.toString()}`;

        // Web: leave the page and come back through an HTTP redirect. This is a
        // full navigation, so nothing is returned to this function.
        if (startWebAuthNavigation(authUrl)) return null;

        const result = await WebBrowser.openAuthSessionAsync(authUrl, params.get('redirect')!);
        if (result.type === 'dismiss' || result.type === 'cancel') return { type: 'dismissed' };
        if (result.type !== 'success') return null;

        const { url } = result;
        // Backend redirects with ?token=&refreshToken=&user= — but also accept
        // #fragments in case the format ever changes.
        const queryPart = url.split('?')[1]?.split('#')[0] ?? '';
        const hashPart = url.split('#')[1] ?? '';
        const params2 = new URLSearchParams(queryPart);
        const hashParams = new URLSearchParams(hashPart);

        const googleError = params2.get('google_error');
        if (googleError === 'ROLE_SELECTION_REQUIRED') {
            return { type: 'needRole' };
        }
        if (googleError) {
            return {
                type: 'error',
                message: 'Google sign-in could not be completed.',
            };
        }

        const token = params2.get('token') || hashParams.get('access_token');
        const refreshToken =
            params2.get('refreshToken') || hashParams.get('refresh_token') || undefined;
        const userJson = params2.get('user');
        if (!token || !userJson) {
            return { type: 'error', message: 'Google login failed: incomplete response from server' };
        }

        let user;
        try {
            user = JSON.parse(decodeURIComponent(userJson));
        } catch {
            return { type: 'error', message: 'Google login failed: invalid user data' };
        }
        if (!user?.role) {
            return { type: 'error', message: 'Google login failed: account has no role assigned' };
        }

        return { type: 'success', user, token, refreshToken };
    };

    const handleGoogleLogin = async () => {
        if (googleLoading) return;
        setGoogleLoading(true);
        try {
            // 1. Fully in-app native sign-in (account picker, no browser).
            const native = await signInWithGoogleNative();
            if (native.type === 'cancelled') return;
            if (native.type === 'success') {
                try {
                    // Probe first: an account that already exists must never be
                    // asked for a role, and the stored role must win.
                    const probe = await authService.googleProbe(native.idToken);

                    if (probe.exists && probe.session?.access_token) {
                        // Pass the probe's token explicitly: it is not in the auth
                        // store yet, so the request interceptor would otherwise
                        // send this unauthenticated and get a 401.
                        const me = await authService.getMe(probe.session.access_token);
                        if (!me.user?.role) {
                            showAlert('Google login failed: account has no role assigned', 'error');
                            return;
                        }
                        setAuth(me.user, probe.session.access_token, probe.session.refresh_token ?? undefined);
                        return;
                    }

                    // New account. Nothing has been stored server-side yet, so
                    // hold the token in memory and ask who they are.
                    isNewAccountRef.current = true;
                    setRoleError(null);
                    setPendingGoogleToken(native.idToken);
                    setPendingGoogleMode('native');
                } catch (err: any) {
                    const data = err.response?.data;
                    const raw = data?.error?.message || data?.message || 'Server did not recognise this Google account';
                    showAlert(Array.isArray(raw) ? raw[0] : raw, 'error');
                }
                return;
            }
            // 'unavailable' (native module/keys missing) or 'error' -> browser fallback.
            if (native.type === 'error') {
                console.warn('Native Google sign-in failed, falling back to browser:', native.message);
            }

            const browserResult = await runBrowserGoogle();

            if (!browserResult) return; // dismissed
            if (browserResult.type === 'dismissed') return;

            if (browserResult.type === 'needRole') {
                isNewAccountRef.current = true;
                setRoleError(null);
                setPendingGoogleToken(null);
                setPendingGoogleMode('browser');
                return;
            }

            if (browserResult.type === 'error') {
                showAlert(browserResult.message, 'error');
                return;
            }

            setAuth(browserResult.user, browserResult.token, browserResult.refreshToken);
            afterGoogleSignIn(browserResult.user);
        } catch (error) {
            showAlert('Google login failed', 'error');
        } finally {
            setGoogleLoading(false);
        }
    };

    // The Google flow used to sign people straight into the dashboard: the
    // details wizard is only started by the password register screen, so a new
    // Google account never saw it. Open it here for first-time accounts only.
    const afterGoogleSignIn = (_user: any) => {
        if (isNewAccountRef.current) {
            isNewAccountRef.current = false;
            useOnboardingStore.getState().start();
        }
    };

    const resetRoleDialog = () => {
        setPendingGoogleToken(null);
        setPendingResume(null);
        setPendingGoogleMode('none');
        setRoleError(null);
        setRoleSubmitting(false);
    };

    const handleRoleSubmit = async () => {
        if (roleSubmitting) return;

        if (pendingGoogleMode === 'browser') {
            setRoleSubmitting(true);
            setRoleError(null);

            // Preferred: spend the session the first round trip already
            // verified. Replaying the round trip would send the user back to
            // Google's account picker to choose the account they just chose.
            if (pendingResume) {
                try {
                    const response = await authService.googleResume(
                        pendingResume.token,
                        pendingResume.refresh,
                        'student',
                    );
                    resetRoleDialog();
                    setAuth(
                        response.user,
                        response.session.access_token,
                        response.session.refresh_token,
                    );
                    afterGoogleSignIn(response.user);
                    return;
                } catch (err: any) {
                    // 401 means the token died while the dialog was open — fall
                    // through and replay the round trip. Anything else (a bad
                    // invite code, say) keeps the session, so the dialog stays
                    // open with the message and the token for another attempt.
                    if (err?.response?.status !== 401) {
                        const data = err?.response?.data;
                        const raw =
                            data?.error?.message ||
                            data?.message ||
                            'Could not complete sign-in';
                        setRoleError(Array.isArray(raw) ? raw[0] : raw);
                        setRoleSubmitting(false);
                        return;
                    }
                }
            }

            // Fallback: no resume token (older redirect), or it expired. Replay
            // the round trip with the role attached.
            let outcome;
            try {
                outcome = await runBrowserGoogle(true);
            } catch {
                setRoleError('Could not complete sign-in. Please try again.');
                setRoleSubmitting(false);
                return;
            }

            if (!outcome || outcome.type === 'dismissed') {
                setRoleSubmitting(false);
                return; // cancelled in the browser — keep the dialog open
            }
            if (outcome.type === 'needRole') {
                setRoleError('Could not start Google sign-in. Please try again.');
                setRoleSubmitting(false);
                return;
            }
            if (outcome.type === 'error') {
                setRoleError(outcome.message);
                setRoleSubmitting(false);
                return;
            }

            resetRoleDialog();
            setAuth(outcome.user, outcome.token, outcome.refreshToken);
            afterGoogleSignIn(outcome.user);
            return;
        }

        if (!pendingGoogleToken) return;
        setRoleSubmitting(true);
        setRoleError(null);
        try {
            const response = await authService.googleNative(pendingGoogleToken, 'student');
            resetRoleDialog();
            setAuth(response.user, response.session.access_token, response.session.refresh_token);
            afterGoogleSignIn(response.user);

        } catch (err: any) {
            const data = err.response?.data;
            const raw =
                data?.error?.message || data?.message || 'Could not complete sign-in';
            setRoleError(Array.isArray(raw) ? raw[0] : raw);
            setRoleSubmitting(false);
        }
    };

    const handleRoleCancel = () => {
        if (roleSubmitting) return;
        // Drop the token on the floor: nothing was written, so this account
        // simply does not exist yet and the next attempt starts fresh.
        resetRoleDialog();
    };

    const googleConfirmation = (
        <ConfirmModal
            visible={pendingGoogleMode !== 'none'}
            title="Create a student account"
            description={roleError || 'Use this Google account to join Selaura Student.'}
            confirmLabel="Continue"
            cancelLabel="Cancel"
            tone="info"
            destructive={false}
            loading={roleSubmitting}
            onConfirm={handleRoleSubmit}
            onCancel={handleRoleCancel}
        />
    );

    const gradient = isDark ? (['#26B8A8', '#0D9488'] as const) : (['#2BB3A6', '#17877B'] as const);

    const logoSize = tiny ? 34 : 40;

    const avatarSize = Math.round(Math.min(width * 0.25, 112));
    const heroTop = insets.top + (tiny ? 10 : 14);
    const wordmarkSize = tiny ? 28 : compact ? 30 : 34;
    const fieldHeight = tiny ? 46 : 50;
    const primaryHeight = tiny ? 46 : 50;
    const googleHeight = tiny ? 44 : 48;

    const signInOptions = (
        <View style={styles.optionsRow}>
            <TouchableOpacity
                onPress={handleKeepMeToggle}
                activeOpacity={0.7}
                style={styles.keepMeRow}
                hitSlop={8}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: keepMe }}
                accessibilityLabel="Keep me signed in"
            >
                <View style={[styles.checkbox, keepMe && styles.checkboxOn]}>
                    {keepMe && <Check size={12} color="#FFFFFF" strokeWidth={3.5} />}
                </View>
                <Text style={styles.optionText}>Keep me signed in</Text>
            </TouchableOpacity>

            <TouchableOpacity
                onPress={handleForgotPassword}
                activeOpacity={0.7}
                hitSlop={8}
                accessibilityRole="button"
            >
                <Text style={styles.forgotText}>Forgot password?</Text>
            </TouchableOpacity>
        </View>
    );

    const signInError = (
        loginError ? (
            <View style={styles.loginErrorRow} accessibilityRole="alert">
                <AlertCircle size={15} color="#B3261E" />
                <Text style={styles.loginErrorText}>{loginError}</Text>
            </View>
        ) : null
    );

    if (isWebWide) {
        return (
            <AuthBackground>
                <StatusBar style={isDark ? 'light' : 'dark'} />
                <ScrollView
                    contentContainerStyle={styles.webScroll}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    <WebAuthLayout>
                        <Animated.View style={animStyle}>
                            <Text style={[styles.title, styles.webTitle, { color: '#0D1B2A' }]}>
                                Welcome back
                            </Text>
                            <Text style={[styles.subtitle, styles.webSubtitle, { color: '#64748B' }]}>
                                Sign in to Selaura Student
                            </Text>

                            <Input
                                placeholder="Email address"
                                value={email}
                                onChangeText={(value) => {
                                    setEmail(value);
                                    if (errors.email) setErrors((current) => ({ ...current, email: undefined }));
                                    clearLoginError();
                                }}
                                autoComplete="username"
                                accessibilityLabel="Email address"
                                keyboardType="email-address"
                                autoCapitalize="none"
                                autoCorrect={false}
                                error={errors.email}
                                icon={<Mail size={18} color={colors.textMuted} />}
                                style={{ height: 50 }}
                                containerStyle={{ marginBottom: 14 }}
                            />

                            <Input
                                placeholder="Password"
                                value={password}
                                onChangeText={(value) => {
                                    setPassword(value);
                                    if (errors.password) setErrors((current) => ({ ...current, password: undefined }));
                                    clearLoginError();
                                }}
                                autoComplete="current-password"
                                accessibilityLabel="Password"
                                onSubmitEditing={handleLogin}
                                returnKeyType="go"
                                secureTextEntry={!showPassword}
                                error={errors.password}
                                icon={<Lock size={18} color={colors.textMuted} />}
                                style={{ height: 50 }}
                                rightIcon={
                                    <TouchableOpacity
                                        onPress={() => setShowPassword((visible) => !visible)}
                                        hitSlop={10}
                                        accessibilityRole="button"
                                        accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                                    >
                                        {showPassword ? <EyeOff size={18} color={colors.textMuted} /> : <Eye size={18} color={colors.textMuted} />}
                                    </TouchableOpacity>
                                }
                            />

                            {signInOptions}

                            <TouchableOpacity
                                onPress={handleLogin}
                                activeOpacity={0.85}
                                disabled={loading}
                                style={styles.signInButton}
                                accessibilityRole="button"
                                accessibilityLabel="Sign in"
                            >
                                <LinearGradient
                                    colors={gradient}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={styles.signInGradient}
                                >
                                    {loading ? (
                                        <ActivityIndicator color="#FFFFFF" size="small" />
                                    ) : (
                                        <>
                                            <Lock size={17} color="#FFFFFF" strokeWidth={2.4} />
                                            <Text style={styles.signInText}>Sign in</Text>
                                        </>
                                    )}
                                </LinearGradient>
                            </TouchableOpacity>

                            {signInError}

                            <View style={styles.divider}>
                                <View style={[styles.dividerLine, { backgroundColor: '#E2E8F0' }]} />
                                <Text style={[styles.dividerText, { color: '#94A3B8' }]}>or continue with</Text>
                                <View style={[styles.dividerLine, { backgroundColor: '#E2E8F0' }]} />
                            </View>

                            <TouchableOpacity
                                onPress={() => handleGoogleLogin()}
                                activeOpacity={0.85}
                                disabled={googleLoading || loading}
                                style={[styles.googleButton, { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' }]}
                            >
                                {googleLoading ? (
                                    <ActivityIndicator size="small" color="#0D1B2A" />
                                ) : (
                                    <GoogleG size={18} />
                                )}
                                <Text style={[styles.googleText, { color: '#0D1B2A' }]}>{googleLoading ? 'Connecting...' : 'Continue with Google'}</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.registerLink}
                                onPress={() => navigation.navigate('Register', { inviteClassId })}
                            >
                                <Text style={[styles.registerText, { color: '#64748B', textAlign: 'center' }]}>
                                    New to Selaura?{' '}
                                    <Text style={{ color: colors.brand, fontFamily: 'Outfit-Bold' }}>Create account</Text>
                                </Text>
                            </TouchableOpacity>

                        </Animated.View>
                    </WebAuthLayout>
                </ScrollView>

                {googleConfirmation}
            </AuthBackground>
        );
    }

    return (
        <View style={styles.mobileRoot}>
            <StatusBar style="light" />
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={styles.mobileRoot}
            >
                <LinearGradient
                    colors={['#0F8F85', '#0A4F4B']}
                    start={{ x: 0.5, y: 0 }}
                    end={{ x: 0.5, y: 1 }}
                    style={[styles.hero, { paddingTop: heroTop }]}
                >
                    <View
                        style={[
                            styles.avatar,
                            { width: avatarSize, height: avatarSize, borderRadius: avatarSize / 2 },
                        ]}
                    >
                        <SelauraLogo size={Math.round(avatarSize * 0.94)} />
                    </View>
                    <Text
                        style={[
                            styles.wordmark,
                            { fontSize: wordmarkSize, lineHeight: Math.round(wordmarkSize * 1.18) },
                        ]}
                    >
                        Selaura Student
                    </Text>
                </LinearGradient>

                <View style={styles.sheet}>
                    <ScrollView
                        ref={scrollRef}
                        contentContainerStyle={[
                            styles.sheetContent,
                            {
                                paddingBottom: Math.max(insets.bottom, 16),
                                paddingLeft: 28 + insets.left,
                                paddingRight: 28 + insets.right,
                            },
                        ]}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        keyboardDismissMode="on-drag"
                    >
                        <Animated.View style={[styles.loginForm, animStyle]}>
                            <Text style={styles.loginTitle}>Sign in</Text>

                            <View
                                style={styles.field}
                                onLayout={(e) => { fieldY.current.email = e.nativeEvent.layout.y; }}
                            >
                                <View
                                    style={[
                                        styles.pill,
                                        { height: fieldHeight, borderRadius: fieldHeight / 2 },
                                        focusedField === 'email' && styles.pillFocused,
                                        errors.email && styles.pillError,
                                    ]}
                                >
                                    <TouchableOpacity
                                        onPress={() => emailRef.current?.focus()}
                                        activeOpacity={0.7}
                                        style={styles.fieldIcon}
                                        accessibilityElementsHidden
                                        importantForAccessibility="no-hide-descendants"
                                    >
                                        <Mail
                                            size={18}
                                            color={focusedField === 'email' ? '#085E58' : '#0C6B64'}
                                            strokeWidth={2.2}
                                        />
                                    </TouchableOpacity>
                                    <TextInput
                                        ref={emailRef}
                                        value={email}
                                        onChangeText={(value) => {
                                            setEmail(value);
                                            if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                                            clearLoginError();
                                        }}
                                        onFocus={() => {
                                            setFocusedField('email');
                                            scrollRef.current?.scrollTo({ y: Math.max(0, fieldY.current.email - 24), animated: !reduceMotion });
                                        }}
                                        onBlur={() => setFocusedField(null)}
                                        placeholder="Email"
                                        placeholderTextColor="#5E6E6C"
                                        keyboardType="email-address"
                                        autoCapitalize="none"
                                        autoCorrect={false}
                                        autoComplete="email"
                                        textContentType="username"
                                        returnKeyType="next"
                                        onSubmitEditing={() => passwordRef.current?.focus()}
                                        style={[styles.pillInput, Platform.OS === 'web' && styles.webInput]}
                                        selectionColor="#0A6159"
                                        accessibilityLabel="Email"
                                    />
                                    {email.length > 0 && (
                                        <TouchableOpacity
                                            onPress={() => {
                                                setEmail('');
                                                emailRef.current?.focus();
                                            }}
                                            activeOpacity={0.7}
                                            hitSlop={10}
                                            style={styles.clearButton}
                                            accessibilityRole="button"
                                            accessibilityLabel="Clear email"
                                        >
                                            <X size={16} color="#0C6B64" strokeWidth={2.4} />
                                        </TouchableOpacity>
                                    )}
                                </View>
                                {!!errors.email && <Text style={styles.fieldError}>{errors.email}</Text>}
                            </View>

                            <View
                                style={styles.field}
                                onLayout={(e) => { fieldY.current.password = e.nativeEvent.layout.y; }}
                            >
                                <View
                                    style={[
                                        styles.pill,
                                        { height: fieldHeight, borderRadius: fieldHeight / 2 },
                                        focusedField === 'password' && styles.pillFocused,
                                        errors.password && styles.pillError,
                                    ]}
                                >
                                    <TouchableOpacity
                                        onPress={() => passwordRef.current?.focus()}
                                        activeOpacity={0.7}
                                        style={styles.fieldIcon}
                                        accessibilityElementsHidden
                                        importantForAccessibility="no-hide-descendants"
                                    >
                                        <Lock
                                            size={18}
                                            color={focusedField === 'password' ? '#085E58' : '#0C6B64'}
                                            strokeWidth={2.2}
                                        />
                                    </TouchableOpacity>
                                    <TextInput
                                        ref={passwordRef}
                                        value={password}
                                        onChangeText={(value) => {
                                            setPassword(value);
                                            if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                                            clearLoginError();
                                        }}
                                        onFocus={() => {
                                            setFocusedField('password');
                                            scrollRef.current?.scrollTo({ y: Math.max(0, fieldY.current.password - 24), animated: !reduceMotion });
                                        }}
                                        onBlur={() => setFocusedField(null)}
                                        placeholder="Password"
                                        placeholderTextColor="#5E6E6C"
                                        secureTextEntry={!showPassword}
                                        autoCapitalize="none"
                                        autoCorrect={false}
                                        autoComplete="current-password"
                                        textContentType="password"
                                        returnKeyType="go"
                                        onSubmitEditing={handleLogin}
                                        style={[styles.pillInput, Platform.OS === 'web' && styles.webInput]}
                                        selectionColor="#0A6159"
                                        accessibilityLabel="Password"
                                    />
                                    <TouchableOpacity
                                        onPress={() => setShowPassword((visible) => !visible)}
                                        hitSlop={10}
                                        style={styles.eyeButton}
                                        accessibilityRole="button"
                                        accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                                    >
                                        {showPassword
                                            ? <EyeOff size={18} color="#0C6B64" />
                                            : <Eye size={18} color="#0C6B64" />}
                                    </TouchableOpacity>
                                </View>
                                {!!errors.password && <Text style={styles.fieldError}>{errors.password}</Text>}
                            </View>

                            {signInOptions}

                            <Pressable
                                onPress={handleLogin}
                                disabled={loading}
                                style={({ pressed }) => [
                                    styles.loginButton,
                                    { height: primaryHeight, borderRadius: primaryHeight / 2 },
                                    pressed && !loading && !reduceMotion && styles.loginButtonPressed,
                                    loginState === 'error' && styles.loginButtonError,
                                    loginState === 'success' && styles.loginButtonSuccess,
                                ]}
                                accessibilityRole="button"
                                accessibilityState={{
                                    busy: loginState === 'loading',
                                    disabled: loading,
                                }}
                            >
                                {loginState === 'loading' ? (
                                    <View style={styles.loginButtonContent}>
                                        <ActivityIndicator color="#FFFFFF" size="small" />
                                        <Text style={styles.loginButtonText}>Logging in...</Text>
                                    </View>
                                ) : loginState === 'success' ? (
                                    <View style={styles.loginButtonContent}>
                                        <Check size={18} color="#FFFFFF" strokeWidth={3} />
                                        <Text style={styles.loginButtonText}>Success</Text>
                                    </View>
                                ) : loginState === 'error' ? (
                                    <View style={styles.loginButtonContent}>
                                        <AlertCircle size={18} color="#FFFFFF" strokeWidth={2.4} />
                                        <Text style={styles.loginButtonText}>Try again</Text>
                                    </View>
                                ) : (
                                    <Text style={styles.loginButtonText}>Sign in</Text>
                                )}
                            </Pressable>

                            {signInError}

                            <View style={styles.orRow}>
                                <View style={styles.orLine} />
                                <Text style={styles.orText}>or</Text>
                                <View style={styles.orLine} />
                            </View>

                            <TouchableOpacity
                                onPress={() => handleGoogleLogin()}
                                activeOpacity={0.85}
                                disabled={googleLoading || loading}
                                style={[
                                    styles.mobileGoogleButton,
                                    { height: googleHeight },
                                    (googleLoading || loading) && styles.buttonDisabled,
                                ]}
                                accessibilityRole="button"
                            >
                                {googleLoading ? (
                                    <ActivityIndicator size="small" color="#111111" />
                                ) : (
                                    <>
                                        <GoogleG size={20} />
                                        <Text style={styles.mobileGoogleButtonText}>Sign in with Google</Text>
                                    </>
                                )}
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.mobileFooterLink}
                                onPress={() => navigation.navigate('Register', { inviteClassId })}
                                activeOpacity={0.7}
                            >
                                <Text style={styles.footerText}>
                                    Don&apos;t have an account?{' '}
                                    <Text style={styles.footerAction}>Sign up</Text>
                                </Text>
                            </TouchableOpacity>

                        </Animated.View>
                    </ScrollView>
                </View>

                {googleConfirmation}
            </KeyboardAvoidingView>
        </View>
    );
};

const styles = StyleSheet.create({
    scrollContent: {
        flexGrow: 1,
        justifyContent: 'center',
    },
    webScroll: {
        flexGrow: 1,
        justifyContent: 'center',
        paddingVertical: 24,
    },
    webTitle: {
        textAlign: 'left',
        fontSize: 30,
    },
    webSubtitle: {
        textAlign: 'left',
        marginBottom: spacing.xl,
    },
    formContainer: {
        width: '100%',
        maxWidth: 440,
        alignSelf: 'center',
    },
    card: {
        overflow: 'hidden',
    },
    cardBody: {
        padding: 32,
    },
    cardBodyCompact: {
        padding: 24,
    },
    cardBodyTiny: {
        padding: 20,
    },
    brandRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        marginBottom: spacing['2xl'],
    },
    brandName: {
        fontSize: 26,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.6,
        lineHeight: 27,
        marginTop: 1,
    },
    title: {
        fontSize: 25,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.4,
        textAlign: 'center',
    },
    titleTiny: {
        fontSize: 20,
    },
    subtitle: {
        fontSize: 14,
        fontFamily: 'Outfit-Regular',
        textAlign: 'center',
        marginTop: spacing.xs,
        marginBottom: spacing['2xl'],
    },
    subtitleTiny: {
        fontSize: 13,
        marginBottom: spacing.xl,
    },
    signInButton: {
        width: '100%',
        height: 52,
        borderRadius: 16,
        marginTop: spacing.sm,
        shadowColor: '#0D9488',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.28,
        shadowRadius: 12,
        elevation: 5,
    },
    signInButtonTiny: {
        height: 46,
    },
    signInGradient: {
        flex: 1,
        borderRadius: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
    },
    signInText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
    },
    divider: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: 22,
    },
    dividerTiny: {
        marginVertical: 14,
    },
    dividerLine: {
        flex: 1,
        height: StyleSheet.hairlineWidth,
    },
    dividerText: {
        marginHorizontal: spacing.md,
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
    },
    googleButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        height: 52,
        borderRadius: 16,
        borderWidth: 1.5,
        gap: spacing.md,
    },
    googleButtonTiny: {
        height: 46,
    },
    googleText: {
        fontSize: 15,
        fontFamily: 'Outfit-Medium',
    },
    registerLink: {
        alignItems: 'center',
        marginTop: spacing['2xl'],
    },
    registerLinkTiny: {
        marginTop: spacing.xl,
    },
    registerText: {
        fontSize: 14,
        fontFamily: 'Outfit-Regular',
    },
    mobileRoot: {
        flex: 1,
        backgroundColor: '#0A4F4B',
    },
    hero: {
        alignItems: 'center',
    },
    avatar: {
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#FFFFFF',
    },
    wordmark: {
        marginTop: 16,
        marginBottom: 20,
        color: '#FFFFFF',
        fontFamily: 'Outfit-ExtraBold',
        fontWeight: '700',
        letterSpacing: -0.5,
    },
    sheet: {
        flex: 1,
        backgroundColor: '#FFFFFF',
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        overflow: 'hidden',
    },
    sheetContent: {
        flexGrow: 1,
        paddingTop: 24,
    },
    loginForm: {
        width: '100%',
        maxWidth: 460,
        alignSelf: 'center',
    },
    loginTitle: {
        marginBottom: 20,
        color: '#1A1A1A',
        fontFamily: 'Outfit-Bold',
        fontWeight: '700',
        fontSize: 34,
        lineHeight: 38,
        letterSpacing: -0.5,
    },
    field: {
        marginBottom: 14,
    },
    pill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 18,
        backgroundColor: '#E9F7F4',
        borderWidth: 1.3,
        borderColor: '#0C6B64',
    },
    pillFocused: {
        backgroundColor: '#E1F4F0',
        borderColor: '#085E58',
        shadowColor: '#0C6B64',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.14,
        shadowRadius: 7,
        elevation: 2,
    },
    pillError: {
        borderColor: '#C0453B',
    },
    pillInput: {
        flex: 1,
        minWidth: 0,
        height: '100%',
        paddingVertical: 0,
        paddingHorizontal: 0,
        color: '#123B37',
        fontFamily: 'Outfit-Regular',
        fontSize: 15,
        textAlignVertical: 'center',
    },
    webInput: ({ outlineStyle: 'none' } as any),
    fieldIcon: {
        marginRight: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    clearButton: {
        paddingLeft: 10,
        paddingVertical: 6,
    },
    eyeButton: {
        paddingLeft: 10,
        paddingVertical: 6,
    },
    fieldError: {
        marginTop: 6,
        marginLeft: 18,
        color: '#B3261E',
        fontFamily: 'Outfit-Medium',
        fontSize: 12.5,
        lineHeight: 16,
    },
    optionsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 14,
    },
    keepMeRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    checkbox: {
        width: 18,
        height: 18,
        marginRight: 10,
        borderRadius: 4,
        borderWidth: 1.4,
        borderColor: '#5E6E6B',
        alignItems: 'center',
        justifyContent: 'center',
    },
    checkboxOn: {
        backgroundColor: '#0B7A71',
        borderColor: '#0B7A71',
    },
    optionText: {
        color: '#2D2D2D',
        fontFamily: 'Outfit-Regular',
        fontSize: 13.5,
    },
    forgotText: {
        color: '#0B6E68',
        fontFamily: 'Outfit-Bold',
        fontSize: 13.5,
    },
    loginButton: {
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#0B6E68',
        shadowColor: '#0A5B55',
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.25,
        shadowRadius: 9,
        elevation: 4,
    },
    loginButtonPressed: {
        backgroundColor: '#0A5F59',
        transform: [{ scale: 0.975 }],
        shadowOpacity: 0.14,
        shadowRadius: 4,
        elevation: 1,
    },
    loginButtonError: {
        backgroundColor: '#B3261E',
        shadowColor: '#8E1B15',
    },
    loginButtonSuccess: {
        backgroundColor: '#0B7A71',
    },
    loginButtonContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    buttonDisabled: {
        opacity: 0.65,
    },
    loginButtonText: {
        color: '#FFFFFF',
        fontFamily: 'Outfit-SemiBold',
        fontSize: 16.5,
        letterSpacing: 0.1,
    },
    loginErrorRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 7,
        marginTop: 10,
        paddingHorizontal: 4,
    },
    loginErrorText: {
        flex: 1,
        color: '#B3261E',
        fontFamily: 'Outfit-Medium',
        fontSize: 12.5,
        lineHeight: 17,
    },
    orRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: 15,
    },
    orLine: {
        flex: 1,
        height: 1,
        backgroundColor: '#D6DEDC',
    },
    orText: {
        marginHorizontal: 16,
        color: '#7B8583',
        fontFamily: 'Outfit-Regular',
        fontSize: 13,
    },
    mobileGoogleButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        backgroundColor: '#FFFFFF',
        borderWidth: 1.2,
        borderColor: '#D6DEDC',
        borderRadius: 999,
    },
    mobileGoogleButtonText: {
        color: '#2D2D2D',
        fontFamily: 'Outfit-Medium',
        fontSize: 15,
    },
    mobileFooterLink: {
        alignSelf: 'center',
        marginTop: 20,
        paddingVertical: 2,
    },
    footerText: {
        color: '#2D2D2D',
        fontFamily: 'Outfit-Regular',
        fontSize: 13.5,
        lineHeight: 19,
        textAlign: 'center',
    },
    footerAction: {
        color: '#0B6E68',
        fontFamily: 'Outfit-Bold',
    },
});