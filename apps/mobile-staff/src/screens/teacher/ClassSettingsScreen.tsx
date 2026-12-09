import { usePagerResize } from '../../hooks/usePagerResize';
import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Share,
    TextInput, Animated, Platform, Pressable, ActivityIndicator, useWindowDimensions
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BlurView } from 'expo-blur';
import { GlassBottomSheet } from '../../components/ui/GlassBottomSheet';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import * as Haptics from 'expo-haptics';
import * as ClipboardExpo from 'expo-clipboard';
import { useTheme } from '../../theme/ThemeContext';
import { classService, peopleService, teacherService } from '../../services/dataService';
import { spacing } from '../../theme/tokens';
import {
    ArrowLeft, Users, BookOpen, Copy, ShareNetwork, CaretRight, FileText,
    X, MagnifyingGlass, Trash, Warning, CheckCircle, Hash, Link,
    CaretDown, CaretUp, ArrowUpRight, Check,
    SquaresFour, ClipboardText, Megaphone, Brain, ChartBar, GearSix, Plus, Info,
    CheckSquare, Square, TextAlignLeft,
} from 'phosphor-react-native';
import type { SyllabusDetail } from '../../types';
import { useNeuColors, neuSilkyRaised, neuInset } from '../../theme/neuTheme';
import { API_BASE_URL } from '../../config/api';
import { useUIStore } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';
import { SelauraAvatar } from '../../components/ui/SelauraAvatar';
import { ClassDesktopNav } from '../../components/nav/ClassDesktopNav';

const WEB_INPUT_RESET = Platform.OS === 'web'
    ? ({
        outlineStyle: 'none',
        outlineWidth: 0,
        outlineColor: 'transparent',
        boxShadow: 'none',
    } as any)
    : {};

const TeacherClassSettingsSkeleton = ({ c, isDark, headerBorder }: { c: any; isDark: boolean; headerBorder: string }) => {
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
        <View style={{ gap: 20, width: '100%' }}>
            {/* Filter Pills Skeleton */}
            <View
                style={{
                    flexDirection: 'row',
                    gap: 8,
                    marginBottom: 8,
                    alignSelf: 'flex-start',
                }}
            >
                <Block width={100} height={42} borderRadius={12} />
                <Block width={120} height={42} borderRadius={12} />
                <Block width={110} height={42} borderRadius={12} />
                <Block width={130} height={42} borderRadius={12} />
            </View>

            {/* Top Stats Skeleton */}
            <View style={{ flexDirection: 'row', gap: 16 }}>
                {[0, 1, 2].map((i) => (
                    <View
                        key={i}
                        style={{
                            flex: 1,
                            padding: 20,
                            borderRadius: 20,
                            borderWidth: 1,
                            borderColor: headerBorder,
                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                            gap: 12,
                        }}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                            <Block width={44} height={44} borderRadius={13} />
                            <Block width={110} height={14} />
                        </View>
                        <Block width={80} height={28} />
                    </View>
                ))}
            </View>

            {/* Class Join Code Card Skeleton */}
            <View
                style={{
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: headerBorder,
                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                    padding: 22,
                    gap: 16,
                }}
            >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                    <Block width={44} height={44} borderRadius={12} />
                    <View style={{ flex: 1, gap: 8 }}>
                        <Block width={160} height={18} />
                        <Block width={300} height={13} />
                    </View>
                </View>

                <View
                    style={{
                        padding: 18,
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: headerBorder,
                        backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                    }}
                >
                    <View style={{ gap: 8 }}>
                        <Block width={70} height={11} />
                        <Block width={140} height={32} borderRadius={8} />
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                        <Block width={100} height={42} borderRadius={12} />
                        <Block width={80} height={42} borderRadius={12} />
                    </View>
                </View>
            </View>

            {/* Direct Invite Link Card Skeleton */}
            <View
                style={{
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: headerBorder,
                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                    padding: 22,
                    gap: 16,
                }}
            >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                    <Block width={44} height={44} borderRadius={12} />
                    <View style={{ flex: 1, gap: 8 }}>
                        <Block width={150} height={18} />
                        <Block width={320} height={13} />
                    </View>
                </View>

                <View
                    style={{
                        padding: 18,
                        borderRadius: 16,
                        borderWidth: 1,
                        borderColor: headerBorder,
                        backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC',
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                    }}
                >
                    <View style={{ flex: 1, marginRight: 16, gap: 8 }}>
                        <Block width={70} height={11} />
                        <Block width="75%" height={16} />
                    </View>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                        <Block width={100} height={42} borderRadius={12} />
                        <Block width={80} height={42} borderRadius={12} />
                    </View>
                </View>
            </View>
        </View>
    );
};

interface SkeletonBlockProps { width?: number | string; height: number; style?: any; colors: any }
const SkeletonBlock = ({ width, height, style, colors }: SkeletonBlockProps) => {
    const opacity = useRef(new Animated.Value(0.3)).current;
    useEffect(() => {
        const anim = Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, { toValue: 0.7, duration: 900, useNativeDriver: false }),
                Animated.timing(opacity, { toValue: 0.3, duration: 900, useNativeDriver: false }),
            ]),
        );
        anim.start();
        return () => anim.stop();
    }, []);
    return <Animated.View style={[{ width, height, borderRadius: 10, backgroundColor: colors.skeleton, opacity }, style]} />;
};

type TabId = 'code' | 'people' | 'syllabus' | 'danger';

