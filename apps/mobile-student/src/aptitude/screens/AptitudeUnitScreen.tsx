import React, { useCallback, useRef, useState } from 'react';
import {
    BackHandler,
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
import Svg, { Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    CaretLeft,
    CaretRight,
    Check,
    CheckCircle,
    Clock,
    LockSimple,
    Sparkle,
    Stack,
    Trophy,
} from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { ErrorView, LoadingView } from '../../components/ui/StateViews';
import { aptitudeService } from '../services/aptitude';
import type {
    AptitudeNode,
    NodeState,
    UnitDetailResponse,
} from '../types';
import {
    CHARM_TEAL,
    NODE_STATE_COLOR,
    UNIT_DIFFICULTY_COLOR,
    UNIT_DIFFICULTY_LABEL,
} from '../constants';
import { AptitudeWebShell } from '../components/AptitudeWebShell';
import { UnitLeaderboardCard } from '../components/UnitLeaderboardCard';

const stateLabel: Record<NodeState, string> = {
    locked: 'Locked',
    available: 'Start',
    in_progress: 'Continue',
    completed: 'Review',
};

const NodeRow: React.FC<{
    node: AptitudeNode;
    accent: string;
    isLast: boolean;
    onPress: () => void;
}> = ({ node, accent, isLast, onPress }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const stateColor = NODE_STATE_COLOR[node.state] ?? CHARM_TEAL.primary;
    const locked = node.state === 'locked';
    const completed = node.state === 'completed';
    const inProgress = node.state === 'in_progress';

    return (
        <View style={styles.timelineRow}>
            {/* ── Charming Milestone Rail ── */}
            <View style={styles.rail}>
                <View
                    style={[
                        styles.railDot,
                        {
                            backgroundColor: completed
                                ? '#10B981'
                                : inProgress
                                  ? isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary
                                  : locked
                                    ? isDark
                                        ? 'rgba(255,255,255,0.06)'
                                        : '#ECF3F2'
                                    : CHARM_TEAL.primary,
                            borderColor: completed
                                ? '#10B981'
                                : inProgress
                                  ? isDark ? 'rgba(45, 212, 191, 0.4)' : 'rgba(13, 148, 136, 0.3)'
                                  : locked
                                    ? c.outlineVariant
                                    : `${stateColor}55`,
                            shadowColor: completed ? '#10B981' : inProgress ? CHARM_TEAL.primary : 'transparent',
                            shadowOpacity: completed || inProgress ? 0.3 : 0,
                            shadowRadius: 6,
                            elevation: completed || inProgress ? 3 : 0,
                        },
                    ]}
                >
                    {completed ? (
                        <Check size={16} color="#FFFFFF" weight="bold" />
                    ) : locked ? (
                        <LockSimple
                            size={14}
                            color={c.onSurfaceVariant}
                            weight="bold"
                        />
                    ) : (
                        <Text style={styles.railNumber}>{node.node_number}</Text>
                    )}
                </View>

                {!isLast ? (
                    <View
                        style={[
                            styles.railLine,
                            {
                                backgroundColor: completed
                                    ? 'rgba(16, 185, 129, 0.55)'
                                    : isDark
                                      ? 'rgba(255,255,255,0.06)'
                                      : 'rgba(13, 148, 136, 0.15)',
                            },
                        ]}
                    />
                ) : null}
            </View>

            {/* ── Minimal Node Card ── */}
            <TouchableOpacity
                activeOpacity={0.88}
                disabled={locked}
                accessibilityRole="button"
                accessibilityLabel={`${node.title}, ${stateLabel[node.state]}`}
                onPress={onPress}
                style={[
                    styles.nodeCard,
                    {
                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                        opacity: locked ? 0.65 : 1,
                        borderColor: completed
                            ? isDark
                                ? 'rgba(16, 185, 129, 0.28)'
                                : 'rgba(16, 185, 129, 0.22)'
                            : inProgress
                              ? isDark
                                  ? 'rgba(45, 212, 191, 0.3)'
                                  : 'rgba(13, 148, 136, 0.24)'
                              : isDark
                                ? 'rgba(255, 255, 255, 0.08)'
                                : 'rgba(13, 148, 136, 0.12)',
                    },
                ]}
            >
                <View style={styles.nodeTop}>
                    <View style={styles.nodeTitleRow}>
                        <Text
                            style={[
                                styles.nodeTitle,
                                { color: c.onSurface },
                            ]}
                            numberOfLines={2}
                        >
                            {node.title}
                        </Text>

                        {node.is_perfect ? (
                            <Sparkle
                                size={12}
                                color="#D97706"
                                weight="fill"
                                style={{ marginTop: 3 }}
                            />
                        ) : null}
                    </View>

                    <View style={styles.nodeRight}>
                        {completed && node.xp_earned > 0 ? (
                            <View style={styles.nodeXpRow}>
                                <Sparkle
                                    size={9}
                                    color="#D97706"
                                    weight="fill"
                                />
                                <Text
                                    style={[
                                        styles.nodeXpText,
                                        {
                                            color: isDark
                                                ? '#FCD34D'
                                                : '#B45309',
                                        },
                                    ]}
                                >
                                    +{node.xp_earned} XP
                                </Text>
                            </View>
                        ) : null}

                        <View style={styles.nodeAction}>
                            {locked ? (
                                <LockSimple
                                    size={14}
                                    color={c.onSurfaceVariant}
                                    weight="bold"
                                />
                            ) : completed ? (
                                <CheckCircle
                                    size={14}
                                    color={isDark ? '#34D399' : '#059669'}
                                    weight="fill"
                                />
                            ) : (
                                <CaretRight
                                    size={14}
                                    color={
                                        isDark
                                            ? CHARM_TEAL.primaryLighter
                                            : CHARM_TEAL.primary
                                    }
                                    weight="bold"
                                />
                            )}
                            <Text
                                style={[
                                    styles.nodeActionText,
                                    {
                                        color: locked
                                            ? c.onSurfaceVariant
                                            : completed
                                              ? isDark
                                                  ? '#34D399'
                                                  : '#059669'
                                              : isDark
                                                ? CHARM_TEAL.primaryLighter
                                                : CHARM_TEAL.primary,
                                    },
                                ]}
                            >
                                {stateLabel[node.state]}
                            </Text>
                        </View>
                    </View>
                </View>
            </TouchableOpacity>
        </View>
    );
};

const UnitTopActions: React.FC<{
    onBack: () => void;
    onLeaderboard?: () => void;
}> = ({ onBack, onLeaderboard }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);

    return (
        <View style={styles.topActions}>
            <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Go back"
                activeOpacity={0.8}
                onPress={onBack}
                style={[
                    styles.headerAction,
                    neuRaised(isDark, 20),
                    {
                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                        borderColor: isDark
                            ? 'rgba(45, 212, 191, 0.25)'
                            : 'rgba(13, 148, 136, 0.2)',
                    },
                ]}
            >
                <CaretLeft
                    size={18}
                    color={CHARM_TEAL.primaryLight}
                    weight="bold"
                />
            </TouchableOpacity>

            {onLeaderboard ? (
                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Open unit leaderboard"
                    activeOpacity={0.8}
                    onPress={onLeaderboard}
                    style={[
                        styles.headerAction,
                        neuRaised(isDark, 20),
                        {
                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                            borderColor: isDark
                                ? 'rgba(245, 158, 11, 0.3)'
                                : 'rgba(245, 158, 11, 0.25)',
                        },
                    ]}
                >
                    <Trophy size={18} color="#D97706" weight="fill" />
                </TouchableOpacity>
            ) : null}
        </View>
    );
};

