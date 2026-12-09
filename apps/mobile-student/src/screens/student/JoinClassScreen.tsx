import React, { useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, TouchableOpacity, Pressable, TextInput, TextInputProps, Modal,
} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised } from '../../theme/neuTheme';
import { useUIStore } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';
import { joinService } from '../../services/dataService';
import { authService } from '../../services/authService';
import { spacing } from '../../theme/tokens';
import {
    ArrowLeft, CaretLeft, Hash, Info, Key, UserPlus, X,
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import {
    STUDENT_WEB_CONTENT_OFFSET,
    StudentStandaloneWebSidebar,
    WEB_RAIL_WIDTH,
} from '../../components/nav/StudentWebSidebar';
import { sidebarMotion } from '../../components/nav/sidebarMotion';

/** Strips whitespace and normalises a class code before it is sent to the API. */
const normalizeCode = (value: string) => value.replace(/\s+/g, '').toUpperCase();

interface FormInputProps extends TextInputProps {
    label: string;
    icon?: React.ReactNode;
    isDark: boolean;
    c: any;
}

const FormInput: React.FC<FormInputProps> = ({
    label,
    icon,
    isDark,
    c,
    style,
    onFocus,
    onBlur,
    placeholder,
    ...props
}) => {
    const [isFocused, setIsFocused] = useState(false);

    return (
        <View style={{ marginBottom: 14 }}>
            <Text style={{ fontSize: 12.5, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: 6, letterSpacing: 0.1 }}>
                {label}
            </Text>
            <View
                style={[
                    styles.inputFieldContainer,
                    {
                        height: 50,
                        borderColor: isFocused ? c.primary : c.outlineVariant,
                        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F8FAFC',
                    },
                    Platform.OS === 'web' && isFocused && ({
                        boxShadow: isDark
                            ? '0 0 0 3px rgba(13,148,136,0.18)'
                            : '0 0 0 3px rgba(30,140,129,0.12)',
                    } as any),
                ]}
            >
                {icon && <View style={{ marginRight: 10 }}>{icon}</View>}
                <TextInput
                    {...props}
                    placeholder={placeholder}
                    placeholderTextColor={isDark ? 'rgba(255,255,255,0.32)' : '#94A3B8'}
                    onFocus={(e) => {
                        setIsFocused(true);
                        onFocus?.(e);
                    }}
                    onBlur={(e) => {
                        setIsFocused(false);
                        onBlur?.(e);
                    }}
                    style={[
                        {
                            flex: 1,
                            fontSize: 16,
                            fontFamily: 'Outfit-Bold',
                            color: c.onSurface,
                            paddingVertical: 0,
                            letterSpacing: 1.6,
                            ...(Platform.OS === 'web' ? { outlineStyle: 'none' as any } : {}),
                        },
                        style,
                    ]}
                />
            </View>
        </View>
    );
};

const FormSectionHeader: React.FC<{
    icon: React.ReactNode;
    title: string;
    description: string;
    isDark: boolean;
    c: any;
}> = ({ icon, title, description, isDark, c }) => (
    <View style={styles.sectionHeaderRow}>
        <View
            style={[
                styles.sectionIconSquircle,
                {
                    backgroundColor: isDark ? 'rgba(30,140,129,0.14)' : 'rgba(30,140,129,0.08)',
                    borderColor: isDark ? 'rgba(30,140,129,0.22)' : 'rgba(30,140,129,0.15)',
                },
            ]}
        >
            {icon}
        </View>
        <View style={{ flex: 1 }}>
            <Text style={[styles.sectionCardTitle, { color: c.onSurface }]}>{title}</Text>
            <Text style={{ fontSize: 11.5, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 1 }}>
                {description}
            </Text>
        </View>
    </View>
);

export const JoinClassScreen = () => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const navigation = useNavigation<any>();
    const { isDesktop } = useResponsiveLayout();
    const { showAlert } = useUIStore();
    const sidebarCollapsed = useUIStore((s) => s.studentSidebarCollapsed);
    const { setUser } = useAuthStore();

    const [enrollCode, setEnrollCode] = useState('');
    const [enrolling, setEnrolling] = useState(false);
    const [showGuidanceModal, setShowGuidanceModal] = useState(false);
    const [hoveredAction, setHoveredAction] = useState<'cancel' | 'join' | 'back' | 'info' | null>(null);

    const handleEnroll = async () => {
        const code = enrollCode.trim();
        if (!code) {
            showAlert('Please enter a class login code.', 'error');
            return;
        }
        setEnrolling(true);
        try {
            await joinService.studentJoin(code);
            try {
                const { user: fresh } = await authService.getMe();
                if (fresh) setUser(fresh);
            } catch { }
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
            showAlert('Successfully joined the class!', 'success');
            setEnrollCode('');
            navigation.goBack();
        } catch (error: any) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => { });
            const msg = error.response?.data?.message || error.message || 'Failed to join class';
            showAlert(typeof msg === 'string' ? msg : JSON.stringify(msg), 'error');
        } finally {
            setEnrolling(false);
        }
    };

    const goBack = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        navigation.goBack();
    };

    return (
        <View style={{ flex: 1, backgroundColor: isDesktop ? (isDark ? c.bg : '#F5F9F8') : c.bg }}>
            {isDesktop && <StudentStandaloneWebSidebar activeRoute="MyClasses" />}

            <View
                style={[
                    { flex: 1 },
                    isDesktop && {
                        paddingLeft: sidebarCollapsed ? WEB_RAIL_WIDTH : STUDENT_WEB_CONTENT_OFFSET,
                    },
                    isDesktop && sidebarMotion(sidebarCollapsed, 'padding-left'),
                ]}
            >
                <View style={{ flex: 1, overflow: 'hidden' }}>
                    {/* Mobile header */}
                    {!isDesktop && (
                        <View style={{ paddingHorizontal: spacing.xl, paddingTop: insets.top + spacing.md + 8, paddingBottom: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 }}>
                                <TouchableOpacity
                                    onPress={goBack}
                                    activeOpacity={0.8}
                                    accessibilityRole="button"
                                    accessibilityLabel="Back to classes"
                                    style={[neuSilkyRaised(isDark, 22), { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? c.surface : '#fff' }]}
                                >
                                    <CaretLeft size={22} color={c.primary} weight="bold" />
                                </TouchableOpacity>
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 22, fontFamily: 'Outfit-Bold', color: c.onSurface, letterSpacing: -0.4 }}>Join Class</Text>
                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 2 }}>Enter the code your teacher shared.</Text>
                                </View>
                            </View>
                            <TouchableOpacity
                                onPress={() => setShowGuidanceModal(true)}
                                activeOpacity={0.7}
                                accessibilityRole="button"
                                accessibilityLabel="How to join a class"
                                style={[
                                    styles.infoIconBtn,
                                    {
                                        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
                                        borderColor: c.outlineVariant,
                                    },
                                ]}
                            >
                                <Info size={18} color={c.primary} weight="bold" />
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* Desktop page title row */}
                    {isDesktop && (
                        <View
                            style={{
                                width: '100%',
                                maxWidth: 1104,
                                alignSelf: 'center',
                                paddingHorizontal: 32,
                                paddingTop: 22,
                                paddingBottom: 18,
                            }}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 16 }}>
                                <Pressable
                                    onPress={goBack}
                                    onHoverIn={() => setHoveredAction('back')}
                                    onHoverOut={() => setHoveredAction((key) => (key === 'back' ? null : key))}
                                    accessibilityRole="button"
                                    accessibilityLabel="Back to classes"
                                    style={({ pressed }) => [
                                        styles.desktopTitleBackBtn,
                                        {
                                            backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#FFFFFF',
                                            borderColor: hoveredAction === 'back' ? c.primary : c.outlineVariant,
                                        },
                                        pressed && { opacity: 0.8 },
                                    ]}
                                >
                                    <ArrowLeft size={17} color={c.onSurface} weight="bold" />
                                </Pressable>
                                <View style={{ flex: 1, minWidth: 0 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                        <Text style={{ fontSize: 24, fontFamily: 'Outfit-ExtraBold', color: c.onSurface, letterSpacing: -0.5 }}>
                                            Join Class
                                        </Text>
                                        <Pressable
                                            onPress={() => setShowGuidanceModal(true)}
                                            onHoverIn={() => setHoveredAction('info')}
                                            onHoverOut={() => setHoveredAction((key) => (key === 'info' ? null : key))}
                                            accessibilityRole="button"
                                            accessibilityLabel="How to join a class"
                                            style={({ pressed }) => [
                                                styles.infoIconBtn,
                                                {
                                                    backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : '#FFFFFF',
                                                    borderColor: hoveredAction === 'info' ? c.primary : c.outlineVariant,
                                                },
                                                pressed && { opacity: 0.8 },
                                            ]}
                                        >
                                            <Info size={15} color={c.primary} weight="bold" />
                                        </Pressable>
                                    </View>
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 4 }}>
                                        Enter your class code to unlock the stream, resources, and assignments.
                                    </Text>
                                </View>
                            </View>
                        </View>
                    )}

                    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
                        <ScrollView
                            contentContainerStyle={{
                                paddingHorizontal: isDesktop ? 32 : spacing.xl,
                                paddingTop: isDesktop ? 0 : spacing.sm,
                                paddingBottom: isDesktop ? 56 : 60,
                            }}
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={false}
                        >
                            <View style={{ width: '100%', maxWidth: isDesktop ? 1040 : undefined, alignSelf: 'center' }}>
                                <View
                                    style={[
                                        styles.formCard,
                                        {
                                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                                            borderColor: isDark ? c.outlineVariant : '#E3ECEA',
                                            shadowColor: isDark ? '#000000' : '#0F3D38',
                                        },
                                    ]}
                                >
                                    <View style={{ padding: isDesktop ? 24 : 20 }}>
                                        <FormSectionHeader
                                            icon={<Hash size={17} color={c.primary} weight="duotone" />}
                                            title="Class access code"
                                            description="Ask your teacher for the enrollment code."
                                            isDark={isDark}
                                            c={c}
                                        />

                                        <View style={[styles.sectionDivider, { backgroundColor: c.outlineVariant }]} />

                                        <FormInput
                                            label="Class code *"
                                            placeholder="e.g. A3F9B2"
                                            value={enrollCode}
                                            onChangeText={(value) => setEnrollCode(normalizeCode(value))}
                                            autoCapitalize="characters"
                                            autoCorrect={false}
                                            autoComplete="off"
                                            maxLength={12}
                                            returnKeyType="go"
                                            onSubmitEditing={handleEnroll}
                                            icon={<Key size={18} color={c.primary} weight="duotone" />}
                                            isDark={isDark}
                                            c={c}
                                        />

                                        <View
                                            style={[
                                                styles.hintStrip,
                                                {
                                                    backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
                                                    borderColor: c.outlineVariant,
                                                },
                                            ]}
                                        >
                                            <Info size={15} color={c.primary} weight="duotone" />
                                            <Text style={{ flex: 1, fontSize: 12, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, lineHeight: 17 }}>
                                                Class codes are letters and numbers and are not case-sensitive. If your code
                                                doesn&apos;t work, ask your teacher to share it again.
                                            </Text>
                                        </View>
                                    </View>

                                    {/* Card footer */}
                                    <View
                                        style={[
                                            styles.cardFooter,
                                            {
                                                borderTopColor: c.outlineVariant,
                                                backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#FBFDFC',
                                                paddingHorizontal: isDesktop ? 24 : 20,
                                            },
                                        ]}
                                    >
                                        <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant }}>
                                            <Text style={{ color: '#E2564A', fontFamily: 'Outfit-Bold' }}>*</Text>
                                            {'  '}Required fields
                                        </Text>

                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                            <Pressable
                                                onPress={() => navigation.goBack()}
                                                onHoverIn={() => setHoveredAction('cancel')}
                                                onHoverOut={() => setHoveredAction((key) => (key === 'cancel' ? null : key))}
                                                accessibilityRole="button"
                                                accessibilityLabel="Cancel joining class"
                                                style={({ pressed }) => [
                                                    styles.cancelBtn,
                                                    {
                                                        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
                                                        borderColor: hoveredAction === 'cancel' ? c.primary : c.outlineVariant,
                                                    },
                                                    pressed && { opacity: 0.8 },
                                                ]}
                                            >
                                                <Text style={[styles.cancelBtnText, { color: c.onSurface }]}>Cancel</Text>
                                            </Pressable>

                                            <Pressable
                                                onPress={handleEnroll}
                                                disabled={enrolling}
                                                onHoverIn={() => setHoveredAction('join')}
                                                onHoverOut={() => setHoveredAction((key) => (key === 'join' ? null : key))}
                                                accessibilityRole="button"
                                                accessibilityLabel="Join class"
                                                style={({ pressed }) => [
                                                    styles.submitBtn,
                                                    {
                                                        backgroundColor: c.primary,
                                                        opacity: enrolling ? 0.7 : hoveredAction === 'join' ? 0.92 : 1,
                                                    },
                                                    pressed && { opacity: 0.85 },
                                                ]}
                                            >
                                                <UserPlus size={16} color={c.onPrimary} weight="bold" />
                                                <Text style={[styles.submitBtnText, { color: c.onPrimary }]}>
                                                    {enrolling ? 'Joining...' : 'Join Class'}
                                                </Text>
                                            </Pressable>
                                        </View>
                                    </View>
                                </View>
                            </View>
                        </ScrollView>
                    </KeyboardAvoidingView>
                </View>
            </View>

            {/* Step-by-Step Guidance Popup Modal (Shadowed Layer, NO Backdrop Blur) */}
            <Modal
                visible={showGuidanceModal}
                transparent
                animationType="fade"
                onRequestClose={() => setShowGuidanceModal(false)}
            >
                <View style={styles.modalOverlay}>
                    {/* Dark Shadowed Backdrop (No Blur) */}
                    <TouchableOpacity
                        style={StyleSheet.absoluteFill}
                        activeOpacity={1}
                        onPress={() => setShowGuidanceModal(false)}
                    />

                    {/* Elevated Shadowed Modal Card */}
                    <View
                        style={[
                            styles.guidanceModalCard,
                            {
                                backgroundColor: isDark ? c.surface : '#FFFFFF',
                                borderColor: c.outlineVariant,
                            },
                        ]}
                    >
                        {/* Modal Header */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                                <View style={[styles.sectionIconSquircle, { backgroundColor: isDark ? 'rgba(30,140,129,0.14)' : 'rgba(30,140,129,0.08)', borderColor: isDark ? 'rgba(30,140,129,0.22)' : 'rgba(30,140,129,0.15)' }]}>
                                    <Info size={20} color={c.primary} weight="bold" />
                                </View>
                                <View>
                                    <Text style={{ fontSize: 18, fontFamily: 'Outfit-Bold', color: c.onSurface }}>
                                        How to Join a Class
                                    </Text>
                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 1 }}>
                                        Three quick steps to enroll
                                    </Text>
                                </View>
                            </View>
                            <TouchableOpacity
                                onPress={() => setShowGuidanceModal(false)}
                                activeOpacity={0.7}
                                accessibilityRole="button"
                                accessibilityLabel="Close guidance"
                                style={[
                                    styles.closeModalBtn,
                                    {
                                        backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9',
                                        borderColor: c.outlineVariant,
                                    },
                                ]}
                            >
                                <X size={16} color={c.onSurface} weight="bold" />
                            </TouchableOpacity>
                        </View>

                        <View style={[styles.sectionDivider, { backgroundColor: c.outlineVariant, marginBottom: 16 }]} />

                        {/* Step-by-Step Flow List */}
                        <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 380 }}>
                            {/* Step 1 */}
                            <View style={styles.modalStepRow}>
                                <View style={[styles.modalStepBadge, { backgroundColor: c.primary }]}>
                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: '#FFFFFF' }}>1</Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.modalStepTitle, { color: c.onSurface }]}>Get the class code</Text>
                                    <Text style={[styles.modalStepDesc, { color: c.onSurfaceVariant }]}>
                                        Ask your teacher for the class code. It is shared on the class stream or in the
                                        People tab, and looks like a short mix of letters and numbers.
                                    </Text>
                                </View>
                            </View>

                            {/* Step 2 */}
                            <View style={styles.modalStepRow}>
                                <View style={[styles.modalStepBadge, { backgroundColor: c.primary }]}>
                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: '#FFFFFF' }}>2</Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.modalStepTitle, { color: c.onSurface }]}>Enter it above</Text>
                                    <Text style={[styles.modalStepDesc, { color: c.onSurfaceVariant }]}>
                                        Type or paste the code into the field. Letters are not case-sensitive — Selaura
                                        automatically capitalises them for you.
                                    </Text>
                                </View>
                            </View>

                            {/* Step 3 */}
                            <View style={styles.modalStepRow}>
                                <View style={[styles.modalStepBadge, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.onSurface }}>3</Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.modalStepTitle, { color: c.onSurface }]}>Start learning</Text>
                                    <Text style={[styles.modalStepDesc, { color: c.onSurfaceVariant }]}>
                                        Once verified, the class appears in My Classes with its stream, resources,
                                        assignments, and chat.
                                    </Text>
                                </View>
                            </View>
                        </ScrollView>

                        <View style={[styles.sectionDivider, { backgroundColor: c.outlineVariant, marginTop: 16, marginBottom: 16 }]} />

                        {/* Modal Action Button */}
                        <TouchableOpacity
                            activeOpacity={0.88}
                            onPress={() => setShowGuidanceModal(false)}
                            style={[styles.modalGotItBtn, { backgroundColor: c.primary }]}
                        >
                            <Text style={{ fontSize: 13.5, fontFamily: 'Outfit-Bold', color: '#FFFFFF' }}>
                                Got it, let&apos;s join the class
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
};

