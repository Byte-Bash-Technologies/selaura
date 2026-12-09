import React, { useCallback, useRef, useState } from 'react';
import {
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
    Crown,
    Medal,
    Sparkle,
    Trophy,
} from 'phosphor-react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { ErrorView, LoadingView } from '../../components/ui/StateViews';
import { SelauraAvatar } from '../../components/ui/SelauraAvatar';
import { aptitudeService } from '../services/aptitude';
import type {
    AptitudeUnit,
    LeaderboardEntry,
    LeaderboardResponse,
} from '../types';
import { CHARM_TEAL } from '../constants';
import { AptitudeHeader } from '../components/AptitudeHeader';
import { AptitudeWebShell } from '../components/AptitudeWebShell';

const PODIUM_COLOR = ['#D97706', '#64748B', '#B45309'];
const PODIUM_BG = [
    'rgba(217, 119, 6, 0.14)',
    'rgba(100, 116, 139, 0.12)',
    'rgba(180, 83, 9, 0.12)',
];

const PodiumCard: React.FC<{
    entry: LeaderboardEntry;
    place: number;
    accent: string;
}> = ({ entry, place, accent }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const color = PODIUM_COLOR[place] ?? CHARM_TEAL.primary;
    const bg = PODIUM_BG[place] ?? `${CHARM_TEAL.primary}14`;
    const isFirst = place === 0;

    return (
        <View
            style={[
                styles.podiumCard,
                neuSilkyRaised(isDark, 20, isFirst ? 'rgba(217, 119, 6, 0.18)' : 'rgba(0,0,0,0.06)'),
                {
                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                    borderColor: entry.is_me
                        ? CHARM_TEAL.primary
                        : isFirst
                          ? 'rgba(217, 119, 6, 0.4)'
                          : `${color}35`,
                    borderWidth: entry.is_me ? 2 : 1,
                    paddingTop: isFirst ? spacing.lg : spacing.md,
                },
            ]}
        >
            {isFirst ? (
                <View style={styles.crownRow}>
                    <Crown
                        size={20}
                        color="#D97706"
                        weight="fill"
                    />
                </View>
            ) : null}

            <View
                style={[
                    styles.podiumAvatarRing,
                    {
                        borderColor: `${color}55`,
                        backgroundColor: bg,
                    },
                ]}
            >
                <SelauraAvatar
                    type="student"
                    index={entry.avatar_no || 1}
                    size={isFirst ? 56 : 46}
                />
            </View>

            <View
                style={[
                    styles.placeBadge,
                    {
                        backgroundColor: color,
                        shadowColor: color,
                        shadowOpacity: 0.35,
                        shadowRadius: 4,
                        elevation: 2,
                    },
                ]}
            >
                <Text style={styles.placeBadgeText}>{place + 1}</Text>
            </View>

            <Text
                style={[styles.podiumName, { color: c.onSurface }]}
                numberOfLines={1}
            >
                {entry.display_name}
            </Text>

            <Text style={[styles.podiumXp, { color }]}>
                {entry.total_xp} XP
            </Text>

            <Text
                style={[
                    styles.podiumNodes,
                    { color: c.onSurfaceVariant },
                ]}
            >
                {entry.nodes_completed}{' '}
                {entry.nodes_completed === 1 ? 'node' : 'nodes'}
            </Text>
        </View>
    );
};