const RING_SIZE = 88;
const RING_STROKE = 7;

const UnitProgressRing: React.FC<{
    pct: number;
    xp: number;
    complete: boolean;
}> = ({ pct, xp, complete }) => {
    const { isDark } = useTheme();
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    const radius = (RING_SIZE - RING_STROKE) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference * (1 - clamped / 100);
    const accent = complete ? '#10B981' : CHARM_TEAL.primary;

    return (
        <View style={styles.ringWrap}>
            <Svg width={RING_SIZE} height={RING_SIZE}>
                <Circle
                    cx={RING_SIZE / 2}
                    cy={RING_SIZE / 2}
                    r={radius}
                    stroke={
                        isDark
                            ? 'rgba(255, 255, 255, 0.08)'
                            : 'rgba(13, 148, 136, 0.1)'
                    }
                    strokeWidth={RING_STROKE}
                    fill="none"
                />
                <Circle
                    cx={RING_SIZE / 2}
                    cy={RING_SIZE / 2}
                    r={radius}
                    stroke={accent}
                    strokeWidth={RING_STROKE}
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={`${circumference} ${circumference}`}
                    strokeDashoffset={offset}
                    rotation={-90}
                    origin={`${RING_SIZE / 2}, ${RING_SIZE / 2}`}
                />
            </Svg>

            <View style={styles.ringCenter}>
                <Text style={[styles.ringPct, { color: accent }]}>
                    {clamped}%
                </Text>
                <View style={styles.ringXpRow}>
                    <Sparkle size={9} color="#D97706" weight="fill" />
                    <Text
                        style={[
                            styles.ringXp,
                            { color: isDark ? '#FCD34D' : '#B45309' },
                        ]}
                    >
                        {xp} XP
                    </Text>
                </View>
            </View>
        </View>
    );
};

