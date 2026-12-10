import React, { useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '../../theme/ThemeContext';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { useOnboardingStore } from '../../stores/onboardingStore';
import { authService } from '../../services/authService';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { spacing, borderRadius } from '../../theme/tokens';
import { User, Mail, Lock, ArrowLeft } from 'lucide-react-native';
import { TouchableOpacity } from 'react-native';
import api from '../../services/api';
import { AuthBackground } from '../../components/ui/AuthBackground';
import { WebAuthLayout, useIsWebWide } from '../../components/ui/WebAuthLayout';
import { neuSilkyRaised } from '../../theme/neuTheme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const RegisterScreen: React.FC<{ navigation: any; route?: any }> = ({ navigation, route }) => {
    const { colors, isDark } = useTheme();
    const isWebWide = useIsWebWide();
    const insets = useSafeAreaInsets();
    const { setAuth, setUser } = useAuthStore();
    const { showAlert } = useUIStore();

    const inviteClassId = route?.params?.inviteClassId;

    const [form, setForm] = useState({
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
    });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const updateField = (key: string, value: string) => {
        setForm(prev => ({ ...prev, [key]: value }));
        if (errors[key]) setErrors(prev => ({ ...prev, [key]: '' }));
    };

    const validate = () => {
        const errs: Record<string, string> = {};
        if (!form.name.trim()) errs.name = 'Full name is required';
        if (!form.email.trim()) errs.email = 'Email is required';
        else if (!/\S+@\S+\.\S+/.test(form.email)) errs.email = 'Invalid email';
        if (!form.password) errs.password = 'Password is required';
        else if (form.password.length < 8) errs.password = 'Password must be at least 8 characters';
        if (form.password !== form.confirmPassword) errs.confirmPassword = 'Passwords do not match';

        setErrors(errs);
        return Object.keys(errs).length === 0;
    };

    const handleRegister = async () => {
        if (!validate()) return;
        setLoading(true);

        try {
            const response = await authService.register({
                fullName: form.name.trim(),
                email: form.email.trim(),
                password: form.password,
                role: 'student',
            });

            if (response.user?.status === 'pending') {
                setAuth(response.user, response.accessToken, response.refreshToken);
                return;
            }

            if (inviteClassId) {
                try {
                    await api.post(`/student/enroll/${encodeURIComponent(inviteClassId)}`, {}, {
                        headers: { Authorization: `Bearer ${response.accessToken}` }
                    });
                } catch (e) {
                    console.log('Failed to auto-join class after registration', e);
                }
            }

            // Store the session first so the profile refresh below is
            // authorised (avoids a spurious 401 → logout + alert).
            setAuth(response.user, response.accessToken, response.refreshToken);
            try {
                const { user: fresh } = await authService.getMe();
                setUser(fresh);
            } catch { /* keep response.user */ }
            useOnboardingStore.getState().start();
        } catch (error: any) {
            const data = error.response?.data;
            const raw = data?.error?.message || data?.message || 'Registration failed';
            const msg = Array.isArray(raw) ? raw[0] : raw;
            showAlert(msg, 'error');
        } finally {
            setLoading(false);
        }
    };

    // Wide web layout — split screen. Mobile return below is untouched.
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
                        <TouchableOpacity
                            style={styles.backButton}
                            onPress={() => navigation.navigate('Login')}
                            accessibilityRole="button"
                            accessibilityLabel="Back to sign in"
                        >
                            <ArrowLeft size={22} color="#000000" />
                        </TouchableOpacity>

                        <Text style={[styles.title, styles.webTitle, { color: '#0D1B2A' }]}>Create a student account</Text>
                        <Text style={[styles.subtitle, styles.webSubtitle, { color: '#64748B' }]}>Join Selaura and start learning today</Text>

                        <Input
                            placeholder="Full Name"
                            value={form.name}
                            onChangeText={(v) => updateField('name', v)}
                            error={errors.name}
                            icon={<User size={18} color={colors.textMuted} />}
                        />
                        <Input
                            placeholder="Email Address"
                            value={form.email}
                            onChangeText={(v) => updateField('email', v)}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            error={errors.email}
                            icon={<Mail size={18} color={colors.textMuted} />}
                        />
                        <Input
                            placeholder="Password (min. 8 characters)"
                            value={form.password}
                            onChangeText={(v) => updateField('password', v)}
                            secureTextEntry
                            error={errors.password}
                            icon={<Lock size={18} color={colors.textMuted} />}
                        />
                        <Input
                            placeholder="Confirm Password"
                            value={form.confirmPassword}
                            onChangeText={(v) => updateField('confirmPassword', v)}
                            error={errors.confirmPassword}
                            secureTextEntry
                            icon={<Lock size={18} color={colors.textMuted} />}
                        />

                        <Button
                            title="Create Account"
                            onPress={handleRegister}
                            loading={loading}
                            fullWidth
                            style={{ marginTop: spacing.sm }}
                        />

                        <TouchableOpacity
                            style={{ marginTop: spacing.xl, alignItems: 'center' }}
                            onPress={() => navigation.navigate('Login')}
                        >
                            <Text style={{ fontSize: 14, color: '#64748B', fontFamily: 'Outfit-Regular' }}>
                                Already have an account?{' '}
                                <Text style={{ color: colors.brand, fontFamily: 'Outfit-Bold' }}>Sign in here</Text>
                            </Text>
                        </TouchableOpacity>
                    </WebAuthLayout>
                </ScrollView>
            </AuthBackground>
        );
    }

    return (
        <AuthBackground>
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={{ flex: 1 }}
            >
                <ScrollView
                    contentContainerStyle={[styles.scrollContent, {
                        paddingTop: insets.top + spacing.xl,
                        paddingBottom: insets.bottom + spacing.xl,
                        paddingLeft: spacing.xl + insets.left,
                        paddingRight: spacing.xl + insets.right,
                    }]}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={styles.formContainer}>
                        <TouchableOpacity
                            style={styles.backButton}
                            onPress={() => navigation.navigate('Login')}
                            accessibilityRole="button"
                            accessibilityLabel="Back to sign in"
                        >
                            <ArrowLeft size={22} color="#000000" />
                        </TouchableOpacity>

                        <View style={{ alignItems: 'center', marginBottom: spacing.lg }}>
                            <Text style={[styles.title, { color: colors.textPrimary }]}>Create a student account</Text>
                            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Join classes and start learning</Text>
                        </View>

                        <View style={[styles.card, neuSilkyRaised(isDark, 20)]}>

                            <Input
                                placeholder="Full Name"
                                value={form.name}
                                onChangeText={(v) => updateField('name', v)}
                                error={errors.name}
                                icon={<User size={18} color={colors.textMuted} />}
                            />
                            <Input
                                placeholder="Email Address"
                                value={form.email}
                                onChangeText={(v) => updateField('email', v)}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                error={errors.email}
                                icon={<Mail size={18} color={colors.textMuted} />}
                            />
                            <Input
                                placeholder="Password (min. 8 characters)"
                                value={form.password}
                                onChangeText={(v) => updateField('password', v)}
                                secureTextEntry
                                error={errors.password}
                                icon={<Lock size={18} color={colors.textMuted} />}
                            />
                            <Input
                                placeholder="Confirm Password"
                                value={form.confirmPassword}
                                onChangeText={(v) => updateField('confirmPassword', v)}
                                error={errors.confirmPassword}
                                secureTextEntry
                                icon={<Lock size={18} color={colors.textMuted} />}
                            />

                            <Button
                                title="Create Account"
                                onPress={handleRegister}
                                loading={loading}
                                fullWidth
                                style={{ marginTop: spacing.sm }}
                            />
                        </View>

                        {/* Login Link */}
                        <TouchableOpacity
                            style={{ marginTop: spacing.xl, alignItems: 'center' }}
                            onPress={() => navigation.navigate('Login')}
                        >
                            <Text style={{ fontSize: 14, color: colors.textSecondary, fontFamily: 'Outfit-Regular' }}>
                                Already have an account?{' '}
                                <Text style={{ color: colors.brand, fontFamily: 'Outfit-Bold' }}>Sign in here</Text>
                            </Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </AuthBackground>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
    scrollContent: {
        flexGrow: 1,
    },
    webScroll: {
        flexGrow: 1,
        justifyContent: 'center',
        paddingVertical: 24,
    },
    webTitle: {
        textAlign: 'left',
    },
    webSubtitle: {
        textAlign: 'left',
    },
    formContainer: {
        width: '100%',
        maxWidth: 480,
        alignSelf: 'center',
    },
    backButton: {
        backgroundColor: '#ffffff',
        marginBottom: spacing.xl,
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.12,
        shadowRadius: 6,
        elevation: 3,
    },
    title: {
        fontSize: 26,
        fontWeight: '800',
        letterSpacing: -0.5,
        fontFamily: 'Outfit-Bold',
    },
    brandName: {
        fontSize: 28,
        letterSpacing: -0.5,
        fontFamily: 'Outfit-Bold',
    },
    subtitle: {
        fontSize: 15,
        marginTop: spacing.xs,
        marginBottom: spacing.xl,
        fontFamily: 'Outfit-Regular',
    },
    card: {
        borderRadius: borderRadius.xl,
        padding: spacing.xl,
        borderWidth: 1,
    },
});