const styles = StyleSheet.create({
    desktopTitleBackBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    infoIconBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    formCard: {
        width: '100%',
        borderRadius: 18,
        borderWidth: 1,
        overflow: 'hidden',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.05,
        shadowRadius: 22,
        elevation: 2,
    },
    sectionHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    sectionIconSquircle: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    sectionCardTitle: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.1,
    },
    sectionDivider: {
        height: 1,
        marginTop: 10,
        marginBottom: 16,
    },
    inputFieldContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        borderRadius: 10,
        borderWidth: 1,
    },
    hintStrip: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
    },
    cardFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
        borderTopWidth: 1,
        paddingVertical: 13,
    },
    cancelBtn: {
        height: 40,
        paddingHorizontal: 20,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    cancelBtnText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    submitBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        height: 40,
        paddingHorizontal: 20,
        borderRadius: 9,
    },
    submitBtnText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.58)',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
    },
    guidanceModalCard: {
        width: '100%',
        maxWidth: 520,
        borderRadius: 22,
        borderWidth: 1,
        padding: 24,
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 16 },
        shadowOpacity: 0.35,
        shadowRadius: 28,
        elevation: 16,
    },
    closeModalBtn: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    modalStepRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 14,
        marginBottom: 16,
    },
    modalStepBadge: {
        width: 26,
        height: 26,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 2,
    },
    modalStepTitle: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    modalStepDesc: {
        fontSize: 12,
        fontFamily: 'Outfit-Regular',
        marginTop: 2,
        lineHeight: 18,
    },
    modalGotItBtn: {
        height: 44,
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