export const AptitudeUnitScreen = ({
    navigation,
    route,
}: {
    navigation: any;
    route: any;
}) => {
    const { unitId, unitTitle } = route.params ?? {};
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const isWebWide = useIsWebWide();
    const insets = useSafeAreaInsets();

    const [data, setData] = useState<UnitDetailResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const hasData = useRef(false);
    const requestId = useRef(0);

    const load = useCallback(
        async (force = false) => {
            const id = ++requestId.current;
            if (!hasData.current) setLoading(true);
            setError(null);

            try {
                const detail = await aptitudeService.fetchUnit(unitId, force);
                if (id !== requestId.current) return;
                setData(detail);
                hasData.current = true;
            } catch (err: any) {
                if (id !== requestId.current) return;
                setError(
                    err?.response?.data?.message ??
                        err?.message ??
                        'Could not load this unit.',
                );
            } finally {
                if (id === requestId.current) {
                    setLoading(false);
                    setRefreshing(false);
                }
            }
        },
        [unitId],
    );

    useFocusEffect(
        useCallback(() => {
            load(hasData.current);
        }, [load]),
    );

    const goBack = useCallback(() => {
        navigation.navigate('Aptitude');
    }, [navigation]);

    useFocusEffect(
        useCallback(() => {
            if (Platform.OS !== 'android') return undefined;

            const sub = BackHandler.addEventListener(
                'hardwareBackPress',
                () => {
                    goBack();
                    return true;
                },
            );

            return () => sub.remove();
        }, [goBack]),
    );

    if (loading && !data) {
        return (
            <AptitudeWebShell activeSection="units">
                <View style={{ flex: 1, backgroundColor: c.bg }}>
                    <StatusBar style={isDark ? 'light' : 'dark'} />
                    <View
                        style={[
                            styles.topActionsWrap,
                            !isWebWide && {
                                paddingTop: Math.max(insets.top + 8, 28),
                            },
                        ]}
                    >
                        <UnitTopActions onBack={goBack} />
                    </View>
                    <LoadingView message="Loading unit learning path..." />
                </View>
            </AptitudeWebShell>
        );
    }

    if (error && !data) {
        return (
            <AptitudeWebShell activeSection="units">
                <View style={{ flex: 1, backgroundColor: c.bg }}>
                    <StatusBar style={isDark ? 'light' : 'dark'} />
                    <View
                        style={[
                            styles.topActionsWrap,
                            !isWebWide && {
                                paddingTop: Math.max(insets.top + 8, 28),
                            },
                        ]}
                    >
                        <UnitTopActions onBack={goBack} />
                    </View>
                    <ErrorView message={error} onRetry={() => load(true)} />
                </View>
            </AptitudeWebShell>
        );
    }

    const unit = data?.unit;
    const nodes = data?.nodes ?? [];
    const progress = data?.progress;
    const accent = unit?.accent_color || CHARM_TEAL.primary;
    const completed = progress?.nodes_completed ?? 0;
    const total = progress?.total_nodes ?? nodes.length;
    const pct = progress?.progress_pct ?? 0;
    const diffColor = UNIT_DIFFICULTY_COLOR[unit?.difficulty ?? ''] ?? CHARM_TEAL.primary;

    return (
        <AptitudeWebShell activeSection="units">
            <View style={{ flex: 1, backgroundColor: c.bg }}>
                <StatusBar style={isDark ? 'light' : 'dark'} />

                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.scrollContent}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={() => {
                                setRefreshing(true);
                                load(true);
                            }}
                            tintColor={CHARM_TEAL.primary}
                        />
                    }
                >
                    <View
                        style={[
                            styles.pageRow,
                            isWebWide && styles.pageRowWide,
                        ]}
                    >
                        <View
                            style={[
                                styles.content,
                                isWebWide && styles.contentWide,
                                !isWebWide && {
                                    paddingTop: Math.max(insets.top + 8, 28),
                                },
                            ]}
                        >
                        {/* ── Charming Unit Hero Card ── */}
                        <View
                            style={[
                                styles.hero,
                                neuSilkyRaised(isDark, 24, isDark ? 'rgba(45, 212, 191, 0.12)' : 'rgba(13, 148, 136, 0.08)'),
                                {
                                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                                    borderColor: isDark ? 'rgba(45, 212, 191, 0.18)' : 'rgba(13, 148, 136, 0.14)',
                                },
                            ]}
                        >
                            <View style={styles.heroTop}>
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    accessibilityLabel="Go back"
                                    activeOpacity={0.8}
                                    onPress={goBack}
                                    style={[
                                        styles.heroBack,
                                        {
                                            backgroundColor: isDark
                                                ? 'rgba(45, 212, 191, 0.1)'
                                                : '#F0FDFA',
                                            borderColor: isDark
                                                ? 'rgba(45, 212, 191, 0.22)'
                                                : 'rgba(13, 148, 136, 0.16)',
                                        },
                                    ]}
                                >
                                    <CaretLeft
                                        size={18}
                                        color={CHARM_TEAL.primary}
                                        weight="bold"
                                    />
                                </TouchableOpacity>

                                <View
                                    style={[
                                        styles.heroEmoji,
                                        {
                                            backgroundColor: isDark
                                                ? 'rgba(45, 212, 191, 0.14)'
                                                : 'rgba(13, 148, 136, 0.08)',
                                            borderColor: isDark
                                                ? 'rgba(45, 212, 191, 0.28)'
                                                : 'rgba(13, 148, 136, 0.22)',
                                        },
                                    ]}
                                >
                                    <Text style={{ fontSize: 32 }}>
                                        {unit?.emoji || '🧠'}
                                    </Text>
                                </View>

                                <View style={{ flex: 1, minWidth: 120 }}>
                                    <Text
                                        style={[
                                            styles.heroTitle,
                                            { color: c.onSurface },
                                        ]}
                                    >
                                        {unit?.title ?? unitTitle}
                                    </Text>

                                    <View style={styles.heroMeta}>
                                        <View
                                            style={[
                                                styles.metaChip,
                                                {
                                                    backgroundColor: `${diffColor}14`,
                                                    borderColor: `${diffColor}30`,
                                                },
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.metaChipText,
                                                    { color: diffColor },
                                                ]}
                                            >
                                                {(
                                                    UNIT_DIFFICULTY_LABEL[
                                                        unit?.difficulty ?? ''
                                                    ] ??
                                                    unit?.difficulty ??
                                                    ''
                                                ).toUpperCase()}
                                            </Text>
                                        </View>

                                        <View style={styles.metaStatPill}>
                                            <Clock size={11} color={c.onSurfaceVariant} weight="bold" />
                                            <Text
                                                style={[
                                                    styles.heroMetaText,
                                                    { color: c.onSurfaceVariant },
                                                ]}
                                            >
                                                {unit?.estimated_minutes ?? 20}m
                                            </Text>
                                        </View>

                                        <View style={styles.metaStatPill}>
                                            <Stack size={11} color={c.onSurfaceVariant} weight="bold" />
                                            <Text
                                                style={[
                                                    styles.heroMetaText,
                                                    { color: c.onSurfaceVariant },
                                                ]}
                                            >
                                                {total} nodes
                                            </Text>
                                        </View>
                                    </View>
                                </View>

                                <UnitProgressRing
                                    pct={pct}
                                    xp={progress?.total_xp ?? 0}
                                    complete={!!progress?.is_completed}
                                />
                            </View>

                            <View style={styles.heroFooter}>
                                {/* <Text
                                    style={[
                                        styles.heroFooterNote,
                                        { color: c.onSurfaceVariant },
                                    ]}
                                >
                                    {completed}/{total} nodes completed
                                </Text> */}

                                {!isWebWide ? (
                                    <TouchableOpacity
                                        accessibilityRole="button"
                                        accessibilityLabel="Open unit leaderboard"
                                        activeOpacity={0.8}
                                        onPress={() =>
                                            navigation.navigate(
                                                'AptitudeLeaderboard',
                                                {
                                                    unitId,
                                                    unitTitle:
                                                        unit?.title ??
                                                        unitTitle,
                                                },
                                            )
                                        }
                                        style={styles.heroLeaderboardLink}
                                    >
                                        <Trophy
                                            size={12}
                                            color="#D97706"
                                            weight="fill"
                                        />
                                        <Text
                                            style={[
                                                styles.heroLeaderboardText,
                                                {
                                                    color: isDark
                                                        ? CHARM_TEAL.primaryLighter
                                                        : CHARM_TEAL.primary,
                                                },
                                            ]}
                                        >
                                            Leaderboard
                                        </Text>
                                    </TouchableOpacity>
                                ) : null}
                            </View>
                        </View>

                        {/* ── Section Title ── */}
                        <View style={styles.sectionHeader}>
                            <View>
                                <Text
                                    style={[
                                        styles.sectionTitle,
                                        { color: c.onSurface },
                                    ]}
                                >
                                    Learning Path
                                </Text>
                                {/* <Text
                                    style={[
                                        styles.sectionNote,
                                        { color: c.onSurfaceVariant },
                                    ]}
                                >
                                    Complete nodes in sequence to unlock mastery
                                </Text> */}
                            </View>
                        </View>

                        {/* ── Learning Path Nodes ── */}
                        {nodes.length === 0 ? (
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
                                <LockSimple
                                    size={30}
                                    color={CHARM_TEAL.primary}
                                    weight="duotone"
                                />
                                <Text
                                    style={[
                                        styles.emptyTitle,
                                        { color: c.onSurface },
                                    ]}
                                >
                                    No nodes in this unit yet
                                </Text>
                                <Text
                                    style={[
                                        styles.emptyNote,
                                        { color: c.onSurfaceVariant },
                                    ]}
                                >
                                    Learning nodes will appear here as soon as they are published.
                                </Text>
                            </View>
                        ) : (
                            nodes.map((node, index) => (
                                <NodeRow
                                    key={node.id}
                                    node={node}
                                    accent={accent}
                                    isLast={index === nodes.length - 1}
                                    onPress={() =>
                                        navigation.navigate('AptitudeNode', {
                                            nodeId: node.id,
                                            unitId,
                                            nodeTitle: node.title,
                                            unitTitle: unit?.title ?? unitTitle,
                                            accentColor: accent,
                                        })
                                    }
                                />
                            ))
                        )}

                        {progress?.is_completed ? (
                            <View
                                style={[
                                    styles.completeBanner,
                                    neuSilkyRaised(isDark, 18, 'rgba(16, 185, 129, 0.15)'),
                                    {
                                        backgroundColor: isDark ? 'rgba(16, 185, 129, 0.12)' : '#ECFDF5',
                                        borderColor: isDark ? 'rgba(16, 185, 129, 0.35)' : '#A7F3D0',
                                    },
                                ]}
                            >
                                <CheckCircle
                                    size={24}
                                    color="#10B981"
                                    weight="fill"
                                />
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.completeTitle}>
                                        Unit Mastered!
                                    </Text>
                                    <Text style={styles.completeNote}>
                                        You've completed all nodes in this unit. Revisit for perfect reviews or check the unit leaderboard.
                                    </Text>
                                </View>
                            </View>
                        ) : null}
                        </View>

                        {isWebWide ? (
                            <View
                                style={[
                                    styles.rightColumn,
                                    Platform.OS === 'web'
                                        ? ({
                                              position: 'sticky' as any,
                                              top: 20,
                                          } as any)
                                        : {},
                                ]}
                            >
                                <UnitLeaderboardCard
                                    unitId={unitId}
                                    onOpenFull={() =>
                                        navigation.navigate(
                                            'AptitudeLeaderboard',
                                            {
                                                unitId,
                                                unitTitle:
                                                    unit?.title ?? unitTitle,
                                            },
                                        )
                                    }
                                />
                            </View>
                        ) : null}
                    </View>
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
        gap: spacing.sm,
    },
    pageRow: {
        width: '100%',
    },
    pageRowWide: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.xl,
        width: '100%',
        maxWidth: 1300,
        alignSelf: 'center',
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.xl,
    },
    contentWide: {
        flex: 1,
        minWidth: 0,
        maxWidth: 900,
        paddingTop: 0,
        paddingHorizontal: 0,
    },
    rightColumn: {
        width: 340,
        flexShrink: 0,
    },
    topActions: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    topActionsWrap: {
        width: '100%',
        maxWidth: 900,
        alignSelf: 'center',
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.lg,
    },
    headerAction: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1.5,
    },

    // Hero
    hero: {
        padding: spacing.xl,
        borderRadius: 24,
        borderWidth: 1,
        marginBottom: spacing.sm,
    },
    heroBack: {
        width: 34,
        height: 34,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        flexShrink: 0,
    },
    heroTop: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: spacing.md,
    },
    heroEmoji: {
        width: 62,
        height: 62,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1.5,
    },
    heroTitle: {
        fontSize: 22,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.4,
        lineHeight: 28,
    },
    heroDescription: {
        fontSize: 13,
        fontFamily: 'Outfit-Regular',
        lineHeight: 18,
        marginTop: 4,
    },
    heroMeta: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: spacing.sm,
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
    heroMetaText: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
    },

    // Progress ring
    ringWrap: {
        width: RING_SIZE,
        height: RING_SIZE,
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        marginLeft: 'auto',
    },
    ringCenter: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'center',
        justifyContent: 'center',
    },
    ringPct: {
        fontSize: 18,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.5,
        lineHeight: 21,
    },
    ringXpRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
        marginTop: 1,
    },
    ringXp: {
        fontSize: 9.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.2,
    },
    heroFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: spacing.md,
        paddingTop: spacing.xs,
    },
    heroFooterNote: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
    },
    heroLeaderboardLink: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingVertical: 2,
    },
    heroLeaderboardText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },

    // Section Header
    sectionHeader: {
        marginTop: spacing.md,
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

    // Timeline Row
    timelineRow: {
        flexDirection: 'row',
        gap: spacing.md,
    },
    rail: {
        width: 36,
        alignItems: 'center',
    },
    railDot: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1.5,
        zIndex: 2,
    },
    railNumber: {
        fontSize: 12.5,
        fontFamily: 'Outfit-ExtraBold',
        color: '#FFFFFF',
    },
    railLine: {
        flex: 1,
        width: 2.5,
        marginVertical: 3,
        borderRadius: 2,
    },

    // Node Card
    nodeCard: {
        flex: 1,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
        marginBottom: spacing.sm,
        borderRadius: 14,
        borderWidth: 1,
    },
    nodeTop: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
    },
    nodeTitleRow: {
        flex: 1,
        minWidth: 0,
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 6,
    },
    nodeTitle: {
        flexShrink: 1,
        fontSize: 15.5,
        fontFamily: 'Outfit-Bold',
        lineHeight: 20,
        letterSpacing: -0.1,
    },
    nodeRight: {
        alignItems: 'flex-end',
        gap: 3,
        flexShrink: 0,
    },
    nodeXpRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
    },
    nodeXpText: {
        fontSize: 10.5,
        fontFamily: 'Outfit-Bold',
    },
    nodeAction: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        flexShrink: 0,
    },
    nodeActionText: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },

    // Empty state
    emptyCard: {
        alignItems: 'center',
        padding: spacing['3xl'],
        borderRadius: 22,
        borderWidth: 1,
        gap: spacing.sm,
    },
    emptyTitle: {
        fontSize: 17,
        fontFamily: 'Outfit-Bold',
        textAlign: 'center',
    },
    emptyNote: {
        fontSize: 13,
        fontFamily: 'Outfit-Regular',
        textAlign: 'center',
        lineHeight: 18,
        maxWidth: 340,
    },

    // Complete Banner
    completeBanner: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.md,
        padding: spacing.lg,
        borderRadius: 18,
        borderWidth: 1,
        marginTop: spacing.sm,
    },
    completeTitle: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        color: '#059669',
    },
    completeNote: {
        fontSize: 12,
        fontFamily: 'Outfit-Regular',
        color: '#047857',
        marginTop: 2,
        lineHeight: 17,
    },
});
