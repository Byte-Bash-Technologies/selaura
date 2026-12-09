import React, { useState, useRef, useEffect } from 'react';
import {
    View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, TouchableOpacity, Pressable, TextInput, TextInputProps, Modal,
} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised } from '../../theme/neuTheme';
import { useUIStore } from '../../stores/uiStore';
import { classService } from '../../services/dataService';
import { spacing } from '../../theme/tokens';
import {
    ArrowLeft, FileText, Key, Hash, GraduationCap, BookOpen, Plus, CaretLeft,
    Info, X,
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { WEB_CONTENT_OFFSET, WEB_RAIL_WIDTH } from '../../theme/navTheme';
import { TeacherStandaloneWebSidebar } from '../../components/nav/TeacherWebSidebar';
import {
    TeacherWebTopBar,
    TEACHER_WEB_TOP_BAR_HEIGHT,
} from '../../components/layout/TeacherWebTopBar';

interface FormInputProps extends TextInputProps {
    label: string;
    icon?: React.ReactNode;
    isDark: boolean;
    c: any;
    /** Let a multiline input grow/shrink with its content. */
    autoGrow?: boolean;
    /** Minimum TextInput height (excluding container padding) when autoGrow is on. */
    minGrowHeight?: number;
    /** Content height cap — past this, the field scrolls internally. */
    maxGrowHeight?: number;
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
    autoGrow = false,
    minGrowHeight = 60,
    maxGrowHeight = 200,
    onContentSizeChange,
    ...props
}) => {
    const [isFocused, setIsFocused] = useState(false);
    const [contentHeight, setContentHeight] = useState(0);
    const inputRef = useRef<TextInput>(null);

    const isMultiline = !!props.multiline;
    const grow = isMultiline && autoGrow;
    const clampHeight = (value: number) => Math.min(Math.max(value, minGrowHeight), maxGrowHeight);
    const inputHeight = grow ? clampHeight(contentHeight || minGrowHeight) : undefined;

    // Browsers report scrollHeight against the current height, so a textarea
    // never shrinks on its own. Reset to `auto`, measure, then re-apply.
    const measureOnWeb = () => {
        const node = inputRef.current as any;
        if (!node || typeof node.scrollHeight !== 'number') return;
        node.style.height = 'auto';
        const next = clampHeight(node.scrollHeight);
        node.style.height = `${next}px`;
        setContentHeight(next);
    };

    useEffect(() => {
        if (grow && Platform.OS === 'web') measureOnWeb();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [grow, props.value]);

    return (
        <View style={{ marginBottom: 14 }}>
            <Text style={{ fontSize: 12.5, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: 6, letterSpacing: 0.1 }}>
                {label}
            </Text>
            <View
                style={[
                    styles.inputFieldContainer,
                    {
                        height: isMultiline ? undefined : 45,
                        minHeight: isMultiline && !grow ? 80 : undefined,
                        alignItems: isMultiline ? 'flex-start' : 'center',
                        paddingTop: isMultiline ? 10 : 0,
                        paddingBottom: isMultiline ? 10 : 0,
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
                {icon && (
                    <View style={{ marginRight: 10, marginTop: isMultiline ? 2 : 0 }}>
                        {icon}
                    </View>
                )}
                <TextInput
                    {...props}
                    ref={inputRef}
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
                    onContentSizeChange={(e) => {
                        if (grow && Platform.OS !== 'web') {
                            setContentHeight(e.nativeEvent.contentSize.height);
                        }
                        onContentSizeChange?.(e);
                    }}
                    style={[
                        {
                            flex: 1,
                            fontSize: 14,
                            fontFamily: 'Outfit-Medium',
                            color: c.onSurface,
                            paddingVertical: 0,
                            ...(grow ? { height: inputHeight } : {}),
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

export const CreateClassScreen: React.FC<{ navigation: any; route: any }> = ({ navigation }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const { isDesktop } = useResponsiveLayout();
    const showAlert = useUIStore((s) => s.showAlert);
    const sidebarCollapsed = useUIStore((s) => s.teacherSidebarCollapsed);
    const [form, setForm] = useState({ className: '', courseId: '', section: '', year: '', semester: '', description: '' });
    const [loading, setLoading] = useState(false);
    const [showGuidanceModal, setShowGuidanceModal] = useState(false);
    const [hoveredAction, setHoveredAction] = useState<'cancel' | 'create' | 'back' | 'info' | null>(null);
    const scrollViewRef = useRef<ScrollView>(null);

    const update = (key: string, value: string) => setForm(p => ({ ...p, [key]: value }));

    const handleCreate = async () => {
        if (!form.className.trim()) { showAlert('Class name is required', 'error'); return; }
        if (!form.courseId.trim()) { showAlert('Course ID is required', 'error'); return; }
        if (!form.year.trim()) { showAlert('Year is required', 'error'); return; }
        if (!form.semester.trim()) { showAlert('Semester is required', 'error'); return; }
        setLoading(true);
        try {
            const res = await classService.create({
                className: form.className.trim(),
                subjectName: form.className.trim(),
                subjectCode: form.courseId.trim(),
                courseId: form.courseId.trim(),
                section: form.section.trim(),
                year: form.year,
                semester: Number(form.semester),
                description: form.description.trim(),
            } as any);
            const data = res as any;
            const subjectId = data.id || data.subjectId || data.subject?.id || data.classId;
            if (!subjectId) {
                setLoading(false);
                showAlert('Class was created but could not get ID from response', 'error');
                return;
            }
            navigation.replace('SyllabusUpload', {
                subjectId,
                className: form.className.trim(),
                subjectName: form.className.trim(),
                courseId: form.courseId.trim(),
                section: form.section.trim(),
                year: form.year,
                semester: form.semester,
            });
        } catch (err: any) {
            setLoading(false);
            const msg = err.response?.data?.message || err.response?.data?.error || 'Failed to create subject and class';
            console.log('Create subject/class error:', err.response?.data);
            showAlert(typeof msg === 'string' ? msg : JSON.stringify(msg), 'error');
        }
    };

    return (
        <View style={{ flex: 1, backgroundColor: isDesktop ? (isDark ? c.bg : '#F5F9F8') : c.bg }}>
            {isDesktop && (
                <TeacherWebTopBar
                    classroomActive
                    onClassroom={() => navigation.navigate('TeacherMain', { screen: 'MyClasses' })}
                    onNotifications={() => navigation.navigate('Notifications' as never)}
                    onProfile={() => navigation.navigate('Profile')}
                />
            )}

            {isDesktop && (
                <TeacherStandaloneWebSidebar
                    activeRoute="MyClasses"
                    hideBrand
                    showClassroomCard={false}
                    topOffset={TEACHER_WEB_TOP_BAR_HEIGHT}
                />
            )}

            <View
                style={[
                    { flex: 1 },
                    isDesktop && {
                        paddingLeft: sidebarCollapsed ? WEB_RAIL_WIDTH : WEB_CONTENT_OFFSET,
                    },
                ]}
            >
                <View style={{ flex: 1, overflow: 'hidden' }}>
                    {/* Mobile header */}
                    {!isDesktop && (
                        <View style={{ paddingHorizontal: spacing.xl, paddingTop: insets.top + spacing.md + 8, paddingBottom: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 }}>
                                <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.8} style={[neuSilkyRaised(isDark, 22), { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: isDark ? c.surface : '#fff' }]}>
                                    <CaretLeft size={22} color={c.primary} weight="bold" />
                                </TouchableOpacity>
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 22, fontFamily: 'Outfit-Bold', color: c.onSurface, letterSpacing: -0.4 }}>Create Subject &amp; Class</Text>
                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 2 }}>Fill in the details below to create a new class.</Text>
                                </View>
                            </View>
                            <TouchableOpacity
                                onPress={() => setShowGuidanceModal(true)}
                                activeOpacity={0.7}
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
                                    onPress={() => {
                                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                        navigation.goBack();
                                    }}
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
                                            Create Subject &amp; Class
                                        </Text>
                                        <Pressable
                                            onPress={() => setShowGuidanceModal(true)}
                                            onHoverIn={() => setHoveredAction('info')}
                                            onHoverOut={() => setHoveredAction((key) => (key === 'info' ? null : key))}
                                            accessibilityRole="button"
                                            accessibilityLabel="Step-by-step guidance"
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
                                        Set up a new subject and its class section in a few steps.
                                    </Text>
                                </View>
                            </View>
                        </View>
                    )}

                    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
                        <ScrollView
                            ref={scrollViewRef}
                            contentContainerStyle={{
                                paddingHorizontal: isDesktop ? 32 : spacing.xl,
                                paddingTop: isDesktop ? 0 : spacing.sm,
                                paddingBottom: isDesktop ? 56 : 60,
                            }}
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={false}
                        >
                            {/* Single elevated form card */}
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
                                        icon={<BookOpen size={17} color={c.primary} weight="duotone" />}
                                        title="Subject details"
                                        description="Name and identify the class students will see."
                                        isDark={isDark}
                                        c={c}
                                    />

                                    <View style={[styles.sectionDivider, { backgroundColor: c.outlineVariant }]} />

                                    <FormInput
                                        label="Subject Name *"
                                        placeholder="e.g. Operating Systems"
                                        value={form.className}
                                        onChangeText={v => update('className', v)}
                                        icon={<BookOpen size={17} color={c.primary} weight="duotone" />}
                                        isDark={isDark}
                                        c={c}
                                    />

                                <View style={{ flexDirection: 'row', gap: 14 }}>
                                    <View style={{ flex: 1 }}>
                                        <FormInput
                                            label="Course ID *"
                                            placeholder="e.g. CS2203"
                                            value={form.courseId}
                                            onChangeText={v => update('courseId', v)}
                                            autoCapitalize="characters"
                                            icon={<Key size={17} color={c.primary} weight="duotone" />}
                                            isDark={isDark}
                                            c={c}
                                        />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <FormInput
                                            label="Section"
                                            placeholder="e.g. A"
                                            value={form.section}
                                            onChangeText={v => update('section', v)}
                                            autoCapitalize="characters"
                                            icon={<Hash size={17} color={c.primary} weight="duotone" />}
                                            isDark={isDark}
                                            c={c}
                                        />
                                    </View>
                                </View>

                                <FormInput
                                    label="Description (optional)"
                                    placeholder="Add a short description of this class"
                                    value={form.description}
                                    onChangeText={v => update('description', v)}
                                    multiline
                                    autoGrow
                                    icon={<FileText size={17} color={c.primary} weight="duotone" />}
                                    isDark={isDark}
                                    c={c}
                                    style={{ textAlignVertical: 'top' }}
                                />

                                <View style={{ height: 4 }} />

                                <FormSectionHeader
                                    icon={<GraduationCap size={17} color={c.primary} weight="duotone" />}
                                    title="Academic schedule"
                                    description="Term details used for syllabus and grade tracking."
                                    isDark={isDark}
                                    c={c}
                                />

                                <View style={[styles.sectionDivider, { backgroundColor: c.outlineVariant }]} />

                                <View style={{ flexDirection: 'row', gap: 14 }}>
                                    <View style={{ flex: 1 }}>
                                        <FormInput
                                            label="Year *"
                                            placeholder="e.g. 2"
                                            value={form.year}
                                            onChangeText={v => update('year', v.replace(/[^0-9]/g, ''))}
                                            keyboardType="numeric"
                                            maxLength={4}
                                            icon={<GraduationCap size={17} color={c.primary} weight="duotone" />}
                                            isDark={isDark}
                                            c={c}
                                        />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <FormInput
                                            label="Semester *"
                                            placeholder="e.g. 4"
                                            value={form.semester}
                                            onChangeText={v => update('semester', v)}
                                            keyboardType="numeric"
                                            icon={<BookOpen size={17} color={c.primary} weight="duotone" />}
                                            isDark={isDark}
                                            c={c}
                                        />
                                    </View>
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
                                        accessibilityLabel="Cancel creating class"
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
                                        onPress={handleCreate}
                                        disabled={loading}
                                        onHoverIn={() => setHoveredAction('create')}
                                        onHoverOut={() => setHoveredAction((key) => (key === 'create' ? null : key))}
                                        accessibilityRole="button"
                                        accessibilityLabel="Create subject and class"
                                        style={({ pressed }) => [
                                            styles.submitBtn,
                                            {
                                                backgroundColor: c.primary,
                                                opacity: loading ? 0.7 : hoveredAction === 'create' ? 0.92 : 1,
                                            },
                                            pressed && { opacity: 0.85 },
                                        ]}
                                    >
                                        <Plus size={16} color={c.onPrimary} weight="bold" />
                                        <Text style={[styles.submitBtnText, { color: c.onPrimary }]}>
                                            {loading ? 'Creating...' : 'Create Subject & Class'}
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
                                        Step-by-Step Guidance
                                    </Text>
                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 1 }}>
                                        How to create and configure your class
                                    </Text>
                                </View>
                            </View>
                            <TouchableOpacity
                                onPress={() => setShowGuidanceModal(false)}
                                activeOpacity={0.7}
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
                                    <Text style={[styles.modalStepTitle, { color: c.onSurface }]}>Subject Identification</Text>
                                    <Text style={[styles.modalStepDesc, { color: c.onSurfaceVariant }]}>
                                        Enter the official subject title and course ID (e.g., CS101). If your class has sections (e.g., A, B), specify it in the section field.
                                    </Text>
                                </View>
                            </View>

                            {/* Step 2 */}
                            <View style={styles.modalStepRow}>
                                <View style={[styles.modalStepBadge, { backgroundColor: c.primary }]}>
                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: '#FFFFFF' }}>2</Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.modalStepTitle, { color: c.onSurface }]}>Academic Schedule</Text>
                                    <Text style={[styles.modalStepDesc, { color: c.onSurfaceVariant }]}>
                                        Provide the academic year (e.g., 2) and current semester (e.g., 3). This ensures the syllabus and grade tracking map to the right term.
                                    </Text>
                                </View>
                            </View>

                            {/* Step 3 */}
                            <View style={styles.modalStepRow}>
                                <View style={[styles.modalStepBadge, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.onSurface }}>3</Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.modalStepTitle, { color: c.onSurface }]}>Syllabus Upload (Next Step)</Text>
                                    <Text style={[styles.modalStepDesc, { color: c.onSurfaceVariant }]}>
                                        Immediately after saving, you will upload your syllabus document or PDF. Selaura will automatically extract units, topics, and learning goals.
                                    </Text>
                                </View>
                            </View>

                            {/* Step 4 */}
                            <View style={styles.modalStepRow}>
                                <View style={[styles.modalStepBadge, { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.onSurface }}>4</Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.modalStepTitle, { color: c.onSurface }]}>Invite Students & AI Quizzes</Text>
                                    <Text style={[styles.modalStepDesc, { color: c.onSurfaceVariant }]}>
                                        Share the generated class code with your students to enroll them. You can then generate AI assessments and track student progression.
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
                                Got it, proceed with class setup
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
    );
};

export const CreateClassModal: React.FC<{ visible: boolean; onClose: () => void }> = () => {
    // Keep backward compatibility: render the page content in a bottom sheet.
    return null;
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

export { FormInput as NeuInput };
