import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Platform, Animated, TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised, neuInset } from '../../theme/neuTheme';
import { teacherService } from '../../services/dataService';
import { spacing } from '../../theme/tokens';
import {
    ArrowLeft,
    BookOpen,
    Tag,
    SquaresFour,
    Megaphone,
    FileText,
    Brain,
    GearSix,
    Bell,
    CaretDown,
    CaretUp,
    CaretRight,
    ArrowsClockwise,
    CheckCircle,
    MagnifyingGlass,
    X,
    TextAlignLeft,
} from 'phosphor-react-native';
import type { SyllabusDetail } from '../../types';
import { useAuthStore } from '../../stores/authStore';
import { useNotificationStore } from '../../stores/notificationStore';
import { SelauraAvatar } from '../../components/ui/SelauraAvatar';
import { ClassDesktopNav } from '../../components/nav/ClassDesktopNav';

const StudentSyllabusSkeleton = ({ c, isDark, headerBorder }: { c: any; isDark: boolean; headerBorder: string }) => {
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
            {/* Overview Banner Card Skeleton */}
            <View style={{ borderRadius: 18, borderWidth: 1, borderColor: headerBorder, backgroundColor: isDark ? c.surface : '#FFFFFF', padding: spacing.xl }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md }}>
                    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                        <Block width={64} height={22} borderRadius={6} />
                        <Block width={84} height={22} borderRadius={6} />
                    </View>
                    <View style={{ flexDirection: 'row', gap: spacing.lg }}>
                        <Block width={80} height={18} borderRadius={6} />
                        <Block width={90} height={18} borderRadius={6} />
                    </View>
                </View>
                <Block width="40%" height={24} borderRadius={6} />
            </View>

            {/* Google Keep Style Masonry Columns Skeleton */}
            <View style={{ flexDirection: 'row', gap: spacing.lg, alignItems: 'flex-start', width: '100%' }}>
                {/* Column 1 */}
                <View style={{ flex: 1, gap: spacing.lg }}>
                    {[3, 5].map((topicCount, i) => (
                        <View
                            key={i}
                            style={{
                                borderRadius: 18,
                                borderWidth: 1,
                                borderColor: headerBorder,
                                backgroundColor: isDark ? c.surface : '#FFFFFF',
                                padding: spacing.xl,
                                gap: spacing.md,
                            }}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                <Block width={60} height={12} />
                                <Block width={68} height={20} borderRadius={6} />
                            </View>
                            <Block width="65%" height={20} style={{ marginBottom: spacing.xs }} />
                            {Array.from({ length: topicCount }).map((_, j) => (
                                <View key={j} style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
                                    <Block width={22} height={22} borderRadius={11} />
                                    <View style={{ flex: 1, gap: 6, paddingTop: 2 }}>
                                        <Block width={j % 2 === 0 ? "80%" : "60%"} height={14} />
                                        <Block width={j % 2 === 0 ? "95%" : "70%"} height={10} />
                                    </View>
                                </View>
                            ))}
                        </View>
                    ))}
                </View>

                {/* Column 2 */}
                <View style={{ flex: 1, gap: spacing.lg }}>
                    {[4, 2].map((topicCount, i) => (
                        <View
                            key={i}
                            style={{
                                borderRadius: 18,
                                borderWidth: 1,
                                borderColor: headerBorder,
                                backgroundColor: isDark ? c.surface : '#FFFFFF',
                                padding: spacing.xl,
                                gap: spacing.md,
                            }}
                        >
                            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                <Block width={60} height={12} />
                                <Block width={68} height={20} borderRadius={6} />
                            </View>
                            <Block width="65%" height={20} style={{ marginBottom: spacing.xs }} />
                            {Array.from({ length: topicCount }).map((_, j) => (
                                <View key={j} style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
                                    <Block width={22} height={22} borderRadius={11} />
                                    <View style={{ flex: 1, gap: 6, paddingTop: 2 }}>
                                        <Block width={j % 2 === 0 ? "70%" : "85%"} height={14} />
                                        <Block width={j % 2 === 0 ? "90%" : "65%"} height={10} />
                                    </View>
                                </View>
                            ))}
                        </View>
                    ))}
                </View>
            </View>
        </View>
    );
};

