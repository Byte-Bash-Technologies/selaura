import React, { useCallback, useRef, useState } from 'react';
import {
    Platform,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
    ArrowRight,
    Brain,
    CheckCircle,
    Clock,
    Fire,
    LockSimple,
    Sparkle,
    Stack,
    Target,
    Trophy,
} from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { ErrorView, LoadingView } from '../../components/ui/StateViews';
import { aptitudeService } from '../services/aptitude';
import type { AptitudeOverviewResponse, AptitudeUnit } from '../types';
import {
    CHARM_TEAL,
    UNIT_DIFFICULTY_COLOR,
    UNIT_DIFFICULTY_LABEL,
} from '../constants';
import { AptitudeWebShell } from '../components/AptitudeWebShell';
import { AptitudeCalendarCard } from '../components/AptitudeCalendarCard';
import {
    APTITUDE_FEATURE_SECTIONS,
    getAptitudeSection,
    type AptitudeSectionConfig,
} from '../config/sections';
import { openAptitudeSection } from '../navigation/aptitudeRoutes';

const formatNumber = (value: number): string =>
    value.toLocaleString('en-US');

const UnitListRow: React.FC<{
    unit: AptitudeUnit;
    index: number;
    isWide: boolean;
    isLast: boolean;
    onPress: () => void;
}> = ({ unit, index, isWide, isLast, onPress }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const completed = unit.nodes_completed ?? 0;
    const total = unit.total_nodes ?? 0;
    const pct = Math.max(0, Math.min(100, unit.progress_pct ?? 0));
    const done = !!unit.is_completed;

    const cta = done ? 'Review' : completed > 0 ? 'Continue' : 'Start';
    const diffColor = UNIT_DIFFICULTY_COLOR[unit.difficulty] ?? CHARM_TEAL.primary;
    const accent = done
        ? '#10B981'
        : isDark
          ? CHARM_TEAL.primaryLighter
          : CHARM_TEAL.primary;

    const progress = (
        <View style={styles.listProgress}>
            <View style={styles.listProgressHead}>
                <Text
                    style={[
                        styles.listProgressLabel,
                        { color: c.onSurfaceVariant },
                    ]}
                >
                    PROGRESS
                </Text>
                <Text style={[styles.listProgressValue, { color: accent }]}>
                    {Math.round(pct)}%
                </Text>
            </View>
            <View
                style={[
                    styles.progressTrack,
                    {
                        backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.06)'
                            : 'rgba(13, 148, 136, 0.08)',
                    },
                ]}
            >
                <View
                    style={[
                        styles.progressFill,
                        { backgroundColor: accent, width: `${pct}%` },
                    ]}
                />
            </View>
        </View>
    );

    const actions = (
        <View style={styles.listActions}>
            <View
                style={[
                    styles.xpCapsule,
                    {
                        backgroundColor: isDark
                            ? 'rgba(245, 158, 11, 0.12)'
                            : '#FEF3C7',
                    },
                ]}
            >
                <Sparkle size={11} color="#D97706" weight="fill" />
                <Text style={styles.xpCapsuleText}>
                    <Text style={{ fontFamily: 'Outfit-Bold' }}>
                        +{formatNumber(unit.xp_earned ?? 0)}
                    </Text>{' '}
                    XP
                </Text>
            </View>

            <View
                style={[
                    styles.cta,
                    {
                        backgroundColor: done
                            ? isDark
                                ? 'rgba(16, 185, 129, 0.16)'
                                : '#ECFDF5'
                            : isDark
                              ? 'rgba(45, 212, 191, 0.16)'
                              : '#E6F7F5',
                        borderColor: done
                            ? isDark
                                ? 'rgba(16, 185, 129, 0.35)'
                                : '#A7F3D0'
                            : isDark
                              ? 'rgba(45, 212, 191, 0.35)'
                              : 'rgba(13, 148, 136, 0.3)',
                    },
                ]}
            >
                <Text style={[styles.ctaText, { color: accent }]}>{cta}</Text>
                <ArrowRight size={13} color={accent} weight="bold" />
            </View>
        </View>
    );

    return (
        <TouchableOpacity
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`Open ${unit.title}`}
            onPress={onPress}
            style={[
                styles.listRow,
                {
                    alignItems: isWide ? 'center' : 'flex-start',
                    borderBottomWidth: isLast ? 0 : 1,
                    borderBottomColor: isDark
                        ? 'rgba(255, 255, 255, 0.06)'
                        : 'rgba(13, 148, 136, 0.1)',
                },
            ]}
        >
            <View
                style={[
                    styles.listIndex,
                    {
                        marginTop: isWide ? 0 : 1,
                        backgroundColor: isDark
                            ? 'rgba(45, 212, 191, 0.1)'
                            : 'rgba(13, 148, 136, 0.07)',
                        borderColor: isDark
                            ? 'rgba(45, 212, 191, 0.22)'
                            : 'rgba(13, 148, 136, 0.16)',
                    },
                ]}
            >
                <Text
                    style={[
                        styles.listIndexText,
                        {
                            color: isDark
                                ? CHARM_TEAL.primaryLighter
                                : CHARM_TEAL.primary,
                        },
                    ]}
                >
                    {String(index + 1).padStart(2, '0')}
                </Text>
            </View>

            <View style={styles.listMain}>
                <View style={styles.listTitleRow}>
                    <Text
                        style={[styles.listTitle, { color: c.onSurface }]}
                        numberOfLines={1}
                    >
                        {unit.title}
                    </Text>
                    {done ? (
                        <View style={styles.completedBadge}>
                            <CheckCircle size={13} color="#10B981" weight="fill" />
                            <Text style={styles.completedBadgeText}>DONE</Text>
                        </View>
                    ) : null}
                </View>

                <Text
                    style={[
                        styles.listDescription,
                        { color: c.onSurfaceVariant },
                    ]}
                    numberOfLines={isWide ? 1 : 2}
                >
                    {unit.description}
                </Text>

                <View style={styles.metaRow}>
                    <View
                        style={[
                            styles.metaChip,
                            {
                                backgroundColor: `${diffColor}14`,
                                borderColor: `${diffColor}35`,
                            },
                        ]}
                    >
                        <Text
                            style={[styles.metaChipText, { color: diffColor }]}
                        >
                            {(
                                UNIT_DIFFICULTY_LABEL[unit.difficulty] ??
                                unit.difficulty
                            ).toUpperCase()}
                        </Text>
                    </View>

                    <View style={styles.metaStatPill}>
                        <Clock size={11} color={c.onSurfaceVariant} weight="bold" />
                        <Text
                            style={[styles.metaText, { color: c.onSurfaceVariant }]}
                        >
                            {unit.estimated_minutes}m
                        </Text>
                    </View>

                    <View style={styles.metaStatPill}>
                        <Stack size={11} color={c.onSurfaceVariant} weight="bold" />
                        <Text
                            style={[styles.metaText, { color: c.onSurfaceVariant }]}
                        >
                            {total} {total === 1 ? 'node' : 'nodes'}
                        </Text>
                    </View>
                </View>

                {!isWide ? (
                    <View style={styles.listMobileSide}>
                        {progress}
                        {actions}
                    </View>
                ) : null}
            </View>

            {isWide ? (
                <View style={styles.listSide}>
                    {progress}
                    {actions}
                </View>
            ) : null}
        </TouchableOpacity>
    );
};