export const ClassSettingsScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
    const { classId, className } = route.params || {};
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const { isDesktop, isUltraWide } = useResponsiveLayout();
    const { width, height } = useWindowDimensions();
    const [pageWidth, setPageWidth] = useState(width);

    const { user } = useAuthStore();
    const displayName = user?.full_name || 'Professor';

    const [derivedClassName, setDerivedClassName] = useState(className || '');
    const [students, setStudents] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [classCode, setClassCode] = useState('');
    const [subjectCode, setSubjectCode] = useState('');
    const [showAllStudents, setShowAllStudents] = useState(false);
    const [activeTab, setActiveTab] = useState<TabId>('code');
    const [deleteModalVisible, setDeleteModalVisible] = useState(false);
    const [syllabus, setSyllabus] = useState<SyllabusDetail | null>(null);
    const [syllabusLoading, setSyllabusLoading] = useState(true);
    const [syllabusViewMode, setSyllabusViewMode] = useState<'grid' | 'list'>('grid');
    const [syllabusSearchQuery, setSyllabusSearchQuery] = useState('');
    const [syllabusSelectedUnitId, setSyllabusSelectedUnitId] = useState<string>('all');
    const [collapsedSyllabusUnits, setCollapsedSyllabusUnits] = useState<Record<string, boolean>>({});
    const [searchQuery, setSearchQuery] = useState('');
    const [infoModalVisible, setInfoModalVisible] = useState(false);
    const [selectionMode, setSelectionMode] = useState(false);
    const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
    const [pendingRemoval, setPendingRemoval] = useState<{ ids: string[] } | null>(null);
    const [removingStudents, setRemovingStudents] = useState(false);

    const activeColor = isDark ? '#4DB6AC' : '#1E8C81';
    const headerBorder = c.outlineVariant;
    const headerSurface = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)';
    
    const [isVisible, setIsVisible] = useState(true);

    const handleClose = useCallback(() => {
        if (isDesktop) {
            navigation.goBack();
        } else {
            setIsVisible(false);
            setTimeout(() => navigation.goBack(), 300);
        }
    }, [isDesktop, navigation]);

    // iOS segmented control animation (mobile only)
    const tabIndicatorX = useRef(new Animated.Value(0)).current;
    const TAB_ORDER: TabId[] = ['code', 'people', 'syllabus', 'danger'];

    const scrollViewRef = useRef<ScrollView>(null);
    const pagerResizing = usePagerResize(scrollViewRef, pageWidth, TAB_ORDER.indexOf(activeTab));
    const prevTabIndexRef = useRef(0);

    const animateToTab = (tabId: TabId, shouldScroll = true) => {
        const index = TAB_ORDER.indexOf(tabId);
        prevTabIndexRef.current = index;
        
        Animated.spring(tabIndicatorX, {
            toValue: index,
            useNativeDriver: true,
            damping: 14,
            stiffness: 140,
            mass: 0.8,
        }).start();

        if (shouldScroll && scrollViewRef.current) {
            scrollViewRef.current.scrollTo({ x: index * pageWidth, animated: true });
        }
    };

    const loadData = useCallback(async () => {
        try {
            const [studentsData, code] = await Promise.all([
                peopleService.getStudents(classId),
                peopleService.getClassCode(classId).catch(() => ''),
            ]);
            setStudents(studentsData || []);
            setClassCode(code);
            const details: any = await classService.get(classId, 'teacher').catch(() => null);
            const subject = details?.subject && typeof details.subject === 'object'
                ? details.subject
                : details?.subjects;
            setSubjectCode(subject?.code || subject?.course_id || '');
            if (!derivedClassName) {
                const resolvedName = subject?.class_name || subject?.name || details?.name;
                if (resolvedName) setDerivedClassName(resolvedName);
            }
        } catch { /* ignore */ } finally { setLoading(false); setRefreshing(false); }
    }, [classId, derivedClassName]);

    const loadSyllabus = useCallback(async () => {
        try {
            const data = await teacherService.getSyllabus(classId);
            setSyllabus(data);
        } catch { /* ignore */ } finally { setSyllabusLoading(false); }
    }, [classId]);

    useEffect(() => { loadData(); loadSyllabus(); }, [loadData, loadSyllabus]);

    const onRefresh = () => {
        setRefreshing(true);
        loadData();
        loadSyllabus();
    };

    const handleCopyCode = async () => {
        if (!classCode) return;
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await ClipboardExpo.setStringAsync(classCode);
        useUIStore.getState().showAlert('Class code copied to clipboard!', 'success');
    };

    const handleShareCode = async () => {
        if (!classCode) return;
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            await Share.share({ message: `Join my class on Selaura using the Class Code: ${classCode}` });
        } catch { /* ignore */ }
    };

    const inviteLink = `${API_BASE_URL}/invite/student/${classId}`;
    const handleCopyInviteLink = async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        await ClipboardExpo.setStringAsync(inviteLink);
        useUIStore.getState().showAlert('Invite link copied!', 'success');
    };

    const handleShareInviteLink = async () => {
        try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            await Share.share({ message: `Join my class on Selaura!\n\nLink: ${inviteLink}` });
        } catch { /* ignore */ }
    };

    const handleDeleteClass = async () => {
        setDeleteModalVisible(false);
        try {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
            await classService.delete(classId);
            navigation.popToTop();
        } catch { /* ignore */ }
    };

    const getStudentId = (item: any): string =>
        item?.student_id || item?.users?.id || item?.id || item?.user_id || '';

    const getStudentName = (item: any): string =>
        item?.users?.full_name || item?.full_name || 'Student';

    const toggleSelectionMode = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
        setSelectionMode((prev) => {
            if (prev) {
                setSelectedStudentIds([]);
            } else {
                // Show the full roster while selecting so hidden rows can be
                // included without an extra tap.
                setShowAllStudents(true);
            }
            return !prev;
        });
    };

    const toggleStudentSelection = (studentId: string) => {
        if (!studentId) return;
        Haptics.selectionAsync().catch(() => { });
        setSelectedStudentIds((prev) =>
            prev.includes(studentId)
                ? prev.filter((id) => id !== studentId)
                : [...prev, studentId]
        );
    };

    const requestRemoveStudent = (item: any) => {
        const studentId = getStudentId(item);
        if (!studentId) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
        setPendingRemoval({ ids: [studentId] });
    };

    const requestRemoveSelected = () => {
        if (!selectedStudentIds.length) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });
        setPendingRemoval({ ids: [...selectedStudentIds] });
    };

    const confirmRemoveStudents = async () => {
        if (!pendingRemoval || removingStudents) return;
        const idsToRemove = [...pendingRemoval.ids];
        setRemovingStudents(true);
        try {
            await peopleService.removeStudents(classId, idsToRemove);
            const removed = new Set(idsToRemove);
            setStudents((prev) => prev.filter((item) => !removed.has(getStudentId(item))));
            const remainingSelected = selectedStudentIds.filter((id) => !removed.has(id));
            setSelectedStudentIds(remainingSelected);
            if (!remainingSelected.length) setSelectionMode(false);
            setPendingRemoval(null);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
            useUIStore.getState().showAlert(
                idsToRemove.length === 1
                    ? 'Student removed from the class.'
                    : `${idsToRemove.length} students removed from the class.`,
                'success',
            );
        } catch (error: any) {
            const msg = error?.response?.data?.message || error?.message || 'Failed to remove students';
            useUIStore.getState().showAlert(
                typeof msg === 'string' ? msg : JSON.stringify(msg),
                'error',
            );
        } finally {
            setRemovingStudents(false);
        }
    };

    const filteredStudents = useMemo(() => {
        if (!searchQuery.trim()) return students;
        const q = searchQuery.toLowerCase().trim();
        return students.filter((s: any) => {
            const name = (s.users?.full_name || s.full_name || '').toLowerCase();
            const email = (s.users?.email || s.email || '').toLowerCase();
            return name.includes(q) || email.includes(q);
        });
    }, [students, searchQuery]);

    const filteredStudentIds = useMemo(
        () => filteredStudents.map(getStudentId).filter(Boolean),
        [filteredStudents],
    );
    const allFilteredSelected =
        filteredStudentIds.length > 0 &&
        filteredStudentIds.every((id) => selectedStudentIds.includes(id));

    const toggleSelectAllFiltered = () => {
        Haptics.selectionAsync().catch(() => { });
        setSelectedStudentIds((prev) => {
            if (allFilteredSelected) {
                return prev.filter((id) => !filteredStudentIds.includes(id));
            }
            return Array.from(new Set([...prev, ...filteredStudentIds]));
        });
    };

    // Desktop Left Sidebar navigation items
    const sidebarItems = useMemo(() => [
        { id: 'modules', label: 'Modules', icon: SquaresFour },
        { id: 'assessments', label: 'Assessments', icon: ClipboardText },
        { id: 'stream', label: 'Stream', icon: Megaphone },
        { id: 'assignments', label: 'Assignments', icon: FileText },
        { id: 'exam', label: 'Exam Mode', icon: Brain },
        { id: 'gradebook', label: 'Gradebook', icon: BookOpen },
    ], []);

    const navActions = useMemo(() => [
        {
            label: 'Create Module',
            icon: Plus,
            onPress: () => navigation.navigate('SyllabusList', { subjectId: classId, className: derivedClassName }),
        },
        {
            label: 'Analytics',
            icon: ChartBar,
            onPress: () => navigation.navigate('TeacherProgression', { classId }),
        },
        {
            label: 'Class Settings',
            icon: GearSix,
            onPress: () => {},
        },
    ], [classId, derivedClassName, navigation]);

    const selectSidebarItem = (id: string) => {
        if (id === 'gradebook') {
            navigation.navigate('TeacherAnalytics', { classId, className: derivedClassName });
            return;
        }
        navigation.navigate('ClassView', { classId, className: derivedClassName, initialTab: id });
    };

    const s = styles(c, isDark, activeColor, headerBorder, headerSurface);

    const containerWidth = pageWidth - spacing.lg * 2;
    const segmentWidth = (containerWidth - 8) / TAB_ORDER.length;

    const translateX = tabIndicatorX.interpolate({
        inputRange: [0, 1, 2, 3],
        outputRange: [0, segmentWidth, segmentWidth * 2, segmentWidth * 3],
    });

    const TAB_DEFS: { id: TabId; icon: React.ComponentType<any>; label: string }[] = [
        { id: 'code', icon: Hash, label: 'Enroll' },
        { id: 'people', icon: Users, label: 'People' },
        { id: 'syllabus', icon: BookOpen, label: 'Syllabus' },
        { id: 'danger', icon: Warning, label: 'Delete Class' },
    ];

    // ─────────────────────────────────────────────────────────────
    // DESKTOP SUB-VIEWS (Soft Island Theme)
    // ─────────────────────────────────────────────────────────────

    const renderDesktopCodeTab = () => (
        <View style={{ gap: 20 }}>
            {/* Top 3 Stat Cards Row */}
            <View style={s.desktopStatsRow}>
                {/* Stat 1: Class Join Code */}
                <View style={[s.desktopStatCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }]}>
                    <View style={s.desktopStatHeaderRow}>
                        <View style={[s.desktopStatSquircle, { backgroundColor: isDark ? 'rgba(77,182,172,0.15)' : 'rgba(30,140,129,0.1)', borderColor: isDark ? 'rgba(77,182,172,0.25)' : 'rgba(30,140,129,0.2)' }]}>
                            <Hash size={22} color={activeColor} weight="bold" />
                        </View>
                        <Text style={[s.desktopStatLabel, { color: c.onSurfaceVariant }]}>Class Join Code</Text>
                    </View>
                    <Text style={[s.desktopStatValue, { color: activeColor, letterSpacing: 2 }]}>
                        {classCode || '------'}
                    </Text>
                </View>

                {/* Stat 2: Enrolled Students */}
                <View style={[s.desktopStatCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }]}>
                    <View style={s.desktopStatHeaderRow}>
                        <View style={[s.desktopStatSquircle, { backgroundColor: isDark ? 'rgba(249,115,22,0.15)' : '#FFF7ED', borderColor: isDark ? 'rgba(249,115,22,0.25)' : '#FFEDD5' }]}>
                            <Users size={22} color="#F97316" weight="bold" />
                        </View>
                        <Text style={[s.desktopStatLabel, { color: c.onSurfaceVariant }]}>Total Enrolled</Text>
                    </View>
                    <Text style={[s.desktopStatValue, { color: c.onSurface }]}>
                        {students.length} Students
                    </Text>
                </View>

                {/* Stat 3: Subject Code */}
                <View style={[s.desktopStatCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }]}>
                    <View style={s.desktopStatHeaderRow}>
                        <View style={[s.desktopStatSquircle, { backgroundColor: isDark ? 'rgba(59,130,246,0.15)' : '#EEF2FF', borderColor: isDark ? 'rgba(59,130,246,0.25)' : '#E0E7FF' }]}>
                            <BookOpen size={22} color="#3B82F6" weight="bold" />
                        </View>
                        <Text style={[s.desktopStatLabel, { color: c.onSurfaceVariant }]}>Subject Code</Text>
                    </View>
                    <Text style={[s.desktopStatValue, { color: '#3B82F6', fontSize: 24, lineHeight: 30, letterSpacing: 1 }]} numberOfLines={1}>
                        {subjectCode || 'N/A'}
                    </Text>
                </View>
            </View>

            {/* Class Join Code Card */}
            <View style={[s.desktopCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }]}>
                <View style={s.desktopCardHeader}>
                    <View style={s.desktopCardHeaderLeft}>
                        <View style={[s.desktopIconCircle, { backgroundColor: isDark ? 'rgba(77,182,172,0.12)' : 'rgba(30,140,129,0.08)' }]}>
                            <Hash size={24} color={activeColor} weight="bold" />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[s.desktopCardTitle, { color: c.onSurface }]}>Class Join Code</Text>
                            <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>
                                Share this 6-character code with students to enroll instantly
                            </Text>
                        </View>
                    </View>
                </View>

                {classCode ? (
                    <View style={[s.desktopCodeBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC', borderColor: headerBorder }]}>
                        <View style={{ flex: 1 }}>
                            <Text style={[s.codeLabel, { color: c.onSurfaceVariant }]}>CLASS CODE</Text>
                            <Text style={[s.desktopCodeText, { color: activeColor }]}>{classCode}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={handleCopyCode}
                                style={[s.desktopActionBtn, { backgroundColor: headerSurface, borderColor: headerBorder }]}
                            >
                                <Copy size={16} color={c.onSurface} weight="bold" />
                                <Text style={[s.desktopActionText, { color: c.onSurface }]}>Copy Code</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={handleShareCode}
                                style={[s.desktopActionBtn, { backgroundColor: c.primary, borderColor: c.primary }]}
                            >
                                <ShareNetwork size={16} color="#FFFFFF" weight="bold" />
                                <Text style={[s.desktopActionText, { color: '#FFFFFF' }]}>Share</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                ) : (
                    <View style={{ padding: 24, alignItems: 'center' }}>
                        <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>No class code available.</Text>
                    </View>
                )}
            </View>

            {/* Direct Invite Link Card */}
            {classCode ? (
                <View style={[s.desktopCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }]}>
                    <View style={s.desktopCardHeader}>
                        <View style={s.desktopCardHeaderLeft}>
                            <View style={[s.desktopIconCircle, { backgroundColor: isDark ? 'rgba(59,130,246,0.12)' : 'rgba(59,130,246,0.08)' }]}>
                                <Link size={24} color="#3B82F6" weight="bold" />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={[s.desktopCardTitle, { color: c.onSurface }]}>Direct Invite Link</Text>
                                <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>
                                    Students can click or tap this URL to enroll directly from web or mobile
                                </Text>
                            </View>
                        </View>
                    </View>

                    <View style={[s.desktopCodeBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC', borderColor: headerBorder }]}>
                        <View style={{ flex: 1, marginRight: 16 }}>
                            <Text style={[s.codeLabel, { color: c.onSurfaceVariant }]}>INVITE URL</Text>
                            <Text style={[s.desktopLinkText, { color: c.onSurface }]} numberOfLines={1}>
                                {inviteLink}
                            </Text>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={handleCopyInviteLink}
                                style={[s.desktopActionBtn, { backgroundColor: headerSurface, borderColor: headerBorder }]}
                            >
                                <Copy size={16} color={c.onSurface} weight="bold" />
                                <Text style={[s.desktopActionText, { color: c.onSurface }]}>Copy Link</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={handleShareInviteLink}
                                style={[s.desktopActionBtn, { backgroundColor: '#3B82F6', borderColor: '#3B82F6' }]}
                            >
                                <ShareNetwork size={16} color="#FFFFFF" weight="bold" />
                                <Text style={[s.desktopActionText, { color: '#FFFFFF' }]}>Share</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            ) : null}
        </View>
    );

    const renderDesktopPeopleTab = () => (
        <View style={{ gap: 20 }}>
            {/* Header / Filter bar */}
            <View
                style={[
                    s.desktopCard,
                    {
                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                        borderColor: headerBorder,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 16,
                    }
                ]}
            >
                <View style={s.desktopCardHeaderLeft}>
                    <View style={[s.desktopIconCircle, { backgroundColor: isDark ? 'rgba(77,182,172,0.12)' : 'rgba(30,140,129,0.08)' }]}>
                        <Users size={24} color={activeColor} weight="bold" />
                    </View>
                    <View>
                        <Text style={[s.desktopCardTitle, { color: c.onSurface }]}>Enrolled Students</Text>
                        <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>
                            Manage student roster, attendance and class access
                        </Text>
                    </View>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={[s.desktopMetaPill, { backgroundColor: headerSurface, borderColor: headerBorder }]}>
                        <Text style={[s.desktopMetaPillText, { color: c.onSurfaceVariant }]}>
                            {students.length} Enrolled
                        </Text>
                    </View>

                    {students.length > 0 && (
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={toggleSelectionMode}
                            style={[
                                s.desktopActionBtn,
                                {
                                    backgroundColor: selectionMode ? activeColor : headerSurface,
                                    borderColor: selectionMode ? activeColor : headerBorder,
                                    paddingVertical: 10,
                                },
                            ]}
                        >
                            {selectionMode
                                ? <Check size={16} color="#FFFFFF" weight="bold" />
                                : <CheckSquare size={16} color={c.onSurface} weight="bold" />}
                            <Text style={[s.desktopActionText, { color: selectionMode ? '#FFFFFF' : c.onSurface }]}>
                                {selectionMode ? 'Done' : 'Select'}
                            </Text>
                        </TouchableOpacity>
                    )}

                    {students.length > 0 && (
                        <View style={[s.desktopSearchBox, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC', borderColor: headerBorder }]}>
                            <MagnifyingGlass size={16} color={c.onSurfaceVariant} weight="regular" />
                            <TextInput
                                value={searchQuery}
                                onChangeText={setSearchQuery}
                                placeholder="Search by name or email..."
                                placeholderTextColor={c.onSurfaceVariant}
                                style={[s.desktopSearchInput, WEB_INPUT_RESET, { color: c.onSurface }]}
                            />
                            {searchQuery.length > 0 && (
                                <TouchableOpacity activeOpacity={0.7} onPress={() => setSearchQuery('')}>
                                    <X size={14} color={c.onSurfaceVariant} weight="bold" />
                                </TouchableOpacity>
                            )}
                        </View>
                    )}
                </View>
            </View>

            {/* Selection toolbar */}
            {selectionMode && students.length > 0 && (
                <View
                    style={[
                        s.desktopSelectionBar,
                        {
                            backgroundColor: isDark ? 'rgba(77,182,172,0.10)' : 'rgba(30,140,129,0.07)',
                            borderColor: activeColor,
                        },
                    ]}
                >
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={toggleSelectAllFiltered}
                        style={s.desktopSelectionAllBtn}
                        disabled={filteredStudentIds.length === 0}
                    >
                        {allFilteredSelected
                            ? <CheckSquare size={20} color={activeColor} weight="fill" />
                            : <Square size={20} color={activeColor} weight="bold" />}
                        <Text style={[s.desktopActionText, { color: c.onSurface }]}>
                            {allFilteredSelected ? 'Clear all' : 'Select all'}
                        </Text>
                    </TouchableOpacity>

                    <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant, marginTop: 0 }]}>
                        {selectedStudentIds.length} selected
                    </Text>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        disabled={selectedStudentIds.length === 0}
                        onPress={requestRemoveSelected}
                        style={[
                            s.desktopActionBtn,
                            {
                                backgroundColor: selectedStudentIds.length ? c.error : (isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9'),
                                borderColor: selectedStudentIds.length ? c.error : headerBorder,
                                opacity: selectedStudentIds.length ? 1 : 0.6,
                            },
                        ]}
                    >
                        <Trash size={16} color={selectedStudentIds.length ? '#FFFFFF' : c.onSurfaceVariant} weight="bold" />
                        <Text style={[s.desktopActionText, { color: selectedStudentIds.length ? '#FFFFFF' : c.onSurfaceVariant }]}>
                            Remove selected
                        </Text>
                    </TouchableOpacity>
                </View>
            )}

            {/* Full-width Soft Island Rows */}
            {students.length === 0 ? (
                <View style={[s.desktopCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder, alignItems: 'center', paddingVertical: 48, gap: 12 }]}>
                    <View style={[s.desktopIconCircle, { width: 56, height: 56, borderRadius: 28, backgroundColor: isDark ? 'rgba(77,182,172,0.12)' : 'rgba(30,140,129,0.08)' }]}>
                        <Users size={28} color={activeColor} />
                    </View>
                    <Text style={[s.desktopCardTitle, { color: c.onSurface, fontSize: 19 }]}>No students enrolled yet</Text>
                    <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant, textAlign: 'center', maxWidth: 420 }]}>
                        Share your class code or invite link from the Enroll tab for students to join.
                    </Text>
                </View>
            ) : filteredStudents.length === 0 ? (
                <View style={[s.desktopCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder, alignItems: 'center', paddingVertical: 40, gap: 10 }]}>
                    <Text style={[s.desktopCardTitle, { color: c.onSurface, fontSize: 18 }]}>No matching students</Text>
                    <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>Try a different search query.</Text>
                </View>
            ) : (
                <View style={{ gap: 12 }}>
                    {filteredStudents.map((item: any, idx: number) => {
                        const studentId = getStudentId(item) || String(idx);
                        const name = getStudentName(item);
                        const email = item.users?.email || item.email || '';
                        const avatarIndex = item.users?.avatar ?? item.avatar ?? (((name.charCodeAt(0) || 0) % 15) + 1);
                        const isSelected = selectedStudentIds.includes(studentId);

                        return (
                            <Pressable
                                key={studentId}
                                onPress={() => {
                                    if (selectionMode) toggleStudentSelection(studentId);
                                }}
                                disabled={!selectionMode}
                                style={[
                                    s.desktopStudentRowCard,
                                    {
                                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                                        borderColor: isSelected ? activeColor : headerBorder,
                                        borderWidth: isSelected ? 2 : 1,
                                    },
                                ]}
                            >
                                <View style={s.desktopStudentRowMain}>
                                    {selectionMode && (
                                        <View style={s.studentCheckbox}>
                                            {isSelected
                                                ? <CheckSquare size={24} color={activeColor} weight="fill" />
                                                : <Square size={24} color={c.onSurfaceVariant} weight="regular" />}
                                        </View>
                                    )}
                                    <View style={s.desktopAvatarSquircle}>
                                        <SelauraAvatar index={avatarIndex} size={46} type="student" />
                                    </View>
                                    <View style={{ flex: 1, minWidth: 0 }}>
                                        <Text style={[s.desktopStudentName, { color: c.onSurface }]} numberOfLines={1}>
                                            {name}
                                        </Text>
                                        <Text style={[s.desktopStudentEmail, { color: c.onSurfaceVariant }]} numberOfLines={1}>
                                            {email || 'Enrolled Student'}
                                        </Text>
                                    </View>

                                    <View style={s.desktopStudentRightActions}>
                                        {!selectionMode && (
                                            <>
                                                <View style={[s.desktopTag, { backgroundColor: isDark ? 'rgba(16,185,129,0.14)' : '#ECFDF5', borderColor: isDark ? 'rgba(16,185,129,0.3)' : '#A7F3D0', borderWidth: 1 }]}>
                                                    <CheckCircle size={13} color="#059669" weight="bold" />
                                                    <Text style={[s.desktopTagText, { color: '#059669' }]}>Active Student</Text>
                                                </View>

                                                <TouchableOpacity
                                                    activeOpacity={0.8}
                                                    onPress={() => requestRemoveStudent(item)}
                                                    accessibilityLabel={`Remove student ${name}`}
                                                    style={[
                                                        s.desktopTrashBtn,
                                                        {
                                                            backgroundColor: isDark ? 'rgba(239,68,68,0.12)' : '#FEF2F2',
                                                            borderColor: isDark ? 'rgba(239,68,68,0.3)' : '#FCA5A5',
                                                        },
                                                    ]}
                                                >
                                                    <Trash size={16} color={c.error} weight="bold" />
                                                </TouchableOpacity>
                                            </>
                                        )}
                                    </View>
                                </View>
                            </Pressable>
                        );
                    })}
                </View>
            )}
        </View>
    );

    // ─── Syllabus content listing (mirrors the student Course Syllabus) ───
    const syllabusUnitKey = (unit: any, index: number) => unit?.id || String(index);

    const sortedSyllabusUnits = useMemo(
        () => [...(syllabus?.units || [])].sort(
            (a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0),
        ),
        [syllabus?.units],
    );

    const filteredSyllabusUnits = useMemo(() => {
        let list = sortedSyllabusUnits.map((unit: any, originalIndex: number) => ({ unit, originalIndex }));

        if (syllabusSelectedUnitId !== 'all') {
            list = list.filter(
                ({ unit, originalIndex }) => syllabusUnitKey(unit, originalIndex) === syllabusSelectedUnitId,
            );
        }

        const q = syllabusSearchQuery.toLowerCase().trim();
        if (!q) return list;

        return list
            .map(({ unit, originalIndex }) => {
                if (unit.name?.toLowerCase().includes(q)) return { unit, originalIndex };
                const matchingTopics = (unit.topics || []).filter(
                    (topic: any) =>
                        topic.name?.toLowerCase().includes(q) ||
                        topic.description?.toLowerCase().includes(q),
                );
                if (matchingTopics.length > 0) {
                    return { unit: { ...unit, topics: matchingTopics }, originalIndex };
                }
                return null;
            })
            .filter(Boolean) as { unit: any; originalIndex: number }[];
    }, [sortedSyllabusUnits, syllabusSelectedUnitId, syllabusSearchQuery]);

    const syllabusMasonryColumns = useMemo(() => {
        if (syllabusViewMode === 'list') return [filteredSyllabusUnits];

        const numCols = isUltraWide ? 3 : 2;
        const cols: { unit: any; originalIndex: number }[][] = Array.from({ length: numCols }, () => []);
        const colHeights = new Array(numCols).fill(0);

        filteredSyllabusUnits.forEach((entry) => {
            const isCollapsed = !!collapsedSyllabusUnits[syllabusUnitKey(entry.unit, entry.originalIndex)];
            const approxHeight = isCollapsed ? 70 : 90 + (entry.unit.topics?.length || 0) * 48;
            let minCol = 0;
            for (let i = 1; i < numCols; i++) {
                if (colHeights[i] < colHeights[minCol]) minCol = i;
            }
            cols[minCol].push(entry);
            colHeights[minCol] += approxHeight;
        });

        return cols;
    }, [filteredSyllabusUnits, syllabusViewMode, isUltraWide, collapsedSyllabusUnits]);

    const allSyllabusUnitsCollapsed =
        !!syllabus?.units?.length &&
        syllabus.units.every((unit: any, idx: number) => collapsedSyllabusUnits[syllabusUnitKey(unit, idx)]);

    const toggleSyllabusUnitCollapse = (key: string) => {
        Haptics.selectionAsync().catch(() => { });
        setCollapsedSyllabusUnits((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    const toggleCollapseAllSyllabus = () => {
        if (!syllabus?.units?.length) return;
        Haptics.selectionAsync().catch(() => { });
        const next: Record<string, boolean> = {};
        syllabus.units.forEach((unit: any, idx: number) => {
            next[syllabusUnitKey(unit, idx)] = !allSyllabusUnitsCollapsed;
        });
        setCollapsedSyllabusUnits(next);
    };

    const clearSyllabusFilters = () => {
        setSyllabusSearchQuery('');
        setSyllabusSelectedUnitId('all');
    };

    const renderSyllabusUnitCard = (unit: any, originalIndex: number, desktop: boolean) => {
        const uid = syllabusUnitKey(unit, originalIndex);
        const isCollapsed = !!collapsedSyllabusUnits[uid];
        const topics = [...(unit.topics || [])].sort(
            (a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0),
        );

        return (
            <View
                key={`${desktop ? 'd' : 'm'}-${uid}`}
                style={[
                    desktop
                        ? s.desktopCard
                        : [neuSilkyRaised(isDark, 19, '#ffffff'), { padding: spacing.lg }],
                    {
                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                        borderColor: headerBorder,
                    },
                ]}
            >
                <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => toggleSyllabusUnitCollapse(uid)}
                    style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}
                >
                    <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                            <View style={[s.desktopTag, { backgroundColor: isDark ? 'rgba(77,182,172,0.15)' : 'rgba(30,140,129,0.1)' }]}>
                                <Text style={[s.desktopTagText, { color: activeColor }]}>UNIT {originalIndex + 1}</Text>
                            </View>
                            <View style={[s.desktopTag, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}>
                                <Text style={[s.desktopTagText, { color: c.onSurfaceVariant }]}>
                                    {topics.length} topic{topics.length === 1 ? '' : 's'}
                                </Text>
                            </View>
                        </View>
                        <Text style={[desktop ? s.desktopCardTitle : s.studentName, { color: c.onSurface }]} numberOfLines={2}>
                            {unit.name}
                        </Text>
                    </View>
                    <View style={[s.syllabusUnitChevron, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}>
                        {isCollapsed
                            ? <CaretDown size={14} color={c.onSurfaceVariant} weight="bold" />
                            : <CaretUp size={14} color={c.onSurfaceVariant} weight="bold" />}
                    </View>
                </TouchableOpacity>

                {!isCollapsed && (
                    <View style={{ marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: headerBorder }}>
                        {topics.length > 0 ? topics.map((topic: any, topicIndex: number) => (
                            <View
                                key={topic.id || topicIndex}
                                style={{ flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md, alignItems: 'flex-start' }}
                            >
                                <View style={s.syllabusTopicIndex}>
                                    <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: activeColor }}>
                                        {topicIndex + 1}
                                    </Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 14, fontFamily: 'Outfit-Medium', color: c.onSurface, lineHeight: 20 }}>
                                        {topic.name}
                                    </Text>
                                    {topic.description ? (
                                        <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 4, lineHeight: 18 }}>
                                            {topic.description}
                                        </Text>
                                    ) : null}
                                </View>
                            </View>
                        )) : (
                            <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, fontStyle: 'italic' }}>
                                No topics under this unit
                            </Text>
                        )}
                    </View>
                )}
            </View>
        );
    };

    const renderDesktopSyllabusTab = () => (
        <View style={{ gap: 20 }}>
            {syllabusLoading ? (
                <View style={[s.desktopCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder, gap: 14 }]}>
                    <SkeletonBlock width="40%" height={22} colors={c} />
                    <SkeletonBlock width="80%" height={15} colors={c} />
                    <SkeletonBlock width="60%" height={15} colors={c} />
                </View>
            ) : syllabus ? (
                <>
                    {/* Syllabus Overview Card */}
                    <View style={[s.desktopCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }]}>
                        <View style={s.desktopCardHeader}>
                            <View style={s.desktopCardHeaderLeft}>
                                <View style={[s.desktopIconCircle, { backgroundColor: isDark ? 'rgba(77,182,172,0.12)' : 'rgba(30,140,129,0.08)' }]}>
                                    <FileText size={24} color={activeColor} weight="bold" />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                                        <View style={[s.desktopTag, { backgroundColor: isDark ? 'rgba(77,182,172,0.15)' : 'rgba(30,140,129,0.1)' }]}>
                                            <Text style={[s.desktopTagText, { color: activeColor }]}>
                                                {syllabus.status?.replace('_', ' ') || 'Active'}
                                            </Text>
                                        </View>
                                        <View style={[s.desktopTag, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}>
                                            <Text style={[s.desktopTagText, { color: c.onSurfaceVariant }]}>
                                                v{syllabus.version_number}
                                            </Text>
                                        </View>
                                        {syllabus.status === 'APPROVED' && <CheckCircle size={15} color={c.success} weight="fill" />}
                                    </View>
                                    <Text style={[s.desktopCardTitle, { color: c.onSurface, fontSize: 20 }]}>
                                        {syllabus.subject_name || derivedClassName}
                                    </Text>
                                    <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>
                                        {syllabus.units?.length || 0} Units • Comprehensive curriculum and learning goals
                                    </Text>
                                </View>
                            </View>

                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => navigation.navigate('SyllabusList', { subjectId: classId, className: derivedClassName })}
                                style={[s.desktopActionBtn, { backgroundColor: c.primary, borderColor: c.primary }]}
                            >
                                <BookOpen size={16} color={c.onPrimary} weight="bold" />
                                <Text style={[s.desktopActionText, { color: c.onPrimary }]}>Manage Syllabus</Text>
                                <ArrowUpRight size={14} color={c.onPrimary} weight="bold" />
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Course Syllabus listing — same Google Keep approach as the student view */}
                    <View style={[s.syllabusToolbar, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }]}>
                        <View style={[s.desktopSearchBox, { flex: 1, minWidth: 220, backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#F8FAFC', borderColor: headerBorder }]}>
                            <MagnifyingGlass size={16} color={c.onSurfaceVariant} weight="bold" />
                            <TextInput
                                value={syllabusSearchQuery}
                                onChangeText={setSyllabusSearchQuery}
                                placeholder="Search topics, units..."
                                placeholderTextColor={c.onSurfaceVariant}
                                style={[s.desktopSearchInput, WEB_INPUT_RESET, { color: c.onSurface }]}
                            />
                            {syllabusSearchQuery.length > 0 && (
                                <TouchableOpacity activeOpacity={0.7} onPress={() => setSyllabusSearchQuery('')}>
                                    <X size={14} color={c.onSurfaceVariant} weight="bold" />
                                </TouchableOpacity>
                            )}
                        </View>

                        <View style={[s.syllabusViewModeGroup, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }]}>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                accessibilityLabel="Masonry grid view"
                                onPress={() => { Haptics.selectionAsync().catch(() => { }); setSyllabusViewMode('grid'); }}
                                style={[s.syllabusViewModeBtn, syllabusViewMode === 'grid' && { backgroundColor: isDark ? 'rgba(77,182,172,0.18)' : 'rgba(30,140,129,0.12)' }]}
                            >
                                <SquaresFour size={16} color={syllabusViewMode === 'grid' ? activeColor : c.onSurfaceVariant} weight={syllabusViewMode === 'grid' ? 'bold' : 'regular'} />
                            </TouchableOpacity>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                accessibilityLabel="List view"
                                onPress={() => { Haptics.selectionAsync().catch(() => { }); setSyllabusViewMode('list'); }}
                                style={[s.syllabusViewModeBtn, syllabusViewMode === 'list' && { backgroundColor: isDark ? 'rgba(77,182,172,0.18)' : 'rgba(30,140,129,0.12)' }]}
                            >
                                <TextAlignLeft size={16} color={syllabusViewMode === 'list' ? activeColor : c.onSurfaceVariant} weight={syllabusViewMode === 'list' ? 'bold' : 'regular'} />
                            </TouchableOpacity>
                        </View>

                        {!!syllabus.units?.length && (
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={toggleCollapseAllSyllabus}
                                style={[s.syllabusToggleBtn, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }]}
                            >
                                {allSyllabusUnitsCollapsed
                                    ? <CaretDown size={14} color={c.onSurfaceVariant} weight="bold" />
                                    : <CaretUp size={14} color={c.onSurfaceVariant} weight="bold" />}
                                <Text style={[s.syllabusToggleBtnText, { color: c.onSurfaceVariant }]}>
                                    {allSyllabusUnitsCollapsed ? 'Expand All' : 'Collapse All'}
                                </Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    {!!syllabus.units?.length && (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.syllabusPillsRow}>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setSyllabusSelectedUnitId('all')}
                                style={[
                                    s.syllabusPill,
                                    syllabusSelectedUnitId === 'all'
                                        ? { backgroundColor: activeColor, borderColor: activeColor }
                                        : { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder },
                                ]}
                            >
                                <Text style={[s.syllabusPillText, { color: syllabusSelectedUnitId === 'all' ? '#FFFFFF' : c.onSurfaceVariant }]}>
                                    All Units ({syllabus.units.length})
                                </Text>
                            </TouchableOpacity>

                            {sortedSyllabusUnits.map((unit: any, idx: number) => {
                                const uid = syllabusUnitKey(unit, idx);
                                const isSelected = syllabusSelectedUnitId === uid;
                                return (
                                    <TouchableOpacity
                                        key={uid}
                                        activeOpacity={0.8}
                                        onPress={() => setSyllabusSelectedUnitId(uid)}
                                        style={[
                                            s.syllabusPill,
                                            isSelected
                                                ? { backgroundColor: activeColor, borderColor: activeColor }
                                                : { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder },
                                        ]}
                                    >
                                        <Text style={[s.syllabusPillText, { color: isSelected ? '#FFFFFF' : c.onSurfaceVariant }]}>
                                            Unit {idx + 1}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    )}

                    {(syllabus.units?.length || 0) === 0 ? (
                        <View style={[s.desktopCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder, padding: 36, alignItems: 'center' }]}>
                            <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>No units or topics detailed yet.</Text>
                        </View>
                    ) : filteredSyllabusUnits.length === 0 ? (
                        <View style={[s.desktopCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder, alignItems: 'center', paddingVertical: 40, gap: 10 }]}>
                            <View style={[s.desktopIconCircle, { width: 52, height: 52, borderRadius: 26, backgroundColor: isDark ? 'rgba(77,182,172,0.12)' : 'rgba(30,140,129,0.08)' }]}>
                                <MagnifyingGlass size={24} color={activeColor} />
                            </View>
                            <Text style={[s.desktopCardTitle, { color: c.onSurface, fontSize: 18 }]}>No topics found</Text>
                            <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant, textAlign: 'center', maxWidth: 440 }]}>
                                No units or topics matched your search.
                            </Text>
                            <TouchableOpacity
                                activeOpacity={0.85}
                                onPress={clearSyllabusFilters}
                                style={[s.desktopActionBtn, { backgroundColor: activeColor, borderColor: activeColor, marginTop: 4 }]}
                            >
                                <Text style={[s.desktopActionText, { color: '#FFFFFF' }]}>Clear Filters</Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <View style={s.syllabusMasonryContainer}>
                            {syllabusMasonryColumns.map((colItems, colIdx) => (
                                <View key={colIdx} style={s.syllabusMasonryColumn}>
                                    {colItems.map(({ unit, originalIndex }) => renderSyllabusUnitCard(unit, originalIndex, true))}
                                </View>
                            ))}
                        </View>
                    )}
                </>
            ) : (
                <View style={[s.desktopCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder, alignItems: 'center', paddingVertical: 48, gap: 12 }]}>
                    <View style={[s.desktopIconCircle, { width: 56, height: 56, borderRadius: 28, backgroundColor: isDark ? 'rgba(77,182,172,0.12)' : 'rgba(30,140,129,0.08)' }]}>
                        <BookOpen size={28} color={activeColor} />
                    </View>
                    <Text style={[s.desktopCardTitle, { color: c.onSurface, fontSize: 19 }]}>No syllabus yet</Text>
                    <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant, textAlign: 'center', maxWidth: 440 }]}>
                        Upload a syllabus document or create units and topics to outline course content for your students.
                    </Text>
                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => navigation.navigate('SyllabusList', { subjectId: classId, className: derivedClassName })}
                        style={[s.desktopActionBtn, { backgroundColor: c.primary, borderColor: c.primary, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12, marginTop: 8 }]}
                    >
                        <BookOpen size={16} color={c.onPrimary} weight="bold" />
                        <Text style={[s.desktopActionText, { color: c.onPrimary }]}>Create Syllabus</Text>
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );

    const renderDesktopDangerTab = () => (
        <View
            style={[
                s.desktopCard,
                {
                    backgroundColor: isDark ? 'rgba(239,68,68,0.06)' : '#FFF8F8',
                    borderColor: isDark ? 'rgba(239,68,68,0.3)' : '#FCA5A5',
                    borderWidth: 1.5,
                },
            ]}
        >
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 18 }}>
                <View style={[s.desktopIconCircle, { width: 52, height: 52, borderRadius: 14, backgroundColor: isDark ? 'rgba(239,68,68,0.2)' : '#FEE2E2' }]}>
                    <Warning size={26} color={c.error} weight="bold" />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={[s.desktopCardTitle, { color: c.error, fontSize: 20 }]}>Delete this class</Text>
                    <Text style={[s.desktopCardSub, { color: isDark ? '#FCA5A5' : '#7F1D1D', marginTop: 6, lineHeight: 22 }]}>
                        Permanently remove this class and all associated data including assignments, student submissions, syllabus content, and announcements. This action cannot be undone.
                    </Text>
                    <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => setDeleteModalVisible(true)}
                        style={[
                            s.desktopActionBtn,
                            {
                                backgroundColor: c.error,
                                borderColor: c.error,
                                marginTop: 20,
                                alignSelf: 'flex-start',
                                paddingHorizontal: 20,
                                paddingVertical: 12,
                                borderRadius: 12,
                            },
                        ]}
                    >
                        <Trash size={16} color="#FFFFFF" weight="bold" />
                        <Text style={[s.desktopActionText, { color: '#FFFFFF' }]}>Delete Class</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );

    const renderDesktopDeleteModal = () => (
        <View style={s.desktopDialogOverlay}>
            <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setDeleteModalVisible(false)} />
            <View
                style={[
                    s.desktopDialogCard,
                    {
                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                        borderColor: headerBorder,
                    },
                ]}
            >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md }}>
                    <View style={[s.desktopIconCircle, { width: 44, height: 44, borderRadius: 12, backgroundColor: isDark ? 'rgba(239,68,68,0.16)' : '#FEF2F2' }]}>
                        <Warning size={24} color={c.error} weight="bold" />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={[s.desktopCardTitle, { color: c.onSurface, fontSize: 18 }]}>Delete Class</Text>
                        <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>Action is irreversible</Text>
                    </View>
                </View>

                <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant, lineHeight: 22, marginBottom: spacing.xl }]}>
                    Are you sure you want to delete <Text style={{ fontFamily: 'Outfit-Bold', color: c.onSurface }}>"{derivedClassName}"</Text>? All posts, assignments, student records, and class resources will be permanently removed.
                </Text>

                <View style={s.desktopDialogButtons}>
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => setDeleteModalVisible(false)}
                        style={[s.desktopActionBtn, { backgroundColor: headerSurface, borderColor: headerBorder, paddingHorizontal: 18, paddingVertical: 10 }]}
                    >
                        <Text style={[s.desktopActionText, { color: c.onSurface }]}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={handleDeleteClass}
                        style={[s.desktopActionBtn, { backgroundColor: c.error, borderColor: c.error, paddingHorizontal: 18, paddingVertical: 10 }]}
                    >
                        <Trash size={16} color="#FFFFFF" weight="bold" />
                        <Text style={[s.desktopActionText, { color: '#FFFFFF' }]}>Delete Class</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );

    const renderDesktopInfoModal = () => (
        <View style={s.desktopDialogOverlay}>
            <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setInfoModalVisible(false)} />
            <View
                style={[
                    s.desktopDialogCard,
                    {
                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                        borderColor: headerBorder,
                        maxWidth: 520,
                    },
                ]}
            >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <View style={[s.desktopIconCircle, { width: 44, height: 44, borderRadius: 12, backgroundColor: isDark ? 'rgba(77,182,172,0.16)' : 'rgba(30,140,129,0.1)' }]}>
                            <Info size={24} color={activeColor} weight="bold" />
                        </View>
                        <View>
                            <Text style={[s.desktopCardTitle, { color: c.onSurface, fontSize: 18 }]}>How Enrollment Works</Text>
                            <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>Quick guide to student registration</Text>
                        </View>
                    </View>
                    <TouchableOpacity
                        onPress={() => setInfoModalVisible(false)}
                        style={[s.desktopTrashBtn, { width: 34, height: 34, borderRadius: 9, borderColor: headerBorder, backgroundColor: headerSurface }]}
                    >
                        <X size={16} color={c.onSurfaceVariant} weight="bold" />
                    </TouchableOpacity>
                </View>

                <View style={{ gap: 16, marginVertical: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 14 }}>
                        <View style={[s.stepBadge, { backgroundColor: isDark ? 'rgba(77,182,172,0.15)' : 'rgba(30,140,129,0.1)' }]}>
                            <Text style={[s.stepBadgeText, { color: activeColor }]}>1</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[s.stepTitle, { color: c.onSurface }]}>Share Code or Link</Text>
                            <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>
                                Display the 6-character code in class, on lecture slides, or copy & share the direct invite link.
                            </Text>
                        </View>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 14 }}>
                        <View style={[s.stepBadge, { backgroundColor: isDark ? 'rgba(77,182,172,0.15)' : 'rgba(30,140,129,0.1)' }]}>
                            <Text style={[s.stepBadgeText, { color: activeColor }]}>2</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[s.stepTitle, { color: c.onSurface }]}>Instant Student Registration</Text>
                            <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>
                                Students enter the code in their Selaura mobile app or open the invite link on web to join instantly.
                            </Text>
                        </View>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 14 }}>
                        <View style={[s.stepBadge, { backgroundColor: isDark ? 'rgba(77,182,172,0.15)' : 'rgba(30,140,129,0.1)' }]}>
                            <Text style={[s.stepBadgeText, { color: activeColor }]}>3</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[s.stepTitle, { color: c.onSurface }]}>Continuous Sync</Text>
                            <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>
                                Enrolled students automatically receive class stream announcements, syllabus modules, and assignments.
                            </Text>
                        </View>
                    </View>
                </View>

                <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => setInfoModalVisible(false)}
                    style={[s.desktopActionBtn, { backgroundColor: c.primary, borderColor: c.primary, alignSelf: 'flex-end', marginTop: 16, paddingHorizontal: 20, paddingVertical: 10 }]}
                >
                    <Text style={[s.desktopActionText, { color: '#FFFFFF' }]}>Got it</Text>
                </TouchableOpacity>
            </View>
        </View>
    );

    /**
     * Confirmation for both single and bulk student removal. Rendered inline
     * (not as a nested Modal) so it layers correctly inside the mobile
     * GlassBottomSheet and on desktop web.
     */
    const renderRemoveStudentsModal = () => {
        if (!pendingRemoval) return null;
        const count = pendingRemoval.ids.length;
        const isBulk = count > 1;
        const onlyTarget = count === 1
            ? students.find((item) => getStudentId(item) === pendingRemoval.ids[0])
            : undefined;
        const targetName = onlyTarget ? getStudentName(onlyTarget) : 'this student';

        return (
            <View style={[s.desktopDialogOverlay, { zIndex: 10000, elevation: 10000 }]} pointerEvents="box-none">
                <Pressable
                    style={StyleSheet.absoluteFill}
                    onPress={() => {
                        if (!removingStudents) setPendingRemoval(null);
                    }}
                >
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.55)' }]} />
                </Pressable>
                <View
                    style={[
                        s.desktopDialogCard,
                        {
                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                            borderColor: headerBorder,
                        },
                    ]}
                >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md }}>
                        <View style={[s.desktopIconCircle, { width: 44, height: 44, borderRadius: 12, backgroundColor: isDark ? 'rgba(239,68,68,0.16)' : '#FEF2F2' }]}>
                            <Trash size={22} color={c.error} weight="bold" />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[s.desktopCardTitle, { color: c.onSurface, fontSize: 18 }]}>
                                {isBulk ? `Remove ${count} Students` : 'Remove Student'}
                            </Text>
                            <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant }]}>
                                {isBulk ? 'This removes the selected enrollments' : 'This removes one enrollment'}
                            </Text>
                        </View>
                    </View>

                    <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant, lineHeight: 22, marginBottom: spacing.xl }]}>
                        {isBulk ? (
                            <>
                                Remove{' '}
                                <Text style={{ fontFamily: 'Outfit-Bold', color: c.onSurface }}>
                                    {count} selected students
                                </Text>{' '}
                                from this class? They will lose access to the class stream, resources,
                                assignments, and chat. You can add them back with the class code.
                            </>
                        ) : (
                            <>
                                Remove{' '}
                                <Text style={{ fontFamily: 'Outfit-Bold', color: c.onSurface }}>
                                    {targetName}
                                </Text>{' '}
                                from this class? They will lose access to the class stream, resources,
                                assignments, and chat. You can add them back with the class code.
                            </>
                        )}
                    </Text>

                    <View style={s.desktopDialogButtons}>
                        <TouchableOpacity
                            activeOpacity={0.8}
                            disabled={removingStudents}
                            onPress={() => setPendingRemoval(null)}
                            style={[s.desktopActionBtn, { backgroundColor: headerSurface, borderColor: headerBorder, paddingHorizontal: 18, paddingVertical: 10 }]}
                        >
                            <Text style={[s.desktopActionText, { color: c.onSurface }]}>Cancel</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            activeOpacity={0.8}
                            disabled={removingStudents}
                            onPress={confirmRemoveStudents}
                            style={[s.desktopActionBtn, { backgroundColor: c.error, borderColor: c.error, paddingHorizontal: 18, paddingVertical: 10, opacity: removingStudents ? 0.7 : 1 }]}
                        >
                            {removingStudents
                                ? <ActivityIndicator size="small" color="#FFFFFF" />
                                : <Trash size={16} color="#FFFFFF" weight="bold" />}
                            <Text style={[s.desktopActionText, { color: '#FFFFFF' }]}>
                                {removingStudents ? 'Removing...' : isBulk ? `Remove ${count}` : 'Remove'}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        );
    };

    // ─────────────────────────────────────────────────────────────
    // DESKTOP ROOT VIEW (With Left Side Nav)
    // ─────────────────────────────────────────────────────────────
    if (isDesktop) {
        return (
            <View
                style={[
                    s.desktopContainer,
                    { backgroundColor: c.bg, minHeight: 0, overflow: 'hidden', flexDirection: 'row' },
                ]}
            >
                {/* ─── DESKTOP LEFT SIDE NAV (Matching ClassView) ─── */}
                <ClassDesktopNav
                    className={derivedClassName || className || 'Class'}
                    items={sidebarItems}
                    activeId="settings"
                    onSelect={selectSidebarItem}
                    onBack={() => {
                        navigation.navigate('TeacherMain', { screen: 'MyClasses' });
                    }}
                    onOpenClasses={() => navigation.goBack()}
                    actions={navActions}
                />

                {/* ─── MAIN CONTENT SHELL ─── */}
                <View
                    style={[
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
                    {/* Header */}
                    <View
                        style={[
                            s.desktopHeader,
                            {
                                backgroundColor: isDark ? c.surface : '#FFFFFF',
                                borderBottomColor: headerBorder,
                            },
                        ]}
                    >
                        <View style={s.desktopHeaderInner}>
                            <View style={s.desktopHeaderTopRow}>
                                <View style={s.desktopBreadcrumbRow}>
                                    <TouchableOpacity activeOpacity={0.7} onPress={handleClose}>
                                        <Text style={[s.desktopBreadcrumbText, { color: c.onSurfaceVariant }]}>
                                            {derivedClassName || 'Class'}
                                        </Text>
                                    </TouchableOpacity>
                                    <CaretRight size={10} color={c.onSurfaceVariant} weight="bold" />
                                    <Text style={[s.desktopBreadcrumbText, s.desktopBreadcrumbActive, { color: c.primary }]}>
                                        Settings
                                    </Text>
                                </View>

                                <View style={s.desktopHeaderActions}>
                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        accessibilityRole="button"
                                        accessibilityLabel="Open profile"
                                        onPress={() => navigation.navigate('Profile')}
                                        style={[
                                            s.desktopProfileChip,
                                            { backgroundColor: headerSurface, borderColor: headerBorder },
                                        ]}
                                    >
                                        <SelauraAvatar index={user?.avatar ?? 4} size={32} />
                                        <View style={{ minWidth: 0 }}>
                                            <Text
                                                style={[s.desktopProfileName, { color: c.onSurface }]}
                                                numberOfLines={1}
                                            >
                                                {displayName}
                                            </Text>
                                            <Text style={[s.desktopProfileRole, { color: c.onSurfaceVariant }]}>
                                                Teacher
                                            </Text>
                                        </View>
                                        <CaretDown size={12} color={c.secondary} weight="bold" />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </View>
                    </View>

                    {/* Scrollable Content */}
                    <ScrollView
                        style={{ flex: 1 }}
                        contentContainerStyle={s.desktopScrollContent}
                        showsVerticalScrollIndicator={false}
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={activeColor} />}
                        keyboardShouldPersistTaps="handled"
                    >
                        <View style={[s.desktopTitleRow, { marginBottom: spacing.xl }]}>
                            <Text style={[s.desktopTitle, { color: c.onSurface }]}>Class Settings</Text>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => setInfoModalVisible(true)}
                                accessibilityLabel="Enrollment guidance"
                                style={[
                                    s.desktopInfoBtn,
                                    {
                                        backgroundColor: isDark ? 'rgba(77,182,172,0.12)' : 'rgba(30,140,129,0.08)',
                                        borderColor: isDark ? 'rgba(77,182,172,0.3)' : 'rgba(30,140,129,0.2)',
                                    },
                                ]}
                            >
                                <Info size={17} color={activeColor} weight="bold" />
                            </TouchableOpacity>
                        </View>

                        {loading || syllabusLoading ? (
                            <TeacherClassSettingsSkeleton c={c} isDark={isDark} headerBorder={headerBorder} />
                        ) : (
                            <>
                                {/* Desktop Filter Pills */}
                                <View style={s.desktopFilterPills}>
                                    {TAB_DEFS.map((tab) => {
                                        const isSelected = activeTab === tab.id;
                                        const Icon = tab.icon;
                                        const isDanger = tab.id === 'danger';
                                        return (
                                            <TouchableOpacity
                                                key={tab.id}
                                                activeOpacity={0.8}
                                                onPress={() => {
                                                    Haptics.selectionAsync();
                                                    setActiveTab(tab.id);
                                                }}
                                                style={[
                                                    s.desktopFilterPill,
                                                    {
                                                        backgroundColor: isSelected
                                                            ? isDanger
                                                                ? c.error
                                                                : c.primary
                                                            : headerSurface,
                                                        borderColor: isSelected
                                                            ? isDanger
                                                                ? c.error
                                                                : c.primary
                                                            : headerBorder,
                                                    },
                                                ]}
                                            >
                                                <Icon
                                                    size={16}
                                                    color={
                                                        isSelected
                                                            ? '#FFFFFF'
                                                            : isDanger
                                                            ? c.error
                                                            : c.onSurfaceVariant
                                                    }
                                                    weight={isSelected ? 'bold' : 'regular'}
                                                />
                                                <Text
                                                    style={[
                                                        s.desktopFilterText,
                                                        {
                                                            color: isSelected
                                                                ? '#FFFFFF'
                                                                : isDanger
                                                                ? c.error
                                                                : c.onSurfaceVariant,
                                                        },
                                                    ]}
                                                >
                                                    {tab.label}
                                                    {tab.id === 'people' ? ` (${students.length})` : ''}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>

                                {/* Tab Subviews */}
                                {activeTab === 'code' && renderDesktopCodeTab()}
                                {activeTab === 'people' && renderDesktopPeopleTab()}
                                {activeTab === 'syllabus' && renderDesktopSyllabusTab()}
                                {activeTab === 'danger' && renderDesktopDangerTab()}
                            </>
                        )}
                    </ScrollView>

                    {/* Delete Dialog */}
                    {deleteModalVisible && renderDesktopDeleteModal()}

                    {/* Guidance / Info Dialog */}
                    {infoModalVisible && renderDesktopInfoModal()}

                    {/* Remove Student / Bulk Remove Confirmation */}
                    {renderRemoveStudentsModal()}
                </View>
            </View>
        );
    }

    // ─────────────────────────────────────────────────────────────
    // MOBILE BOTTOM SHEET VIEW (Preserved for Mobile)
    // ─────────────────────────────────────────────────────────────

    if (loading || syllabusLoading) {
        return (
            <GlassBottomSheet visible={isVisible} onClose={handleClose} desktopWidth={760}>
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
                            <Text style={{ fontSize: 24, fontFamily: 'Outfit-Bold', color: c.onSurface, letterSpacing: -0.5 }}>Class Settings</Text>
                        </View>
                        <View style={{ marginTop: 2 }}>
                            <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.secondary }} numberOfLines={1}>{derivedClassName}</Text>
                        </View>
                    </View>
                    <View style={{ padding: spacing.lg, gap: spacing.lg }}>
                        {[1, 2, 3].map(i => (
                            <View key={i} style={[neuSilkyRaised(isDark, 16), s.card]}>
                                <SkeletonBlock width="40%" height={16} colors={c} />
                                <SkeletonBlock width="100%" height={12} style={{ marginTop: spacing.sm }} colors={c} />
                                <SkeletonBlock width="60%" height={12} style={{ marginTop: spacing.sm }} colors={c} />
                            </View>
                        ))}
                    </View>
                </View>
            </GlassBottomSheet>
        );
    }

    return (
        <GlassBottomSheet visible={isVisible} onClose={handleClose} desktopWidth={760}>
            <View
                onLayout={(e) => {
                    const w = e.nativeEvent.layout.width;
                    if (Math.abs(w - pageWidth) > 1) setPageWidth(w);
                }}
                style={{
                    backgroundColor: isDark ? '#1a2230' : '#ffffff',
                    borderTopLeftRadius: 32,
                    borderTopRightRadius: 32,
                    paddingBottom: Math.max(insets.bottom, 24),
                    height: height * 0.75,
                    overflow: 'hidden'
                }}
            >
                <View style={{ padding: spacing.xl, paddingBottom: spacing.sm }}>
                    <View style={{ width: 40, height: 5, backgroundColor: isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)', borderRadius: 3, alignSelf: 'center', marginBottom: spacing.md }} />
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 24, fontFamily: 'Outfit-Bold', color: c.onSurface, letterSpacing: -0.5 }}>Class Settings</Text>
                    </View>
                    <View style={{ marginTop: 2 }}>
                        <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.secondary }} numberOfLines={1}>{derivedClassName}</Text>
                    </View>
                </View>

            {/* ─── iOS Segmented Control (Mobile) ─── */}
            <View style={[s.tabBarFloat, { marginTop: spacing.sm }]}>
                <View style={s.segmentedContainer}>
                    <Animated.View style={[s.segmentIndicator, { width: segmentWidth - 4, transform: [{ translateX }] }]} />
                    {TAB_DEFS.map((tab) => {
                        const isSelected = activeTab === tab.id;
                        const Icon = tab.icon;
                        return (
                            <TouchableOpacity
                                key={tab.id}
                                onPress={() => {
                                    if (activeTab !== tab.id) {
                                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                        setActiveTab(tab.id);
                                        animateToTab(tab.id, true);
                                    }
                                }}
                                activeOpacity={1}
                                style={s.segmentBtn}
                            >
                                <Icon size={14} color={isSelected ? (tab.id === 'danger' ? c.error : activeColor) : (isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.4)')} weight={isSelected ? 'bold' : 'regular'} />
                                <Text style={[s.segmentLabel, { color: isSelected ? (tab.id === 'danger' ? c.error : activeColor) : (isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.4)'), fontFamily: isSelected ? 'Outfit-Bold' : 'Outfit-Medium' }]}>
                                    {tab.label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>

            {/* ─── SCROLLABLE CONTENT (Mobile) ─── */}
            <ScrollView
                ref={scrollViewRef}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                scrollEventThrottle={16}
                onMomentumScrollEnd={(e) => {
                    if (pagerResizing.current) return;
                    const index = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
                    const newTab = TAB_ORDER[index];
                    if (newTab && activeTab !== newTab) {
                        setActiveTab(newTab);
                        animateToTab(newTab, false);
                    }
                }}
                style={{ flex: 1 }}
            >
                {/* ─── TAB 1: CODE ─── */}
                <ScrollView style={{ width: pageWidth }} contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={activeColor} />}>
                    <View style={{ gap: spacing.lg }}>
                        <View style={[neuSilkyRaised(isDark, 16), s.card]}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm }}>
                                <View style={[s.iconCircle, neuInset(isDark, 12), { width: 44, height: 44 }]}>
                                    <Hash size={20} color={activeColor} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={s.sectionLabel}>About Class Code</Text>
                                    <Text style={s.sectionSub}>How students join your class</Text>
                                </View>
                            </View>
                            <Text style={[s.sectionSub, { lineHeight: 20, color: c.onSurfaceVariant, marginTop: spacing.sm }]}>
                                This unique code securely connects students to your class. Share it with your students, and they can enter it in their app to instantly enroll and access your course materials and syllabus.
                            </Text>
                        </View>

                        {classCode ? (
                            <View style={[neuSilkyRaised(isDark, 16), s.card]}>
                                <Text style={s.sectionLabel}>Class Join Code</Text>
                                <Text style={s.sectionSub}>Share this code with students to join</Text>
                                <View style={[s.codeBox, neuInset(isDark, 12)]}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={s.codeLabel}>CLASS CODE</Text>
                                        <Text style={[s.codeText, { color: activeColor }]}>{classCode}</Text>
                                    </View>
                                    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                                        <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); handleCopyCode(); }} style={[s.iconBtn, neuSilkyRaised(isDark, 19, '#ffffff')]}>
                                            <Copy size={16} color={c.onSurface} />
                                        </TouchableOpacity>
                                        <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); handleShareCode(); }} style={[s.iconBtn, neuSilkyRaised(isDark, 19, '#ffffff')]}>
                                            <ShareNetwork size={16} color={c.onSurface} />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </View>
                        ) : null}

                        {classCode ? (
                            <View style={[neuSilkyRaised(isDark, 16), s.card]}>
                                <Text style={s.sectionLabel}>Class Invite Link</Text>
                                <Text style={s.sectionSub}>Share this link with students to enroll instantly</Text>
                                <View style={[s.codeBox, neuInset(isDark, 12)]}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={s.codeLabel}>INVITE LINK</Text>
                                        <Text style={[s.codeText, { color: activeColor, fontSize: 13, lineHeight: 18 }]} numberOfLines={2}>{inviteLink}</Text>
                                    </View>
                                    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                                        <TouchableOpacity onPress={handleCopyInviteLink} style={[s.iconBtn, neuSilkyRaised(isDark, 19, '#ffffff')]}>
                                            <Copy size={16} color={c.onSurface} />
                                        </TouchableOpacity>
                                        <TouchableOpacity onPress={handleShareInviteLink} style={[s.iconBtn, neuSilkyRaised(isDark, 19, '#ffffff')]}>
                                            <ShareNetwork size={16} color={c.onSurface} />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </View>
                        ) : (
                            <View style={[neuSilkyRaised(isDark, 16), s.card, { alignItems: 'center', paddingVertical: spacing['2xl'] }]}>
                                <Text style={s.emptyTitle}>No Class Code Available</Text>
                            </View>
                        )}
                    </View>
                </ScrollView>

                {/* ─── TAB 2: PEOPLE ─── */}
                <ScrollView style={{ width: pageWidth }} contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={activeColor} />}>
                    <View style={{ gap: spacing.lg }}>
                        <View style={s.studentListHeader}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                                <Text style={s.sectionLabel}>Enrolled Students</Text>
                                <View style={[s.badge, neuInset(isDark, 12)]}>
                                    <Text style={s.badgeText}>{students.length}</Text>
                                </View>
                            </View>

                            {students.length > 0 && (
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={toggleSelectionMode}
                                    style={[
                                        s.selectionToggle,
                                        {
                                            backgroundColor: selectionMode ? activeColor : 'transparent',
                                            borderColor: selectionMode ? activeColor : c.outlineVariant,
                                        },
                                    ]}
                                >
                                    {selectionMode
                                        ? <Check size={14} color="#FFFFFF" weight="bold" />
                                        : <CheckSquare size={14} color={c.onSurface} weight="bold" />}
                                    <Text style={[s.selectionToggleText, { color: selectionMode ? '#FFFFFF' : c.onSurface }]}>
                                        {selectionMode ? 'Done' : 'Select'}
                                    </Text>
                                </TouchableOpacity>
                            )}
                        </View>

                        {selectionMode && students.length > 0 && (
                            <View style={[s.selectionBar, neuSilkyRaised(isDark, 14)]}>
                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    onPress={toggleSelectAllFiltered}
                                    style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
                                    disabled={filteredStudentIds.length === 0}
                                >
                                    {allFilteredSelected
                                        ? <CheckSquare size={20} color={activeColor} weight="fill" />
                                        : <Square size={20} color={activeColor} weight="bold" />}
                                    <Text style={[s.selectionToggleText, { color: c.onSurface }]}>
                                        {allFilteredSelected ? 'Clear all' : 'Select all'}
                                    </Text>
                                </TouchableOpacity>

                                <Text style={[s.selectionCount, { color: c.onSurfaceVariant }]}>
                                    {selectedStudentIds.length} selected
                                </Text>

                                <TouchableOpacity
                                    activeOpacity={0.8}
                                    disabled={selectedStudentIds.length === 0}
                                    onPress={requestRemoveSelected}
                                    style={[
                                        s.selectionDeleteBtn,
                                        { backgroundColor: selectedStudentIds.length ? c.error : c.outlineVariant },
                                    ]}
                                >
                                    <Trash size={14} color="#FFFFFF" weight="bold" />
                                    <Text style={s.selectionDeleteText}>Remove</Text>
                                </TouchableOpacity>
                            </View>
                        )}

                        {students.length === 0 ? (
                            <View style={[neuSilkyRaised(isDark, 16), s.card, { alignItems: 'center', gap: spacing.md, paddingVertical: spacing['2xl'] }]}>
                                <View style={[s.iconCircle, neuInset(isDark, 12)]}>
                                    <Users size={26} color={activeColor} />
                                </View>
                                <Text style={s.emptyTitle}>No students enrolled</Text>
                                <Text style={s.emptyDesc}>Share the class code for students to join</Text>
                            </View>
                        ) : (
                            <View style={{ gap: spacing.md }}>
                                {students.slice(0, showAllStudents ? undefined : 5).map((item: any, idx: number) => {
                                    const studentId = getStudentId(item) || String(idx);
                                    const name = getStudentName(item);
                                    const email = item.users?.email || item.email;
                                    const initials = name.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase() || 'ST';
                                    const isSelected = selectedStudentIds.includes(studentId);
                                    return (
                                        <Pressable
                                            key={studentId}
                                            onPress={() => {
                                                if (selectionMode) toggleStudentSelection(studentId);
                                            }}
                                            disabled={!selectionMode}
                                            style={[
                                                neuSilkyRaised(isDark, 16),
                                                s.studentItem,
                                                isSelected && { borderWidth: 1, borderColor: activeColor },
                                            ]}
                                        >
                                            {selectionMode && (
                                                <View style={s.studentCheckbox}>
                                                    {isSelected
                                                        ? <CheckSquare size={22} color={activeColor} weight="fill" />
                                                        : <Square size={22} color={c.onSurfaceVariant} weight="regular" />}
                                                </View>
                                            )}
                                            <View style={[s.avatarCircle, neuInset(isDark, 12)]}>
                                                <Text style={[s.avatarText, { color: activeColor }]}>{initials}</Text>
                                            </View>
                                            <View style={s.studentInfo}>
                                                <Text style={s.studentName} numberOfLines={1}>{name}</Text>
                                                {email ? <Text style={s.studentEmail} numberOfLines={1}>{email}</Text> : null}
                                            </View>
                                            {!selectionMode && (
                                                <TouchableOpacity
                                                    activeOpacity={0.8}
                                                    onPress={() => requestRemoveStudent(item)}
                                                    style={[s.deleteInlineBtn, neuSilkyRaised(isDark, 12, '#fff5f5')]}
                                                    accessibilityLabel={`Remove student ${name}`}
                                                >
                                                    <Trash size={15} color={c.error} weight="bold" />
                                                </TouchableOpacity>
                                            )}
                                        </Pressable>
                                    );
                                })}
                            </View>
                        )}

                        {students.length > 5 && (
                            <TouchableOpacity
                                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setShowAllStudents(!showAllStudents); }}
                                activeOpacity={0.8}
                                style={[s.viewAllBtn, neuSilkyRaised(isDark, 12)]}
                            >
                                <Text style={[s.viewAllText, { color: activeColor }]}>
                                    {showAllStudents ? 'Show Less' : `View All ${students.length} Students`}
                                </Text>
                                <CaretRight size={16} color={activeColor} />
                            </TouchableOpacity>
                        )}
                    </View>
                </ScrollView>

                {/* ─── TAB 3: SYLLABUS ─── */}
                <ScrollView style={{ width: pageWidth }} contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={activeColor} />}>
                    <View style={{ gap: spacing.lg }}>
                        {syllabusLoading ? (
                            <View style={[neuSilkyRaised(isDark, 16), s.card, { gap: spacing.sm }]}>
                                <SkeletonBlock width="50%" height={16} colors={c} />
                                <SkeletonBlock width="35%" height={12} colors={c} />
                            </View>
                        ) : syllabus ? (
                            <>
                                <View style={[neuSilkyRaised(isDark, 16), s.card, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 }}>
                                        <View style={[s.iconCircle, neuInset(isDark, 12), { width: 44, height: 44 }]}>
                                            <FileText size={20} color={activeColor} />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 4 }}>
                                                <View style={[s.badge, neuInset(isDark, 12)]}>
                                                    <Text style={[s.badgeText, { fontSize: 10 }]}>{syllabus.status?.replace('_', ' ') || 'Active'}</Text>
                                                </View>
                                                <View style={[s.badge, neuInset(isDark, 12)]}>
                                                    <Text style={[s.badgeText, { fontSize: 10 }]}>v{syllabus.version_number}</Text>
                                                </View>
                                                {syllabus.status === 'APPROVED' && <CheckCircle size={14} color={c.success} />}
                                            </View>
                                            {syllabus.subject_name && <Text style={s.studentName} numberOfLines={1}>{syllabus.subject_name}</Text>}
                                        </View>
                                    </View>
                                    <TouchableOpacity
                                        activeOpacity={0.7}
                                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.navigate('SyllabusList', { subjectId: classId, className: derivedClassName }); }}
                                        style={[s.badge, { backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)', paddingVertical: 6, paddingHorizontal: 12 }]}
                                    >
                                        <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.onSurface }}>Manage</Text>
                                    </TouchableOpacity>
                                </View>

                                {syllabus.units && syllabus.units.length > 0 ? (
                                    <View style={{ gap: spacing.md }}>
                                        {/* Search */}
                                        <View style={[s.syllabusMobileSearch, neuInset(isDark, 14)]}>
                                            <MagnifyingGlass size={16} color={c.onSurfaceVariant} weight="bold" />
                                            <TextInput
                                                value={syllabusSearchQuery}
                                                onChangeText={setSyllabusSearchQuery}
                                                placeholder="Search topics, units..."
                                                placeholderTextColor={c.onSurfaceVariant}
                                                style={[s.syllabusMobileSearchInput, { color: c.onSurface }]}
                                            />
                                            {syllabusSearchQuery.length > 0 && (
                                                <TouchableOpacity activeOpacity={0.7} onPress={() => setSyllabusSearchQuery('')}>
                                                    <X size={14} color={c.onSurfaceVariant} weight="bold" />
                                                </TouchableOpacity>
                                            )}
                                        </View>

                                        {/* Unit filter pills + collapse all */}
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                                            <ScrollView
                                                horizontal
                                                showsHorizontalScrollIndicator={false}
                                                style={{ flex: 1 }}
                                                contentContainerStyle={{ gap: spacing.sm, paddingRight: spacing.sm }}
                                            >
                                                <TouchableOpacity
                                                    activeOpacity={0.8}
                                                    onPress={() => setSyllabusSelectedUnitId('all')}
                                                    style={[
                                                        s.syllabusPill,
                                                        syllabusSelectedUnitId === 'all'
                                                            ? { backgroundColor: activeColor, borderColor: activeColor }
                                                            : { backgroundColor: 'transparent', borderColor: headerBorder },
                                                    ]}
                                                >
                                                    <Text style={[s.syllabusPillText, { color: syllabusSelectedUnitId === 'all' ? '#FFFFFF' : c.onSurfaceVariant }]}>
                                                        All ({syllabus.units.length})
                                                    </Text>
                                                </TouchableOpacity>
                                                {sortedSyllabusUnits.map((unit: any, idx: number) => {
                                                    const uid = syllabusUnitKey(unit, idx);
                                                    const isSelected = syllabusSelectedUnitId === uid;
                                                    return (
                                                        <TouchableOpacity
                                                            key={uid}
                                                            activeOpacity={0.8}
                                                            onPress={() => setSyllabusSelectedUnitId(uid)}
                                                            style={[
                                                                s.syllabusPill,
                                                                isSelected
                                                                    ? { backgroundColor: activeColor, borderColor: activeColor }
                                                                    : { backgroundColor: 'transparent', borderColor: headerBorder },
                                                            ]}
                                                        >
                                                            <Text style={[s.syllabusPillText, { color: isSelected ? '#FFFFFF' : c.onSurfaceVariant }]}>
                                                                Unit {idx + 1}
                                                            </Text>
                                                        </TouchableOpacity>
                                                    );
                                                })}
                                            </ScrollView>

                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                onPress={toggleCollapseAllSyllabus}
                                                style={[s.selectionToggle, { borderColor: headerBorder }]}
                                            >
                                                {allSyllabusUnitsCollapsed
                                                    ? <CaretDown size={14} color={c.onSurface} weight="bold" />
                                                    : <CaretUp size={14} color={c.onSurface} weight="bold" />}
                                                <Text style={[s.selectionToggleText, { color: c.onSurface }]}>
                                                    {allSyllabusUnitsCollapsed ? 'Expand' : 'Collapse'}
                                                </Text>
                                            </TouchableOpacity>
                                        </View>

                                        {filteredSyllabusUnits.length === 0 ? (
                                            <View style={[neuSilkyRaised(isDark, 16), s.card, { alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.sm }]}>
                                                <MagnifyingGlass size={26} color={activeColor} />
                                                <Text style={s.emptyTitle}>No topics found</Text>
                                                <Text style={s.emptyDesc}>Try a different search or unit filter.</Text>
                                                <TouchableOpacity activeOpacity={0.85} onPress={clearSyllabusFilters} style={{ marginTop: spacing.xs }}>
                                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Bold', color: activeColor }}>Clear Filters</Text>
                                                </TouchableOpacity>
                                            </View>
                                        ) : (
                                            filteredSyllabusUnits.map(({ unit, originalIndex }) =>
                                                renderSyllabusUnitCard(unit, originalIndex, false)
                                            )
                                        )}
                                    </View>
                                ) : (
                                    <View style={[neuSilkyRaised(isDark, 16), s.card, { paddingVertical: spacing.xl }]}>
                                        <Text style={[s.sectionSub, { textAlign: 'center' }]}>No units or topics detailed yet.</Text>
                                    </View>
                                )}
                            </>
                        ) : (
                            <View style={[neuSilkyRaised(isDark, 16), s.card]}>
                                <View style={{ alignItems: 'center', paddingVertical: spacing['2xl'], gap: spacing.md }}>
                                    <View style={[s.iconCircle, neuInset(isDark, 12)]}>
                                        <BookOpen size={26} color={activeColor} />
                                    </View>
                                    <Text style={s.emptyTitle}>No syllabus yet</Text>
                                    <Text style={s.emptyDesc}>Upload a PDF or create a syllabus to outline course content</Text>
                                    <TouchableOpacity
                                        activeOpacity={0.85}
                                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.navigate('SyllabusList', { subjectId: classId, className: derivedClassName }); }}
                                        style={[s.createBtn, neuSilkyRaised(isDark, 12, activeColor), { backgroundColor: activeColor }]}
                                    >
                                        <BookOpen size={16} color="#ffffff" />
                                        <Text style={s.createBtnText}>Create Syllabus</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}
                    </View>
                </ScrollView>

                {/* ─── TAB 4: DANGER ─── */}
                <ScrollView style={{ width: pageWidth }} contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={activeColor} />}>
                    <View>
                        <View style={[neuSilkyRaised(isDark, 16), s.card]}>
                            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
                                <View style={[s.iconCircle, neuInset(isDark, 12), { width: 48, height: 48 }]}>
                                    <Warning size={24} color={c.error} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={s.dangerTitle}>Delete this class</Text>
                                    <Text style={s.dangerDesc}>Permanently remove this class and all associated data. This action cannot be undone.</Text>
                                    <TouchableOpacity
                                        activeOpacity={0.85}
                                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setDeleteModalVisible(true); }}
                                        style={[s.deleteBtn, { marginTop: spacing.lg, alignSelf: 'flex-start' }]}
                                    >
                                        <Trash size={15} color={c.error} />
                                        <Text style={s.deleteBtnText}>Delete Class</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </View>
                    </View>
                </ScrollView>
            </ScrollView>

            {/* Mobile Delete Confirmation Bottom Sheet */}
            {deleteModalVisible && (
                <View style={[StyleSheet.absoluteFill, { zIndex: 9999, elevation: 9999 }]} pointerEvents="box-none">
                    <TouchableOpacity style={[StyleSheet.absoluteFill]} activeOpacity={1} onPress={() => setDeleteModalVisible(false)}>
                        <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill} />
                        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
                    </TouchableOpacity>
                    <View style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end' }]} pointerEvents="box-none">
                        <View style={[s.bottomSheet, neuSilkyRaised(isDark, 24, '#ffffff'), { backgroundColor: '#ffffff' }]}>
                            <View style={[s.sheetHandle, { backgroundColor: c.outlineVariant }]} />
                            <View style={[s.iconCircle, neuInset(isDark, 12), { width: 56, height: 56 }]}>
                                <Warning size={26} color={c.error} />
                            </View>
                            <Text style={s.sheetTitle}>Delete Class</Text>
                            <Text style={s.sheetDesc}>
                                Are you sure you want to delete "{derivedClassName}"? All data including posts, assignments, resources, and assessments will be permanently removed.
                            </Text>
                            <View style={{ flexDirection: 'row', gap: spacing.md, width: '100%' }}>
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() => setDeleteModalVisible(false)}
                                    style={[s.sheetBtn, neuSilkyRaised(isDark, 19, '#ffffff'), { flex: 1 }]}
                                >
                                    <Text style={s.sheetBtnText}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={handleDeleteClass}
                                    style={[s.sheetBtnDestructive, neuSilkyRaised(isDark, 19, '#ffffff'), { flex: 1, backgroundColor: c.error }]}
                                >
                                    <Trash size={15} color="#fff" />
                                    <Text style={[s.sheetBtnText, { color: '#fff' }]}>Delete</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </View>
            )}

            {/* Remove Student / Bulk Remove Confirmation */}
            {renderRemoveStudentsModal()}
            </View>
        </GlassBottomSheet>
    );
};

