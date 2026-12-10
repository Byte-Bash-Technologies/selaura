import React, { useMemo, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    TouchableOpacity,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withTiming,
    Easing,
} from 'react-native-reanimated';
import {
    Check,
    X,
    ArrowLeft,
    Sparkle,
    GraduationCap,
    User as UserIcon,
    Phone,
    Cake,
    MapPin,
    Hash,
    IdentificationCard,
    GenderIntersex,
    Notepad,
} from 'phosphor-react-native';

import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing, borderRadius } from '../../theme/tokens';
import { useOnboardingStore } from '../../stores/onboardingStore';
import { useAuthStore } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { authService } from '../../services/authService';
import { FIELD_VALIDATORS, parseBirthday, normalizeSex } from '../../utils/profileValidation';
import { SelauraAvatar, STUDENT_AVATAR_COUNT, TEACHER_AVATAR_COUNT } from '../ui/SelauraAvatar';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';

type StepKey = 'welcome' | 'avatar' | 'academic' | 'personal' | 'done';

const STUDENT_STEPS: StepKey[] = ['welcome', 'avatar', 'academic', 'personal', 'done'];
const TEACHER_STEPS: StepKey[] = ['welcome', 'avatar', 'personal', 'done'];

const STEP_META: Record<StepKey, { title: string; subtitle: string }> = {
    welcome: { title: '', subtitle: '' },
    avatar: { title: 'Pick your avatar', subtitle: 'Choose a look that represents you.' },
    academic: { title: 'Academic details', subtitle: 'This helps your teachers identify you.' },
    personal: { title: 'A little about you', subtitle: 'Used to personalise your experience.' },
    done: { title: "You're all set", subtitle: 'Your profile is ready. Welcome aboard.' },
};

const FIELDS_FOR_STEP: Record<string, string[]> = {
    academic: ['semester', 'yearSection', 'registerNumber', 'rollNumber'],
    personal: ['phoneNumber', 'birthday', 'sex', 'address', 'bio'],
};