const EntryRow: React.FC<{
    entry: LeaderboardEntry;
    accent: string;
}> = ({ entry, accent }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);

    return (
        <View
            style={[
                styles.entryRow,
                neuSilkyRaised(isDark, 16, entry.is_me ? 'rgba(45, 212, 191, 0.15)' : 'rgba(0,0,0,0.03)'),
                {
                    backgroundColor: entry.is_me
                        ? isDark
                            ? 'rgba(45, 212, 191, 0.14)'
                            : '#E6F7F5'
                        : isDark
                          ? c.surface
                          : '#FFFFFF',
                    borderColor: entry.is_me
                        ? isDark
                            ? 'rgba(45, 212, 191, 0.45)'
                            : 'rgba(13, 148, 136, 0.4)'
                        : isDark
                          ? 'rgba(255, 255, 255, 0.06)'
                          : 'rgba(13, 148, 136, 0.1)',
                },
            ]}
        >
            <View
                style={[
                    styles.entryRankBox,
                    {
                        backgroundColor: entry.is_me
                            ? isDark ? 'rgba(45, 212, 191, 0.2)' : 'rgba(13, 148, 136, 0.12)'
                            : isDark ? 'rgba(255, 255, 255, 0.05)' : '#F1F5F9',
                    },
                ]}
            >
                <Text
                    style={[
                        styles.entryRank,
                        {
                            color: entry.is_me
                                ? isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary
                                : c.onSurfaceVariant,
                        },
                    ]}
                >
                    #{entry.rank}
                </Text>
            </View>

            <SelauraAvatar
                type="student"
                index={entry.avatar_no || 1}
                size={38}
            />

            <View style={styles.entryCopy}>
                <View style={styles.entryNameRow}>
                    <Text
                        style={[styles.entryName, { color: c.onSurface }]}
                        numberOfLines={1}
                    >
                        {entry.display_name}
                    </Text>
                    {entry.is_me ? (
                        <View
                            style={[
                                styles.youChip,
                                {
                                    backgroundColor: isDark
                                        ? 'rgba(45, 212, 191, 0.2)'
                                        : 'rgba(13, 148, 136, 0.14)',
                                },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.youText,
                                    { color: isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary },
                                ]}
                            >
                                YOU
                            </Text>
                        </View>
                    ) : null}
                </View>
                <Text
                    style={[
                        styles.entryMeta,
                        { color: c.onSurfaceVariant },
                    ]}
                >
                    {entry.nodes_completed}{' '}
                    {entry.nodes_completed === 1 ? 'node' : 'nodes'} completed
                </Text>
            </View>

            <View style={styles.entryXpWrap}>
                <Text style={[styles.entryXp, { color: isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary }]}>
                    {entry.total_xp}
                </Text>
                <Text
                    style={[
                        styles.entryXpLabel,
                        { color: c.onSurfaceVariant },
                    ]}
                >
                    XP
                </Text>
            </View>
        </View>
    );
};