const styles = (c: any, isDark: boolean, activeColor: string, headerBorder: string, headerSurface: string) => StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },

    // ─── DESKTOP ASSIGNMENT PAGE THEME ───
    desktopContainer: {
        flex: 1,
        width: '100%',
        minHeight: '100%',
    },
    desktopContentShell: {
        flex: 1,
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
        paddingVertical: spacing.md,
    },
    desktopHeaderTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.lg,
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
    desktopInfoBtn: {
        width: 38,
        height: 38,
        borderRadius: 12,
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
    desktopFilterPills: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 20,
        alignSelf: 'flex-start',
    },
    desktopFilterPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
    },
    desktopFilterText: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.1,
    },

    // ─── STAT CARDS ───
    desktopStatsRow: {
        flexDirection: 'row',
        alignItems: 'stretch',
        gap: 16,
        marginBottom: 8,
    },
    desktopStatCard: {
        flex: 1,
        minWidth: 200,
        borderRadius: 20,
        borderWidth: 1,
        padding: 20,
        gap: 12,
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 10,
        elevation: 2,
    },
    desktopStatHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    desktopStatSquircle: {
        width: 44,
        height: 44,
        borderRadius: 13,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    desktopStatLabel: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.2,
    },
    desktopStatValue: {
        fontSize: 28,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.5,
    },

    // ─── CARDS & SECTIONS ───
    desktopCard: {
        borderRadius: 20,
        borderWidth: 1,
        padding: 22,
        marginBottom: 8,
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
    desktopCodeBox: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 18,
        borderRadius: 16,
        borderWidth: 1,
        marginTop: 4,
    },
    desktopCodeText: {
        fontSize: 32,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: 4,
    },
    desktopLinkText: {
        fontSize: 14.5,
        fontFamily: 'Outfit-Medium',
        letterSpacing: -0.2,
        marginTop: 4,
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
    desktopSearchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 14,
        height: 42,
        borderRadius: 13,
        borderWidth: 1,
        minWidth: 280,
    },
    desktopSearchInput: {
        flex: 1,
        fontSize: 14,
        fontFamily: 'Outfit-Medium',
        paddingVertical: 0,
    },
    desktopSelectionBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 14,
        paddingHorizontal: 18,
        paddingVertical: 12,
        borderRadius: 16,
        borderWidth: 1,
    },
    desktopSelectionAllBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },

    // ─── SYLLABUS LISTING (student Course Syllabus style) ───
    syllabusToolbar: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12,
        padding: 14,
        borderRadius: 16,
        borderWidth: 1,
    },
    syllabusViewModeGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 10,
        borderWidth: 1,
        overflow: 'hidden',
    },
    syllabusViewModeBtn: {
        width: 36,
        height: 34,
        alignItems: 'center',
        justifyContent: 'center',
    },
    syllabusToggleBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        height: 36,
        paddingHorizontal: 14,
        borderRadius: 10,
        borderWidth: 1,
    },
    syllabusToggleBtnText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    syllabusPillsRow: {
        flexDirection: 'row',
        gap: 8,
        paddingBottom: 2,
    },
    syllabusPill: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
    },
    syllabusPillText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
    },
    syllabusMasonryContainer: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.lg,
        width: '100%',
    },
    syllabusMasonryColumn: {
        flex: 1,
        minWidth: 0,
        gap: spacing.lg,
    },
    syllabusUnitChevron: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    syllabusTopicIndex: {
        width: 24,
        height: 24,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 1,
        borderWidth: 1,
        borderColor: headerBorder,
        backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9',
    },
    syllabusMobileSearch: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 14,
        height: 44,
        borderRadius: 14,
    },
    syllabusMobileSearchInput: {
        flex: 1,
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        paddingVertical: 0,
    },

    // ─── STUDENT ROWS (Soft Island) ───
    desktopStudentRowCard: {
        width: '100%',
        borderRadius: 20,
        borderWidth: 1,
        padding: 16,
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.04,
        shadowRadius: 10,
        elevation: 2,
    },
    desktopStudentRowMain: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    desktopAvatarSquircle: {
        width: 46,
        height: 46,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    desktopStudentName: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.3,
    },
    desktopStudentEmail: {
        fontSize: 14,
        fontFamily: 'Outfit-Medium',
        marginTop: 2,
    },
    desktopStudentRightActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    desktopTag: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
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
    desktopTrashBtn: {
        width: 38,
        height: 38,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    stepBadge: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepBadgeText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    stepTitle: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
        marginBottom: 2,
    },
    desktopDialogOverlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.5)',
        alignItems: 'center',
        justifyContent: 'center',
        padding: spacing.xl,
        zIndex: 9999,
    },
    desktopDialogCard: {
        width: '100%',
        maxWidth: 480,
        borderRadius: 20,
        borderWidth: 1,
        padding: spacing['2xl'],
    },
    desktopDialogButtons: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: spacing.md,
        marginTop: spacing['2xl'],
    },

    // ─── MOBILE STYLES (Preserved) ───
    tabBarFloat: {
        marginHorizontal: spacing.lg,
        marginTop: -spacing.xl,
        marginBottom: spacing.md,
        zIndex: 10,
    },
    segmentedContainer: {
        flexDirection: 'row',
        backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.6)',
        padding: 2,
        borderRadius: 100,
        borderWidth: 1,
        borderColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
        height: 44,
        position: 'relative',
        alignItems: 'center',
    },
    segmentIndicator: {
        position: 'absolute',
        top: 2,
        left: 2,
        bottom: 2,
        borderRadius: 100,
        backgroundColor: activeColor + '25',
    },
    segmentBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        height: '100%',
        borderRadius: 99,
        zIndex: 1,
    },
    segmentLabel: { fontSize: 12.5, letterSpacing: -0.1 },
    scrollContent: { padding: spacing.lg, paddingTop: spacing.xs, paddingBottom: 60 },
    card: {
        borderRadius: 16,
        padding: spacing.lg,
    },
    codeBox: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.md,
        borderRadius: 12,
        marginTop: spacing.md,
    },
    codeLabel: { fontSize: 10, fontFamily: 'Outfit-Bold', letterSpacing: 0.8 },
    codeText: { fontSize: 22, fontFamily: 'Outfit-Bold', letterSpacing: 1, marginTop: 2 },
    iconBtn: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    studentListHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    selectionToggle: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
    },
    selectionToggleText: { fontSize: 12, fontFamily: 'Outfit-Bold' },
    selectionBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: 14,
    },
    selectionCount: { fontSize: 12, fontFamily: 'Outfit-Medium' },
    selectionDeleteBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
    },
    selectionDeleteText: { fontSize: 12, fontFamily: 'Outfit-Bold', color: '#FFFFFF' },
    studentCheckbox: {
        width: 26,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: spacing.xs,
    },
    sectionLabel: { fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurface, letterSpacing: 0.3 },
    sectionSub: { fontSize: 12, fontFamily: 'Outfit-Regular', color: c.secondary, marginTop: 1 },
    badge: {
        paddingHorizontal: spacing.sm,
        paddingVertical: 2,
        borderRadius: 8,
    },
    badgeText: { fontSize: 11, fontFamily: 'Outfit-Bold', color: c.onSurfaceVariant },
    studentItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.md,
        borderRadius: 16,
    },
    avatarCircle: {
        width: 38,
        height: 38,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#ffffff',
    },
    avatarText: { fontSize: 13, fontFamily: 'Outfit-Bold' },
    studentInfo: { flex: 1, marginLeft: spacing.md },
    studentName: { fontSize: 14, fontFamily: 'Outfit-Bold', color: c.onSurface },
    studentEmail: { fontSize: 12, fontFamily: 'Outfit-Regular', color: c.secondary, marginTop: 1 },
    deleteInlineBtn: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: spacing.sm,
    },
    viewAllBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.xs,
        paddingVertical: spacing.md,
        borderRadius: 12,
    },
    viewAllText: { fontSize: 13, fontFamily: 'Outfit-Bold' },
    iconCircle: {
        width: 52,
        height: 52,
        borderRadius: 26,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#ffffff',
    },
    emptyTitle: { fontSize: 15, fontFamily: 'Outfit-Bold', color: c.onSurface, textAlign: 'center' },
    emptyDesc: {
        fontSize: 13,
        fontFamily: 'Outfit-Regular',
        color: c.secondary,
        textAlign: 'center',
        lineHeight: 18,
        paddingHorizontal: spacing.xl,
    },
    createBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.md,
        borderRadius: 12,
    },
    createBtnText: { fontSize: 14, fontFamily: 'Outfit-Bold', color: '#ffffff' },
    dangerTitle: { fontSize: 15, fontFamily: 'Outfit-Bold', color: c.onSurface },
    dangerDesc: { fontSize: 13, fontFamily: 'Outfit-Regular', lineHeight: 18, color: c.secondary, marginTop: spacing.xs },
    deleteBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.sm,
        borderRadius: 10,
    },
    deleteBtnText: { fontSize: 13, fontFamily: 'Outfit-Bold', color: c.error },
    bottomSheet: {
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: spacing.xl,
        paddingBottom: spacing['2xl'],
        alignItems: 'center',
    },
    sheetHandle: { width: 36, height: 4, borderRadius: 2, marginBottom: spacing.lg },
    sheetTitle: { fontSize: 19, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: spacing.sm, marginTop: spacing.md },
    sheetDesc: {
        fontSize: 14,
        fontFamily: 'Outfit-Regular',
        lineHeight: 20,
        color: c.secondary,
        textAlign: 'center',
        marginBottom: spacing.xl,
    },
    sheetBtn: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing.md,
        borderRadius: 12,
    },
    sheetBtnText: { fontSize: 15, fontFamily: 'Outfit-Bold', color: c.onSurface },
    sheetBtnDestructive: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.md,
        borderRadius: 12,
    },
});
