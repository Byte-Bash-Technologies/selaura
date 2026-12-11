import React, { useEffect, useRef, useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Pressable,
    ActivityIndicator, TextInput, TextInputProps, Linking, AccessibilityInfo,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Mail, Lock, Eye, EyeOff, X, Check, AlertCircle } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { SelauraLogo } from '../../components/ui/SelauraLogo';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { useOnboardingStore } from '../../stores/onboardingStore';
import { authService } from '../../services/authService';
import { signInWithGoogleNative } from '../../services/googleNativeAuth';
import { getWebAuthReturnUrl, startWebAuthNavigation, takePendingGoogleError } from '../../services/webAuthCallback';
import { WebAuthLayout, useIsWebWide } from '../../components/ui/WebAuthLayout';
import { AuthBackground } from '../../components/ui/AuthBackground';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { API_BASE_URL } from '../../config/api';

WebBrowser.maybeCompleteAuthSession();

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

const REMEMBERED_EMAIL_KEY = 'selaura:login-email';
// webAuthCallback must read this key and reject any web callback whose
// `state` doesn't match (login-CSRF protection), then delete it.
export const OAUTH_STATE_KEY = 'selaura:oauth-state';
// Requires the backend to echo `state` back on the redirect. If it doesn't yet,
// set to false temporarily — but ship the backend change, don't leave it off.
const REQUIRE_OAUTH_STATE = true;
const SUPPORT_EMAIL = 'support@selaura.app';

/* ------------------------------------------------------------------ */
/* Theme — built from the existing Selaura teal palette                */
/* ------------------------------------------------------------------ */

const makePalette = (dark: boolean) => ({
    hero: dark ? (['#0D3B38', '#06211F'] as const) : (['#0F8F85', '#0A4F4B'] as const),
    primary: dark ? (['#26B8A8', '#0D9488'] as const) : (['#2BB3A6', '#17877B'] as const),
    root: dark ? '#06211F' : '#0A4F4B',
    sheet: dark ? '#0E1A19' : '#FFFFFF',
    title: dark ? '#EAF6F4' : '#0D1B2A',
    body: dark ? '#B7CCC9' : '#2D2D2D',
    muted: dark ? '#7E9592' : '#64748B',
    field: dark ? '#132826' : '#F2FAF8',
    fieldFocus: dark ? '#173230' : '#E9F7F4',
    border: dark ? '#24403D' : '#D6E7E3',
    borderFocus: dark ? '#26B8A8' : '#0B6E68',
    icon: dark ? '#5FC7BA' : '#0C6B64',
    input: dark ? '#EAF6F4' : '#123B37',
    placeholder: dark ? '#6B8481' : '#7B8583',
    link: dark ? '#4FD1C1' : '#0B6E68',
    error: dark ? '#FF8A80' : '#B3261E',
    errorBg: dark ? 'rgba(255,138,128,0.10)' : '#FDECEA',
    success: '#0B7A71',
    googleBg: dark ? '#132826' : '#FFFFFF',
    divider: dark ? '#24403D' : '#E2E8F0',
});
type Palette = ReturnType<typeof makePalette>;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const randomState = () => {
    const bytes = new Uint8Array(16);
    const c = (globalThis as any).crypto;
    if (c?.getRandomValues) c.getRandomValues(bytes);
    // Fallback is weaker; add react-native-get-random-values or expo-crypto if Hermes lacks crypto.
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};

const parseRetryAfter = (header?: string): number | null => {
    if (!header) return null;
    const secs = Number(header);
    if (Number.isFinite(secs)) return Math.max(1, Math.round(secs));
    const date = Date.parse(header);
    if (Number.isNaN(date)) return null;
    return Math.max(1, Math.round((date - Date.now()) / 1000));
};

