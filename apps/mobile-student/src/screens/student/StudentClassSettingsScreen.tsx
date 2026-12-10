import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Platform, useWindowDimensions, ActivityIndicator, Animated
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../theme/ThemeContext';
import { classService, teacherService, peopleService } from '../../services/dataService';
import { spacing } from '../../theme/tokens';
import {
    ArrowLeft, Users, BookOpen, EnvelopeSimple, GraduationCap, CaretRight,
    CheckCircle, FileText, Bell, CaretDown, ArrowsClockwise, ArrowUpRight,
    SquaresFour, Megaphone, Brain, GearSix
} from 'phosphor-react-native';
import type { SyllabusDetail } from '../../types';
import { useNeuColors, neuSilkyRaised, neuInset } from '../../theme/neuTheme';
import { SelauraAvatar } from '../../components/ui/SelauraAvatar';
import { GlassBottomSheet } from '../../components/ui/GlassBottomSheet';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { useAuthStore } from '../../stores/authStore';
import { useNotificationStore } from '../../stores/notificationStore';
import { ClassDesktopNav } from '../../components/nav/ClassDesktopNav';

const StudentClassSettingsSkeleton = ({ c, isDark, headerBorder }: { c: any; isDark: boolean; headerBorder: string }) => {
    const opacity = useRef(new Animated.Value(0.35)).current;
    useEffect(() => {
        const anim = Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, { toValue: 0.8, duration: 850, useNativeDriver: Platform.OS !== 'web' }),
                Animated.timing(opacity, { toValue: 0.35, duration: 850, useNativeDriver: Platform.OS !== 'web' }),
            ])
        );
        anim.start();
        return () => anim.stop();
    }, [opacity]);

    const Block = ({ width, height, style, borderRadius = 6 }: { width?: number | string; height: number; style?: any; borderRadius?: number }) => (
        <Animated.View style={[{ width, height, borderRadius, backgroundColor: c.skeleton, opacity }, style]} />
    );

    return (
        <View style={{ gap: spacing.lg, width: '100%' }}>
            {/* Instructor Card Skeleton */}
            <View style={{ borderRadius: 20, borderWidth: 1, borderColor: headerBorder, backgroundColor: isDark ? c.surface : '#FFFFFF', padding: spacing.xl }}>
                <Block width={140} height={12} style={{ marginBottom: spacing.md }} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
                    <Block width={64} height={64} borderRadius={32} />
                    <View style={{ flex: 1, gap: 8 }}>
                        <Block width={180} height={20} />
                        <Block width={220} height={14} />
                    </View>
                    <Block width={120} height={26} borderRadius={8} />
                </View>
            </View>

            {/* Class Overview Card Skeleton */}
            <View style={{ borderRadius: 20, borderWidth: 1, borderColor: headerBorder, backgroundColor: isDark ? c.surface : '#FFFFFF', padding: spacing.xl }}>
                <Block width={130} height={12} style={{ marginBottom: spacing.lg }} />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg }}>
                    {[1, 2, 3].map(i => (
                        <View key={i} style={{ flex: 1, minWidth: 240, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: 18, borderRadius: 16, borderWidth: 1, borderColor: headerBorder, backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#F8FAFC' }}>
                            <Block width={46} height={46} borderRadius={13} />
                            <View style={{ flex: 1, gap: 6 }}>
                                <Block width={90} height={12} />
                                <Block width={110} height={16} />
                            </View>
                        </View>
                    ))}
                </View>
            </View>

            {/* Syllabus Card Skeleton */}
            <View style={{ borderRadius: 20, borderWidth: 1, borderColor: headerBorder, backgroundColor: isDark ? c.surface : '#FFFFFF', padding: spacing.xl }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 }}>
                        <Block width={46} height={46} borderRadius={13} />
                        <View style={{ flex: 1, gap: 6 }}>
                            <Block width={150} height={18} />
                            <Block width={280} height={13} />
                        </View>
                    </View>
                    <Block width={140} height={36} borderRadius={12} />
                </View>
                <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs }}>
                    <Block width={75} height={22} borderRadius={8} />
                    <Block width={60} height={22} borderRadius={8} />
                </View>
            </View>

            {/* Additional Info Card Skeleton */}
            <View style={{ borderRadius: 20, borderWidth: 1, borderColor: headerBorder, backgroundColor: isDark ? c.surface : '#FFFFFF', padding: spacing.xl, gap: spacing.md }}>
                <Block width={160} height={12} style={{ marginBottom: spacing.xs }} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: 14, borderWidth: 1, borderColor: headerBorder, backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#F8FAFC' }}>
                    <Block width={40} height={40} borderRadius={12} />
                    <View style={{ flex: 1, gap: 6 }}>
                        <Block width={100} height={14} />
                        <Block width={140} height={12} />
                    </View>
                    <Block width={60} height={24} borderRadius={8} />
                </View>
            </View>
        </View>
    );
};

