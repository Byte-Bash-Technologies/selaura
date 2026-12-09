import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
    View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, ImageBackground,
    RefreshControl, Platform, ScrollView, Pressable, Animated
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, NeuColors } from '../../theme/neuTheme';
import { useEnrollmentStore } from '../../stores/enrollmentStore';
import { useUIStore } from '../../stores/uiStore';
import { EmptyView, ErrorView, EmptyCTAButton } from '../../components/ui/StateViews';
import { ClassCard } from '../../components/ui/ClassCard';
import { NoDataIllustration } from '../../components/ui/NoDataIllustration';
import { spacing } from '../../theme/tokens';
import { Class } from '../../types';
import {
    MagnifyingGlass, X, GraduationCap, CaretRight, CaretDown,
    ArrowsDownUp, UserPlus, Check
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFloatingTabBarSpace } from '../../components/ui/NeuTabBar';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import { STUDENT_WEB_CONTENT_OFFSET, WEB_RAIL_WIDTH } from '../../components/nav/StudentWebSidebar';

const WEB_INPUT_RESET = Platform.OS === 'web'
    ? ({
        outlineStyle: 'none',
        outlineWidth: 0,
        outlineColor: 'transparent',
        boxShadow: 'none',
        backgroundColor: 'transparent',
    } as any)
    : undefined;

const CARD_GRADIENTS: [string, string][] = [
    ['#0F766E', '#2DD4BF'],
    ['#0E7490', '#22D3EE'],
    ['#1D4ED8', '#60A5FA'],
    ['#6D28D9', '#A78BFA'],
    ['#B45309', '#FBBF24'],
    ['#BE123C', '#FB7185'],
    ['#047857', '#34D399'],
    ['#334155', '#94A3B8'],
];

const SORT_LABELS = { recent: 'Recent', semester: 'Semester', az: 'A-Z', za: 'Z-A', default: 'Default' } as const;
type SortMode = keyof typeof SORT_LABELS;

const SORT_OPTIONS: { key: SortMode; label: string }[] = [
    { key: 'recent', label: 'Recently active' },
    { key: 'semester', label: 'Semester (high → low)' },
    { key: 'az', label: 'Class name A-Z' },
    { key: 'za', label: 'Class name Z-A' },
    { key: 'default', label: 'Default order' },
];

const getClassName = (item: Class) =>
    item.subjects?.class_name || item.subjects?.name || item.name || 'Untitled Class';

const getSubjectCode = (item: Class) => {
    const code = item.subjects?.code;
    return typeof code === 'string' ? code.trim() : '';
};

const getDepartmentName = (item: Class) => {
    const departments = item.subjects?.departments as any;
    if (Array.isArray(departments)) return departments[0]?.name || '';
    return departments?.name || '';
};

const getSemesterLabel = (item: Class) => {
    const raw = item.subjects?.semester;
    if (raw === null || raw === undefined || raw === '') return '';
    const value = String(raw).trim();
    if (!value) return '';
    if (/^sem(ester)?\b/i.test(value)) return value;
    return /^\d+$/.test(value) ? `Semester ${value}` : value;
};

const getSemesterNumber = (item: Class): number | null => {
    const raw = item.subjects?.semester;
    if (raw === null || raw === undefined || raw === '') return null;
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
    const match = String(raw).match(/\d+/);
    if (!match) return null;
    const value = Number(match[0]);
    return Number.isFinite(value) ? value : null;
};

const getLastActivity = (item: Class) =>
    new Date(item.subjects?.updated_at || item.updated_at || 0).getTime();

const compareSemesterDesc = (a: Class, b: Class) => {
    const semA = getSemesterNumber(a);
    const semB = getSemesterNumber(b);
    if (semA === null && semB !== null) return 1;
    if (semA !== null && semB === null) return -1;
    if (semA !== null && semB !== null && semA !== semB) return semB - semA;
    return 0;
};

const getInitials = (name: string) => {
    const words = name.trim().split(/\s+/).filter((word) => /[a-z0-9]/i.test(word));
    if (words.length === 0) return 'CL';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
};

interface DesktopClassCardProps {
    item: Class;
    index: number;
    width: number;
    isDark: boolean;
    c: NeuColors;
    onOpen: () => void;
}