/** Map by status only. Backend text is never shown, so nothing leaks. */
const loginErrorMessage = (error: any): { message: string; badCredentials: boolean } => {
    const status: number | undefined = error?.response?.status;
    if (!status && error?.request) {
        return { message: 'Could not reach Selaura Student. Check your connection and try again.', badCredentials: false };
    }
    if (status === 429) {
        const wait = parseRetryAfter(error.response?.headers?.['retry-after']);
        return {
            message: wait ? `Too many attempts. Try again in ${wait} seconds.` : 'Too many attempts. Try again in a few minutes.',
            badCredentials: false,
        };
    }
    if (status === 400 || status === 401 || status === 403 || status === 404) {
        return { message: 'Incorrect email or password.', badCredentials: true };
    }
    if (status && status >= 500) {
        return { message: 'Selaura Student is having trouble right now. Try again shortly.', badCredentials: false };
    }
    return { message: 'Sign-in failed. Try again.', badCredentials: false };
};

const apiMessage = (err: any, fallback: string) => {
    const raw = err?.response?.data?.error?.message || err?.response?.data?.message;
    const msg = Array.isArray(raw) ? raw[0] : raw;
    return typeof msg === 'string' && msg ? msg : fallback;
};

const GoogleG: React.FC<{ size?: number }> = ({ size = 18 }) => (
    <Svg width={size} height={size} viewBox="0 0 48 48">
        <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
);

/* ------------------------------------------------------------------ */
/* Google sign-in hook                                                 */
/* ------------------------------------------------------------------ */

type BrowserOutcome =
    | { type: 'dismissed' }
    | { type: 'needRole' }
    | { type: 'error'; message: string }
    | { type: 'success'; token: string; refreshToken?: string };