export const StudentClassSettingsScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
    const { classId, className } = route.params || {};
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const { isDesktop } = useResponsiveLayout();
    const { height } = useWindowDimensions();

    const { user } = useAuthStore();
    const { unreadCount } = useNotificationStore();
    const displayName = user?.full_name || 'Student';

    const [classData, setClassData] = useState<any>(null);
    const [syllabus, setSyllabus] = useState<SyllabusDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [isVisible, setIsVisible] = useState(true);

    const headerBorder = c.outlineVariant;
    const headerSurface = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)';

    const handleClose = useCallback(() => {
        if (isDesktop) {
            navigation.goBack();
        } else {
            setIsVisible(false);
            setTimeout(() => navigation.goBack(), 300);
        }
    }, [isDesktop, navigation]);

    const loadData = useCallback(async () => {
        try {
            const [cData, symData, studentsData] = await Promise.all([
                classService.get(classId, 'student'),
                teacherService.getSyllabusForStudent(classId).catch(() => null),
                peopleService.getStudents(classId).catch(() => [])
            ]);
            setClassData({ ...cData, fetchedStudentsCount: studentsData?.length || 0, realStudentsData: studentsData });
            setSyllabus(symData);
        } catch { /* ignore */ } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [classId]);

    useEffect(() => { loadData(); }, [loadData]);

    const onRefresh = () => { setRefreshing(true); loadData(); };

    const professorName = classData?.teacher?.full_name || classData?.teacher_name || 'Professor';
    const professorEmail = classData?.teacher?.email || 'N/A';
    const avatarIndex = classData?.teacher?.avatar || 4;
    const studentCount = classData?.fetchedStudentsCount > 0 ? classData.fetchedStudentsCount : (classData?.studentCount || classData?.studentsCount || 0);
    const resolvedClassName = classData?.subject?.name || className || 'Class';

    const studentSidebarItems = useMemo(() => [
        { id: 'modules', label: 'Modules', icon: SquaresFour },
        { id: 'stream', label: 'Stream', icon: Megaphone },
        { id: 'assignments', label: 'Assignments', icon: FileText },
        { id: 'exam', label: 'Exam Mode', icon: Brain },
    ], []);

    const studentNavActions = useMemo(() => [
        {
            label: 'Class Info',
            icon: GearSix,
            onPress: () => {},
        },
    ], []);

    const selectStudentSidebarItem = (id: string) => {
        navigation.navigate('ClassView', { classId, className: resolvedClassName, initialTab: id });
    };

    const s = styles(c, isDark, headerBorder, headerSurface);

    // ─────────────────────────────────────────────────────────────
    // DESKTOP VIEW (Assignment Page Theme + Left Side Nav)
    // ─────────────────────────────────────────────────────────────
    if (isDesktop) {
        return (
            <View
                style={[
                    s.desktopContainer,
                    { backgroundColor: c.bg, minHeight: 0, overflow: 'hidden', flexDirection: 'row' },
                ]}
            >
                {/* ─── DESKTOP LEFT SIDE NAV ─── */}
                <ClassDesktopNav
                    className={resolvedClassName}
                    items={studentSidebarItems}
                    activeId="settings"
                    onSelect={selectStudentSidebarItem}
                    onBack={() => {
                        if (user?.role === 'teacher') {
                            navigation.navigate('TeacherMain', { screen: 'MyClasses' });
                        } else {
                            navigation.popTo('StudentMain', { screen: 'MyClasses' });
                        }
                    }}
                    onOpenClasses={() => navigation.goBack()}
                    actions={studentNavActions}
                />

                {/* ─── MAIN CONTENT SHELL ─── */}
                <View
                    style={[
                        { flex: 1, overflow: 'hidden' },
                        s.desktopContentShell,
                        {
                            backgroundColor: isDark ? c.bg : '#F8FAFC',
                            borderColor: c.outlineVariant,
                            shadowColor: isDark ? '#000000' : '#0F766E',
                            shadowOpacity: isDark ? 0.5 : 0.18,
                            boxShadow: isDark
                                ? '0 24px 64px rgba(0,0,0,0.55)'
                                : '0 24px 64px rgba(15,118,110,0.18)',
                        } as any,
                    ]}
                >
                    {/* Desktop Header */}
                    <View style={[s.desktopHeader, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderBottomColor: headerBorder }]}>
                        <View style={s.desktopHeaderInner}>
                            {/* Row 1: Breadcrumbs on Left, Actions on Right */}
                            <View style={s.desktopHeaderTopRow}>
                                <View style={s.desktopBreadcrumbRow}>
                                    <TouchableOpacity activeOpacity={0.7} onPress={handleClose}>
                                        <Text style={[s.desktopBreadcrumbText, { color: c.onSurfaceVariant }]}>{resolvedClassName}</Text>
                                    </TouchableOpacity>
                                    <CaretRight size={10} color={c.onSurfaceVariant} weight="bold" />
                                    <Text style={[s.desktopBreadcrumbText, s.desktopBreadcrumbActive, { color: c.primary }]}>Class Info</Text>
                                </View>

                                <View style={s.desktopHeaderActions}>
                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        accessibilityLabel="Refresh class data"
                                        onPress={onRefresh}
                                        style={[s.desktopIconBtn, { backgroundColor: headerSurface, borderColor: headerBorder }]}
                                    >
                                        <ArrowsClockwise size={18} color={c.onSurface} weight="bold" />
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        accessibilityLabel="Notifications"
                                        onPress={() => navigation.navigate('Notifications')}
                                        style={[s.desktopIconBtn, { backgroundColor: headerSurface, borderColor: headerBorder }]}
                                    >
                                        <Bell size={18} color={c.onSurface} weight="duotone" />
                                        {unreadCount > 0 && (
                                            <View style={[s.desktopBellDot, { borderColor: isDark ? c.surface : '#ffffff' }]} />
                                        )}
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        accessibilityRole="button"
                                        accessibilityLabel="Open profile"
                                        onPress={() => navigation.navigate('Profile')}
                                        style={[s.desktopProfileChip, { backgroundColor: headerSurface, borderColor: headerBorder }]}
                                    >
                                        <SelauraAvatar index={user?.avatar ?? 4} size={32} />
                                        <View style={{ minWidth: 0 }}>
                                            <Text style={[s.desktopProfileName, { color: c.onSurface }]} numberOfLines={1}>
                                                {displayName}
                                            </Text>
                                            <Text style={[s.desktopProfileRole, { color: c.onSurfaceVariant }]}>
                                                Student
                                            </Text>
                                        </View>
                                        <CaretDown size={12} color={c.secondary} weight="bold" />
                                    </TouchableOpacity>
                                </View>
                            </View>

                            {/* Row 2: Title Row */}
                            <View style={s.desktopTitleRow}>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    accessibilityLabel="Back to class"
                                    onPress={handleClose}
                                    style={[s.desktopBackBtn, { backgroundColor: headerSurface, borderColor: headerBorder }]}
                                >
                                    <ArrowLeft size={18} color={c.onSurface} weight="bold" />
                                </TouchableOpacity>
                                <Text style={[s.desktopTitle, { color: c.onSurface }]}>Class Information</Text>
                                <View style={[s.desktopMetaPill, { backgroundColor: headerSurface, borderColor: headerBorder }]}>
                                    {loading ? (
                                        <Animated.View style={{ width: 120, height: 12, borderRadius: 6, backgroundColor: c.skeleton }} />
                                    ) : (
                                        <>
                                            <Text style={[s.desktopMetaPillText, { color: c.onSurfaceVariant }]}>
                                                {studentCount + 1} Member{studentCount === 0 ? '' : 's'}
                                            </Text>
                                            <View style={[s.desktopMetaDot, { backgroundColor: c.outlineVariant }]} />
                                            <Text style={[s.desktopMetaPillText, { color: c.primary }]}>
                                                {professorName}
                                            </Text>
                                        </>
                                    )}
                                </View>
                            </View>
                        </View>
                    </View>

                    {/* Content */}
                    <ScrollView
                        style={{ flex: 1 }}
                        contentContainerStyle={s.desktopScrollContent}
                        showsVerticalScrollIndicator={false}
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
                    >
                        {loading ? (
                            <StudentClassSettingsSkeleton c={c} isDark={isDark} headerBorder={headerBorder} />
                        ) : (
                            <View style={{ gap: spacing.lg }}>
                                {/* Instructor Card */}
                                <View style={[s.desktopCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }]}>
                                    <Text style={[s.desktopCardSub, { color: c.primary, fontFamily: 'Outfit-Bold', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.md }]}>
                                        Course Instructor
                                    </Text>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
                                        <SelauraAvatar index={avatarIndex} size={64} />
                                        <View style={{ flex: 1 }}>
                                            <Text style={[s.desktopCardTitle, { fontSize: 20, color: c.onSurface }]}>{professorName}</Text>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                                                <EnvelopeSimple size={16} color={c.onSurfaceVariant} />
                                                <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>{professorEmail}</Text>
                                            </View>
                                        </View>
                                        <View style={[s.desktopTag, { backgroundColor: isDark ? 'rgba(77,182,172,0.15)' : 'rgba(30,140,129,0.1)' }]}>
                                            <Text style={[s.desktopTagText, { color: c.primary }]}>Verified Instructor</Text>
                                        </View>
                                    </View>
                                </View>

                                {/* Class Overview Card */}
                                <View style={[s.desktopCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }]}>
                                    <Text style={[s.desktopCardSub, { color: c.primary, fontFamily: 'Outfit-Bold', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing.lg }]}>
                                        Class Overview
                                    </Text>
                                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg }}>
                                        <View style={[s.desktopInfoBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#F8FAFC', borderColor: headerBorder }]}>
                                            <View style={[s.desktopIconCircle, { backgroundColor: isDark ? 'rgba(77,182,172,0.12)' : 'rgba(30,140,129,0.08)' }]}>
                                                <Users size={22} color={c.primary} />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>Total Members</Text>
                                                <Text style={[s.desktopCardTitle, { color: c.onSurface, marginTop: 2 }]}>{studentCount + 1} enrolled</Text>
                                            </View>
                                        </View>

                                        {classData?.myEnrollment?.section ? (
                                            <View style={[s.desktopInfoBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#F8FAFC', borderColor: headerBorder }]}>
                                                <View style={[s.desktopIconCircle, { backgroundColor: isDark ? 'rgba(59,130,246,0.12)' : 'rgba(59,130,246,0.08)' }]}>
                                                    <GraduationCap size={22} color="#3B82F6" />
                                                </View>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>Your Section</Text>
                                                    <Text style={[s.desktopCardTitle, { color: c.onSurface, marginTop: 2 }]}>Section {classData.myEnrollment.section}</Text>
                                                </View>
                                            </View>
                                        ) : null}

                                        <View style={[s.desktopInfoBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : '#F8FAFC', borderColor: headerBorder }]}>
                                            <View style={[s.desktopIconCircle, { backgroundColor: isDark ? 'rgba(16,185,129,0.12)' : 'rgba(16,185,129,0.08)' }]}>
                                                <BookOpen size={22} color={c.success} />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>Subject Code</Text>
                                                <Text style={[s.desktopCardTitle, { color: c.onSurface, marginTop: 2 }]}>{classData?.subject?.code || 'N/A'}</Text>
                                            </View>
                                        </View>
                                    </View>
                                </View>

                                {/* Syllabus Card */}
                                <View style={[s.desktopCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }]}>
                                    <View style={s.desktopCardHeader}>
                                        <View style={s.desktopCardHeaderLeft}>
                                            <View style={[s.desktopIconCircle, { backgroundColor: isDark ? 'rgba(77,182,172,0.12)' : 'rgba(30,140,129,0.08)' }]}>
                                                <FileText size={22} color={c.primary} />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={[s.desktopCardTitle, { color: c.onSurface }]}>Course Syllabus</Text>
                                                <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>Curriculum topics and outline for this class</Text>
                                            </View>
                                        </View>

                                        {syllabus && (
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                onPress={() => navigation.navigate('SyllabusList', { subjectId: classId, className: resolvedClassName })}
                                                style={[s.desktopActionBtn, { backgroundColor: c.primary, borderColor: c.primary }]}
                                            >
                                                <BookOpen size={16} color={c.onPrimary} weight="bold" />
                                                <Text style={[s.desktopActionText, { color: c.onPrimary }]}>View Full Syllabus</Text>
                                                <ArrowUpRight size={14} color={c.onPrimary} weight="bold" />
                                            </TouchableOpacity>
                                        )}
                                    </View>

                                    {syllabus ? (
                                        <View style={{ marginTop: spacing.md, gap: spacing.md }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                                                <View style={[s.desktopTag, { backgroundColor: isDark ? 'rgba(77,182,172,0.15)' : 'rgba(30,140,129,0.1)' }]}>
                                                    <Text style={[s.desktopTagText, { color: c.primary }]}>{syllabus.status?.replace('_', ' ') || 'Active'}</Text>
                                                </View>
                                                <View style={[s.desktopTag, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}>
                                                    <Text style={[s.desktopTagText, { color: c.onSurfaceVariant }]}>v{syllabus.version_number}</Text>
                                                </View>
                                                {syllabus.status === 'APPROVED' && <CheckCircle size={15} color={c.success} weight="fill" />}
                                            </View>
                                            {syllabus.units && syllabus.units.length > 0 && (
                                                <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>
                                                    {syllabus.units.length} unit{syllabus.units.length === 1 ? '' : 's'} available to study
                                                </Text>
                                            )}
                                        </View>
                                    ) : (
                                        <View style={{ paddingVertical: spacing.xl, alignItems: 'center' }}>
                                            <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>No syllabus uploaded yet for this class.</Text>
                                        </View>
                                    )}
                                </View>
                            </View>
                        )}
                    </ScrollView>
                </View>
            </View>
        );
    }

    // ─────────────────────────────────────────────────────────────
    // MOBILE BOTTOM SHEET (Preserved)
    // ─────────────────────────────────────────────────────────────
    return (
        <GlassBottomSheet visible={isVisible} onClose={handleClose} desktopWidth={640}>
            <View style={{
                backgroundColor: isDark ? '#1a2230' : '#ffffff',
                borderTopLeftRadius: 32,
                borderTopRightRadius: 32,
                paddingBottom: Math.max(insets.bottom, 24),
                height: height * 0.75,
                overflow: 'hidden'
            }}>
                <View style={{ padding: spacing.xl, paddingBottom: spacing.sm }}>
                    <View style={{ width: 40, height: 5, backgroundColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)', borderRadius: 3, alignSelf: 'center', marginBottom: spacing.md }} />
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 24, fontFamily: 'Outfit-Bold', color: c.onSurface, letterSpacing: -0.5 }}>Class Info</Text>
                    </View>
                    <View style={{ marginTop: 2 }}>
                        <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.secondary }} numberOfLines={1}>{resolvedClassName}</Text>
                    </View>
                </View>

                <ScrollView 
                    contentContainerStyle={s.scrollContent} 
                    showsVerticalScrollIndicator={false}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
                >
                {loading ? (
                    <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: spacing['4xl'], gap: spacing.md }}>
                        <ActivityIndicator size="large" color={c.primary} />
                        <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.secondary }}>Loading class info...</Text>
                    </View>
                ) : (
                <>
                {/* Professor Info Card */}
                <View style={[s.card, neuSilkyRaised(isDark, 19, '#ffffff')]}>
                    <Text style={[s.sectionLabel, { marginBottom: spacing.md }]}>Class Instructor</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                        <SelauraAvatar index={avatarIndex} size={60} />
                        <View style={{ flex: 1 }}>
                            <Text style={s.profName}>{professorName}</Text>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                                <EnvelopeSimple size={14} color={c.secondary} />
                                <Text style={s.profEmail} numberOfLines={1}>{professorEmail}</Text>
                            </View>
                        </View>
                    </View>
                </View>

                {/* Members Card */}
                <View style={[s.card, neuSilkyRaised(isDark, 19, '#ffffff')]}>
                    <Text style={[s.sectionLabel, { marginBottom: spacing.md }]}>Class Overview</Text>
                    
                    <View style={s.overviewRow}>
                        <View style={[s.iconCircle, neuInset(isDark, 12)]}>
                            <Users size={20} color={c.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={s.rowTitle}>Total Members</Text>
                            <Text style={s.rowSub}>Includes instructor and students</Text>
                        </View>
                        <View style={[s.badge, neuInset(isDark, 8)]}>
                            <Text style={s.badgeText}>{studentCount + 1}</Text>
                        </View>
                    </View>
                    
                    {classData?.myEnrollment?.section && (
                        <View style={[s.overviewRow, { marginTop: spacing.md }]}>
                            <View style={[s.iconCircle, neuInset(isDark, 12)]}>
                                <GraduationCap size={20} color={c.primary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={s.rowTitle}>Your Section</Text>
                                <Text style={s.rowSub}>Current enrolled block</Text>
                            </View>
                            <View style={[s.badge, neuInset(isDark, 8)]}>
                                <Text style={s.badgeText}>Section {classData?.myEnrollment?.section}</Text>
                            </View>
                        </View>
                    )}
                </View>

                {/* Syllabus Card */}
                <View style={[s.card, neuSilkyRaised(isDark, 19, '#ffffff')]}>
                    <Text style={[s.sectionLabel, { marginBottom: spacing.md }]}>Course Syllabus</Text>
                    
                    {syllabus ? (
                        <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.navigate('SyllabusList', { subjectId: classId, className: resolvedClassName }); }}
                            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}
                        >
                            <View style={[s.iconCircle, neuInset(isDark, 12), { width: 44, height: 44 }]}>
                                <FileText size={20} color={c.primary} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                                    <View style={[s.badge, neuInset(isDark, 12), { backgroundColor: '#ffffff' }]}>
                                        <Text style={[s.badgeText, { fontSize: 10 }]}>
                                            {syllabus.status?.replace('_', ' ') || 'Active'}
                                        </Text>
                                    </View>
                                    <View style={[s.badge, neuInset(isDark, 12), { backgroundColor: '#ffffff' }]}>
                                        <Text style={[s.badgeText, { fontSize: 10 }]}>v{syllabus.version_number}</Text>
                                    </View>
                                    {syllabus.status === 'APPROVED' && <CheckCircle size={14} color={c.success} />}
                                </View>
                                {syllabus.subject_name && (
                                    <Text style={s.rowTitle} numberOfLines={1}>{syllabus.subject_name}</Text>
                                )}
                            </View>
                            <CaretRight size={18} color={c.secondary} />
                        </TouchableOpacity>
                    ) : (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, opacity: 0.5 }}>
                            <View style={[s.iconCircle, neuInset(isDark, 12), { width: 44, height: 44 }]}>
                                <FileText size={20} color={c.secondary} />
                            </View>
                            <Text style={s.rowTitle}>No syllabus uploaded</Text>
                        </View>
                    )}
                </View>

                {/* Additional Info Card */}
                <View style={[s.card, neuSilkyRaised(isDark, 19, '#ffffff'), { marginBottom: spacing.xl }]}>
                    <Text style={[s.sectionLabel, { marginBottom: spacing.md }]}>Additional Information</Text>
                    
                    <View style={s.overviewRow}>
                        <View style={[s.iconCircle, neuInset(isDark, 12)]}>
                            <BookOpen size={20} color={c.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={s.rowTitle}>Subject Code</Text>
                            <Text style={s.rowSub}>Official course identifier</Text>
                        </View>
                        <View style={[s.badge, neuInset(isDark, 8)]}>
                            <Text style={s.badgeText}>{classData?.subject?.code || 'N/A'}</Text>
                        </View>
                    </View>

                    <View style={[s.overviewRow, { marginTop: spacing.md }]}>
                        <View style={[s.iconCircle, neuInset(isDark, 12)]}>
                            <ArrowLeft size={20} color={c.primary} style={{ transform: [{ rotate: '180deg' }] }} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={s.rowTitle}>Class Status</Text>
                            <Text style={s.rowSub}>Current enrollment status</Text>
                        </View>
                        <View style={[s.badge, neuInset(isDark, 8), { backgroundColor: isDark ? 'rgba(76, 175, 80, 0.15)' : '#E8F5E9' }]}>
                            <Text style={[s.badgeText, { color: '#4CAF50' }]}>Active</Text>
                        </View>
                    </View>
                </View>
            </>
            )}
            </ScrollView>
            </View>
        </GlassBottomSheet>
    );
};