const UnitList: React.FC<{
    units: AptitudeUnit[];
    isWide: boolean;
    onPressUnit: (unit: AptitudeUnit) => void;
}> = ({ units, isWide, onPressUnit }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);

    return (
        <View
            style={[
                styles.listPanel,
                neuSilkyRaised(
                    isDark,
                    20,
                    isDark ? 'rgba(0,0,0,0.2)' : 'rgba(13, 148, 136, 0.05)',
                ),
                {
                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                    borderColor: isDark
                        ? 'rgba(45, 212, 191, 0.16)'
                        : 'rgba(13, 148, 136, 0.12)',
                },
            ]}
        >
            {units.map((unit, index) => (
                <UnitListRow
                    key={unit.id}
                    unit={unit}
                    index={index}
                    isWide={isWide}
                    isLast={index === units.length - 1}
                    onPress={() => onPressUnit(unit)}
                />
            ))}
        </View>
    );
};

const AptitudeArenaXPCard: React.FC<{
    stats: any;
    isDark: boolean;
}> = ({ stats, isDark }) => (
    <LinearGradient
        colors={isDark ? CHARM_TEAL.gradientTealDark : CHARM_TEAL.gradientTeal}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
            styles.hero,
            neuSilkyRaised(isDark, 24, 'rgba(13, 148, 136, 0.25)'),
        ]}
    >
        <View style={styles.heroTop}>
            <View style={styles.heroIconBox}>
                <Brain size={32} color="#FFFFFF" weight="duotone" />
            </View>
            <View style={{ flex: 1 }}>
                <View style={styles.heroEyebrowRow}>
                    {/* <Sparkle size={12} color="#5EEAD4" weight="fill" /> */}
                    <Text style={styles.heroEyebrow}>
                        APTITUDE ARENA XP
                    </Text>
                </View>
                <Text style={styles.heroValue}>
                    {formatNumber(stats?.total_xp ?? 0)}
                </Text>
                <Text style={styles.heroNote}>
                    Dedicated unit mastery & problem solving score
                </Text>
            </View>
        </View>

        <View style={styles.heroStatsGrid}>
            <View style={styles.heroStatCard}>
                <Target size={16} color="#5EEAD4" weight="bold" />
                <Text style={styles.heroStatNum}>
                    {stats?.nodes_completed ?? 0}
                </Text>
                <Text style={styles.heroStatTag}>Nodes Done</Text>
            </View>

            <View style={styles.heroStatCard}>
                <Fire size={16} color="#FBBF24" weight="fill" />
                <Text style={styles.heroStatNum}>
                    {stats?.current_streak ?? 0}d
                </Text>
                <Text style={styles.heroStatTag}>Streak</Text>
            </View>

            <View style={styles.heroStatCard}>
                <Trophy size={16} color="#FCD34D" weight="fill" />
                <Text style={styles.heroStatNum}>
                    {stats?.longest_streak ?? 0}d
                </Text>
                <Text style={styles.heroStatTag}>Best Streak</Text>
            </View>
        </View>
    </LinearGradient>
);