export const OnboardingModal: React.FC = () => {
    const { colors, isDark } = useTheme();
    const c = useNeuColors(isDark);
    const { visible, finish } = useOnboardingStore();
    const { user, setUser } = useAuthStore();
    const { showAlert } = useUIStore();

    const role = user?.role === 'teacher' ? 'teacher' : 'student';
    const steps = useMemo(() => (role === 'teacher' ? TEACHER_STEPS : STUDENT_STEPS), [role]);

    const [step, setStep] = useState(0);
    const [saving, setSaving] = useState(false);
    const [avatar, setAvatar] = useState<number>(user?.avatar || 1);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [showErrors, setShowErrors] = useState(false);
    // Intentionally start empty: the wizard should show placeholders only,
    // never pre-filled/placeholder-looking values.
    const [form, setForm] = useState({
        semester: '',
        yearSection: '',
        registerNumber: '',
        rollNumber: '',
        phoneNumber: '',
        birthday: '',
        sex: '',
        address: '',
        bio: '',
    });

    const [stepHeights, setStepHeights] = useState<Record<string, number>>({});
    const [footerHeights, setFooterHeights] = useState<Record<string, number>>({});
    const measureStep = (s: StepKey, h: number) =>
        setStepHeights((prev) => (prev[s] === h ? prev : { ...prev, [s]: h }));
    const measureFooter = (s: StepKey, h: number) =>
        setFooterHeights((prev) => (prev[s] === h ? prev : { ...prev, [s]: h }));

    const tx = useSharedValue(0);
    const op = useSharedValue(1);
    const contentStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: tx.value }],
        opacity: op.value,
    }));

    const setField = (key: keyof typeof form, value: string) => {
        setForm((prev) => ({ ...prev, [key]: value }));
        const msg = FIELD_VALIDATORS[key]?.(value) || '';
        setErrors((prev) => ({ ...prev, [key]: msg }));
        if (msg) setShowErrors(true);
    };

    // Show a red message only once the field is non-empty (live typing) or
    // after a blocked Continue attempt — never an empty first visit.
    const fieldError = (key: keyof typeof form) =>
        errors[key] && (showErrors || (form[key] || '').trim() !== '') ? errors[key] : undefined;

    const validateStep = (s: StepKey) => {
        const fields = FIELDS_FOR_STEP[s] || [];
        const errs: Record<string, string> = {};
        let valid = true;
        for (const key of fields) {
            const msg = FIELD_VALIDATORS[key]?.((form as any)[key] || '') || '';
            if (msg) valid = false;
            errs[key] = msg;
        }
        setErrors((prev) => ({ ...prev, ...errs }));
        return valid;
    };

    const goTo = (next: number) => {
        const forward = next > step;
        tx.value = forward ? 36 : -36;
        op.value = 0;
        setStep(next);
        tx.value = withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic) });
        op.value = withTiming(1, { duration: 260 });
        Haptics.selectionAsync().catch(() => { });
    };

    const handleContinue = () => {
        if (validateStep(current)) {
            goTo(step + 1);
        } else {
            setShowErrors(true);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => { });
        }
    };

    const current = steps[step];
    const firstName = (user?.full_name || 'there').split(' ')[0];
    const avatarType = role === 'student' ? 'student' : 'teacher';
    const avatarCount = role === 'student' ? STUDENT_AVATAR_COUNT : TEACHER_AVATAR_COUNT;

    // Keep the whole card one height, but give each slide the leftover space its
    // (smaller) footer doesn't use — so short-footer slides get more content room.
    const cardBodyHeight = useMemo(() => {
        const totals = steps
            .map((s) =>
                stepHeights[s] != null && footerHeights[s] != null
                    ? stepHeights[s] + footerHeights[s]
                    : null,
            )
            .filter((h): h is number => h != null);
        return totals.length === steps.length ? Math.max(...totals) : 0;
    }, [steps, stepHeights, footerHeights]);

    const stepAreaHeight =
        cardBodyHeight > 0 && footerHeights[current] != null
            ? cardBodyHeight - footerHeights[current]
            : 0;

    const persist = async () => {
        const payload: Record<string, any> = {};
        if (avatar && avatar !== user?.avatar) payload.avatar_no = avatar;

        const put = (key: string, raw: string) => {
            const v = (raw || '').trim();
            if (v) payload[key] = v;
        };
        put('register_number', form.registerNumber);
        put('roll_number', form.rollNumber);
        put('year_section', form.yearSection);
        put('birthday', parseBirthday(form.birthday) || '');
        put('phone_number', form.phoneNumber);
        put('sex', normalizeSex(form.sex));
        put('address', form.address);
        put('bio', form.bio);

        const semester = parseInt(form.semester, 10);
        if (Number.isFinite(semester)) payload.semester = semester;

        const yearMatch = form.yearSection.trim().match(/^\d+/);
        if (yearMatch) {
            const year = parseInt(yearMatch[0], 10);
            if (Number.isFinite(year)) payload.year = year;
        }

        if (Object.keys(payload).length === 0) return;

        await authService.updateProfile(payload);
        const { user: fresh } = await authService.getMe();
        setUser(fresh);
    };

    const handleFinish = async () => {
        if (saving) return;
        setSaving(true);
        try {
            await persist();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
            finish();
        } catch (e: any) {
            const msg = e?.response?.data?.message || 'Could not save your details. You can add them later from your profile.';
            showAlert(msg, 'error');
            finish();
        } finally {
            setSaving(false);
        }
    };

    // Never mount while the account is awaiting approval: the router is showing
    // the pending-approval screen instead of the app, and stacking two native
    // Modals on Android leaves a blank white window. If the wizard was flagged
    // visible it surfaces automatically once the account is approved.
    if (!visible || !user || user.status === 'pending') return null;

    const renderAvatarStep = () => (
        <View style={styles.avatarGrid}>
            {Array.from({ length: avatarCount }, (_, i) => i + 1).map((idx) => {
                const selected = avatar === idx;
                return (
                    <TouchableOpacity
                        key={idx}
                        activeOpacity={0.85}
                        onPress={() => {
                            setAvatar(idx);
                            Haptics.selectionAsync().catch(() => { });
                        }}
                        style={[
                            styles.avatarCell,
                            selected && { borderColor: c.primary, borderWidth: 2.5, backgroundColor: isDark ? 'rgba(77,182,172,0.12)' : 'rgba(30,140,129,0.08)' },
                        ]}
                    >
                        <SelauraAvatar type={avatarType} index={idx} size={52} />
                    </TouchableOpacity>
                );
            })}
        </View>
    );

    const renderAcademicStep = () => (
        <View>
            <View style={styles.row}>
                <View style={styles.col}>
                    <Input
                        placeholder="Semester"
                        value={form.semester}
                        onChangeText={(v) => setField('semester', v.replace(/[^0-9]/g, ''))}
                        error={fieldError('semester')}
                        keyboardType="numeric"
                        icon={<GraduationCap size={18} color={colors.textMuted} />}
                        containerStyle={styles.field}
                    />
                </View>
                <View style={styles.col}>
                    <Input
                        placeholder="Year & Sec"
                        value={form.yearSection}
                        onChangeText={(v) => setField('yearSection', v)}
                        error={fieldError('yearSection')}
                        autoCapitalize="characters"
                        icon={<UserIcon size={18} color={colors.textMuted} />}
                        containerStyle={styles.field}
                    />
                </View>
            </View>
            <View style={styles.row}>
                <View style={styles.col}>
                    <Input
                        placeholder="Register No."
                        value={form.registerNumber}
                        onChangeText={(v) => setField('registerNumber', v)}
                        error={fieldError('registerNumber')}
                        autoCapitalize="characters"
                        icon={<IdentificationCard size={18} color={colors.textMuted} />}
                        containerStyle={styles.field}
                    />
                </View>
                <View style={styles.col}>
                    <Input
                        placeholder="Roll No."
                        value={form.rollNumber}
                        onChangeText={(v) => setField('rollNumber', v)}
                        error={fieldError('rollNumber')}
                        icon={<Hash size={18} color={colors.textMuted} />}
                        containerStyle={styles.field}
                    />
                </View>
            </View>
        </View>
    );

    const renderPersonalStep = () => (
        <View>
            <View style={styles.row}>
                <View style={styles.col}>
                    <Input
                        placeholder="Phone No."
                        value={form.phoneNumber}
                        onChangeText={(v) => setField('phoneNumber', v)}
                        error={fieldError('phoneNumber')}
                        keyboardType="phone-pad"
                        icon={<Phone size={18} color={colors.textMuted} />}
                        containerStyle={styles.field}
                    />
                </View>
                <View style={styles.col}>
                    <Input
                        placeholder="Birthday"
                        value={form.birthday}
                        onChangeText={(v) => setField('birthday', v)}
                        error={fieldError('birthday')}
                        icon={<Cake size={18} color={colors.textMuted} />}
                        containerStyle={styles.field}
                    />
                </View>
            </View>
            <View style={styles.row}>
                <View style={styles.col}>
                    <Input
                        placeholder="Sex"
                        value={form.sex}
                        onChangeText={(v) => setField('sex', v)}
                        error={fieldError('sex')}
                        icon={<GenderIntersex size={18} color={colors.textMuted} />}
                        containerStyle={styles.field}
                    />
                </View>
                <View style={styles.col}>
                    <Input
                        placeholder="Address"
                        value={form.address}
                        onChangeText={(v) => setField('address', v)}
                        error={fieldError('address')}
                        icon={<MapPin size={18} color={colors.textMuted} />}
                        containerStyle={styles.field}
                    />
                </View>
            </View>
            <Input
                placeholder="Bio"
                value={form.bio}
                onChangeText={(v) => setField('bio', v)}
                error={fieldError('bio')}
                icon={<Notepad size={18} color={colors.textMuted} />}
                containerStyle={styles.field}
            />
        </View>
    );

    const renderFixed = (s: StepKey = current) => {
        if (s === 'welcome') {
            return (
                <View style={styles.welcomeHeader}>
                    <View style={[styles.welcomeAvatar, { borderColor: c.primary }]}>
                        <SelauraAvatar type={avatarType} index={avatar} size={96} />
                    </View>
                    <Text style={[styles.welcomeTitle, { color: c.onSurface }]}>
                        Welcome to Selaura, {firstName}!
                    </Text>
                    <Text style={[styles.welcomeSub, { color: c.secondary }]}>
                        You're in. Let's set up your profile — it only takes a minute.
                    </Text>
                </View>
            );
        }
        if (s === 'done') {
            return (
                <View style={styles.welcomeHeader}>
                    <View style={[styles.doneBadge, { backgroundColor: isDark ? 'rgba(77,182,172,0.14)' : 'rgba(30,140,129,0.1)' }]}>
                        <Sparkle size={44} color={c.primary} weight="fill" />
                    </View>
                    <Text style={[styles.welcomeTitle, { color: c.onSurface }]}>
                        You're all set, {firstName}!
                    </Text>
                    <Text style={[styles.welcomeSub, { color: c.secondary }]}>
                        Your profile is ready. You can update these details anytime from your profile.
                    </Text>
                </View>
            );
        }
        return (
            <View style={styles.stepHeading}>
                <Text style={[styles.stepTitle, { color: c.onSurface }]}>
                    {STEP_META[s].title}
                </Text>
                <Text style={[styles.stepSubtitle, { color: c.secondary }]}>
                    {STEP_META[s].subtitle}
                </Text>
            </View>
        );
    };

    const renderBody = (s: StepKey = current) => {
        switch (s) {
            case 'welcome':
                return (
                    <View style={styles.welcomePoints}>
                        {['Choose your avatar', 'Add your details', 'Start learning'].map((point) => (
                            <View key={point} style={styles.pointRow}>
                                <View style={[styles.pointDot, { backgroundColor: c.primary }]}>
                                    <Check size={12} color="#fff" weight="bold" />
                                </View>
                                <Text style={[styles.pointText, { color: c.onSurfaceVariant }]}>{point}</Text>
                            </View>
                        ))}
                    </View>
                );
            case 'avatar':
                return renderAvatarStep();
            case 'academic':
                return renderAcademicStep();
            case 'personal':
                return renderPersonalStep();
            case 'done':
            default:
                return null;
        }
    };

    const renderFooterContent = (s: StepKey) => {
        const last = s === steps[steps.length - 1];
        if (s === 'welcome') {
            return <Button title="Get Started" onPress={() => goTo(1)} fullWidth />;
        }
        if (last) {
            return <Button title="Finish" onPress={handleFinish} loading={saving} fullWidth />;
        }
        return (
            <>
                <Button title="Continue" onPress={handleContinue} fullWidth />
                <TouchableOpacity onPress={finish} style={styles.skipBtn}>
                    <Text style={[styles.skipText, { color: c.secondary }]}>Skip for now</Text>
                </TouchableOpacity>
            </>
        );
    };

    return (
        <Modal visible transparent animationType="fade" onRequestClose={finish} statusBarTranslucent>
            <View style={styles.overlay}>
                <BlurView intensity={isDark ? 40 : 30} tint="dark" style={StyleSheet.absoluteFill} />
                <View style={[styles.backdrop, { backgroundColor: isDark ? 'rgba(0,0,0,0.55)' : 'rgba(6,40,37,0.45)' }]} />

                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    style={styles.centerWrap}
                >
                    <View style={[styles.card, neuSilkyRaised(isDark, 28), { backgroundColor: isDark ? c.cardBg : '#FFFFFF' }]}>
                        {/* Progress bar */}
                        <View style={[styles.progressTrack, { backgroundColor: c.outlineVariant }]}>
                            {steps.map((_, idx) => (
                                <View
                                    key={idx}
                                    style={[
                                        styles.progressSegment,
                                        { backgroundColor: idx <= step ? c.primary : 'transparent' },
                                    ]}
                                />
                            ))}
                        </View>

                        {/* Header controls */}
                        <View style={styles.header}>
                            <TouchableOpacity
                                onPress={() => (step > 0 ? goTo(step - 1) : finish())}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                style={styles.headerBtn}
                            >
                                {step > 0 ? (
                                    <ArrowLeft size={20} color={c.secondary} />
                                ) : (
                                    <View style={{ width: 20 }} />
                                )}
                            </TouchableOpacity>
                            <Text style={[styles.stepCount, { color: c.secondary }]}>
                                {step + 1} / {steps.length}
                            </Text>
                            <TouchableOpacity
                                onPress={finish}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                style={styles.headerBtn}
                            >
                                <X size={20} color={c.secondary} />
                            </TouchableOpacity>
                        </View>

                        <Animated.View style={[styles.stepWrap, contentStyle, stepAreaHeight > 0 ? { height: stepAreaHeight } : null]}>
                            {/* Fixed, non-scrolling heading */}
                            <View style={styles.fixedRegion}>{renderFixed()}</View>

                            {/* Only the content below scrolls */}
                            <ScrollView
                                style={styles.stepScroll}
                                showsVerticalScrollIndicator={false}
                                keyboardShouldPersistTaps="handled"
                                contentContainerStyle={styles.scrollContent}
                            >
                                {renderBody()}
                            </ScrollView>
                        </Animated.View>

                        {/* Footer */}
                        <View
                            style={[
                                styles.footer,
                                { borderTopColor: c.outlineVariant },
                            ]}
                        >
                            {renderFooterContent(current)}
                        </View>

                        {/* Off-screen measurement of every step so all slides share one height */}
                        <View pointerEvents="none" style={styles.measureLayer}>
                            {steps.map((s) => (
                                <View
                                    key={s}
                                    style={styles.measureItem}
                                    onLayout={(e) => measureStep(s, e.nativeEvent.layout.height)}
                                >
                                    <View style={styles.fixedRegion}>{renderFixed(s)}</View>
                                    <View style={styles.scrollContent}>{renderBody(s)}</View>
                                </View>
                            ))}
                            {steps.map((s) => (
                                <View
                                    key={`footer-${s}`}
                                    style={styles.footer}
                                    onLayout={(e) => measureFooter(s, e.nativeEvent.layout.height)}
                                >
                                    {renderFooterContent(s)}
                                </View>
                            ))}
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    backdrop: {
        ...StyleSheet.absoluteFill,
    },
    centerWrap: {
        width: '100%',
        alignItems: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xl,
    },
    card: {
        width: '100%',
        maxWidth: 460,
        maxHeight: '100%',
        borderRadius: 28,
        overflow: 'hidden',
    },
    progressTrack: {
        flexDirection: 'row',
        gap: 4,
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.lg,
    },
    progressSegment: {
        flex: 1,
        height: 4,
        borderRadius: 2,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.md,
    },
    headerBtn: {
        width: 28,
        height: 28,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepCount: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.5,
    },
    stepWrap: {
        flexShrink: 1,
    },
    measureLayer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        opacity: 0,
    },
    measureItem: {
        width: '100%',
    },
    fixedRegion: {
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.sm,
    },
    stepScroll: {
        flexGrow: 1,
        flexShrink: 1,
    },
    scrollContent: {
        flexGrow: 1,
        justifyContent: 'center',
        paddingHorizontal: spacing.xl,
    },
    row: {
        flexDirection: 'row',
        gap: spacing.sm,
    },
    col: {
        flex: 1,
        minWidth: 0,
    },
    field: {
        marginBottom: spacing.md,
    },
    stepHeading: {
        marginBottom: spacing.lg,
    },
    stepTitle: {
        fontSize: 22,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.4,
    },
    stepSubtitle: {
        fontSize: 14,
        fontFamily: 'Outfit-Regular',
        marginTop: 4,
    },
    // Welcome / Done
    welcomeHeader: {
        alignItems: 'center',
        paddingVertical: spacing.md,
    },
    welcomeAvatar: {
        borderRadius: 999,
        borderWidth: 3,
        padding: 4,
        marginBottom: spacing.lg,
    },
    doneBadge: {
        width: 96,
        height: 96,
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.lg,
    },
    welcomeTitle: {
        fontSize: 24,
        fontFamily: 'Outfit-Bold',
        textAlign: 'center',
        letterSpacing: -0.5,
    },
    welcomeSub: {
        fontSize: 15,
        fontFamily: 'Outfit-Regular',
        textAlign: 'center',
        marginTop: spacing.sm,
        lineHeight: 21,
        paddingHorizontal: spacing.sm,
    },
    welcomePoints: {
        marginTop: spacing.sm,
        gap: spacing.md,
        alignSelf: 'stretch',
    },
    pointRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
    },
    pointDot: {
        width: 22,
        height: 22,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pointText: {
        fontSize: 15,
        fontFamily: 'Outfit-Medium',
    },
    // Avatar grid
    avatarGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: spacing.sm,
    },
    avatarCell: {
        width: 64,
        height: 64,
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2.5,
        borderColor: 'transparent',
    },
    // Footer
    footer: {
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.md,
        paddingBottom: spacing.lg,
        borderTopWidth: StyleSheet.hairlineWidth,
        gap: spacing.sm,
    },
    skipBtn: {
        alignItems: 'center',
        paddingVertical: spacing.xs,
    },
    skipText: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
    },
});