export const AptitudeLeaderboardScreen = ({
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

    const [unit, setUnit] = useState<AptitudeUnit | null>(null);
    const [board, setBoard] = useState<LeaderboardResponse | null>(null);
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
                const [detail, leaderboard] = await Promise.all([
                    aptitudeService.fetchUnit(unitId, force),
                    aptitudeService.fetchLeaderboard(unitId),
                ]);
                if (id !== requestId.current) return;
                setUnit(detail.unit);
                setBoard(leaderboard);
                hasData.current = true;
            } catch (err: any) {
                if (id !== requestId.current) return;
                setError(
                    err?.response?.data?.message ??
                        err?.message ??
                        'Could not load the leaderboard.',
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

    const goBack = () => {
        if (navigation.canGoBack?.()) navigation.goBack();
        else navigation.navigate('AptitudeUnit', { unitId, unitTitle });
    };

    if (loading && !board) {
        return (
            <AptitudeWebShell activeSection="units">
                <View style={{ flex: 1, backgroundColor: c.bg }}>
                    <StatusBar style={isDark ? 'light' : 'dark'} />
                    <AptitudeHeader
                        title="Leaderboard"
                        subtitle={unitTitle}
                        onBack={goBack}
                        wideMaxWidth={820}
                    />
                    <LoadingView message="Loading unit standings..." />
                </View>
            </AptitudeWebShell>
        );
    }

    if (error && !board) {
        return (
            <AptitudeWebShell activeSection="units">
                <View style={{ flex: 1, backgroundColor: c.bg }}>
                    <StatusBar style={isDark ? 'light' : 'dark'} />
                    <AptitudeHeader
                        title="Leaderboard"
                        subtitle={unitTitle}
                        onBack={goBack}
                        wideMaxWidth={820}
                    />
                    <ErrorView message={error} onRetry={() => load(true)} />
                </View>
            </AptitudeWebShell>
        );
    }

    const accent = unit?.accent_color || CHARM_TEAL.primary;
    const entries = board?.entries ?? [];
    const topThree = entries.slice(0, 3);
    const rest = entries.slice(3);

    return (
        <AptitudeWebShell activeSection="units">
            <View style={{ flex: 1, backgroundColor: c.bg }}>
                <StatusBar style={isDark ? 'light' : 'dark'} />
                <AptitudeHeader
                    title="Unit Leaderboard"
                    subtitle={unit?.title ?? unitTitle}
                    onBack={goBack}
                    wideMaxWidth={820}
                />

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
                        style={[styles.content, isWebWide && styles.contentWide]}
                    >
                        {error ? (
                            <View
                                style={[
                                    styles.inlineError,
                                    {
                                        backgroundColor: 'rgba(239,68,68,0.08)',
                                        borderColor: 'rgba(239,68,68,0.25)',
                                    },
                                ]}
                            >
                                <Text style={styles.inlineErrorText}>{error}</Text>
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    accessibilityLabel="Retry loading the leaderboard"
                                    onPress={() => load(true)}
                                >
                                    <Text style={styles.inlineErrorAction}>
                                        Retry
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        ) : null}

                        {/* ── Charming Leaderboard Hero ── */}
                        <View
                            style={[
                                styles.hero,
                                neuSilkyRaised(isDark, 22, isDark ? 'rgba(45, 212, 191, 0.12)' : 'rgba(13, 148, 136, 0.08)'),
                                {
                                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                                    borderColor: isDark ? 'rgba(45, 212, 191, 0.18)' : 'rgba(13, 148, 136, 0.14)',
                                },
                            ]}
                        >
                            <View
                                style={[
                                    styles.heroIcon,
                                    {
                                        backgroundColor: isDark
                                            ? 'rgba(245, 158, 11, 0.14)'
                                            : '#FEF3C7',
                                    },
                                ]}
                            >
                                <Trophy size={28} color="#D97706" weight="fill" />
                            </View>

                            <View style={{ flex: 1 }}>
                                <Text
                                    style={[
                                        styles.heroTitle,
                                        { color: c.onSurface },
                                    ]}
                                >
                                    {unit?.emoji || '🧠'} {unit?.title ?? unitTitle}
                                </Text>
                                <Text
                                    style={[
                                        styles.heroSub,
                                        { color: c.onSurfaceVariant },
                                    ]}
                                >
                                    Top aptitude learners in your institution
                                </Text>
                            </View>

                            {board?.me ? (
                                <View
                                    style={[
                                        styles.meRank,
                                        {
                                            backgroundColor: isDark
                                                ? 'rgba(45, 212, 191, 0.14)'
                                                : 'rgba(13, 148, 136, 0.1)',
                                            borderColor: isDark
                                                ? 'rgba(45, 212, 191, 0.3)'
                                                : 'rgba(13, 148, 136, 0.25)',
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.meRankLabel,
                                            { color: isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary },
                                        ]}
                                    >
                                        YOUR RANK
                                    </Text>
                                    <Text
                                        style={[
                                            styles.meRankValue,
                                            { color: isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary },
                                        ]}
                                    >
                                        #{board.me.rank}
                                    </Text>
                                </View>
                            ) : null}
                        </View>

                        {entries.length === 0 ? (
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
                                <Medal
                                    size={36}
                                    color={CHARM_TEAL.primary}
                                    weight="duotone"
                                />
                                <Text
                                    style={[
                                        styles.emptyTitle,
                                        { color: c.onSurface },
                                    ]}
                                >
                                    No one on the podium yet
                                </Text>
                                <Text
                                    style={[
                                        styles.emptyNote,
                                        { color: c.onSurfaceVariant },
                                    ]}
                                >
                                    Complete a node in this unit and your name will claim the top spot.
                                </Text>
                                <TouchableOpacity
                                    activeOpacity={0.85}
                                    onPress={() =>
                                        navigation.navigate('AptitudeUnit', {
                                            unitId,
                                            unitTitle,
                                        })
                                    }
                                    style={[
                                        styles.emptyCta,
                                        { backgroundColor: CHARM_TEAL.primary },
                                    ]}
                                >
                                    <Text style={styles.emptyCtaText}>
                                        Open Unit
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <>
                                {/* ── Podium Top 3 ── */}
                                {topThree.length > 0 ? (
                                    <View style={styles.podiumRow}>
                                        {topThree.length >= 3 ? (
                                            <>
                                                <PodiumCard
                                                    entry={topThree[1]}
                                                    place={1}
                                                    accent={accent}
                                                />
                                                <PodiumCard
                                                    entry={topThree[0]}
                                                    place={0}
                                                    accent={accent}
                                                />
                                                <PodiumCard
                                                    entry={topThree[2]}
                                                    place={2}
                                                    accent={accent}
                                                />
                                            </>
                                        ) : (
                                            topThree.map((entry, index) => (
                                                <PodiumCard
                                                    key={entry.user_id}
                                                    entry={entry}
                                                    place={index}
                                                    accent={accent}
                                                />
                                            ))
                                        )}
                                    </View>
                                ) : null}

                                {/* ── Leaderboard List (Rank 4+) ── */}
                                {rest.length > 0 ? (
                                    <View style={styles.list}>
                                        {rest.map((entry) => (
                                            <EntryRow
                                                key={entry.user_id}
                                                entry={entry}
                                                accent={accent}
                                            />
                                        ))}
                                    </View>
                                ) : null}

                                <View style={styles.footNote}>
                                    <Sparkle
                                        size={14}
                                        color={CHARM_TEAL.primary}
                                        weight="fill"
                                    />
                                    <Text
                                        style={[
                                            styles.footNoteText,
                                            { color: c.onSurfaceVariant },
                                        ]}
                                    >
                                        Ranked by XP earned in this unit. Only students from your institution appear here.
                                    </Text>
                                </View>
                            </>
                        )}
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
        gap: spacing.md,
    },
    contentWide: {
        width: '100%',
        maxWidth: 820,
        alignSelf: 'center',
        paddingTop: spacing.xl,
    },
    hero: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.lg,
        borderRadius: 22,
        borderWidth: 1,
    },
    heroIcon: {
        width: 52,
        height: 52,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
    },
    heroTitle: {
        fontSize: 17.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.3,
    },
    heroSub: {
        fontSize: 12,
        fontFamily: 'Outfit-Regular',
        marginTop: 2,
    },
    meRank: {
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 12,
        borderWidth: 1,
    },
    meRankLabel: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
    },
    meRankValue: {
        fontSize: 18,
        fontFamily: 'Outfit-ExtraBold',
        marginTop: 1,
    },
    podiumRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: spacing.sm,
        marginTop: spacing.xs,
    },
    podiumCard: {
        flex: 1,
        alignItems: 'center',
        paddingHorizontal: spacing.xs,
        paddingBottom: spacing.md,
        paddingTop: spacing.md,
        borderRadius: 20,
    },
    crownRow: {
        marginBottom: 4,
    },
    podiumAvatarRing: {
        width: 64,
        height: 64,
        borderRadius: 32,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        marginBottom: spacing.xs,
        overflow: 'hidden',
    },
    placeBadge: {
        position: 'absolute',
        top: spacing.sm,
        right: spacing.sm,
        minWidth: 22,
        height: 22,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 4,
    },
    placeBadgeText: {
        fontSize: 11,
        fontFamily: 'Outfit-ExtraBold',
        color: '#FFFFFF',
    },
    podiumName: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        textAlign: 'center',
        marginTop: 4,
        maxWidth: '100%',
    },
    podiumXp: {
        fontSize: 13,
        fontFamily: 'Outfit-ExtraBold',
        marginTop: 2,
    },
    podiumNodes: {
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
        textAlign: 'center',
        marginTop: 1,
    },
    list: {
        gap: spacing.sm,
    },
    entryRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm + 4,
        borderRadius: 16,
        borderWidth: 1,
    },
    entryRankBox: {
        width: 36,
        height: 28,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    entryRank: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
    },
    entryCopy: {
        flex: 1,
        minWidth: 0,
    },
    entryNameRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    entryName: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
        flexShrink: 1,
    },
    youChip: {
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 5,
    },
    youText: {
        fontSize: 10,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: 0.6,
    },
    entryMeta: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Medium',
        marginTop: 1,
    },
    entryXpWrap: {
        alignItems: 'flex-end',
    },
    entryXp: {
        fontSize: 15.5,
        fontFamily: 'Outfit-ExtraBold',
    },
    entryXpLabel: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.6,
    },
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
    },
    emptyNote: {
        fontSize: 13,
        fontFamily: 'Outfit-Regular',
        textAlign: 'center',
        lineHeight: 18,
    },
    emptyCta: {
        marginTop: spacing.sm,
        paddingHorizontal: spacing.xl,
        paddingVertical: 12,
        borderRadius: 12,
    },
    emptyCtaText: {
        fontSize: 13.5,
        fontFamily: 'Outfit-Bold',
        color: '#FFFFFF',
    },
    inlineError: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: 14,
        borderWidth: 1,
    },
    inlineErrorText: {
        flex: 1,
        fontSize: 12.5,
        lineHeight: 18,
        fontFamily: 'Outfit-Medium',
        color: '#DC2626',
    },
    inlineErrorAction: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        color: '#DC2626',
    },
    footNote: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: spacing.xs,
        marginTop: spacing.xs,
    },
    footNoteText: {
        flex: 1,
        fontSize: 11,
        fontFamily: 'Outfit-Medium',
        lineHeight: 16,
    },
});