export const AptitudeHomeScreen = ({ navigation }: { navigation: any }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const isWebWide = useIsWebWide();
    const insets = useSafeAreaInsets();

    const [data, setData] = useState<AptitudeOverviewResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const hasData = useRef(false);
    const requestId = useRef(0);
    const scrollRef = useRef<ScrollView>(null);
    const unitsSectionY = useRef(0);

    const load = useCallback(async (force = false) => {
        const id = ++requestId.current;
        if (!hasData.current) setLoading(true);
        setError(null);

        try {
            const overview = await aptitudeService.fetchOverview(force);
            if (id !== requestId.current) return;
            setData(overview);
            hasData.current = true;
        } catch (err: any) {
            if (id !== requestId.current) return;
            setError(
                err?.response?.data?.message ??
                    err?.message ??
                    'Could not load aptitude.',
            );
        } finally {
            if (id === requestId.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            load(hasData.current);
        }, [load]),
    );

    const onRefresh = () => {
        setRefreshing(true);
        load(true);
    };

    if (loading && !data) {
        return (
            <AptitudeWebShell activeSection="units">
                <View style={{ flex: 1, backgroundColor: c.bg }}>
                    <StatusBar style={isDark ? 'light' : 'dark'} />
                    <LoadingView message="Loading aptitude arena..." />
                </View>
            </AptitudeWebShell>
        );
    }

    if (error && !data) {
        return (
            <AptitudeWebShell activeSection="units">
                <View style={{ flex: 1, backgroundColor: c.bg }}>
                    <StatusBar style={isDark ? 'light' : 'dark'} />
                    <ErrorView message={error} onRetry={() => load(true)} />
                </View>
            </AptitudeWebShell>
        );
    }

    const stats = data?.stats;
    const units = data?.units ?? [];

    const handleFeaturePress = (section: AptitudeSectionConfig) => {
        if (section.key === 'units') {
            scrollRef.current?.scrollTo({
                y: Math.max(unitsSectionY.current - 12, 0),
                animated: true,
            });
            return;
        }
        openAptitudeSection(navigation, section);
    };

    return (
        <AptitudeWebShell activeSection="units">
            <View style={{ flex: 1, backgroundColor: c.bg }}>
                <StatusBar style={isDark ? 'light' : 'dark'} />

                <ScrollView
                    ref={scrollRef}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={[
                        styles.scrollContent,
                        !isWebWide && {
                            paddingTop: Math.max(insets.top + 8, 28),
                        },
                    ]}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={onRefresh}
                            tintColor={CHARM_TEAL.primary}
                        />
                    }
                >
                    {isWebWide ? (
                        /* ── Desktop 3-Area View: Center Units + Right Calendar & XP ── */
                        <View style={styles.desktopLayoutRow}>
                            {/* ── CENTER AREA: Aptitude Units ── */}
                            <View style={styles.centerColumn}>
                                <View
                                    style={styles.sectionHeader}
                                    onLayout={(event) => {
                                        unitsSectionY.current = event.nativeEvent.layout.y;
                                    }}
                                >
                                    <View>
                                        <Text style={[styles.sectionTitle, { color: c.onSurface }]}>
                                            Aptitude Units
                                        </Text>
                                        <Text style={[styles.sectionNote, { color: c.onSurfaceVariant }]}>
                                            Master every quantitative, logical, and verbal skill step-by-step
                                        </Text>
                                    </View>

                                    <View
                                        style={[
                                            styles.unitCountBadge,
                                            {
                                                backgroundColor: isDark
                                                    ? 'rgba(45, 212, 191, 0.12)'
                                                    : 'rgba(13, 148, 136, 0.08)',
                                                borderColor: isDark
                                                    ? 'rgba(45, 212, 191, 0.25)'
                                                    : 'rgba(13, 148, 136, 0.18)',
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.unitCountBadgeText,
                                                { color: isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary },
                                            ]}
                                        >
                                            {units.length} {units.length === 1 ? 'UNIT' : 'UNITS'}
                                        </Text>
                                    </View>
                                </View>

                                {units.length === 0 ? (
                                    <View
                                        style={[
                                            styles.emptyCard,
                                            neuSilkyRaised(isDark, 20),
                                            {
                                                borderColor: isDark ? 'rgba(45, 212, 191, 0.16)' : 'rgba(13, 148, 136, 0.14)',
                                                backgroundColor: isDark ? c.surface : '#FFFFFF',
                                            },
                                        ]}
                                    >
                                        <View style={[styles.emptyIconBox, { backgroundColor: isDark ? 'rgba(45,212,191,0.12)' : '#E0F2F1' }]}>
                                            <LockSimple
                                                size={28}
                                                color={CHARM_TEAL.primary}
                                                weight="duotone"
                                            />
                                        </View>
                                        <Text style={[styles.emptyTitle, { color: c.onSurface }]}>
                                            No units published yet
                                        </Text>
                                        <Text style={[styles.emptyNote, { color: c.onSurfaceVariant }]}>
                                            New aptitude units and curriculum will appear here as soon as published.
                                        </Text>
                                    </View>
                                ) : (
                                    <UnitList
                                        units={units}
                                        isWide
                                        onPressUnit={(unit) =>
                                            navigation.navigate('AptitudeUnit', {
                                                unitId: unit.id,
                                                unitTitle: unit.title,
                                            })
                                        }
                                    />
                                )}
                            </View>

                            {/* ── RIGHT AREA: Calendar & Aptitude Arena XP ── */}
                            <View style={[styles.rightColumn, Platform.OS === 'web' ? ({ position: 'sticky' as any, top: 20 } as any) : {}]}>
                                {/* XP Hero Card */}
                                <AptitudeArenaXPCard stats={stats} isDark={isDark} />

                                {/* Calendar Card */}
                                <AptitudeCalendarCard
                                    currentStreak={stats?.current_streak}
                                    lastActivityDate={stats?.last_activity_date}
                                />

                                {/* Daily Focus & Motivation Capsule */}
                                {/* <View
                                    style={[
                                        styles.motivationCard,
                                        neuSilkyRaised(isDark, 18, isDark ? 'rgba(245, 158, 11, 0.12)' : 'rgba(245, 158, 11, 0.08)'),
                                        {
                                            backgroundColor: isDark ? 'rgba(245, 158, 11, 0.08)' : '#FFFBEB',
                                            borderColor: isDark ? 'rgba(245, 158, 11, 0.25)' : 'rgba(245, 158, 11, 0.22)',
                                        },
                                    ]}
                                > */}
                                    {/* <View style={styles.motivationTop}>
                                        <Fire size={20} color="#D97706" weight="fill" />
                                        <Text style={styles.motivationTitle}>Keep the Momentum</Text>
                                    </View> */}
                                    {/* <Text style={[styles.motivationText, { color: c.onSurfaceVariant }]}>
                                        Solve 1 node daily to maintain your streak multiplier and accelerate placement readiness.
                                    </Text> */}
                                {/* </View> */}
                            </View>
                        </View>
                    ) : (
                        /* ── Mobile View: Stacks naturally ── */
                        <View style={styles.content}>
                            <AptitudeArenaXPCard stats={stats} isDark={isDark} />

                            {/* Feature Grid */}
                            <View style={styles.featureGrid}>
                                {[getAptitudeSection('units'), ...APTITUDE_FEATURE_SECTIONS].map((section) => {
                                    const Icon = section.icon;
                                    return (
                                        <TouchableOpacity
                                            key={section.key}
                                            accessibilityRole="button"
                                            accessibilityLabel={`Open ${section.label}`}
                                            onPress={() => handleFeaturePress(section)}
                                            style={[
                                                styles.featureCard,
                                                neuSilkyRaised(isDark, 18, isDark ? 'rgba(0,0,0,0.2)' : 'rgba(13, 148, 136, 0.05)'),
                                                {
                                                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                                                    borderColor: isDark ? 'rgba(45, 212, 191, 0.16)' : 'rgba(13, 148, 136, 0.12)',
                                                },
                                            ]}
                                            activeOpacity={0.88}
                                        >
                                            <View style={styles.featureCardTop}>
                                                <View
                                                    style={[
                                                        styles.featureIconBead,
                                                        {
                                                            backgroundColor: `${section.accent}14`,
                                                            borderColor: `${section.accent}30`,
                                                        },
                                                    ]}
                                                >
                                                    <Icon size={19} color={section.accent} weight="duotone" />
                                                </View>
                                                <View style={[styles.featureTag, { backgroundColor: `${section.accent}12` }]}>
                                                    <Text style={[styles.featureTagText, { color: section.accent }]}>
                                                        {section.tag}
                                                    </Text>
                                                </View>
                                            </View>
                                            <Text
                                                numberOfLines={2}
                                                style={[styles.featureLabel, { color: c.onSurface }]}
                                            >
                                                {section.key === 'units' ? 'Learning Units' : section.label}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>

                            <View
                                style={styles.sectionHeader}
                                onLayout={(event) => {
                                    unitsSectionY.current = event.nativeEvent.layout.y;
                                }}
                            >
                                <View>
                                    <Text style={[styles.sectionTitle, { color: c.onSurface }]}>
                                        Aptitude Units
                                    </Text>
                                    <Text style={[styles.sectionNote, { color: c.onSurfaceVariant }]}>
                                        Master each concept independently
                                    </Text>
                                </View>

                                <View
                                    style={[
                                        styles.unitCountBadge,
                                        {
                                            backgroundColor: isDark
                                                ? 'rgba(45, 212, 191, 0.12)'
                                                : 'rgba(13, 148, 136, 0.08)',
                                            borderColor: isDark
                                                ? 'rgba(45, 212, 191, 0.25)'
                                                : 'rgba(13, 148, 136, 0.18)',
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.unitCountBadgeText,
                                            { color: isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary },
                                        ]}
                                    >
                                        {units.length} {units.length === 1 ? 'UNIT' : 'UNITS'}
                                    </Text>
                                </View>
                            </View>

                            {units.length === 0 ? (
                                <View
                                    style={[
                                        styles.emptyCard,
                                        neuSilkyRaised(isDark, 20),
                                        {
                                            borderColor: isDark ? 'rgba(45, 212, 191, 0.16)' : 'rgba(13, 148, 136, 0.14)',
                                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                                        },
                                    ]}
                                >
                                    <View style={[styles.emptyIconBox, { backgroundColor: isDark ? 'rgba(45,212,191,0.12)' : '#E0F2F1' }]}>
                                        <LockSimple
                                            size={28}
                                            color={CHARM_TEAL.primary}
                                            weight="duotone"
                                        />
                                    </View>
                                    <Text style={[styles.emptyTitle, { color: c.onSurface }]}>
                                        No units published yet
                                    </Text>
                                    <Text style={[styles.emptyNote, { color: c.onSurfaceVariant }]}>
                                        New aptitude units and curriculum will appear here as soon as published.
                                    </Text>
                                </View>
                            ) : (
                                <UnitList
                                    units={units}
                                    isWide={false}
                                    onPressUnit={(unit) =>
                                        navigation.navigate('AptitudeUnit', {
                                            unitId: unit.id,
                                            unitTitle: unit.title,
                                        })
                                    }
                                />
                            )}
                        </View>
                    )}
                </ScrollView>
            </View>
        </AptitudeWebShell>
    );
};

const styles = StyleSheet.create({
    scrollContent: {
        paddingBottom: spacing['4xl'],
    },
    content: {
        padding: spacing.lg,
        gap: spacing.md,
    },

    // ── Desktop 3-Area Row ──
    desktopLayoutRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.xl,
        width: '100%',
        maxWidth: 1380,
        alignSelf: 'center',
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.xl,
    },
    centerColumn: {
        flex: 1,
        minWidth: 0,
        gap: spacing.md,
    },
    rightColumn: {
        width: 360,
        flexShrink: 0,
        gap: spacing.md,
    },

    // Right Column Components
    motivationCard: {
        padding: spacing.md,
        borderRadius: 18,
        borderWidth: 1,
        gap: 6,
    },
    motivationTop: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    motivationTitle: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Bold',
        color: '#B45309',
    },
    motivationText: {
        fontSize: 12,
        fontFamily: 'Outfit-Regular',
        lineHeight: 17,
    },

    // Hero
    hero: {
        padding: spacing.xl,
        borderRadius: 24,
        overflow: 'hidden',
    },
    heroTop: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
    },
    heroIconBox: {
        width: 58,
        height: 58,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.18)',
        borderWidth: 1.5,
        borderColor: 'rgba(255, 255, 255, 0.3)',
    },
    heroEyebrowRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 2,
    },
    heroEyebrow: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 1.2,
        color: '#A7F3D0',
    },
    heroValue: {
        fontSize: 34,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -1,
        lineHeight: 40,
        color: '#FFFFFF',
    },
    heroNote: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Regular',
        color: 'rgba(255, 255, 255, 0.85)',
        marginTop: 2,
    },
    heroStatsGrid: {
        flexDirection: 'row',
        gap: spacing.sm,
        marginTop: spacing.md,
        paddingTop: spacing.md,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255, 255, 255, 0.18)',
    },
    heroStatCard: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 9,
        borderRadius: 12,
        backgroundColor: 'rgba(0, 0, 0, 0.14)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.12)',
        gap: 2,
    },
    heroStatNum: {
        fontSize: 16,
        fontFamily: 'Outfit-ExtraBold',
        color: '#FFFFFF',
        marginTop: 2,
    },
    heroStatTag: {
        fontSize: 9.5,
        fontFamily: 'Outfit-Bold',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        color: 'rgba(255, 255, 255, 0.75)',
    },

    // Feature Grid (Mobile)
    featureGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
    },
    featureCard: {
        flexBasis: '23%',
        flexGrow: 1,
        minWidth: 120,
        minHeight: 96,
        borderRadius: 18,
        borderWidth: 1,
        padding: spacing.md,
        justifyContent: 'space-between',
    },
    featureCardTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    featureIconBead: {
        width: 36,
        height: 36,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    featureTag: {
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 6,
    },
    featureTagText: {
        fontSize: 9,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: 0.6,
    },
    featureLabel: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
        marginTop: spacing.sm,
        letterSpacing: -0.2,
    },

    // Section header
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: spacing.xs,
        marginBottom: spacing.xs,
    },
    sectionTitle: {
        fontSize: 20,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.4,
    },
    sectionNote: {
        fontSize: 12,
        fontFamily: 'Outfit-Medium',
        marginTop: 2,
    },
    unitCountBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
        borderWidth: 1,
    },
    unitCountBadgeText: {
        fontSize: 10,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: 0.8,
    },

    // Unit list
    listPanel: {
        borderRadius: 20,
        borderWidth: 1,
        overflow: 'hidden',
    },
    listRow: {
        flexDirection: 'row',
        gap: spacing.md,
        paddingHorizontal: spacing.lg,
        paddingVertical: 14,
    },
    listIndex: {
        width: 34,
        height: 34,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
    },
    listIndexText: {
        fontSize: 11,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: 0.5,
    },
    listMain: {
        flex: 1,
        minWidth: 0,
        gap: 2,
    },
    listTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    listTitle: {
        flexShrink: 1,
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.25,
    },
    completedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 6,
        backgroundColor: '#ECFDF5',
        borderWidth: 1,
        borderColor: '#A7F3D0',
    },
    completedBadgeText: {
        fontSize: 9.5,
        fontFamily: 'Outfit-ExtraBold',
        color: '#059669',
        letterSpacing: 0.5,
    },
    listDescription: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Regular',
        lineHeight: 18,
        marginTop: 1,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 6,
        flexWrap: 'wrap',
    },
    metaChip: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
        borderWidth: 1,
    },
    metaChipText: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.6,
    },
    metaStatPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    metaText: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
    },
    listSide: {
        width: 232,
        flexShrink: 0,
        gap: 10,
        paddingLeft: spacing.md,
    },
    listMobileSide: {
        marginTop: spacing.sm,
        gap: 8,
    },
    listProgress: {
        gap: 5,
    },
    listProgressHead: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    listProgressLabel: {
        fontSize: 8.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
        opacity: 0.75,
    },
    listProgressValue: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Bold',
    },
    progressTrack: {
        height: 6,
        borderRadius: 999,
        overflow: 'hidden',
    },
    progressFill: {
        height: 6,
        borderRadius: 999,
    },
    listActions: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
    },
    xpCapsule: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 8,
    },
    xpCapsuleText: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Medium',
        color: '#B45309',
    },
    cta: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 12,
        borderWidth: 1,
    },
    ctaText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.2,
    },

    // Empty state
    emptyCard: {
        alignItems: 'center',
        padding: spacing['3xl'],
        borderRadius: 22,
        borderWidth: 1,
        gap: spacing.sm,
    },
    emptyIconBox: {
        width: 58,
        height: 58,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 6,
    },
    emptyTitle: {
        fontSize: 17,
        fontFamily: 'Outfit-Bold',
    },
    emptyNote: {
        fontSize: 13,
        fontFamily: 'Outfit-Regular',
        textAlign: 'center',
        lineHeight: 19,
        maxWidth: 340,
    },
});