export const StudentSyllabusScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
    const subjectId = route.params?.subjectId || route.params?.classId;
    const initialClassName = route.params?.className || '';
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const { isDesktop, isUltraWide } = useResponsiveLayout();

    const user = useAuthStore(s => s.user);
    const unreadCount = useNotificationStore(s => s.unreadCount);
    const displayName = user?.full_name || (user?.role === 'teacher' ? 'Professor' : 'Student');

    const headerBorder = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
    const headerSurface = isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF';
    const activeColor = isDark ? '#A7F3E7' : '#0F766E';

    const [syllabus, setSyllabus] = useState<SyllabusDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // Google Keep style interactive controls
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedUnitId, setSelectedUnitId] = useState<string>('all');
    const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>({});

    const load = useCallback(async () => {
        try {
            const data = await teacherService.getSyllabusForStudent(subjectId);
            setSyllabus(data);
        } catch { /* ignore */ } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [subjectId]);

    useEffect(() => { load(); }, [load]);
    const onRefresh = () => { setRefreshing(true); load(); };

    const resolvedClassName = initialClassName || syllabus?.subject_name || 'Class';
    const totalUnits = syllabus?.units?.length || 0;
    const totalTopics = syllabus?.units?.reduce((acc: number, u: any) => acc + (u.topics?.length || 0), 0) || 0;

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
            onPress: () => {
                navigation.navigate('ClassSettings', { classId: subjectId, className: resolvedClassName });
            },
        },
    ], [navigation, subjectId, resolvedClassName]);

    const selectStudentSidebarItem = (id: string) => {
        navigation.navigate('ClassView', { classId: subjectId, className: resolvedClassName, initialTab: id });
    };

    const toggleUnitCollapse = (unitId: string | number) => {
        setCollapsedUnits(prev => ({
            ...prev,
            [String(unitId)]: !prev[String(unitId)],
        }));
    };

    const toggleCollapseAll = () => {
        if (!syllabus?.units) return;
        const allCollapsed = syllabus.units.every((u: any, idx: number) => collapsedUnits[u.id || String(idx)]);
        const next: Record<string, boolean> = {};
        syllabus.units.forEach((u: any, idx: number) => {
            next[u.id || String(idx)] = !allCollapsed;
        });
        setCollapsedUnits(next);
    };

    const filteredUnits = useMemo(() => {
        if (!syllabus?.units) return [];
        let list = syllabus.units;

        if (selectedUnitId !== 'all') {
            list = list.filter((u: any, idx: number) => (u.id || String(idx)) === selectedUnitId);
        }

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            list = list
                .map((unit: any) => {
                    const unitNameMatches = unit.name?.toLowerCase().includes(q);
                    const matchingTopics = (unit.topics || []).filter((topic: any) =>
                        topic.name?.toLowerCase().includes(q) || topic.description?.toLowerCase().includes(q)
                    );
                    if (unitNameMatches) {
                        return unit;
                    }
                    if (matchingTopics.length > 0) {
                        return { ...unit, topics: matchingTopics };
                    }
                    return null;
                })
                .filter(Boolean);
        }

        return list;
    }, [syllabus?.units, selectedUnitId, searchQuery]);

    // Google Keep Masonry Staggered Column Distribution
    const masonryColumns = useMemo(() => {
        if (viewMode === 'list') {
            return [filteredUnits.map((unit: any, idx: number) => ({ unit, originalIndex: idx }))];
        }

        const numCols = isUltraWide ? 3 : 2;
        const cols: { unit: any; originalIndex: number }[][] = Array.from({ length: numCols }, () => []);
        const colHeights = new Array(numCols).fill(0);

        filteredUnits.forEach((unit: any, idx: number) => {
            // Approximate height: base card header ~90px + ~48px per topic
            const isCollapsed = !!collapsedUnits[unit.id || String(idx)];
            const approxHeight = isCollapsed ? 70 : (90 + (unit.topics?.length || 0) * 48);

            let minCol = 0;
            for (let i = 1; i < numCols; i++) {
                if (colHeights[i] < colHeights[minCol]) {
                    minCol = i;
                }
            }
            cols[minCol].push({ unit, originalIndex: idx });
            colHeights[minCol] += approxHeight;
        });

        return cols;
    }, [filteredUnits, viewMode, isUltraWide, collapsedUnits]);

    const s = styles(c, isDark, headerBorder, headerSurface);

    // ─────────────────────────────────────────────────────────────
    // DESKTOP VIEW (Google Keep Masonry Layout)
    // ─────────────────────────────────────────────────────────────
    if (isDesktop) {
        const isAllCollapsed = syllabus?.units && syllabus.units.length > 0 && syllabus.units.every((u: any, idx: number) => collapsedUnits[u.id || String(idx)]);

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
                    activeId="syllabus"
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
                                    <TouchableOpacity
                                        activeOpacity={0.7}
                                        onPress={() => {
                                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                            navigation.navigate('ClassView', { classId: subjectId, className: resolvedClassName });
                                        }}
                                    >
                                        <Text style={[s.desktopBreadcrumbText, { color: c.onSurfaceVariant }]}>{resolvedClassName}</Text>
                                    </TouchableOpacity>
                                    <CaretRight size={10} color={c.onSurfaceVariant} weight="bold" />
                                    <TouchableOpacity
                                        activeOpacity={0.7}
                                        onPress={() => {
                                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                            navigation.navigate('ClassSettings', { classId: subjectId, className: resolvedClassName });
                                        }}
                                    >
                                        <Text style={[s.desktopBreadcrumbText, { color: c.onSurfaceVariant }]}>Class Info</Text>
                                    </TouchableOpacity>
                                    <CaretRight size={10} color={c.onSurfaceVariant} weight="bold" />
                                    <Text style={[s.desktopBreadcrumbText, s.desktopBreadcrumbActive, { color: c.primary }]}>Syllabus</Text>
                                </View>

                                {/* Header Action Icons */}
                                <View style={s.desktopHeaderActions}>
                                    <TouchableOpacity
                                        activeOpacity={0.8}
                                        accessibilityLabel="Refresh syllabus"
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
                                                {user?.role === 'teacher' ? 'Professor' : 'Student'}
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
                                    accessibilityLabel="Back to class info"
                                    onPress={() => {
                                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                        navigation.goBack();
                                    }}
                                    style={[s.desktopBackBtn, { backgroundColor: headerSurface, borderColor: headerBorder }]}
                                >
                                    <ArrowLeft size={18} color={c.onSurface} weight="bold" />
                                </TouchableOpacity>
                                <Text style={[s.desktopTitle, { color: c.onSurface }]}>Course Syllabus</Text>
                                <View style={[s.desktopMetaPill, { backgroundColor: headerSurface, borderColor: headerBorder }]}>
                                    {loading ? (
                                        <Animated.View style={{ width: 100, height: 12, borderRadius: 6, backgroundColor: c.skeleton }} />
                                    ) : syllabus ? (
                                        <>
                                            <Text style={[s.desktopMetaPillText, { color: c.onSurfaceVariant }]}>
                                                {totalUnits} Unit{totalUnits === 1 ? '' : 's'}
                                            </Text>
                                            <View style={[s.desktopMetaDot, { backgroundColor: c.outlineVariant }]} />
                                            <Text style={[s.desktopMetaPillText, { color: c.primary }]}>
                                                {totalTopics} Topic{totalTopics === 1 ? '' : 's'}
                                            </Text>
                                        </>
                                    ) : (
                                        <Text style={[s.desktopMetaPillText, { color: c.onSurfaceVariant }]}>
                                            No Syllabus
                                        </Text>
                                    )}
                                </View>
                            </View>
                        </View>
                    </View>

                    {/* Content ScrollView */}
                    <ScrollView
                        style={{ flex: 1 }}
                        contentContainerStyle={s.desktopScrollContent}
                        showsVerticalScrollIndicator={false}
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
                    >
                        {loading ? (
                            <StudentSyllabusSkeleton c={c} isDark={isDark} headerBorder={headerBorder} />
                        ) : !syllabus ? (
                            <View style={[s.desktopCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder, alignItems: 'center', paddingVertical: spacing['3xl'], gap: spacing.md }]}>
                                <View style={[s.desktopIconCircle, { width: 56, height: 56, borderRadius: 28, backgroundColor: isDark ? 'rgba(77,182,172,0.12)' : 'rgba(30,140,129,0.08)' }]}>
                                    <BookOpen size={28} color={activeColor} />
                                </View>
                                <Text style={[s.desktopCardTitle, { color: c.onSurface, fontSize: 18 }]}>No Syllabus Available</Text>
                                <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant, textAlign: 'center', maxWidth: 440 }]}>
                                    Your professor has not published a syllabus for this class yet.
                                </Text>
                            </View>
                        ) : (
                            <View style={{ gap: spacing.lg }}>
                                {/* Top Overview Banner */}
                                <View style={[s.desktopCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }]}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md, flexWrap: 'wrap', gap: spacing.sm }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                                            <View style={[s.desktopTag, { backgroundColor: isDark ? 'rgba(77,182,172,0.15)' : 'rgba(30,140,129,0.1)' }]}>
                                                <Text style={[s.desktopTagText, { color: c.primary }]}>v{syllabus.version_number}</Text>
                                            </View>
                                            <View style={[s.desktopTag, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}>
                                                <Text style={[s.desktopTagText, { color: c.onSurfaceVariant }]}>{syllabus.status?.replace('_', ' ')}</Text>
                                            </View>
                                            {syllabus.status === 'APPROVED' && <CheckCircle size={15} color={c.success} weight="fill" />}
                                        </View>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
                                            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                                                <BookOpen size={15} color={c.primary} />
                                                <Text style={[s.desktopCardSub, { color: c.onSurface, fontFamily: 'Outfit-Bold' }]}>{totalUnits} Units</Text>
                                            </View>
                                            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                                                <Tag size={15} color={c.primary} />
                                                <Text style={[s.desktopCardSub, { color: c.onSurface, fontFamily: 'Outfit-Bold' }]}>{totalTopics} Topics</Text>
                                            </View>
                                        </View>
                                    </View>

                                    <Text style={[s.desktopCardTitle, { fontSize: 22, color: c.onSurface }]}>
                                        {syllabus.subject_name || resolvedClassName}
                                    </Text>
                                </View>

                                {/* Google Keep Style Controls Toolbar */}
                                <View style={s.desktopToolbar}>
                                    {/* Search Box */}
                                    <View style={[s.desktopSearchBox, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }]}>
                                        <MagnifyingGlass size={16} color={c.onSurfaceVariant} weight="bold" />
                                        <TextInput
                                            placeholder="Search topics, units..."
                                            placeholderTextColor={c.onSurfaceVariant}
                                            value={searchQuery}
                                            onChangeText={setSearchQuery}
                                            style={[s.desktopSearchInput, { color: c.onSurface }]}
                                        />
                                        {searchQuery ? (
                                            <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                                <X size={14} color={c.onSurfaceVariant} weight="bold" />
                                            </TouchableOpacity>
                                        ) : null}
                                    </View>

                                    {/* Unit Filter Pills */}
                                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.desktopPillsRow}>
                                        <TouchableOpacity
                                            activeOpacity={0.8}
                                            onPress={() => setSelectedUnitId('all')}
                                            style={[
                                                s.desktopPill,
                                                selectedUnitId === 'all'
                                                    ? { backgroundColor: c.primary, borderColor: c.primary }
                                                    : { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    s.desktopPillText,
                                                    { color: selectedUnitId === 'all' ? '#FFFFFF' : c.onSurfaceVariant }
                                                ]}
                                            >
                                                All Units ({totalUnits})
                                            </Text>
                                        </TouchableOpacity>

                                        {syllabus?.units?.map((unit: any, idx: number) => {
                                            const uid = unit.id || String(idx);
                                            const isSelected = selectedUnitId === uid;
                                            return (
                                                <TouchableOpacity
                                                    key={uid}
                                                    activeOpacity={0.8}
                                                    onPress={() => setSelectedUnitId(uid)}
                                                    style={[
                                                        s.desktopPill,
                                                        isSelected
                                                            ? { backgroundColor: c.primary, borderColor: c.primary }
                                                            : { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }
                                                    ]}
                                                >
                                                    <Text
                                                        style={[
                                                            s.desktopPillText,
                                                            { color: isSelected ? '#FFFFFF' : c.onSurfaceVariant }
                                                        ]}
                                                    >
                                                        Unit {idx + 1}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </ScrollView>

                                    {/* Right Toolbar Controls: Grid/List Toggle & Expand/Collapse */}
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginLeft: 'auto' }}>
                                        {/* Google Keep Grid/List Toggle */}
                                        <View style={[s.desktopViewModeGroup, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }]}>
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                accessibilityLabel="Masonry Grid View"
                                                onPress={() => { Haptics.selectionAsync(); setViewMode('grid'); }}
                                                style={[
                                                    s.desktopViewModeBtn,
                                                    viewMode === 'grid' && { backgroundColor: isDark ? 'rgba(77,182,172,0.18)' : 'rgba(30,140,129,0.12)' }
                                                ]}
                                            >
                                                <SquaresFour size={16} color={viewMode === 'grid' ? c.primary : c.onSurfaceVariant} weight={viewMode === 'grid' ? 'bold' : 'regular'} />
                                            </TouchableOpacity>

                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                accessibilityLabel="List View"
                                                onPress={() => { Haptics.selectionAsync(); setViewMode('list'); }}
                                                style={[
                                                    s.desktopViewModeBtn,
                                                    viewMode === 'list' && { backgroundColor: isDark ? 'rgba(77,182,172,0.18)' : 'rgba(30,140,129,0.12)' }
                                                ]}
                                            >
                                                <TextAlignLeft size={16} color={viewMode === 'list' ? c.primary : c.onSurfaceVariant} weight={viewMode === 'list' ? 'bold' : 'regular'} />
                                            </TouchableOpacity>
                                        </View>

                                        {/* Expand/Collapse Toggle */}
                                        {totalUnits > 0 && (
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                onPress={toggleCollapseAll}
                                                style={[s.desktopToggleBtn, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder }]}
                                            >
                                                {isAllCollapsed ? (
                                                    <CaretDown size={14} color={c.onSurfaceVariant} weight="bold" />
                                                ) : (
                                                    <CaretUp size={14} color={c.onSurfaceVariant} weight="bold" />
                                                )}
                                                <Text style={[s.desktopToggleBtnText, { color: c.onSurfaceVariant }]}>
                                                    {isAllCollapsed ? 'Expand All' : 'Collapse All'}
                                                </Text>
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                </View>

                                {/* Google Keep Masonry Grid Layout */}
                                {filteredUnits.length === 0 ? (
                                    <View style={[s.desktopCard, { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder, alignItems: 'center', paddingVertical: spacing['3xl'], gap: spacing.md }]}>
                                        <View style={[s.desktopIconCircle, { width: 56, height: 56, borderRadius: 28, backgroundColor: isDark ? 'rgba(77,182,172,0.12)' : 'rgba(30,140,129,0.08)' }]}>
                                            <MagnifyingGlass size={26} color={c.primary} />
                                        </View>
                                        <Text style={[s.desktopCardTitle, { color: c.onSurface, fontSize: 18 }]}>No Topics Found</Text>
                                        <Text style={[s.desktopCardSub, { color: c.onSurfaceVariant, textAlign: 'center', maxWidth: 440 }]}>
                                            No topics or units matched your search "{searchQuery}".
                                        </Text>
                                        <TouchableOpacity
                                            activeOpacity={0.8}
                                            onPress={() => { setSearchQuery(''); setSelectedUnitId('all'); }}
                                            style={[s.desktopActionBtn, { backgroundColor: c.primary, borderColor: c.primary, marginTop: spacing.sm }]}
                                        >
                                            <Text style={[s.desktopActionText, { color: '#FFFFFF' }]}>Clear Search</Text>
                                        </TouchableOpacity>
                                    </View>
                                ) : (
                                    <View style={s.masonryContainer}>
                                        {masonryColumns.map((colItems, colIdx) => (
                                            <View key={colIdx} style={s.masonryColumn}>
                                                {colItems.map(({ unit, originalIndex }) => {
                                                    const uid = unit.id || String(originalIndex);
                                                    const isCollapsed = !!collapsedUnits[uid];
                                                    return (
                                                        <View
                                                            key={uid}
                                                            style={[
                                                                s.desktopCard,
                                                                { backgroundColor: isDark ? c.surface : '#FFFFFF', borderColor: headerBorder },
                                                            ]}
                                                        >
                                                            {/* Unit Card Header */}
                                                            <TouchableOpacity
                                                                activeOpacity={0.7}
                                                                onPress={() => toggleUnitCollapse(uid)}
                                                                style={s.unitCardHeaderTouchable}
                                                            >
                                                                <View style={{ flex: 1, minWidth: 0 }}>
                                                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 4 }}>
                                                                        <View style={[s.desktopTag, { backgroundColor: isDark ? 'rgba(77,182,172,0.15)' : 'rgba(30,140,129,0.1)' }]}>
                                                                            <Text style={[s.desktopTagText, { color: c.primary }]}>UNIT {originalIndex + 1}</Text>
                                                                        </View>
                                                                        <View style={[s.desktopTag, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}>
                                                                            <Text style={[s.desktopTagText, { color: c.onSurfaceVariant }]}>
                                                                                {unit.topics?.length || 0} topic{(unit.topics?.length || 0) === 1 ? '' : 's'}
                                                                            </Text>
                                                                        </View>
                                                                    </View>
                                                                    <Text style={[s.desktopCardTitle, { color: c.onSurface }]}>
                                                                        {unit.name}
                                                                    </Text>
                                                                </View>
                                                                <View style={[s.unitChevronCircle, { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F1F5F9' }]}>
                                                                    {isCollapsed ? (
                                                                        <CaretDown size={14} color={c.onSurfaceVariant} weight="bold" />
                                                                    ) : (
                                                                        <CaretUp size={14} color={c.onSurfaceVariant} weight="bold" />
                                                                    )}
                                                                </View>
                                                            </TouchableOpacity>

                                                            {/* Collapsible Topics */}
                                                            {!isCollapsed && (
                                                                <View style={{ marginTop: spacing.md, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: headerBorder }}>
                                                                    {unit.topics?.map((topic: any, tIdx: number) => (
                                                                        <View key={topic.id || tIdx} style={{ flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md, alignItems: 'flex-start' }}>
                                                                            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9', alignItems: 'center', justifyContent: 'center', marginTop: 1, borderWidth: 1, borderColor: headerBorder }}>
                                                                                <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.primary }}>{tIdx + 1}</Text>
                                                                            </View>
                                                                            <View style={{ flex: 1 }}>
                                                                                <Text style={{ fontSize: 14, fontFamily: 'Outfit-Medium', color: c.onSurface, lineHeight: 20 }}>{topic.name}</Text>
                                                                                {topic.description ? (
                                                                                    <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, marginTop: 4, lineHeight: 18 }}>
                                                                                        {topic.description}
                                                                                    </Text>
                                                                                ) : null}
                                                                            </View>
                                                                        </View>
                                                                    ))}
                                                                </View>
                                                            )}
                                                        </View>
                                                    );
                                                })}
                                            </View>
                                        ))}
                                    </View>
                                )}
                            </View>
                        )}
                    </ScrollView>
                </View>
            </View>
        );
    }

    // ─────────────────────────────────────────────────────────────
    // MOBILE VIEW
    // ─────────────────────────────────────────────────────────────
    return (
        <View style={[s.container, { backgroundColor: c.bg }]}>
            <View style={{ paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 44 : 20) + spacing.xs, paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); navigation.goBack(); }} style={[s.backBtn, neuSilkyRaised(isDark, 19, '#ffffff')]}>
                        <ArrowLeft size={18} color="#000000" />
                    </TouchableOpacity>
                    <Text style={[s.title, { color: c.onSurface }]} numberOfLines={1}>Course Syllabus</Text>
                </View>
                <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.secondary, marginTop: 6, marginLeft: 44 }}>
                    {resolvedClassName}
                </Text>
            </View>

            <ScrollView 
                contentContainerStyle={s.scrollContent} 
                showsVerticalScrollIndicator={false}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
            >
                {loading ? (
                    <StudentSyllabusSkeleton c={c} isDark={isDark} headerBorder={headerBorder} />
                ) : !syllabus ? (
                    <View style={{ alignItems: 'center', marginTop: spacing['3xl'] }}>
                        <View style={[neuInset(isDark, 999), { width: 64, height: 64, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg }]}>
                            <BookOpen size={28} color={c.secondary} />
                        </View>
                        <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: c.onSurface }}>No Syllabus Available</Text>
                        <Text style={{ fontSize: 13, fontFamily: 'Outfit-Regular', color: c.secondary, marginTop: spacing.sm, textAlign: 'center', paddingHorizontal: spacing.xl }}>
                            Your professor has not published a syllabus for this class yet.
                        </Text>
                    </View>
                ) : (
                    <View style={s.unitsContainer}>
                        <View style={[neuSilkyRaised(isDark, 19, '#ffffff'), { padding: spacing.lg }]}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md }}>
                                <View style={[neuInset(isDark, 8), { paddingHorizontal: spacing.sm, paddingVertical: 4 }]}>
                                    <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.primary }}>v{syllabus.version_number}</Text>
                                </View>
                                <View style={[neuInset(isDark, 8), { paddingHorizontal: spacing.sm, paddingVertical: 4 }]}>
                                    <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.secondary }}>{syllabus.status?.replace('_', ' ')}</Text>
                                </View>
                            </View>
                            <Text style={{ fontSize: 20, fontFamily: 'Outfit-Bold', color: c.onSurface }}>
                                {syllabus.subject_name || resolvedClassName}
                            </Text>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.md }}>
                                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                                    <BookOpen size={14} color={c.secondary} />
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.secondary }}>{totalUnits} Units</Text>
                                </View>
                                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                                    <Tag size={14} color={c.secondary} />
                                    <Text style={{ fontSize: 13, fontFamily: 'Outfit-Medium', color: c.secondary }}>{totalTopics} Topics</Text>
                                </View>
                            </View>
                        </View>

                        {syllabus.units?.map((unit: any, idx: number) => (
                            <View key={unit.id || idx} style={[neuSilkyRaised(isDark, 19, '#ffffff'), { padding: spacing.lg, paddingBottom: spacing.sm }]}>
                                <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: c.primary, letterSpacing: 0.5, marginBottom: 2 }}>UNIT {idx + 1}</Text>
                                <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: c.onSurface, marginBottom: spacing.lg }}>{unit.name}</Text>
                                
                                {unit.topics?.map((topic: any, tIdx: number) => (
                                    <View key={topic.id || tIdx} style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
                                        <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
                                            <Text style={{ fontSize: 10, fontFamily: 'Outfit-Bold', color: c.secondary }}>{tIdx + 1}</Text>
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ fontSize: 14, fontFamily: 'Outfit-Medium', color: c.onSurface }}>{topic.name}</Text>
                                            {topic.description ? (
                                                <Text style={{ fontSize: 12, fontFamily: 'Outfit-Regular', color: c.secondary, marginTop: 4, lineHeight: 18 }}>
                                                    {topic.description}
                                                </Text>
                                            ) : null}
                                        </View>
                                    </View>
                                ))}
                            </View>
                        ))}
                    </View>
                )}
            </ScrollView>
        </View>
    );
};

