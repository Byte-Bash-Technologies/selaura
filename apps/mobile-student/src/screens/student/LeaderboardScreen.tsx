import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, ImageBackground, TouchableOpacity, ActivityIndicator, Animated, Platform, TextInput, LayoutAnimation, Pressable } from 'react-native';
import Reanimated, { useSharedValue, useAnimatedStyle, withSpring, withTiming, withSequence } from 'react-native-reanimated';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised, neuInset, NeuColors } from '../../theme/neuTheme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFloatingTabBarSpace } from '../../components/ui/NeuTabBar';
import { spacing } from '../../theme/tokens';
import { ChartBar, MagnifyingGlass, X, Faders } from 'phosphor-react-native';
import { progressionService, classService } from '../../services/dataService';
import { LeaderboardEntry, Class } from '../../types';
import { useAuthStore } from '../../stores/authStore';
import * as Haptics from 'expo-haptics';
import { useTypewriter } from '../../hooks/useTypewriter';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';
import {
    LeagueHeader,
    LeagueList,
    LeagueRulesCard,
    MobileStandingCard,
    YourStandingPanel,
    leagueCountdownLabel,
    StandingStats,
} from './leaderboard/LeagueLeaderboardUI';

type Scope = 'institution' | 'department' | 'class';
type Period = 'all' | 'weekly' | 'monthly';

// Mirrors backend LEVEL_THRESHOLDS so we can render an XP bar without an
// extra request — the leaderboard rows already carry level + total XP.
const LEVEL_THRESHOLDS = [0, 500, 1200, 2200, 3400, 4800, 6400, 8200, 10200, 12400];
const LEVEL_INCREMENT_AFTER_10 = 1600;
const xpForLevel = (level: number): number => {
    if (level <= 1) return 0;
    if (level <= LEVEL_THRESHOLDS.length) return LEVEL_THRESHOLDS[level - 1];
    return LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1] + (level - LEVEL_THRESHOLDS.length) * LEVEL_INCREMENT_AFTER_10;
};

const WEB_INPUT_RESET = Platform.OS === 'web'
    ? ({
        outlineStyle: 'none',
        outlineWidth: 0,
        outlineColor: 'transparent',
        boxShadow: 'none',
        backgroundColor: 'transparent',
    } as any)
    : undefined;


/**
 * Desktop segmented control that mirrors the chat page's filter pills —
 * a single inset track with a sliding primary pill behind the active label.
 */