const DesktopClassCard: React.FC<DesktopClassCardProps> = ({
    item, index, width, isDark, c, onOpen,
}) => {
    const [hovered, setHovered] = useState(false);
    const className = getClassName(item);
    const code = getSubjectCode(item);
    const department = getDepartmentName(item);
    const semester = getSemesterLabel(item);
    const accent = CARD_GRADIENTS[index % CARD_GRADIENTS.length];

    const subtitle = [department, semester].filter(Boolean).join(' · ') || 'Enrolled classroom';

    const tags: { label: string; primary?: boolean }[] = [];
    if (item.section) tags.push({ label: `Section ${item.section}`, primary: true });
    if (code && code.toLowerCase() !== className.trim().toLowerCase()) {
        tags.push({ label: code });
    }
    if (tags.length === 0) tags.push({ label: 'Enrolled classroom' });

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open ${className}`}
            onHoverIn={() => setHovered(true)}
            onHoverOut={() => setHovered(false)}
            onPress={onOpen}
            style={({ pressed }) => [
                styles.classCard,
                {
                    width,
                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                    borderColor: hovered ? accent[0] : c.outlineVariant,
                    transform: [{ translateY: hovered ? -3 : 0 }],
                } as any,
                Platform.OS === 'web' && ({
                    boxShadow: hovered
                        ? '0 18px 38px rgba(15,118,110,0.16)'
                        : '0 2px 10px rgba(15,118,110,0.05)',
                    transitionProperty: 'transform, box-shadow, border-color',
                    transitionDuration: '160ms',
                } as any),
                pressed && { opacity: 0.94 },
            ]}
        >
            <View style={styles.classCardTop}>
                <LinearGradient
                    colors={accent}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.classTile}
                >
                    <View style={styles.classTileRing} />
                    <Text style={styles.classTileText}>{getInitials(className)}</Text>
                </LinearGradient>

                <View style={styles.classCardHeading}>
                    <Text
                        style={[styles.classCardTitle, { color: c.onSurface }]}
                        numberOfLines={1}
                    >
                        {className}
                    </Text>
                    <Text
                        style={[styles.classCardSubtitle, { color: c.onSurfaceVariant }]}
                        numberOfLines={1}
                    >
                        {subtitle}
                    </Text>
                </View>
            </View>

            <View style={styles.classTagRow}>
                {tags.map((tag) => (
                    <View
                        key={tag.label}
                        style={[
                            styles.classTag,
                            {
                                backgroundColor: tag.primary
                                    ? (isDark ? 'rgba(45,212,191,0.14)' : 'rgba(30,140,129,0.1)')
                                    : (isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9'),
                            },
                        ]}
                    >
                        <Text
                            style={[
                                styles.classTagText,
                                { color: tag.primary ? c.primary : c.onSurfaceVariant },
                            ]}
                        >
                            {tag.label}
                        </Text>
                    </View>
                ))}
                <View
                    style={[
                        styles.classOpenLink,
                        hovered && { backgroundColor: c.primary },
                    ]}
                >
                    <Text
                        style={[
                            styles.classOpenText,
                            { color: hovered ? '#FFFFFF' : c.primary },
                        ]}
                    >
                        Open class
                    </Text>
                    <CaretRight
                        size={12}
                        color={hovered ? '#FFFFFF' : c.primary}
                        weight="bold"
                    />
                </View>
            </View>
        </Pressable>
    );
};

// ─── SKELETON LOADERS ─────────────────────────────────────────────
// Shared pulse used by every skeleton block on this screen.

const useSkeletonPulse = () => {
    const opacity = useRef(new Animated.Value(0.35)).current;
    useEffect(() => {
        const anim = Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, { toValue: 0.85, duration: 850, useNativeDriver: Platform.OS !== 'web' }),
                Animated.timing(opacity, { toValue: 0.35, duration: 850, useNativeDriver: Platform.OS !== 'web' }),
            ])
        );
        anim.start();
        return () => anim.stop();
    }, [opacity]);
    return opacity;
};

interface SkeletonBlockProps {
    width?: number | string;
    height: number;
    borderRadius?: number;
    color: string;
    opacity: Animated.Value;
    style?: any;
}

const SkeletonBlock: React.FC<SkeletonBlockProps> = ({
    width, height, borderRadius = 8, color, opacity, style,
}) => (
    <Animated.View
        style={[{ width, height, borderRadius, backgroundColor: color, opacity }, style]}
    />
);

const DesktopClassCardSkeleton: React.FC<{
    width: number;
    isDark: boolean;
    c: NeuColors;
    opacity: Animated.Value;
}> = ({ width, isDark, c, opacity }) => (
    <View
        style={[
            styles.classCard,
            {
                width,
                backgroundColor: isDark ? c.surface : '#FFFFFF',
                borderColor: c.outlineVariant,
            },
        ]}
    >
        <View style={styles.classCardTop}>
            <SkeletonBlock width={54} height={54} borderRadius={16} color={c.skeleton} opacity={opacity} />
            <View style={{ flex: 1, gap: 9 }}>
                <SkeletonBlock width="85%" height={17} color={c.skeleton} opacity={opacity} />
                <SkeletonBlock width="55%" height={12} color={c.skeleton} opacity={opacity} />
            </View>
        </View>
        <View style={styles.classTagRow}>
            <SkeletonBlock width={72} height={22} color={c.skeleton} opacity={opacity} />
            <SkeletonBlock width={52} height={22} color={c.skeleton} opacity={opacity} />
            <SkeletonBlock width={82} height={22} color={c.skeleton} opacity={opacity} style={{ marginLeft: 'auto' }} />
        </View>
    </View>
);

const MobileClassCardSkeleton: React.FC<{
    isDark: boolean;
    c: NeuColors;
    opacity: Animated.Value;
}> = ({ isDark, c, opacity }) => (
    <View style={{ paddingHorizontal: spacing.lg }}>
        <View
            style={[
                styles.mobileSkeletonCard,
                {
                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                    borderColor: c.outlineVariant,
                },
            ]}
        >
            <SkeletonBlock width={44} height={44} borderRadius={12} color={c.skeleton} opacity={opacity} />
            <View style={{ flex: 1, marginLeft: spacing.md, gap: 8 }}>
                <SkeletonBlock width="72%" height={16} color={c.skeleton} opacity={opacity} />
                <View style={{ flexDirection: 'row', gap: 6 }}>
                    <SkeletonBlock width={54} height={18} borderRadius={9} color={c.skeleton} opacity={opacity} />
                    <SkeletonBlock width={76} height={18} borderRadius={9} color={c.skeleton} opacity={opacity} />
                    <SkeletonBlock width={64} height={18} borderRadius={9} color={c.skeleton} opacity={opacity} />
                </View>
            </View>
            <SkeletonBlock width={18} height={18} borderRadius={9} color={c.skeleton} opacity={opacity} style={{ marginLeft: 8 }} />
        </View>
    </View>
);

/** Full-page skeleton mirroring the header/hero, toolbar and class grid. */
const MyClassesSkeleton: React.FC<{
    isDesktop: boolean;
    columns: number;
    cardWidth: number;
    cardGap: number;
    contentWidth: number;
    topInset: number;
    bottomPadding: number;
    heroGradient: [string, string, string];
    isDark: boolean;
    c: NeuColors;
}> = ({
    isDesktop, columns, cardWidth, cardGap, contentWidth, topInset, bottomPadding,
    heroGradient, isDark, c,
}) => {
    const opacity = useSkeletonPulse();

    if (isDesktop) {
        return (
            <View style={{ flex: 1, overflow: 'hidden' }}>
                <View
                    style={[
                        styles.desktopPage,
                        { maxWidth: contentWidth, paddingTop: spacing.lg, paddingBottom: bottomPadding },
                    ]}
                >
                    {/* Hero */}
                    <LinearGradient
                        colors={heroGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.hero}
                    >
                        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                            <View style={[styles.heroRing, styles.heroRingLarge]} />
                            <View style={[styles.heroRing, styles.heroRingMedium]} />
                            <View style={[styles.heroRing, styles.heroRingSmall]} />
                        </View>
                        <View style={styles.heroContent}>
                            <View style={styles.heroCopy}>
                                <SkeletonBlock width={150} height={22} borderRadius={999} color="rgba(255,255,255,0.16)" opacity={opacity} />
                                <SkeletonBlock width="46%" height={34} borderRadius={10} color="rgba(255,255,255,0.22)" opacity={opacity} style={{ marginTop: 14 }} />
                                <SkeletonBlock width="88%" height={13} color="rgba(255,255,255,0.14)" opacity={opacity} style={{ marginTop: 18 }} />
                                <SkeletonBlock width="72%" height={13} color="rgba(255,255,255,0.14)" opacity={opacity} style={{ marginTop: 8 }} />
                            </View>
                            <View style={{ width: 220, gap: 10, alignItems: 'flex-end' }}>
                                <SkeletonBlock width={160} height={48} borderRadius={14} color="rgba(255,255,255,0.22)" opacity={opacity} />
                                <SkeletonBlock width={180} height={12} color="rgba(255,255,255,0.14)" opacity={opacity} />
                            </View>
                        </View>
                    </LinearGradient>

                    {/* Toolbar */}
                    <View style={styles.desktopToolbar}>
                        <View style={styles.toolbarTitleGroup}>
                            <SkeletonBlock width={150} height={20} color={c.skeleton} opacity={opacity} />
                            <SkeletonBlock width={34} height={24} borderRadius={999} color={c.skeleton} opacity={opacity} />
                        </View>
                        <View style={styles.toolbarActions}>
                            <SkeletonBlock width={300} height={42} borderRadius={13} color={c.skeleton} opacity={opacity} />
                            <SkeletonBlock width={150} height={42} borderRadius={13} color={c.skeleton} opacity={opacity} />
                        </View>
                    </View>

                    {/* Class grid */}
                    <View style={[styles.classGrid, { columnGap: cardGap, rowGap: cardGap }]}>
                        {Array.from({ length: Math.max(2, columns * 2) }).map((_, index) => (
                            <DesktopClassCardSkeleton
                                key={index}
                                width={cardWidth}
                                isDark={isDark}
                                c={c}
                                opacity={opacity}
                            />
                        ))}
                    </View>
                </View>
            </View>
        );
    }

    return (
        <View style={{ flex: 1, overflow: 'hidden' }}>
            {/* Mobile header */}
            <LinearGradient
                colors={heroGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.mobileHeader, { paddingTop: topInset + spacing.md }]}
            >
                <View style={styles.mobileTopRow}>
                    <View style={{ flex: 1, gap: 9 }}>
                        <SkeletonBlock width={160} height={26} borderRadius={9} color="rgba(255,255,255,0.22)" opacity={opacity} />
                        <SkeletonBlock width={120} height={13} color="rgba(255,255,255,0.14)" opacity={opacity} />
                    </View>
                    <SkeletonBlock width={40} height={40} borderRadius={20} color="rgba(255,255,255,0.20)" opacity={opacity} />
                </View>
            </LinearGradient>

            {/* Mobile class feed */}
            <View style={{ paddingTop: spacing.md }}>
                {Array.from({ length: 6 }).map((_, index) => (
                    <MobileClassCardSkeleton key={index} isDark={isDark} c={c} opacity={opacity} />
                ))}
            </View>
        </View>
    );
};

/** Skeleton cards appended while the next page of classes is loading. */
const MoreClassesSkeleton: React.FC<{
    isDesktop: boolean;
    columns: number;
    cardWidth: number;
    cardGap: number;
    isDark: boolean;
    c: NeuColors;
}> = ({ isDesktop, columns, cardWidth, cardGap, isDark, c }) => {
    const opacity = useSkeletonPulse();

    if (isDesktop) {
        return (
            <View style={[styles.classGrid, { columnGap: cardGap, rowGap: cardGap, marginTop: cardGap }]}>
                {Array.from({ length: Math.max(1, Math.min(columns, 4)) }).map((_, index) => (
                    <DesktopClassCardSkeleton
                        key={index}
                        width={cardWidth}
                        isDark={isDark}
                        c={c}
                        opacity={opacity}
                    />
                ))}
            </View>
        );
    }

    return (
        <View style={{ paddingTop: spacing.xs }}>
            {[0, 1].map((index) => (
                <MobileClassCardSkeleton key={index} isDark={isDark} c={c} opacity={opacity} />
            ))}
        </View>
    );
};

export const StudentMyClassesScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const tabBarSpace = useFloatingTabBarSpace();
    const studentSidebarCollapsed = useUIStore((s) => s.studentSidebarCollapsed);
    const { isDesktop, columns, contentWidth } = useResponsiveLayout(
        studentSidebarCollapsed ? WEB_RAIL_WIDTH : STUDENT_WEB_CONTENT_OFFSET,
    );

    // Shared, paginated enrollment cache (also used by Home and Chat, so the
    // list is fetched once and reused instead of three separate mount calls).
    const enrollments = useEnrollmentStore((s) => s.enrollments);
    const loadingMore = useEnrollmentStore((s) => s.loadingMore);
    const hasMore = useEnrollmentStore((s) => s.hasMore);
    const total = useEnrollmentStore((s) => s.total);
    const updatedAt = useEnrollmentStore((s) => s.updatedAt);
    const error = useEnrollmentStore((s) => s.error);
    const loadFirstPage = useEnrollmentStore((s) => s.loadFirstPage);
    const loadMore = useEnrollmentStore((s) => s.loadMore);

    const [refreshing, setRefreshing] = useState(false);
    const [search, setSearch] = useState('');
    const [sortMode, setSortMode] = useState<SortMode>('recent');
    const [sortMenuOpen, setSortMenuOpen] = useState(false);
    const [searchFocused, setSearchFocused] = useState(false);

    const filtered = useMemo(() => {
        let result = [...enrollments];

        const query = search.trim().toLowerCase();
        if (query) {
            result = result.filter((cls) => {
                const haystack = [
                    getClassName(cls),
                    getSubjectCode(cls),
                    cls.section,
                    getDepartmentName(cls),
                    getSemesterLabel(cls),
                ]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();
                return haystack.includes(query);
            });
        }

        if (sortMode === 'recent') {
            result.sort((a, b) => {
                const activityDiff = getLastActivity(b) - getLastActivity(a);
                if (activityDiff !== 0) return activityDiff;
                const semesterDiff = compareSemesterDesc(a, b);
                if (semesterDiff !== 0) return semesterDiff;
                return getClassName(a).localeCompare(getClassName(b));
            });
        } else if (sortMode === 'semester') {
            result.sort((a, b) => {
                const semesterDiff = compareSemesterDesc(a, b);
                if (semesterDiff !== 0) return semesterDiff;
                const activityDiff = getLastActivity(b) - getLastActivity(a);
                if (activityDiff !== 0) return activityDiff;
                return getClassName(a).localeCompare(getClassName(b));
            });
        } else if (sortMode !== 'default') {
            result.sort((a, b) => {
                const compared = getClassName(a).localeCompare(getClassName(b));
                return sortMode === 'az' ? compared : -compared;
            });
        }

        return result;
    }, [enrollments, search, sortMode]);

    const sectionCount = useMemo(
        () => new Set(enrollments.map((item) => item.section).filter(Boolean)).size,
        [enrollments]
    );

    const departmentCount = useMemo(
        () => new Set(enrollments.map((item) => getDepartmentName(item)).filter(Boolean)).size,
        [enrollments]
    );

    // Reuse the cached list within its TTL; pull-to-refresh forces a refetch.
    useFocusEffect(useCallback(() => { void loadFirstPage(); }, [loadFirstPage]));

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            await loadFirstPage({ force: true });
        } finally {
            setRefreshing(false);
        }
    }, [loadFirstPage]);

    // Desktop renders a ScrollView grid, so load the next page when the user
    // gets close to the bottom.
    const handleDesktopScroll = (event: any) => {
        const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
        if (contentOffset.y + layoutMeasurement.height >= contentSize.height - 280) {
            void loadMore();
        }
    };

    const showInitialLoader = !error && updatedAt === 0;
    const enrollmentTotal = total || enrollments.length;

    const activeColor = isDark ? '#4DB6AC' : '#1E8C81';

    const heroGradient: [string, string, string] = isDark
        ? ['#082F2B', '#0C4A43', '#0F5F56']
        : ['#073B36', '#0E6B61', '#149A8A'];

    const cardGap = 18;
    const cardWidth = Math.max(
        260,
        Math.floor((contentWidth - cardGap * (columns - 1)) / columns)
    );

    const openClass = (item: Class) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        navigation.navigate('ClassView', {
            classId: item.subject_id || item.subjects?.id || item.id,
            className: getClassName(item),
        });
    };

    const heroStats = [
        { value: enrollments.length, label: 'Enrolled' },
        { value: sectionCount, label: 'Sections' },
        { value: departmentCount, label: 'Departments' },
    ];

    return (
        <View style={[styles.container, { backgroundColor: c.bg }]}>
            <View style={{ flex: 1, overflow: 'hidden' }}>
                {/* ─── MOBILE HEADER ─── */}
                {!isDesktop && !showInitialLoader && (
                    <ImageBackground
                        source={require('../../../assets/header-bg.png')}
                        resizeMode="cover"
                        style={[styles.mobileHeader, { paddingTop: insets.top + spacing.md }]}
                        imageStyle={styles.mobileHeaderImage}
                    >
                        <View style={styles.mobileTopRow}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.mobileTitle}>My Classes</Text>
                                <Text style={styles.mobileSubtitle}>
                                    {enrollmentTotal} {enrollmentTotal === 1 ? 'class' : 'classes'} enrolled
                                </Text>
                            </View>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                accessibilityRole="button"
                                accessibilityLabel="Join a class"
                                onPress={() => navigation.navigate('JoinClass')}
                                style={styles.mobileAddBtn}
                            >
                                <UserPlus size={20} color="#FFFFFF" weight="bold" />
                            </TouchableOpacity>
                        </View>
                    </ImageBackground>
                )}

                {/* ─── CONTENT ─── */}
                {showInitialLoader ? (
                    <MyClassesSkeleton
                        isDesktop={isDesktop}
                        columns={columns}
                        cardWidth={cardWidth}
                        cardGap={cardGap}
                        contentWidth={contentWidth}
                        topInset={insets.top}
                        bottomPadding={tabBarSpace.bottom + spacing.xl}
                        heroGradient={heroGradient}
                        isDark={isDark}
                        c={c}
                    />
                ) : error ? (
                    <ErrorView message={error} onRetry={() => loadFirstPage({ force: true })} />
                ) : isDesktop ? (
                    <ScrollView
                        contentContainerStyle={{ paddingTop: spacing.lg, paddingBottom: tabBarSpace.bottom + spacing.xl }}
                        onScroll={handleDesktopScroll}
                        scrollEventThrottle={250}
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
                        showsVerticalScrollIndicator={false}
                    >
                        <View style={[styles.desktopPage, { maxWidth: contentWidth }]}>
                            {sortMenuOpen && (
                                <Pressable
                                    accessibilityLabel="Close sort menu"
                                    onPress={() => setSortMenuOpen(false)}
                                    style={[StyleSheet.absoluteFillObject, { zIndex: 19 }]}
                                />
                            )}

                            {/* ─── HERO ─── */}
                            <LinearGradient
                                colors={heroGradient}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={styles.hero}
                            >
                                <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                                    <View style={[styles.heroRing, styles.heroRingLarge]} />
                                    <View style={[styles.heroRing, styles.heroRingMedium]} />
                                    <View style={[styles.heroRing, styles.heroRingSmall]} />
                                </View>

                                <View style={styles.heroContent}>
                                    <View style={styles.heroCopy}>
                                        <View style={styles.heroEyebrowRow}>
                                            <View style={styles.heroEyebrowIcon}>
                                                <GraduationCap size={13} color="#E6FFFA" weight="fill" />
                                            </View>
                                            <Text style={styles.heroEyebrowText}>Student workspace</Text>
                                        </View>

                                        <Text style={styles.heroTitle}>My Classes</Text>
                                        <Text style={styles.heroSubtitle}>
                                            Your enrolled subjects in one place — jump into the stream,
                                            syllabus, assignments, and class chat.
                                        </Text>

                                        {/* <View style={styles.heroStatsRow}>
                                            {heroStats.map((stat, index) => (
                                                <React.Fragment key={stat.label}>
                                                    {index > 0 && <View style={styles.heroStatDivider} />}
                                                    <View style={styles.heroStat}>
                                                        <Text style={styles.heroStatValue}>{stat.value}</Text>
                                                        <Text style={styles.heroStatLabel}>{stat.label}</Text>
                                                    </View>
                                                </React.Fragment>
                                            ))}
                                        </View> */}
                                    </View>

                                    <View style={styles.heroAction}>
                                        <Pressable
                                            accessibilityRole="button"
                                            accessibilityLabel="Join a class"
                                            onPress={() => navigation.navigate('JoinClass')}
                                            style={({ pressed }) => [
                                                styles.heroJoinBtn,
                                                pressed && { opacity: 0.9 },
                                            ]}
                                        >
                                            <View style={styles.heroJoinIcon}>
                                                <UserPlus size={15} color={c.primary} weight="bold" />
                                            </View>
                                            <Text style={styles.heroJoinText}>Join a class</Text>
                                        </Pressable>
                                        <Text style={styles.heroHint}>
                                            Have an invite code? Join in seconds.
                                        </Text>
                                    </View>
                                </View>
                            </LinearGradient>

                            {/* ─── TOOLBAR ─── */}
                            <View style={styles.desktopToolbar}>
                                <View style={styles.toolbarTitleGroup}>
                                    <Text style={[styles.toolbarTitle, { color: c.onSurface }]}>
                                        All classrooms
                                    </Text>
                                    <View
                                        style={[
                                            styles.countBadge,
                                            {
                                                backgroundColor: isDark
                                                    ? 'rgba(45,212,191,0.12)'
                                                    : 'rgba(30,140,129,0.09)',
                                            },
                                        ]}
                                    >
                                        <Text style={[styles.countBadgeText, { color: c.primary }]}>
                                            {search.trim()
                                                ? `${filtered.length} of ${enrollments.length}`
                                                : enrollmentTotal}
                                        </Text>
                                    </View>
                                </View>

                                <View style={styles.toolbarActions}>
                                    <View
                                        style={[
                                            styles.desktopSearchBox,
                                            {
                                                backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
                                                borderColor: searchFocused ? c.primary : c.outlineVariant,
                                            },
                                            searchFocused && Platform.OS === 'web' && ({
                                                boxShadow: '0 0 0 3px rgba(30,140,129,0.12)',
                                            } as any),
                                        ]}
                                    >
                                        <MagnifyingGlass size={16} color={c.onSurfaceVariant} weight="regular" />
                                        <TextInput
                                            value={search}
                                            onChangeText={setSearch}
                                            onFocus={() => {
                                                setSearchFocused(true);
                                                setSortMenuOpen(false);
                                            }}
                                            onBlur={() => setSearchFocused(false)}
                                            placeholder="Search class, code, or section..."
                                            placeholderTextColor={c.onSurfaceVariant}
                                            style={[styles.desktopSearchInput, WEB_INPUT_RESET, { color: c.onSurface }]}
                                        />
                                        {search.length > 0 && (
                                            <TouchableOpacity
                                                activeOpacity={0.7}
                                                accessibilityLabel="Clear search"
                                                onPress={() => setSearch('')}
                                            >
                                                <X size={14} color={c.onSurfaceVariant} weight="bold" />
                                            </TouchableOpacity>
                                        )}
                                    </View>

                                    <View style={{ position: 'relative', zIndex: 30 }}>
                                        <TouchableOpacity
                                            activeOpacity={0.8}
                                            onPress={() => setSortMenuOpen((open) => !open)}
                                            style={[
                                                styles.desktopSortBtn,
                                                {
                                                    backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF',
                                                    borderColor: sortMenuOpen ? c.primary : c.outlineVariant,
                                                },
                                            ]}
                                        >
                                            <ArrowsDownUp size={15} color={c.onSurfaceVariant} weight="bold" />
                                            <Text style={[styles.desktopSortText, { color: c.onSurface }]}>
                                                Sort: {SORT_LABELS[sortMode]}
                                            </Text>
                                            <CaretDown size={11} color={c.onSurfaceVariant} weight="bold" />
                                        </TouchableOpacity>

                                        {sortMenuOpen && (
                                            <View
                                                style={[
                                                    styles.sortMenu,
                                                    {
                                                        backgroundColor: isDark ? c.surfaceContainer : '#FFFFFF',
                                                        borderColor: c.outlineVariant,
                                                        shadowColor: isDark ? '#000000' : '#0F766E',
                                                    },
                                                ]}
                                            >
                                                {SORT_OPTIONS.map((option) => {
                                                    const isActive = sortMode === option.key;
                                                    return (
                                                        <Pressable
                                                            key={option.key}
                                                            accessibilityRole="button"
                                                            accessibilityState={{ selected: isActive }}
                                                            onPress={() => {
                                                                setSortMode(option.key);
                                                                setSortMenuOpen(false);
                                                            }}
                                                            style={({ pressed }) => [
                                                                styles.sortMenuItem,
                                                                isActive && {
                                                                    backgroundColor: isDark
                                                                        ? 'rgba(45,212,191,0.12)'
                                                                        : 'rgba(30,140,129,0.08)',
                                                                },
                                                                pressed && { opacity: 0.75 },
                                                            ]}
                                                        >
                                                            <Text
                                                                style={[
                                                                    styles.sortMenuText,
                                                                    { color: isActive ? c.primary : c.onSurface },
                                                                ]}
                                                            >
                                                                {option.label}
                                                            </Text>
                                                            {isActive && (
                                                                <Check size={14} color={c.primary} weight="bold" />
                                                            )}
                                                        </Pressable>
                                                    );
                                                })}
                                            </View>
                                        )}
                                    </View>
                                </View>
                            </View>

                            {/* ─── CLASS GRID ─── */}
                            {filtered.length === 0 ? (
                                <View
                                    style={[
                                        styles.emptyCard,
                                        {
                                            borderColor: c.outlineVariant,
                                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                                        },
                                    ]}
                                >
                                    <NoDataIllustration width={340} height={227} style={{ marginBottom: spacing.xs }} />
                                    <Text style={[styles.emptyTitle, { color: c.onSurface }]}>
                                        {search.trim() ? 'No matching classes' : 'No classes yet'}
                                    </Text>
                                    <Text style={[styles.emptyMessage, { color: c.onSurfaceVariant }]}>
                                        {search.trim()
                                            ? 'Try a different class name, subject code, or section.'
                                            : 'Join your first class and everything you need will live here.'}
                                    </Text>
                                    <TouchableOpacity
                                        activeOpacity={0.85}
                                        onPress={() => {
                                            if (search.trim()) setSearch('');
                                            else navigation.navigate('JoinClass');
                                        }}
                                        style={[styles.emptyActionBtn, { backgroundColor: c.primary }]}
                                    >
                                        {search.trim() ? (
                                            <X size={15} color={c.onPrimary} weight="bold" />
                                        ) : (
                                            <UserPlus size={15} color={c.onPrimary} weight="bold" />
                                        )}
                                        <Text style={[styles.emptyActionText, { color: c.onPrimary }]}>
                                            {search.trim() ? 'Clear search' : 'Join a class'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            ) : (
                                <View style={[styles.classGrid, { columnGap: cardGap, rowGap: cardGap }]}>
                                    {filtered.map((item, index) => (
                                        <DesktopClassCard
                                            key={item.id}
                                            item={item}
                                            index={index}
                                            width={cardWidth}
                                            isDark={isDark}
                                            c={c}
                                            onOpen={() => openClass(item)}
                                        />
                                    ))}
                                </View>
                            )}

                            {/* ─── PAGINATION FOOTER ─── */}
                            {loadingMore && (
                                <MoreClassesSkeleton
                                    isDesktop
                                    columns={columns}
                                    cardWidth={cardWidth}
                                    cardGap={cardGap}
                                    isDark={isDark}
                                    c={c}
                                />
                            )}
                            {!hasMore && !loadingMore && filtered.length > 0 && !search.trim() && (
                                <Text style={[styles.listEnd, { color: c.onSurfaceVariant }]}>
                                    {enrollments.length} of {enrollmentTotal} {enrollmentTotal === 1 ? 'class' : 'classes'}
                                </Text>
                            )}
                        </View>
                    </ScrollView>
                ) : (
                    /* Mobile Class Feed */
                    <FlatList
                        data={filtered}
                        keyExtractor={(item) => item.id}
                        renderItem={({ item }) => {
                            const className = getClassName(item);
                            return (
                                <View style={{ paddingHorizontal: spacing.lg }}>
                                    <ClassCard
                                        item={item}
                                        onPress={() => {
                                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                            navigation.navigate('ClassView', {
                                                classId: item.subject_id || item.subjects?.id || item.id,
                                                className,
                                            });
                                        }}
                                        showMeta
                                    />
                                </View>
                            );
                        }}
                        contentContainerStyle={{ paddingBottom: tabBarSpace.bottom + spacing.xl, paddingTop: spacing.md }}
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={activeColor} />}
                        showsVerticalScrollIndicator={false}
                        onEndReached={() => { void loadMore(); }}
                        onEndReachedThreshold={0.4}
                        ListFooterComponent={
                            loadingMore ? (
                                <MoreClassesSkeleton
                                    isDesktop={false}
                                    columns={columns}
                                    cardWidth={cardWidth}
                                    cardGap={cardGap}
                                    isDark={isDark}
                                    c={c}
                                />
                            ) : null
                        }
                        ListEmptyComponent={
                            <EmptyView
                                title="No classes enrolled"
                                message="Join your first class to get started"
                                action={
                                    <EmptyCTAButton
                                        title="Join Class"
                                        icon={<UserPlus size={20} color="#fff" weight="bold" />}
                                        onPress={() => navigation.navigate('JoinClass')}
                                    />
                                }
                            />
                        }
                    />
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
    desktopPage: {
        width: '100%',
        alignSelf: 'center',
    },
    hero: {
        borderRadius: 26,
        overflow: 'hidden',
        padding: 30,
        minHeight: 214,
        shadowColor: '#0F766E',
        shadowOffset: { width: 0, height: 14 },
        shadowOpacity: 0.18,
        shadowRadius: 30,
        elevation: 8,
    },
    heroRing: {
        position: 'absolute',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.09)',
    },
    heroRingLarge: {
        width: 360,
        height: 360,
        borderRadius: 180,
        right: -120,
        top: -190,
    },
    heroRingMedium: {
        width: 250,
        height: 250,
        borderRadius: 125,
        right: 24,
        top: -60,
        borderColor: 'rgba(255,255,255,0.07)',
    },
    heroRingSmall: {
        width: 150,
        height: 150,
        borderRadius: 75,
        right: 150,
        bottom: -100,
        borderColor: 'rgba(255,255,255,0.05)',
    },
    heroContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 24,
    },
    heroCopy: {
        flex: 1,
        minWidth: 300,
        maxWidth: 660,
    },
    heroEyebrowRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 10,
    },
    heroEyebrowIcon: {
        width: 24,
        height: 24,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.12)',
    },
    heroEyebrowText: {
        fontSize: 10.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 1.8,
        textTransform: 'uppercase',
        color: 'rgba(224,255,250,0.78)',
    },
    heroTitle: {
        fontSize: 36,
        lineHeight: 42,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -1,
        color: '#FFFFFF',
    },
    heroSubtitle: {
        marginTop: 7,
        fontSize: 14,
        lineHeight: 21,
        fontFamily: 'Outfit-Regular',
        color: 'rgba(224,255,250,0.76)',
        maxWidth: 540,
    },
    heroStatsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 24,
        gap: 22,
    },
    heroStat: {
        minWidth: 64,
    },
    heroStatValue: {
        fontSize: 23,
        lineHeight: 28,
        fontFamily: 'Outfit-ExtraBold',
        color: '#FFFFFF',
        letterSpacing: -0.5,
    },
    heroStatLabel: {
        marginTop: 1,
        fontSize: 10.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.9,
        textTransform: 'uppercase',
        color: 'rgba(224,255,250,0.62)',
    },
    heroStatDivider: {
        width: 1,
        height: 30,
        backgroundColor: 'rgba(255,255,255,0.16)',
    },
    heroAction: {
        alignItems: 'flex-end',
        gap: 10,
    },
    heroJoinBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: '#FFFFFF',
        paddingLeft: 6,
        paddingRight: 18,
        height: 48,
        borderRadius: 15,
        shadowColor: '#042F2B',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.22,
        shadowRadius: 18,
        elevation: 4,
    },
    heroJoinIcon: {
        width: 36,
        height: 36,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(30,140,129,0.1)',
    },
    heroJoinText: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
        color: '#0B4F49',
    },
    heroHint: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Medium',
        color: 'rgba(224,255,250,0.6)',
        textAlign: 'right',
    },
    desktopToolbar: {
        position: 'relative',
        zIndex: 20,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
        marginTop: 26,
        marginBottom: 18,
    },
    toolbarTitleGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    toolbarTitle: {
        fontSize: 18,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.3,
    },
    countBadge: {
        minWidth: 30,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
    },
    countBadgeText: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Bold',
    },
    toolbarActions: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 10,
        flexGrow: 1,
        justifyContent: 'flex-end',
    },
    desktopSearchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        height: 42,
        paddingHorizontal: 14,
        borderRadius: 13,
        borderWidth: 1,
        flexGrow: 1,
        maxWidth: 320,
        minWidth: 220,
    },
    desktopSearchInput: {
        flex: 1,
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        paddingVertical: 0,
    },
    desktopSortBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        height: 42,
        paddingHorizontal: 14,
        borderRadius: 13,
        borderWidth: 1,
    },
    desktopSortText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
    },
    sortMenu: {
        position: 'absolute',
        top: 48,
        right: 0,
        width: 210,
        padding: 6,
        borderRadius: 14,
        borderWidth: 1,
        zIndex: 40,
        elevation: 14,
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.16,
        shadowRadius: 26,
    },
    sortMenuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        minHeight: 38,
        paddingHorizontal: 11,
        paddingVertical: 8,
        borderRadius: 9,
        cursor: 'pointer',
    },
    sortMenuText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Medium',
    },
    classGrid: {
        position: 'relative',
        zIndex: 1,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'stretch',
    },
    classCard: {
        borderRadius: 20,
        borderWidth: 1,
        padding: 18,
        cursor: 'pointer',
        overflow: 'hidden',
    },
    classCardTop: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 13,
    },
    classTile: {
        width: 54,
        height: 54,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    classTileRing: {
        position: 'absolute',
        width: 68,
        height: 68,
        borderRadius: 34,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.22)',
        right: -24,
        bottom: -24,
    },
    classTileText: {
        fontSize: 20,
        fontFamily: 'Outfit-ExtraBold',
        color: '#FFFFFF',
        letterSpacing: -0.5,
    },
    classCardHeading: {
        flex: 1,
        minWidth: 0,
    },
    classCardTitle: {
        fontSize: 18,
        lineHeight: 24,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.3,
    },
    classCardSubtitle: {
        marginTop: 3,
        fontSize: 12.5,
        fontFamily: 'Outfit-Medium',
    },
    classTagRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
        minHeight: 25,
        marginTop: 16,
    },
    classTag: {
        paddingHorizontal: 9,
        paddingVertical: 5,
        borderRadius: 8,
    },
    classTagText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.2,
    },
    classOpenLink: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 9,
        marginLeft: 'auto',
        marginRight: -4,
    },
    classOpenText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
    },
    emptyCard: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 56,
        paddingHorizontal: 30,
        borderRadius: 24,
        borderWidth: 1,
        borderStyle: 'dashed',
        gap: 12,
        width: '100%',
        maxWidth: 680,
        alignSelf: 'center',
        marginVertical: 'auto',
    },
    emptyIconWrap: {
        width: 62,
        height: 62,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 4,
    },
    emptyTitle: {
        fontSize: 20,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.3,
    },
    emptyMessage: {
        fontSize: 13.5,
        lineHeight: 20,
        fontFamily: 'Outfit-Regular',
        textAlign: 'center',
        maxWidth: 380,
    },
    emptyActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: 20,
        paddingVertical: 11,
        borderRadius: 999,
        marginTop: 8,
    },
    emptyActionText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    mobileHeaderWrap: {
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.md,
        paddingBottom: spacing.sm,
    },
    mobileHeader: {
        paddingHorizontal: spacing.lg,
        paddingBottom: spacing.lg,
        overflow: 'hidden',
    },
    mobileHeaderImage: {
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        transform: [{ scale: 1.18 }],
    },
    mobileTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    mobileTitle: {
        fontSize: 24,
        fontFamily: 'Outfit-Bold',
        color: '#FFFFFF',
    },
    mobileSubtitle: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        marginTop: 2,
        color: 'rgba(255,255,255,0.78)',
    },
    mobileAddBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#0F766E',
    },
    mobileSkeletonCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.lg,
        marginBottom: spacing.md,
        borderRadius: 16,
        borderWidth: 1,
    },
    listEnd: {
        textAlign: 'center',
        fontSize: 11.5,
        fontFamily: 'Outfit-Medium',
        paddingVertical: spacing.lg,
    },
});