const styles = (c: any, isDark: boolean, headerBorder: string, headerSurface: string) => StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },

    // ─── DESKTOP THEME ───
    desktopContainer: {
        flex: 1,
        width: '100%',
        minHeight: '100%',
    },
    desktopContentShell: {
        marginTop: spacing.lg,
        marginBottom: spacing.lg,
        marginRight: spacing.lg,
        borderRadius: 28,
        borderWidth: 1,
        overflow: 'hidden',
        shadowOffset: { width: 0, height: 18 },
        shadowRadius: 32,
        elevation: 10,
    },
    desktopHeader: {
        borderBottomWidth: 1,
    },
    desktopHeaderInner: {
        width: '100%',
        paddingHorizontal: spacing['2xl'],
        paddingTop: spacing.xl,
        paddingBottom: spacing.lg,
    },
    desktopHeaderTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.lg,
        marginBottom: 16,
    },
    desktopBreadcrumbRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
    },
    desktopBreadcrumbText: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Medium',
        letterSpacing: 0.3,
    },
    desktopBreadcrumbActive: {
        fontFamily: 'Outfit-Bold',
    },
    desktopTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 14,
    },
    desktopBackBtn: {
        width: 40,
        height: 40,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    desktopTitle: {
        fontSize: 32,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.8,
        lineHeight: 40,
    },
    desktopMetaPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 999,
        borderWidth: 1,
    },
    desktopMetaPillText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    desktopMetaDot: {
        width: 4,
        height: 4,
        borderRadius: 2,
    },
    desktopHeaderActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    desktopIconBtn: {
        width: 40,
        height: 40,
        borderRadius: 13,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
    },
    desktopBellDot: {
        position: 'absolute',
        top: 9,
        right: 9,
        width: 7,
        height: 7,
        borderRadius: 3.5,
        backgroundColor: '#EF4444',
        borderWidth: 1.5,
    },
    desktopProfileChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingLeft: 4,
        paddingRight: 14,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
    },
    desktopProfileName: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Bold',
        maxWidth: 140,
    },
    desktopProfileRole: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Medium',
    },
    desktopScrollContent: {
        width: '100%',
        paddingHorizontal: spacing['2xl'],
        paddingTop: spacing.xl,
        paddingBottom: 80,
    },
    desktopCard: {
        borderRadius: 20,
        borderWidth: 1,
        padding: 22,
        marginBottom: spacing.lg,
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 10,
        elevation: 2,
    },
    desktopCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 16,
    },
    desktopCardHeaderLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        flex: 1,
    },
    desktopIconCircle: {
        width: 46,
        height: 46,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
    },
    desktopCardTitle: {
        fontSize: 18.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.3,
    },
    desktopCardSub: {
        fontSize: 14,
        fontFamily: 'Outfit-Regular',
        marginTop: 2,
        lineHeight: 20,
    },
    desktopActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
    },
    desktopActionText: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Bold',
    },
    desktopTag: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
        alignSelf: 'flex-start',
    },
    desktopTagText: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.2,
    },
    desktopInfoBox: {
        flex: 1,
        minWidth: 240,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: 18,
        borderRadius: 16,
        borderWidth: 1,
    },

    // ─── MOBILE STYLES (Preserved) ───
    scrollContent: { padding: spacing.lg, paddingTop: spacing.xl, paddingBottom: 60, gap: spacing.xl },
    card: { padding: spacing.lg, borderRadius: 16 },
    sectionLabel: { fontSize: 14, fontFamily: 'Outfit-Bold', color: c.secondary, letterSpacing: 1, textTransform: 'uppercase' },
    profName: { fontSize: 18, fontFamily: 'Outfit-Bold', color: c.onSurface },
    profEmail: { fontSize: 13, fontFamily: 'Outfit-Medium', color: c.secondary },
    overviewRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    iconCircle: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff' },
    rowTitle: { fontSize: 15, fontFamily: 'Outfit-Bold', color: c.onSurface },
    rowSub: { fontSize: 12, fontFamily: 'Outfit-Regular', color: c.secondary, marginTop: 2 },
    badge: { paddingHorizontal: spacing.md, paddingVertical: 4, borderRadius: 8 },
    badgeText: { fontSize: 12, fontFamily: 'Outfit-Bold', color: c.primary },
});