const SegmentedPills = ({
    options,
    value,
    onChange,
    c,
    isDark,
}: {
    options: { key: string; label: string }[];
    value: string;
    onChange: (id: string) => void;
    c: NeuColors;
    isDark: boolean;
}) => {
    const layouts = useRef<Record<string, { x: number; width: number }>>({});
    const indicatorX = useSharedValue(0);
    const indicatorW = useSharedValue(0);
    const indicatorScale = useSharedValue(1);
    const isReady = useSharedValue(0);

    const updateIndicator = useCallback((id: string, animate: boolean) => {
        const layout = layouts.current[id];
        if (!layout || layout.width <= 0) return;
        if (!animate || isReady.value === 0) {
            indicatorX.value = layout.x;
            indicatorW.value = layout.width;
            indicatorScale.value = 1;
            isReady.value = withTiming(1, { duration: 150 });
        } else {
            indicatorScale.value = withSequence(
                withTiming(0.95, { duration: 80 }),
                withSpring(1, { damping: 18, stiffness: 240, mass: 0.6 }),
            );
            indicatorX.value = withSpring(layout.x, { damping: 18, stiffness: 220, mass: 0.65 });
            indicatorW.value = withSpring(layout.width, { damping: 18, stiffness: 220, mass: 0.65 });
        }
    }, [indicatorX, indicatorW, indicatorScale, isReady]);

    useEffect(() => {
        updateIndicator(value, true);
    }, [value, updateIndicator]);

    const animatedIndicatorStyle = useAnimatedStyle(() => ({
        transform: [{ translateX: indicatorX.value }, { scale: indicatorScale.value }] as const,
        width: indicatorW.value,
        opacity: isReady.value,
    }));

    return (
        <View
            style={[
                styles.segmentTrack,
                {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
                    borderColor: c.outlineVariant,
                },
            ]}
        >
            <Reanimated.View
                pointerEvents="none"
                style={[styles.segmentIndicator, { backgroundColor: c.primary }, animatedIndicatorStyle]}
            />
            {options.map((option) => {
                const active = value === option.key;
                return (
                    <TouchableOpacity
                        key={option.key}
                        activeOpacity={0.8}
                        onLayout={(e) => {
                            layouts.current[option.key] = e.nativeEvent.layout;
                            if (option.key === value) updateIndicator(option.key, false);
                        }}
                        onPress={() => {
                            if (active) return;
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            onChange(option.key);
                        }}
                        style={styles.segmentBtn}
                    >
                        <Text
                            style={[
                                styles.segmentText,
                                {
                                    color: active ? '#FFFFFF' : c.onSurfaceVariant,
                                    fontFamily: active ? 'Outfit-Bold' : 'Outfit-Medium',
                                },
                            ]}
                        >
                            {option.label}
                        </Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
};

export const LeaderboardScreen: React.FC = () => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const tabBarSpace = useFloatingTabBarSpace();
    const { isDesktop } = useResponsiveLayout();
    const user = useAuthStore((s) => s.user);

    const [scope, setScope] = useState<Scope>('institution');
    const [period, setPeriod] = useState<Period>('weekly');
    const [enrollments, setEnrollments] = useState<Class[]>([]);
    const [selectedClass, setSelectedClass] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [showFilters, setShowFilters] = useState(false);
    const [isSearchFocused, setIsSearchFocused] = useState(false);

    const searchPlaceholder = useTypewriter(
        [
            "Search students...",
            "Find classmates...",
            "Discover peers...",
        ],
        50,
        30,
        2000,
    );

    const fadeAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(fadeAnim, {
            toValue: showFilters ? 1 : 0,
            duration: 250,
            useNativeDriver: true,
        }).start();
    }, [showFilters]);

    const toggleFilters = useCallback(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        LayoutAnimation.configureNext({
            duration: 400,
            create: { type: LayoutAnimation.Types.spring, property: LayoutAnimation.Properties.scaleXY, springDamping: 0.8 },
            update: { type: LayoutAnimation.Types.spring, springDamping: 0.8 },
            delete: { type: LayoutAnimation.Types.spring, property: LayoutAnimation.Properties.opacity, springDamping: 0.8 }
        });
        setShowFilters(prev => !prev);
    }, []);

    const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            try {
                const list = await classService.listForStudent().catch(() => []);
                setEnrollments(list || []);
                if (list && list.length > 0) setSelectedClass(list[0].subject_id || list[0].id);
            } catch { }
        })();
    }, []);

    const fetchLeaderboard = useCallback(async () => {
        setLoading(true);
        try {
            const scopeId =
                scope === 'department' ? (user?.department_id || undefined)
                    : scope === 'class' ? (selectedClass || undefined)
                        : undefined;
            const rows = await progressionService.getLeaderboard({
                scope,
                scopeId,
                period,
                limit: 50,
            });
            setEntries(rows || []);
        } catch (err) {
            console.warn('Failed to load leaderboard', err);
        } finally {
            setLoading(false);
        }
    }, [scope, period, selectedClass, user?.department_id]);

    useEffect(() => {
        fetchLeaderboard();
    }, [fetchLeaderboard]);

    const scopes: { key: Scope; label: string }[] = [
        { key: 'institution', label: 'Institution' },
        { key: 'department', label: 'Department' },
        { key: 'class', label: 'Class' },
    ];

    const periods: { key: Period; label: string }[] = [
        { key: 'all', label: 'All Time' },
        { key: 'weekly', label: 'This Week' },
        { key: 'monthly', label: 'This Month' },
    ];

    const filteredEntries = entries.filter(e => e.full_name?.toLowerCase().includes(searchQuery.toLowerCase()));

    // Shared gamification context for both desktop and mobile layouts.
    const myEntry = filteredEntries.find((e) => e.student_id === user?.id) || null;
    const myRank = myEntry ? filteredEntries.indexOf(myEntry) + 1 : 0;
    const nextUpEntry = myRank > 1 ? filteredEntries[myRank - 2] : null;
    const progression = user?.progression;
    const standingLevel = progression?.current_level ?? myEntry?.current_level ?? 1;
    const periodXp = myEntry?.total_xp ?? progression?.total_xp ?? 0;
    const lifetimeXp = progression?.total_xp ?? myEntry?.total_xp ?? 0;
    const standingStreak = myEntry?.current_streak ?? progression?.current_streak ?? 0;
    const levelStartXp = xpForLevel(standingLevel);
    const levelSpanXp = Math.max(1, xpForLevel(standingLevel + 1) - levelStartXp);
    const xpIntoLevel = Math.max(0, lifetimeXp - levelStartXp);
    const levelPct = Math.max(0, Math.min(100, Math.round((xpIntoLevel / levelSpanXp) * 100)));
    const standingStats: StandingStats | null = user
        ? {
            name: myEntry?.full_name || user.full_name || 'You',
            avatar: myEntry?.avatar ?? user.avatar ?? null,
            level: standingLevel,
            xp: periodXp,
            xpLabel: period === 'weekly' ? 'weekly XP' : period === 'monthly' ? 'monthly XP' : 'total XP',
            streak: standingStreak,
            rank: myRank,
            total: filteredEntries.length,
            gapToNext: myEntry && nextUpEntry ? Math.max(0, nextUpEntry.total_xp - myEntry.total_xp + 1) : 0,
            nextName: nextUpEntry?.full_name || null,
            levelPct,
            xpIntoLevel,
            xpForNext: levelSpanXp,
        }
        : null;
    const shouldShowStanding = !!standingStats && (
        !!myEntry ||
        (!!progression && scope === 'institution' && period === 'all' && searchQuery.length === 0 && filteredEntries.length > 0)
    );
    const countdownLabel = leagueCountdownLabel(period);

    // ---------- Desktop workspace (chat page theme) ----------
    if (isDesktop) {
        const headerSurface = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.02)';
        const activeClass = enrollments.find((e) => (e.subject_id || e.id) === selectedClass);
        const scopeLabel = scope === 'class' && activeClass
            ? (activeClass.subjects?.name || activeClass.name || 'Class')
            : (scopes.find((s) => s.key === scope)?.label || 'Institution');
        const periodLabel = periods.find((p) => p.key === period)?.label || 'This Week';
        const isFiltered = scope !== 'institution' || period !== 'weekly' || searchQuery.length > 0;

        const resetFilters = () => {
            setScope('institution');
            setPeriod('weekly');
            setSearchQuery('');
            setSelectedClass(enrollments[0]?.subject_id || enrollments[0]?.id || null);
        };

        return (
            <View style={[styles.container, { backgroundColor: c.bg }]}>
                <View style={{ flex: 1, overflow: 'hidden', backgroundColor: c.bg }}>
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.desktopScroll}>
                        <View style={styles.desktopPage}>
                            {/* ─── PAGE HEADER ─── */}
                            <View style={styles.desktopHeaderRow}>
                                <View style={{ flex: 1, minWidth: 260 }}>
                                    <View style={styles.desktopTitleRow}>
                                        <Text style={[styles.desktopTitle, { color: c.onSurface }]}>Leaderboard</Text>
                                        <View style={[styles.desktopCountPill, { backgroundColor: headerSurface, borderColor: c.outlineVariant }]}>
                                            <Text style={[styles.desktopCountText, { color: c.onSurfaceVariant }]}>
                                                {filteredEntries.length} {filteredEntries.length === 1 ? 'Student' : 'Students'}
                                            </Text>
                                            {myRank > 0 && (
                                                <>
                                                    <View style={[styles.desktopCountDot, { backgroundColor: c.outlineVariant }]} />
                                                    <Text style={[styles.desktopCountText, { color: c.primary }]}>
                                                        Your rank #{myRank}
                                                    </Text>
                                                </>
                                            )}
                                        </View>
                                    </View>
                                    <Text style={[styles.desktopSubtitle, { color: c.onSurfaceVariant }]}>
                                        {`${scopeLabel} · ${periodLabel} — see how you stack up against your peers.`}
                                    </Text>
                                </View>

                                <View style={[styles.desktopSearchBox, neuInset(isDark, 12)]}>
                                    <MagnifyingGlass size={16} color={c.onSurfaceVariant} />
                                    <TextInput
                                        value={searchQuery}
                                        onChangeText={setSearchQuery}
                                        placeholder="Search students..."
                                        placeholderTextColor={c.onSurfaceVariant}
                                        autoCorrect={false}
                                        autoCapitalize="none"
                                        style={[styles.desktopSearchInput, WEB_INPUT_RESET, { color: c.onSurface }]}
                                    />
                                    {searchQuery.length > 0 && (
                                        <TouchableOpacity onPress={() => setSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                            <X size={14} color={c.onSurfaceVariant} weight="bold" />
                                        </TouchableOpacity>
                                    )}
                                </View>
                            </View>

                            {/* ─── FILTERS ─── */}
                            <View style={styles.desktopFilterRow}>
                                <SegmentedPills
                                    options={scopes}
                                    value={scope}
                                    onChange={(id) => setScope(id as Scope)}
                                    c={c}
                                    isDark={isDark}
                                />
                                <View style={[styles.desktopFilterDivider, { backgroundColor: c.outlineVariant }]} />
                                <SegmentedPills
                                    options={periods}
                                    value={period}
                                    onChange={(id) => setPeriod(id as Period)}
                                    c={c}
                                    isDark={isDark}
                                />
                                {isFiltered && (
                                    <TouchableOpacity
                                        onPress={resetFilters}
                                        activeOpacity={0.8}
                                        style={[styles.desktopResetBtn, { borderColor: c.outlineVariant }]}
                                    >
                                        <Text style={[styles.desktopResetText, { color: c.primary }]}>Reset</Text>
                                    </TouchableOpacity>
                                )}
                            </View>

                            {scope === 'class' && enrollments.length > 0 && (
                                <View style={styles.desktopClassRow}>
                                    <Text style={[styles.desktopClassLabel, { color: c.onSurfaceVariant }]}>CLASS</Text>
                                    {enrollments.map((e) => {
                                        const classId = e.subject_id || e.id;
                                        const active = classId === selectedClass;
                                        return (
                                            <TouchableOpacity
                                                key={classId}
                                                activeOpacity={0.8}
                                                onPress={() => {
                                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                                    setSelectedClass(classId);
                                                }}
                                                style={[
                                                    styles.desktopClassChip,
                                                    {
                                                        backgroundColor: active
                                                            ? (isDark ? 'rgba(45,212,191,0.14)' : 'rgba(30,140,129,0.08)')
                                                            : (isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF'),
                                                        borderColor: active ? c.primary : c.outlineVariant,
                                                    },
                                                ]}
                                            >
                                                <Text style={[styles.desktopClassChipText, { color: active ? c.primary : c.onSurfaceVariant }]}>
                                                    {e.subjects?.name || e.name || 'Class'}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            )}

                            {/* ─── LEAGUE LEADERBOARD ─── */}
                            <View style={styles.desktopLeagueLayout}>
                                <View style={styles.desktopLeagueMain}>
                                    <LeagueHeader
                                        level={standingLevel}
                                        countdownLabel={countdownLabel}
                                        subtitle={`${filteredEntries.length} ${filteredEntries.length === 1 ? 'student' : 'students'} · ${scopeLabel}`}
                                        isDark={isDark}
                                        c={c}
                                    />

                                    {loading ? (
                                        <View style={styles.desktopLoading}>
                                            <ActivityIndicator color={c.primary} />
                                            <Text style={[styles.desktopLoadingText, { color: c.onSurfaceVariant }]}>Loading leaderboard...</Text>
                                        </View>
                                    ) : filteredEntries.length === 0 ? (
                                        <View style={styles.desktopEmpty}>
                                            <View style={[styles.desktopEmptyIcon, { backgroundColor: isDark ? 'rgba(30,140,129,0.15)' : 'rgba(30,140,129,0.08)' }]}>
                                                <ChartBar size={40} color={c.primary} weight="duotone" />
                                            </View>
                                            <Text style={[styles.desktopEmptyTitle, { color: c.onSurface }]}>No students found</Text>
                                            <Text style={[styles.desktopEmptySub, { color: c.onSurfaceVariant }]}>
                                                Try adjusting your filters or search.
                                            </Text>
                                        </View>
                                    ) : (
                                        <LeagueList
                                            entries={filteredEntries}
                                            currentUserId={user?.id}
                                            isDark={isDark}
                                            c={c}
                                        />
                                    )}
                                </View>

                                <View style={styles.desktopLeagueSide}>
                                    {shouldShowStanding && standingStats && (
                                        <YourStandingPanel stats={standingStats} isDark={isDark} c={c} userId={user?.id} />
                                    )}
                                    <LeagueRulesCard isDark={isDark} c={c} />
                                </View>
                            </View>
                        </View>
                    </ScrollView>
                </View>
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: c.bg }]}>
            <ImageBackground
                source={require('../../../assets/header-bg.png')}
                style={[styles.headerBackground, { height: 135 + insets.top }]}
                imageStyle={{ borderBottomLeftRadius: 24, borderBottomRightRadius: 24, transform: [{ scale: 1.25 }] }}
                resizeMode="cover"
            >
                <View style={[styles.headerSafeArea, { paddingTop: insets.top + spacing['3xl'] }]}>
                    <Text style={[styles.headerTitle, { color: '#000000' }]}>Leaderboard</Text>
                    <Text style={{ color: '#000000', opacity: 0.5, marginTop: 4, fontSize: 13, fontFamily: 'Outfit-Regular' }}>
                        See how you stack up against your peers!
                    </Text>
                </View>
            </ImageBackground>

            {/* Click-outside overlay with blur and fade animation */}
            <Animated.View
                style={[StyleSheet.absoluteFill, { zIndex: 5, opacity: fadeAnim }]}
                pointerEvents={showFilters ? 'auto' : 'none'}
            >
                <Pressable
                    style={StyleSheet.absoluteFill}
                    onPress={toggleFilters}
                >
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.4)' }]} />
                </Pressable>
            </Animated.View>

            {/* ─── SEARCH & FILTER CONTAINER ─── */}
            <View style={[styles.filterSectionContainer, { zIndex: 10 }]}>
                {/* Search Bar Container */}
                <View
                    style={[
                        styles.searchContainer,
                        {
                            backgroundColor: isDark ? '#0D1B2A' : '#ffffff',
                            borderRadius: 99,
                            padding: 6,
                            shadowColor: '#000',
                            shadowOffset: { width: 0, height: 4 },
                            shadowOpacity: isDark ? 0.35 : 0.08,
                            shadowRadius: 12,
                            elevation: 4,
                            borderWidth: 1,
                            borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                        }
                    ]}
                >
                    <Pressable
                        style={[styles.searchRow, { height: 32 }]}
                    >
                        <View style={[
                            neuInset(isDark, 999),
                            { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm, marginLeft: spacing.xs }
                        ]}>
                            <MagnifyingGlass size={13} color={isDark ? '#4DB6AC' : '#1E8C81'} weight="bold" />
                        </View>

                        <TextInput
                            style={[
                                styles.searchInput,
                                { color: `${c.onSurface}99` },
                                Platform.OS === 'web' && { outlineStyle: 'none' } as any
                            ]}
                            onFocus={() => setIsSearchFocused(true)}
                            onBlur={() => setIsSearchFocused(false)}
                            placeholder={isSearchFocused ? " " : searchPlaceholder + "|"}
                            placeholderTextColor={isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.4)'}
                            value={searchQuery}
                            onChangeText={(text) => {
                                setSearchQuery(text);
                                if (text.length > 0 && showFilters) {
                                    setShowFilters(false);
                                }
                            }}
                            autoCorrect={false}
                            autoCapitalize="none"
                        />
                        {/* Unified Filter/Clear Button */}
                        <TouchableOpacity
                            onPress={() => {
                                if (searchQuery.length > 0) {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                    setSearchQuery('');
                                } else {
                                    toggleFilters();
                                }
                            }}
                            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                            style={{ marginLeft: spacing.xs }}
                        >
                            <View style={{
                                width: 32,
                                height: 32,
                                borderRadius: 16,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: (showFilters || searchQuery.length > 0)
                                    ? `${c.primary}25`
                                    : isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)'
                            }}>
                                {(showFilters || searchQuery.length > 0) ? (
                                    <X
                                        size={16}
                                        color={c.primary}
                                        weight="bold"
                                    />
                                ) : (
                                    <Faders
                                        size={16}
                                        color={c.onSurfaceVariant}
                                        weight="bold"
                                    />
                                )}
                            </View>
                        </TouchableOpacity>
                    </Pressable>
                </View>

                {/* Highly Professional Expandable Dropdown Filters Card */}
                {showFilters && (
                    <View
                        style={[
                            styles.filterDropdownCard,
                            {
                                backgroundColor: isDark ? '#0D1B2A' : '#ffffff',
                                borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                            }
                        ]}
                    >
                        <View style={styles.filterCardHeader}>
                            <Text style={[styles.filterCardTitle, { color: c.onSurface }]}>Filter Options</Text>
                            <TouchableOpacity
                                activeOpacity={0.8}
                                onPress={() => { setScope('institution'); setPeriod('weekly'); setSelectedClass(enrollments[0]?.subject_id || enrollments[0]?.id); }}
                                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                style={{ backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(30,140,129,0.06)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }}
                            >
                                <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.primary }}>Reset All</Text>
                            </TouchableOpacity>
                        </View>

                        {/* BY SCOPE */}
                        <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.onSurfaceVariant, marginBottom: spacing.sm, textTransform: 'uppercase', letterSpacing: 0.5 }}>BY SCOPE</Text>
                        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg }}>
                            {scopes.map(s => {
                                const active = scope === s.key;
                                return (
                                    <TouchableOpacity
                                        key={s.key}
                                        activeOpacity={0.8}
                                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setScope(s.key); }}
                                        style={[active ? { backgroundColor: c.primary + '15' } : neuInset(isDark, 12), { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 100 }]}
                                    >
                                        <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: active ? c.primary : c.onSurfaceVariant }}>{s.label}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {/* BY CLASS */}
                        {scope === 'class' && enrollments.length > 0 && (
                            <>
                                <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.onSurfaceVariant, marginBottom: spacing.sm, textTransform: 'uppercase', letterSpacing: 0.5 }}>BY CLASS</Text>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, marginBottom: spacing.lg }}>
                                    {enrollments.map(e => {
                                        const classId = e.subject_id || e.id;
                                        const active = classId === selectedClass;
                                        return (
                                            <TouchableOpacity
                                                key={classId}
                                                activeOpacity={0.8}
                                                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setSelectedClass(classId); }}
                                                style={[active ? { backgroundColor: c.primary + '15' } : neuInset(isDark, 12), { paddingHorizontal: spacing.lg, paddingVertical: 10, borderRadius: 100 }]}
                                            >
                                                <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: active ? c.primary : c.onSurfaceVariant }}>{e.subjects?.name || e.name || 'Class'}</Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </ScrollView>
                            </>
                        )}

                        {/* BY PERIOD */}
                        <Text style={{ fontSize: 11, fontFamily: 'Outfit-Bold', color: c.onSurfaceVariant, marginBottom: spacing.sm, textTransform: 'uppercase', letterSpacing: 0.5 }}>TIME PERIOD</Text>
                        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                            {periods.map(p => {
                                const active = period === p.key;
                                return (
                                    <TouchableOpacity
                                        key={p.key}
                                        activeOpacity={0.8}
                                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setPeriod(p.key); }}
                                        style={[active ? { backgroundColor: c.primary + '15' } : neuInset(isDark, 12), { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 100 }]}
                                    >
                                        <Text style={{ fontSize: 12, fontFamily: 'Outfit-Bold', color: active ? c.primary : c.onSurfaceVariant }}>{p.label}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>
                )}
            </View>

            <ScrollView contentContainerStyle={[styles.listContent, { paddingBottom: tabBarSpace.bottom }]} showsVerticalScrollIndicator={false}>

                {loading ? (
                    <View style={{ paddingVertical: 48, alignItems: 'center' }}>
                        <ActivityIndicator color={c.primary} />
                    </View>
                ) : filteredEntries.length === 0 ? (
                    <View style={[styles.emptyCard, neuSilkyRaised(isDark, 16)]}>
                        <ChartBar size={36} color={c.secondary} weight="thin" />
                        <Text style={[styles.emptyTitle, { color: c.onSurface }]}>No students found</Text>
                        <Text style={[styles.emptySub, { color: c.secondary }]}>
                            Try adjusting your filters or search.
                        </Text>
                    </View>
                ) : (
                    <>
                        <LeagueHeader
                            level={standingLevel}
                            countdownLabel={countdownLabel}
                            subtitle={`${filteredEntries.length} ${filteredEntries.length === 1 ? 'student' : 'students'} competing`}
                            isDark={isDark}
                            c={c}
                            compact
                        />

                        {shouldShowStanding && standingStats && (
                            <MobileStandingCard stats={standingStats} isDark={isDark} c={c} userId={user?.id} />
                        )}

                        <LeagueList
                            entries={filteredEntries}
                            currentUserId={user?.id}
                            isDark={isDark}
                            c={c}
                            compact
                        />
                    </>
                )}
            </ScrollView>


        </View>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
    headerBackground: {
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        overflow: 'hidden',
    },
    headerSafeArea: {
        paddingHorizontal: spacing.xl,
    },
    headerTitle: {
        fontSize: 28,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.8,
    },
    emptyCard: {
        alignItems: 'center',
        paddingVertical: spacing['3xl'],
        paddingHorizontal: spacing.lg,
        gap: spacing.xs,
        borderRadius: 16,
        marginTop: spacing.md,
    },
    emptyTitle: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        marginTop: 5,
    },
    emptySub: {
        fontSize: 12,
        textAlign: 'center',
        fontFamily: 'Outfit-Regular',
    },
    listContent: {
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.sm,
        paddingBottom: spacing['4xl'],
    },
    desktopScroll: {
        paddingBottom: spacing['4xl'],
    },
    desktopPage: {
        width: '100%',
        maxWidth: 1120,
        alignSelf: 'center',
        paddingHorizontal: spacing['2xl'],
        paddingTop: spacing.lg,
    },
    desktopHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: spacing.lg,
        marginBottom: spacing.lg,
    },
    desktopTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: spacing.md,
    },
    desktopTitle: {
        fontSize: 34,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.8,
    },
    desktopCountPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: spacing.md,
        paddingVertical: 7,
        borderRadius: 999,
        borderWidth: 1,
    },
    desktopCountText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    desktopCountDot: {
        width: 4,
        height: 4,
        borderRadius: 2,
    },
    desktopSubtitle: {
        fontSize: 13.5,
        lineHeight: 20,
        fontFamily: 'Outfit-Medium',
        marginTop: 6,
        maxWidth: 560,
    },
    desktopSearchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        height: 42,
        paddingHorizontal: spacing.md,
        maxWidth: 320,
        minWidth: 240,
        flexGrow: 1,
    },
    desktopSearchInput: {
        flex: 1,
        minWidth: 0,
        fontSize: 14,
        fontFamily: 'Outfit-Medium',
        paddingVertical: 0,
    },
    desktopFilterRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: spacing.sm,
        marginBottom: spacing.md,
    },
    desktopFilterDivider: {
        width: 1,
        height: 24,
        marginHorizontal: spacing.xs,
    },
    desktopResetBtn: {
        marginLeft: spacing.xs,
        paddingHorizontal: spacing.md,
        paddingVertical: 7,
        borderRadius: 999,
        borderWidth: 1,
    },
    desktopResetText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
    },
    desktopClassRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: spacing.sm,
        marginBottom: spacing.md,
    },
    desktopClassLabel: {
        fontSize: 10.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 1.2,
        marginRight: 2,
    },
    desktopClassChip: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
    },
    desktopClassChipText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
    },
    segmentTrack: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 4,
        borderRadius: 999,
        borderWidth: 1,
    },
    segmentIndicator: {
        position: 'absolute',
        top: 4,
        bottom: 4,
        left: 0,
        borderRadius: 999,
    },
    segmentBtn: {
        paddingHorizontal: 16,
        paddingVertical: 7,
        borderRadius: 999,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1,
    },
    segmentText: {
        fontSize: 12.5,
    },
    desktopLeagueLayout: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 28,
        marginTop: spacing.lg,
    },
    desktopLeagueMain: {
        flex: 1,
        minWidth: 0,
        maxWidth: 720,
    },
    desktopLeagueSide: {
        width: 320,
    },
    desktopLoading: {
        paddingVertical: spacing['4xl'],
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
    },
    desktopLoadingText: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
    },
    desktopEmpty: {
        paddingVertical: spacing['4xl'],
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
    },
    desktopEmptyIcon: {
        width: 80,
        height: 80,
        borderRadius: 40,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.md,
    },
    desktopEmptyTitle: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
    },
    desktopEmptySub: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        textAlign: 'center',
    },
    filterSectionContainer: {
        marginHorizontal: spacing.xl,
        marginTop: -spacing.xl, 
        marginBottom: spacing.md, 
        zIndex: 10,
    },
    searchContainer: {
        paddingHorizontal: 12,
        borderRadius: 99,
        minHeight: 44,
        paddingVertical: 0,
        justifyContent: 'center',
    },
    searchRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    searchInput: {
        flex: 1,
        fontSize: 14,
        fontFamily: 'Outfit-Medium',
        paddingVertical: 0,
    },
    filterDropdownCard: {
        position: 'absolute',
        top: 52,
        left: 0,
        right: 0,
        borderRadius: 20,
        padding: spacing.xl,
        borderWidth: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.15,
        shadowRadius: 16,
        elevation: 8,
    },
    filterCardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: spacing.md,
        paddingHorizontal: spacing.xs,
    },
    filterCardTitle: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
    },
});