const styles = (c: any, isDark: boolean, headerBorder: string, headerSurface: string) => StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
    backBtn: { backgroundColor: '#ffffff', width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    title: { fontSize: 24, fontFamily: 'Outfit-Bold', letterSpacing: -0.5 },
    scrollContent: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: 60, flexGrow: 1 },
    unitsContainer: { gap: spacing.lg },

    // ─── DESKTOP THEME ───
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
        paddingTop: spacing.xl,
        paddingBottom: spacing.lg,
    },
    desktopHeaderTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.lg,
        marginBottom: spacing.md,
    },
    desktopBreadcrumbRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
    },
    desktopBreadcrumbText: {
        fontSize: 11,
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
        gap: spacing.md,
    },
    desktopBackBtn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    desktopTitle: {
        fontSize: 30,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.8,
        lineHeight: 38,
    },
    desktopMetaPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: spacing.md,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
    },
    desktopMetaPillText: {
        fontSize: 11,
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
        borderRadius: 20,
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
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
        maxWidth: 140,
    },
    desktopProfileRole: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
    },
    desktopScrollContent: {
        width: '100%',
        paddingHorizontal: spacing['2xl'],
        paddingTop: spacing.xl,
        paddingBottom: 80,
    },

    // Desktop Toolbar
    desktopToolbar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        flexWrap: 'wrap',
        marginBottom: spacing.xs,
    },
    desktopSearchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        height: 40,
        paddingHorizontal: spacing.md,
        borderRadius: 12,
        borderWidth: 1,
        minWidth: 240,
        maxWidth: 320,
        flexGrow: 1,
    },
    desktopSearchInput: {
        flex: 1,
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        paddingVertical: 0,
        ...(Platform.OS === 'web' ? { outlineStyle: 'none' as any, outlineWidth: 0 } : {}),
    },
    desktopPillsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
    },
    desktopPill: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
    },
    desktopPillText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    desktopViewModeGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
        padding: 3,
        borderRadius: 12,
        borderWidth: 1,
    },
    desktopViewModeBtn: {
        width: 34,
        height: 34,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
    },
    desktopToggleBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 10,
        borderWidth: 1,
    },
    desktopToggleBtnText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },

    // Google Keep Masonry Layout
    masonryContainer: {
        flexDirection: 'row',
        gap: spacing.lg,
        alignItems: 'flex-start',
        width: '100%',
    },
    masonryColumn: {
        flex: 1,
        gap: spacing.lg,
        minWidth: 0,
    },

    // Desktop Cards
    desktopCard: {
        borderRadius: 18,
        borderWidth: 1,
        padding: spacing.xl,
    },
    unitCardHeaderTouchable: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: spacing.md,
    },
    unitChevronCircle: {
        width: 28,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 2,
    },
    desktopCardTitle: {
        fontSize: 17,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.2,
    },
    desktopCardSub: {
        fontSize: 13,
        fontFamily: 'Outfit-Regular',
        marginTop: 2,
    },
    desktopTag: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
        alignSelf: 'flex-start',
    },
    desktopTagText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    desktopIconCircle: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    desktopActionBtn: {
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    desktopActionText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
});