function useGoogleSignIn(keepMe: boolean) {
    const { setAuth } = useAuthStore();
    const { showAlert } = useUIStore();
    const [busy, setBusy] = useState(false);
    const [mode, setMode] = useState<'none' | 'native' | 'browser'>('none');
    // Held in memory only: if the user cancels, no account is ever created.
    const [pendingToken, setPendingToken] = useState<string | null>(null);
    const [pendingResume, setPendingResume] = useState<{ token: string; refresh?: string } | null>(null);
    const [roleSubmitting, setRoleSubmitting] = useState(false);
    const [roleError, setRoleError] = useState<string | null>(null);
    const isNewAccount = useRef(false);

    const finish = async (token: string, refresh: string | undefined, user?: any) => {
        // Never trust a user object from a URL: always ask the API who this token is.
        const me = user ?? (await authService.getMe(token)).user;
        if (!me?.role) throw new Error('This account has no role assigned. Contact support.');
        setAuth(me, token, refresh, keepMe);
        if (isNewAccount.current) {
            isNewAccount.current = false;
            useOnboardingStore.getState().start();
        }
    };

    const openRoleDialog = (next: 'native' | 'browser', token: string | null, resume: typeof pendingResume) => {
        isNewAccount.current = true;
        setRoleError(null);
        setPendingToken(token);
        setPendingResume(resume);
        setMode(next);
    };

    const reset = () => {
        setPendingToken(null);
        setPendingResume(null);
        setMode('none');
        setRoleError(null);
        setRoleSubmitting(false);
    };

    // Web: brand-new account came back from the full-page redirect.
    useEffect(() => {
        const pending = takePendingGoogleError();
        if (!pending) return;
        openRoleDialog('browser', null,
            pending.resumeToken ? { token: pending.resumeToken, refresh: pending.resumeRefresh } : null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const runBrowser = async (createStudent = false): Promise<BrowserOutcome | null> => {
        const state = randomState();
        const redirect = getWebAuthReturnUrl();
        const params = new URLSearchParams({ redirect, state });
        if (createStudent) params.set('role_intent', 'student');
        const authUrl = `${API_BASE_URL}/auth/google?${params.toString()}`;

        await AsyncStorage.setItem(OAUTH_STATE_KEY, state).catch(() => {});
        if (startWebAuthNavigation(authUrl)) return null; // full page navigation on web

        const result = await WebBrowser.openAuthSessionAsync(authUrl, redirect);
        await AsyncStorage.removeItem(OAUTH_STATE_KEY).catch(() => {});
        if (result.type === 'dismiss' || result.type === 'cancel') return { type: 'dismissed' };
        if (result.type !== 'success') return null;

        // Prefer the fragment (never sent to servers or logs); query is legacy.
        const query = new URLSearchParams(result.url.split('?')[1]?.split('#')[0] ?? '');
        const hash = new URLSearchParams(result.url.split('#')[1] ?? '');
        const get = (k: string, alt?: string) => hash.get(k) ?? (alt ? hash.get(alt) : null) ?? query.get(k) ?? (alt ? query.get(alt) : null);

        const returnedState = get('state');
        if (REQUIRE_OAUTH_STATE ? returnedState !== state : returnedState && returnedState !== state) {
            return { type: 'error', message: 'Google sign-in could not be verified. Try again.' };
        }

        const googleError = get('google_error');
        if (googleError === 'ROLE_SELECTION_REQUIRED') return { type: 'needRole' };
        if (googleError) return { type: 'error', message: 'Google sign-in could not be completed.' };

        const token = get('token', 'access_token');
        if (!token) return { type: 'error', message: 'Google sign-in failed: incomplete response from server.' };
        return { type: 'success', token, refreshToken: get('refreshToken', 'refresh_token') ?? undefined };
    };

    const start = async () => {
        if (busy) return;
        setBusy(true);
        try {
            const native = await signInWithGoogleNative();
            if (native.type === 'cancelled') return;

            if (native.type === 'success') {
                try {
                    const probe = await authService.googleProbe(native.idToken);
                    if (probe.exists) {
                        // Existing accounts are never asked for a role.
                        if (!probe.session?.access_token) {
                            showAlert('Could not sign in to this Google account. Try again.', 'error');
                            return;
                        }
                        await finish(probe.session.access_token, probe.session.refresh_token ?? undefined,
                            (await authService.getMe(probe.session.access_token)).user);
                        return;
                    }
                    openRoleDialog('native', native.idToken, null);
                } catch (err: any) {
                    showAlert(err?.message && !err?.response ? err.message : apiMessage(err, 'Server did not recognise this Google account.'), 'error');
                }
                return;
            }

            if (native.type === 'error') console.warn('Native Google sign-in failed, using browser:', native.message);
            const outcome = await runBrowser();
            if (!outcome || outcome.type === 'dismissed') return;
            if (outcome.type === 'needRole') return openRoleDialog('browser', null, null);
            if (outcome.type === 'error') return showAlert(outcome.message, 'error');
            await finish(outcome.token, outcome.refreshToken);
        } catch (err: any) {
            showAlert(err?.message && !err?.response ? err.message : 'Google sign-in failed.', 'error');
        } finally {
            setBusy(false);
        }
    };

    const confirmRole = async () => {
        if (roleSubmitting) return;
        setRoleSubmitting(true);
        setRoleError(null);
        try {
            if (mode === 'native' && pendingToken) {
                const res = await authService.googleNative(pendingToken, 'student');
                reset();
                await finish(res.session.access_token, res.session.refresh_token, res.user);
                return;
            }
            if (mode === 'browser') {
                if (pendingResume) {
                    try {
                        const res = await authService.googleResume(pendingResume.token, pendingResume.refresh, 'student');
                        reset();
                        await finish(res.session.access_token, res.session.refresh_token, res.user);
                        return;
                    } catch (err: any) {
                        // 401: session expired while the dialog was open → replay below.
                        if (err?.response?.status !== 401) throw err;
                    }
                }
                const outcome = await runBrowser(true);
                if (!outcome || outcome.type === 'dismissed') return setRoleSubmitting(false);
                if (outcome.type !== 'success') {
                    setRoleError(outcome.type === 'error' ? outcome.message : 'Could not start Google sign-in. Try again.');
                    return setRoleSubmitting(false);
                }
                reset();
                await finish(outcome.token, outcome.refreshToken);
            }
        } catch (err: any) {
            setRoleError(apiMessage(err, err?.message || 'Could not complete sign-in.'));
            setRoleSubmitting(false);
        }
    };

    const cancelRole = () => { if (!roleSubmitting) reset(); };

    return { busy, mode, roleError, roleSubmitting, start, confirmRole, cancelRole };
}

/* ------------------------------------------------------------------ */
/* Field                                                               */
/* ------------------------------------------------------------------ */

type FieldProps = TextInputProps & {
    label: string;
    icon: React.ReactNode;
    error?: string;
    right?: React.ReactNode;
    p: Palette;
    inputRef?: React.RefObject<TextInput>;
};

const Field: React.FC<FieldProps> = ({ label, icon, error, right, p, inputRef, onFocus, onBlur, ...input }) => {
    const [focused, setFocused] = useState(false);
    return (
        <View style={styles.field}>
            <Text style={[styles.label, { color: p.body }]} nativeID={`${label}-label`}>{label}</Text>
            <Pressable
                onPress={() => inputRef?.current?.focus()}
                accessible={false}
                style={[
                    styles.inputWrap,
                    { backgroundColor: focused ? p.fieldFocus : p.field, borderColor: error ? p.error : focused ? p.borderFocus : p.border },
                    focused && { borderWidth: 1.6 },
                ]}
            >
                <View style={styles.inputIcon}>{icon}</View>
                <TextInput
                    ref={inputRef}
                    {...input}
                    onFocus={(e) => { setFocused(true); onFocus?.(e); }}
                    onBlur={(e) => { setFocused(false); onBlur?.(e); }}
                    placeholderTextColor={p.placeholder}
                    selectionColor={p.borderFocus}
                    accessibilityLabel={label}
                    accessibilityLabelledBy={`${label}-label`}
                    style={[styles.input, { color: p.input }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as any)]}
                />
                {right}
            </Pressable>
            {!!error && (
                <Text style={[styles.fieldError, { color: p.error }]} accessibilityLiveRegion="polite">{error}</Text>
            )}
        </View>
    );
};

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */

type Props = { navigation: any; route?: { params?: { inviteClassId?: string } } };

export const LoginScreen: React.FC<Props> = ({ navigation, route }) => {
    const { isDark } = useTheme();
    const p = makePalette(isDark);
    const insets = useSafeAreaInsets();
    const isWebWide = useIsWebWide();
    const { setAuth, setKeepSignedIn } = useAuthStore();
    const storeKeepSignedIn = useAuthStore((s) => s.keepSignedIn);
    const { showAlert } = useUIStore();
    const inviteClassId = route?.params?.inviteClassId;

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [keepMe, setKeepMe] = useState(storeKeepSignedIn);
    const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
    const [status, setStatus] = useState<'idle' | 'loading' | 'error' | 'success'>('idle');
    const [formError, setFormError] = useState<string | null>(null);
    const [reduceMotion, setReduceMotion] = useState(false);
    const passwordRef = useRef<TextInput>(null);
    const emailRef = useRef<TextInput>(null);

    const google = useGoogleSignIn(keepMe);
    const anyBusy = status === 'loading' || status === 'success' || google.busy;

    // Entrance: one fade, skipped when Reduce Motion is on.
    const entrance = useSharedValue(0);
    useEffect(() => {
        AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
        const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
        return () => sub.remove();
    }, []);
    useEffect(() => {
        entrance.value = reduceMotion ? 1 : withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) });
    }, [entrance, reduceMotion]);
    const animStyle = useAnimatedStyle(() => ({
        opacity: entrance.value,
        transform: [{ translateY: (1 - entrance.value) * 14 }],
    }));

    useEffect(() => { setKeepMe(storeKeepSignedIn); }, [storeKeepSignedIn]);
    useEffect(() => {
        AsyncStorage.getItem(REMEMBERED_EMAIL_KEY).then((saved) => { if (saved) setEmail(saved); }).catch(() => {});
    }, []);

    const resetFeedback = () => {
        if (status === 'error') setStatus('idle');
        setFormError(null);
    };

    const validate = () => {
        const next: typeof errors = {};
        const trimmed = email.trim();
        if (!trimmed) next.email = 'Enter your email address.';
        else if (!/^\S+@\S+\.\S+$/.test(trimmed)) next.email = 'Enter a valid email address, like name@school.edu.';
        // Login only checks presence; length rules belong to sign-up.
        if (!password) next.password = 'Enter your password.';
        setErrors(next);
        return Object.keys(next).length === 0;
    };

    const handleLogin = async () => {
        if (anyBusy) return;
        setFormError(null);
        if (!validate()) return;
        setStatus('loading');
        const address = email.trim();
        try {
            const { user, session } = await authService.login(address, password);
            // Preferences are saved only once sign-in actually succeeds.
            setKeepSignedIn(keepMe);
            if (keepMe) AsyncStorage.setItem(REMEMBERED_EMAIL_KEY, address).catch(() => {});
            else AsyncStorage.removeItem(REMEMBERED_EMAIL_KEY).catch(() => {});
            setStatus('success');
            if (!reduceMotion) await new Promise((r) => setTimeout(r, 400));
            setPassword('');
            setAuth(user, session.access_token, session.refresh_token, keepMe);
        } catch (error) {
            const { message, badCredentials } = loginErrorMessage(error);
            setFormError(message);
            setStatus('error');
            // Keep the password on network/server errors; clear it only when it was wrong.
            if (badCredentials) {
                setPassword('');
                passwordRef.current?.focus();
            }
        }
    };

    const handleForgotPassword = () => {
        // TODO: replace with a token-based reset flow (POST /auth/forgot-password).
        const address = email.trim();
        const subject = 'Password reset request';
        const body = address
            ? `Hi Selaura team,\n\nPlease help me reset the password for ${address}.`
            : 'Hi Selaura team,\n\nPlease help me reset my password.';
        Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`)
            .catch(() => showAlert(`No email app found. Email ${SUPPORT_EMAIL} for help.`, 'error'));
    };

    const goRegister = () => navigation.navigate('Register', { inviteClassId });

    /* ---------- form (shared by web and mobile) ---------- */

    const buttonLabel =
        status === 'loading' ? 'Signing in…' : status === 'success' ? 'Signed in' : status === 'error' ? 'Try again' : 'Sign in';

    const form = (
        <Animated.View style={[styles.form, animStyle]}>
            <Text style={[styles.title, { color: p.title }]} accessibilityRole="header">Welcome back</Text>
            <Text style={[styles.subtitle, { color: p.muted }]}>Sign in to continue to your classes.</Text>

            <Field
                p={p}
                label="Email"
                inputRef={emailRef}
                value={email}
                onChangeText={(v) => {
                    setEmail(v);
                    if (errors.email) setErrors((e) => ({ ...e, email: undefined }));
                    resetFeedback();
                }}
                placeholder="name@school.edu"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="username"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                editable={!anyBusy}
                error={errors.email}
                icon={<Mail size={18} color={p.icon} strokeWidth={2.2} />}
                right={email.length > 0 ? (
                    <Pressable
                        onPress={() => {
                            setEmail('');
                            setErrors((e) => ({ ...e, email: undefined }));
                            resetFeedback();
                            emailRef.current?.focus();
                        }}
                        hitSlop={10}
                        style={styles.trailing}
                        accessibilityRole="button"
                        accessibilityLabel="Clear email"
                    >
                        <X size={16} color={p.icon} strokeWidth={2.4} />
                    </Pressable>
                ) : null}
            />

            <Field
                p={p}
                label="Password"
                inputRef={passwordRef}
                value={password}
                onChangeText={(v) => {
                    setPassword(v);
                    if (errors.password) setErrors((e) => ({ ...e, password: undefined }));
                    resetFeedback();
                }}
                placeholder="Your password"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={handleLogin}
                editable={!anyBusy}
                error={errors.password}
                icon={<Lock size={18} color={p.icon} strokeWidth={2.2} />}
                right={
                    <Pressable
                        onPress={() => setShowPassword((v) => !v)}
                        hitSlop={10}
                        style={styles.trailing}
                        accessibilityRole="button"
                        accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                    >
                        {showPassword ? <EyeOff size={18} color={p.icon} /> : <Eye size={18} color={p.icon} />}
                    </Pressable>
                }
            />

            <View style={styles.optionsRow}>
                <Pressable
                    onPress={() => setKeepMe((v) => !v)}
                    hitSlop={8}
                    style={styles.keepMe}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: keepMe }}
                    accessibilityLabel="Keep me signed in"
                >
                    <View style={[styles.checkbox, { borderColor: keepMe ? p.success : p.muted }, keepMe && { backgroundColor: p.success }]}>
                        {keepMe && <Check size={12} color="#FFFFFF" strokeWidth={3.5} />}
                    </View>
                    <Text style={[styles.optionText, { color: p.body }]}>Keep me signed in</Text>
                </Pressable>
                <Pressable onPress={handleForgotPassword} hitSlop={8} accessibilityRole="link" accessibilityLabel="Forgot password">
                    <Text style={[styles.link, { color: p.link }]}>Forgot password?</Text>
                </Pressable>
            </View>

            <Pressable
                onPress={handleLogin}
                disabled={anyBusy}
                accessibilityRole="button"
                accessibilityLabel={buttonLabel}
                accessibilityState={{ busy: status === 'loading', disabled: anyBusy }}
                style={({ pressed }) => [
                    styles.primary,
                    pressed && !anyBusy && !reduceMotion && styles.primaryPressed,
                    google.busy && styles.dimmed,
                ]}
            >
                <LinearGradient
                    colors={status === 'error' ? ['#C0453B', '#B3261E'] : status === 'success' ? [p.success, p.success] : p.primary}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.primaryFill}
                >
                    {status === 'loading' && <ActivityIndicator color="#FFFFFF" size="small" />}
                    {status === 'success' && <Check size={18} color="#FFFFFF" strokeWidth={3} />}
                    {status === 'error' && <AlertCircle size={18} color="#FFFFFF" strokeWidth={2.4} />}
                    <Text style={styles.primaryText}>{buttonLabel}</Text>
                </LinearGradient>
            </Pressable>

            {formError && (
                <View style={[styles.formError, { backgroundColor: p.errorBg }]} accessibilityRole="alert" accessibilityLiveRegion="assertive">
                    <AlertCircle size={16} color={p.error} />
                    <Text style={[styles.formErrorText, { color: p.error }]}>{formError}</Text>
                </View>
            )}

            <View style={styles.dividerRow}>
                <View style={[styles.dividerLine, { backgroundColor: p.divider }]} />
                <Text style={[styles.dividerText, { color: p.muted }]}>or</Text>
                <View style={[styles.dividerLine, { backgroundColor: p.divider }]} />
            </View>

            <Pressable
                onPress={google.start}
                disabled={anyBusy}
                accessibilityRole="button"
                accessibilityLabel="Continue with Google"
                accessibilityState={{ busy: google.busy, disabled: anyBusy }}
                style={({ pressed }) => [
                    styles.google,
                    { backgroundColor: p.googleBg, borderColor: p.border },
                    pressed && !anyBusy && { borderColor: p.borderFocus },
                    status === 'loading' && styles.dimmed,
                ]}
            >
                {google.busy ? <ActivityIndicator size="small" color={p.icon} /> : <GoogleG size={19} />}
                <Text style={[styles.googleText, { color: p.title }]}>
                    {google.busy ? 'Connecting to Google…' : 'Continue with Google'}
                </Text>
            </Pressable>

            <Pressable onPress={goRegister} style={styles.footer} accessibilityRole="link" accessibilityLabel="Create an account">
                <Text style={[styles.footerText, { color: p.muted }]}>
                    New to Selaura? <Text style={[styles.link, { color: p.link }]}>Create an account</Text>
                </Text>
            </Pressable>
        </Animated.View>
    );

    const roleDialog = (
        <ConfirmModal
            visible={google.mode !== 'none'}
            title="Create a student account"
            description={google.roleError || 'Use this Google account to join Selaura Student.'}
            confirmLabel="Create account"
            cancelLabel="Cancel"
            tone="info"
            destructive={false}
            loading={google.roleSubmitting}
            onConfirm={google.confirmRole}
            onCancel={google.cancelRole}
        />
    );

    /* ---------- web (wide) ---------- */

    if (isWebWide) {
        return (
            <AuthBackground>
                <StatusBar style={isDark ? 'light' : 'dark'} />
                <ScrollView contentContainerStyle={styles.webScroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                    <WebAuthLayout>
                        <View style={[styles.webCard, { backgroundColor: p.sheet }]}>{form}</View>
                    </WebAuthLayout>
                </ScrollView>
                {roleDialog}
            </AuthBackground>
        );
    }

    /* ---------- mobile ---------- */

    return (
        <View style={[styles.flex, { backgroundColor: p.root }]}>
            <StatusBar style="light" />
            <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
                <LinearGradient colors={p.hero} style={[styles.hero, { paddingTop: insets.top + 18 }]}>
                    <View style={styles.logo}>
                        <SelauraLogo size={68} />
                    </View>
                    <Text style={styles.wordmark}>Selaura Student</Text>
                </LinearGradient>

                <View style={[styles.sheet, { backgroundColor: p.sheet }]}>
                    <ScrollView
                        contentContainerStyle={[
                            styles.sheetContent,
                            {
                                paddingBottom: Math.max(insets.bottom, 20),
                                paddingLeft: 24 + insets.left,
                                paddingRight: 24 + insets.right,
                            },
                        ]}
                        keyboardShouldPersistTaps="handled"
                        keyboardDismissMode="on-drag"
                        showsVerticalScrollIndicator={false}
                    >
                        {form}
                    </ScrollView>
                </View>
                {roleDialog}
            </KeyboardAvoidingView>
        </View>
    );
};

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

const styles = StyleSheet.create({
    flex: { flex: 1 },
    webScroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: 24 },
    webCard: { borderRadius: 24, padding: 32 },

    hero: { alignItems: 'center', paddingBottom: 34 },
    logo: {
        width: 84, height: 84, borderRadius: 42, backgroundColor: '#FFFFFF',
        alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
        borderWidth: 3, borderColor: 'rgba(255,255,255,0.35)',
    },
    wordmark: {
        marginTop: 14, color: '#FFFFFF', fontFamily: 'Outfit-ExtraBold',
        fontSize: 28, lineHeight: 33, letterSpacing: -0.6,
    },
    sheet: { flex: 1, marginTop: -18, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
    sheetContent: { flexGrow: 1, paddingTop: 28 },

    form: { width: '100%', maxWidth: 420, alignSelf: 'center' },
    title: { fontFamily: 'Outfit-Bold', fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
    subtitle: { fontFamily: 'Outfit-Regular', fontSize: 15, lineHeight: 21, marginTop: 4, marginBottom: 24 },

    field: { marginBottom: 16 },
    label: { fontFamily: 'Outfit-Medium', fontSize: 13.5, marginBottom: 7, marginLeft: 2 },
    inputWrap: {
        flexDirection: 'row', alignItems: 'center', height: 52,
        borderRadius: 14, borderWidth: 1.2, paddingHorizontal: 14,
    },
    inputIcon: { marginRight: 10 },
    input: {
        flex: 1, minWidth: 0, height: '100%', paddingVertical: 0,
        fontFamily: 'Outfit-Regular', fontSize: 15.5,
    },
    trailing: { paddingLeft: 10, paddingVertical: 8 },
    fieldError: { fontFamily: 'Outfit-Medium', fontSize: 12.5, lineHeight: 17, marginTop: 6, marginLeft: 2 },

    optionsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, marginTop: 2 },
    keepMe: { flexDirection: 'row', alignItems: 'center', minHeight: 32 },
    checkbox: {
        width: 19, height: 19, borderRadius: 5, borderWidth: 1.5, marginRight: 9,
        alignItems: 'center', justifyContent: 'center',
    },
    optionText: { fontFamily: 'Outfit-Regular', fontSize: 14 },
    link: { fontFamily: 'Outfit-Bold', fontSize: 14 },

    primary: {
        height: 54, borderRadius: 16,
        shadowColor: '#0D9488', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.25, shadowRadius: 14, elevation: 5,
    },
    primaryPressed: { transform: [{ scale: 0.98 }], shadowOpacity: 0.12 },
    primaryFill: { flex: 1, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    primaryText: { color: '#FFFFFF', fontFamily: 'Outfit-SemiBold', fontSize: 16.5 },
    dimmed: { opacity: 0.55 },

    formError: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 12, padding: 12, borderRadius: 12 },
    formErrorText: { flex: 1, fontFamily: 'Outfit-Medium', fontSize: 13.5, lineHeight: 19 },

    dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 22 },
    dividerLine: { flex: 1, height: 1 },
    dividerText: { marginHorizontal: 14, fontFamily: 'Outfit-Regular', fontSize: 13 },

    google: {
        height: 52, borderRadius: 16, borderWidth: 1.3,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    },
    googleText: { fontFamily: 'Outfit-Medium', fontSize: 15.5 },

    footer: { alignSelf: 'center', marginTop: 24, paddingVertical: 6 },
    footerText: { fontFamily: 'Outfit-Regular', fontSize: 14, textAlign: 'center' },
});
