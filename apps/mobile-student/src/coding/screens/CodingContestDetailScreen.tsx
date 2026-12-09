import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    ImageBackground,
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
import {
    ArrowLeft,
    CalendarBlank,
    CaretRight,
    CheckCircle,
    Clock,
    Code,
    Crown,
    Lock,
    Medal,
    Trophy,
    Users,
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised, neuInset } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import {
    codingContestsService,
    type CodingContestDetail,
    type CodingContestLeaderboard,
    type CodingContestLeaderboardEntry,
    type CodingContestStatus,
} from '../services/contests';

const STATUS_META: Record<
    CodingContestStatus,
    { label: string; color: string; tint: string }
> = {
    draft: { label: 'DRAFT', color: '#64748B', tint: 'rgba(100,116,139,0.14)' },
    upcoming: { label: 'UPCOMING', color: '#3B82F6', tint: 'rgba(59,130,246,0.14)' },
    live: { label: 'LIVE', color: '#16A34A', tint: 'rgba(34,197,94,0.16)' },
    completed: { label: 'ENDED', color: '#6366F1', tint: 'rgba(99,102,241,0.14)' },
};

const DIFFICULTY_COLORS: Record<string, string> = {
    beginner: '#10B981',
    easy: '#84CC16',
    intermediate: '#F59E0B',
    advanced: '#F97316',
    challenge: '#EF4444',
};

const formatDate = (iso: string) =>
    new Date(iso).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });

const formatClock = (seconds: number) => {
    const total = Math.max(0, Math.floor(seconds));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (value: number) => String(value).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
};

const durationLabel = (seconds: number) => {
    const total = Math.max(0, Number(seconds));
    const hours = Math.floor(total / 3600);
    const minutes = Math.round((total % 3600) / 60);
    if (!hours) return `${minutes}m`;
    return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
};

export const CodingContestDetailScreen = ({
    navigation,
    route,
}: {
    navigation: any;
    route: any;
}) => {
    const { contestId } = route.params ?? {};
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const requestId = useRef(0);

    const [detail, setDetail] = useState<CodingContestDetail | null>(null);
    const [leaderboard, setLeaderboard] = useState<CodingContestLeaderboard | null>(
        null,
    );
    const [tab, setTab] = useState<'problems' | 'leaderboard'>('problems');
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [joining, setJoining] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [now, setNow] = useState(Date.now());

    const load = useCallback(
        async (refresh = false) => {
            if (!contestId) return;
            const id = ++requestId.current;
            if (refresh) setRefreshing(true);
            setError(null);
            try {
                const [contestData, board] = await Promise.all([
                    codingContestsService.get(contestId),
                    codingContestsService.leaderboard(contestId).catch(() => null),
                ]);
                if (id !== requestId.current) return;
                setDetail(contestData);
                setLeaderboard(board);
            } catch (err: any) {
                if (id !== requestId.current) return;
                setError(
                    err?.response?.data?.message ||
                        err?.message ||
                        'Could not load this contest.',
                );
            } finally {
                if (id === requestId.current) {
                    setLoading(false);
                    setRefreshing(false);
                }
            }
        },
        [contestId],
    );

    useFocusEffect(
        useCallback(() => {
            void load(false);
        }, [load]),
    );

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);

    const participant = detail?.participant ?? null;
    const contest = detail?.contest;
    const deadlineMs = participant?.deadline_at
        ? new Date(participant.deadline_at).getTime()
        : contest?.ends_at
          ? new Date(contest.ends_at).getTime()
          : null;
    const remainingSeconds = deadlineMs
        ? Math.max(0, Math.floor((deadlineMs - now) / 1000))
        : 0;
    const timeOver = !!participant && remainingSeconds <= 0;
    const canSolve =
        !!participant && !!contest && contest.status === 'live' && !timeOver;

    const join = async () => {
        if (!contestId || joining) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setJoining(true);
        setError(null);
        try {
            const data = await codingContestsService.join(contestId);
            setDetail(data);
            Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Success,
            );
        } catch (err: any) {
            setError(
                err?.response?.data?.message ||
                    err?.message ||
                    'Could not join this contest.',
            );
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        } finally {
            setJoining(false);
        }
    };

    const openProblem = (problem: any) => {
        if (!contest || !participant) return;
        if (!canSolve) return;
        Haptics.selectionAsync();
        navigation.navigate('DSAProblem', {
            problemId: problem.id,
            courseSlug: null,
            contestId: contest.id,
            contestTitle: contest.title,
            contestPoints: problem.contest_points,
            contestDeadlineAt: participant.deadline_at,
            contestReturn: 'CodingContest',
        });
    };

    const renderLeaderboardRow = (entry: CodingContestLeaderboardEntry) => {
        const medalColor =
            entry.rank === 1
                ? '#F59E0B'
                : entry.rank === 2
                  ? '#94A3B8'
                  : entry.rank === 3
                    ? '#B45309'
                    : c.onSurfaceVariant;
        return (
            <View
                key={`${entry.user_id}-${entry.rank}`}
                style={[
                    stylesSheet.row,
                    {
                        borderColor: entry.is_me
                            ? c.primary
                            : c.outlineVariant,
                        backgroundColor: entry.is_me
                            ? isDark
                                ? 'rgba(45,212,191,0.10)'
                                : 'rgba(13,148,136,0.06)'
                            : 'transparent',
                    },
                ]}
            >
                <View style={stylesSheet.rankBox}>
                    {entry.rank <= 3 ? (
                        <Medal size={18} color={medalColor} weight="fill" />
                    ) : (
                        <Text
                            style={[
                                stylesSheet.rankText,
                                { color: c.onSurfaceVariant },
                            ]}
                        >
                            {entry.rank}
                        </Text>
                    )}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                        style={[stylesSheet.rowName, { color: c.onSurface }]}
                        numberOfLines={1}
                    >
                        {entry.display_name}
                        {entry.is_me ? ' (you)' : ''}
                    </Text>
                    <Text
                        style={[
                            stylesSheet.rowMeta,
                            { color: c.onSurfaceVariant },
                        ]}
                    >
                        {entry.solved_count} solved
                        {entry.last_accepted_at
                            ? ` · last at ${new Date(
                                  entry.last_accepted_at,
                              ).toLocaleTimeString(undefined, {
                                  hour: '2-digit',
                                  minute: '2-digit',
                              })}`
                            : ''}
                    </Text>
                </View>
                <Text style={[stylesSheet.rowScore, { color: c.primary }]}>
                    {entry.total_score}
                </Text>
            </View>
        );
    };

    const header = (
        <ImageBackground
            source={require('../../../assets/header-bg.png')}
            style={{
                height: 135 + insets.top,
                paddingTop: insets.top + 32,
                paddingHorizontal: spacing.xl,
                borderBottomLeftRadius: 24,
                borderBottomRightRadius: 24,
                overflow: 'hidden',
                backgroundColor: isDark ? c.surface : c.primary,
            }}
            imageStyle={{
                borderBottomLeftRadius: 24,
                borderBottomRightRadius: 24,
                transform: [{ scale: 1.25 }],
                opacity: isDark ? 0.15 : 1,
            }}
            resizeMode="cover"
        >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                <TouchableOpacity
                    onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        navigation.goBack();
                    }}
                    style={[
                        neuSilkyRaised(isDark, 22),
                        {
                            width: 44,
                            height: 44,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: isDark ? c.surface : '#fff',
                        },
                    ]}
                >
                    <ArrowLeft size={20} color={c.onSurface} weight="bold" />
                </TouchableOpacity>
                <View style={{ flex: 1, height: 48, justifyContent: 'center' }}>
                    <Text
                        style={{
                            fontSize: 22,
                            fontFamily: 'Outfit-Bold',
                            color: isDark ? c.onSurface : '#FFFFFF',
                            letterSpacing: -0.5,
                        }}
                        numberOfLines={1}
                    >
                        {contest?.title ?? route.params?.contestTitle ?? 'Contest'}
                    </Text>
                    <Text
                        style={{
                            fontSize: 13,
                            fontFamily: 'Outfit-Regular',
                            color: isDark ? c.secondary : 'rgba(255,255,255,0.9)',
                            marginTop: 2,
                        }}
                        numberOfLines={1}
                    >
                        Coding contest
                        {contest ? ` · ${contest.problem_count} problems` : ''}
                    </Text>
                </View>
                <Trophy size={26} color={isDark ? c.onSurface : '#FFFFFF'} weight="fill" />
            </View>
        </ImageBackground>
    );

    return (
        <View style={[stylesSheet.container, { backgroundColor: c.bg }]}>
            <StatusBar style={isDark ? 'light' : 'dark'} backgroundColor="transparent" translucent />
            {header}

            <ScrollView
                contentContainerStyle={{
                    padding: spacing.xl,
                    paddingBottom: spacing.xl + insets.bottom + 24,
                    width: '100%',
                    maxWidth: 960,
                    alignSelf: 'center',
                    gap: spacing.lg,
                }}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => load(true)}
                        tintColor={c.primary}
                    />
                }
                showsVerticalScrollIndicator={false}
            >
                {loading && !detail ? (
                    <View style={{ alignItems: 'center', paddingVertical: 60, gap: 14 }}>
                        <ActivityIndicator size="large" color={c.primary} />
                        <Text style={{ fontFamily: 'Outfit-Regular', color: c.secondary }}>
                            Loading contest…
                        </Text>
                    </View>
                ) : !detail || !contest ? (
                    <View style={{ alignItems: 'center', paddingVertical: 50, gap: 14 }}>
                        <Trophy size={30} color={c.error} />
                        <Text
                            style={{
                                fontFamily: 'Outfit-Regular',
                                color: c.onSurfaceVariant,
                                textAlign: 'center',
                            }}
                        >
                            {error ?? 'Contest not found.'}
                        </Text>
                        <TouchableOpacity
                            onPress={() => load(true)}
                            style={[
                                neuSilkyRaised(isDark, 12),
                                {
                                    paddingHorizontal: spacing.xl,
                                    paddingVertical: 10,
                                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                                },
                            ]}
                        >
                            <Text style={{ fontFamily: 'Outfit-Bold', color: c.primary }}>
                                Try again
                            </Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <>
                        {error ? (
                            <Text style={{ fontFamily: 'Outfit-Regular', color: c.error }}>
                                {error}
                            </Text>
                        ) : null}

                        {/* Overview card */}
                        <View
                            style={[
                                stylesSheet.card,
                                neuSilkyRaised(isDark, 18),
                                {
                                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                                    borderColor: isDark
                                        ? 'rgba(45,212,191,0.18)'
                                        : 'rgba(13,148,136,0.14)',
                                },
                            ]}
                        >
                            <View style={stylesSheet.cardHeader}>
                                <View style={[stylesSheet.statusPill, { backgroundColor: STATUS_META[contest.status].tint }]}>
                                    <Text style={[stylesSheet.statusText, { color: STATUS_META[contest.status].color }]}>
                                        {STATUS_META[contest.status].label}
                                    </Text>
                                </View>
                                {participant ? (
                                    <View style={[stylesSheet.scorePill, { backgroundColor: c.surfaceContainer }]}>
                                        <Text style={{ fontFamily: 'Outfit-Bold', color: c.primary, fontSize: 12 }}>
                                            {participant.total_score}/{contest.max_score} pts
                                        </Text>
                                    </View>
                                ) : null}
                            </View>

                            {contest.description ? (
                                <Text
                                    style={{
                                        fontFamily: 'Outfit-Regular',
                                        color: c.onSurfaceVariant,
                                        fontSize: 14,
                                        lineHeight: 21,
                                    }}
                                >
                                    {contest.description}
                                </Text>
                            ) : null}

                            <View style={stylesSheet.infoRow}>
                                <CalendarBlank size={14} color={c.onSurfaceVariant} />
                                <Text style={[stylesSheet.infoText, { color: c.onSurfaceVariant }]}>
                                    {formatDate(contest.starts_at)} → {formatDate(contest.ends_at)}
                                </Text>
                            </View>
                            <View style={stylesSheet.infoRow}>
                                <Clock size={14} color={c.onSurfaceVariant} />
                                <Text style={[stylesSheet.infoText, { color: c.onSurfaceVariant }]}>
                                    {durationLabel(contest.duration_seconds)} per student · window closes {formatDate(contest.ends_at)}
                                </Text>
                            </View>
                            <View style={stylesSheet.infoRow}>
                                <Code size={14} color={c.onSurfaceVariant} />
                                <Text style={[stylesSheet.infoText, { color: c.onSurfaceVariant }]}>
                                    {contest.problem_count} problems · {contest.max_score} points
                                </Text>
                            </View>

                            {/* Countdown */}
                            {participant && contest.status !== 'completed' ? (
                                <View
                                    style={[
                                        stylesSheet.countdown,
                                        {
                                            backgroundColor: timeOver
                                                ? 'rgba(239,68,68,0.10)'
                                                : 'rgba(34,197,94,0.10)',
                                        },
                                    ]}
                                >
                                    <Clock
                                        size={18}
                                        color={timeOver ? c.error : c.success}
                                        weight="bold"
                                    />
                                    <View style={{ flex: 1 }}>
                                        <Text
                                            style={{
                                                fontFamily: 'Outfit-Bold',
                                                fontSize: 12,
                                                letterSpacing: 0.6,
                                                color: timeOver ? c.error : c.success,
                                            }}
                                        >
                                            {timeOver ? 'TIME IS UP' : 'YOUR TIME LEFT'}
                                        </Text>
                                        <Text
                                            style={{
                                                fontFamily: 'Outfit-ExtraBold',
                                                fontSize: 22,
                                                color: c.onSurface,
                                            }}
                                        >
                                            {formatClock(remainingSeconds)}
                                        </Text>
                                    </View>
                                    <Text
                                        style={{
                                            fontFamily: 'Outfit-Regular',
                                            fontSize: 11,
                                            color: c.onSurfaceVariant,
                                            maxWidth: 120,
                                            textAlign: 'right',
                                        }}
                                    >
                                        Deadline {formatDate(participant.deadline_at)}
                                    </Text>
                                </View>
                            ) : null}

                            {/* Join / status action */}
                            {!participant && contest.status === 'live' ? (
                                <TouchableOpacity
                                    onPress={join}
                                    disabled={joining}
                                    style={[
                                        stylesSheet.primaryBtn,
                                        { backgroundColor: c.primary },
                                    ]}
                                >
                                    {joining ? (
                                        <ActivityIndicator size="small" color="#FFFFFF" />
                                    ) : (
                                        <CheckCircle size={17} color="#FFFFFF" weight="fill" />
                                    )}
                                    <Text style={stylesSheet.primaryBtnText}>
                                        {joining ? 'Joining…' : 'Join contest'}
                                    </Text>
                                </TouchableOpacity>
                            ) : !participant && contest.status === 'upcoming' ? (
                                <View style={[stylesSheet.notice, { borderColor: '#3B82F6' }]}>
                                    <Clock size={16} color="#3B82F6" />
                                    <Text style={{ fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, flex: 1 }}>
                                        This contest opens {formatDate(contest.starts_at)}. Come back then to join.
                                    </Text>
                                </View>
                            ) : !participant && contest.status === 'completed' ? (
                                <View style={[stylesSheet.notice, { borderColor: c.outlineVariant }]}>
                                    <Lock size={16} color={c.onSurfaceVariant} />
                                    <Text style={{ fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, flex: 1 }}>
                                        This contest has ended. Check the leaderboard to see the results.
                                    </Text>
                                </View>
                            ) : null}
                        </View>

                        {/* Tabs */}
                        <View style={[neuInset(isDark, 100), { flexDirection: 'row', padding: 4, borderRadius: 100 }]}>
                            {(['problems', 'leaderboard'] as const).map((key) => {
                                const active = tab === key;
                                return (
                                    <TouchableOpacity
                                        key={key}
                                        activeOpacity={0.8}
                                        onPress={() => {
                                            Haptics.selectionAsync();
                                            setTab(key);
                                        }}
                                        style={[
                                            active ? neuSilkyRaised(isDark, 100) : {},
                                            {
                                                flex: 1,
                                                paddingVertical: 10,
                                                alignItems: 'center',
                                                borderRadius: 100,
                                                backgroundColor: active
                                                    ? isDark
                                                        ? c.surface
                                                        : '#fff'
                                                    : 'transparent',
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={{
                                                fontSize: 13,
                                                fontFamily: active ? 'Outfit-Bold' : 'Outfit-Medium',
                                                color: active ? c.primary : c.secondary,
                                                textTransform: 'capitalize',
                                            }}
                                        >
                                            {key}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        {tab === 'problems' ? (
                            <View style={{ gap: spacing.sm }}>
                                {(detail.problems ?? []).map((problem, index) => {
                                    const locked = !canSolve;
                                    const color =
                                        DIFFICULTY_COLORS[problem.difficulty] ?? '#64748B';
                                    return (
                                        <TouchableOpacity
                                            key={problem.id}
                                            activeOpacity={locked ? 1 : 0.8}
                                            onPress={() => openProblem(problem)}
                                            disabled={locked}
                                            style={[
                                                stylesSheet.problemRow,
                                                {
                                                    backgroundColor: isDark
                                                        ? c.surface
                                                        : '#FFFFFF',
                                                    borderColor: problem.solved
                                                        ? c.success
                                                        : c.outlineVariant,
                                                    opacity: locked ? 0.72 : 1,
                                                },
                                            ]}
                                        >
                                            <View
                                                style={[
                                                    stylesSheet.problemIndex,
                                                    {
                                                        backgroundColor: problem.solved
                                                            ? c.success
                                                            : isDark
                                                              ? c.surfaceContainer
                                                              : '#F1F5F9',
                                                    },
                                                ]}
                                            >
                                                {problem.solved ? (
                                                    <CheckCircle size={16} color="#FFFFFF" weight="fill" />
                                                ) : (
                                                    <Text
                                                        style={{
                                                            fontFamily: 'Outfit-Bold',
                                                            fontSize: 12,
                                                            color: c.onSurfaceVariant,
                                                        }}
                                                    >
                                                        {index + 1}
                                                    </Text>
                                                )}
                                            </View>
                                            <View style={{ flex: 1, minWidth: 0 }}>
                                                <Text
                                                    style={[stylesSheet.problemTitle, { color: c.onSurface }]}
                                                    numberOfLines={1}
                                                >
                                                    {problem.title}
                                                </Text>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 3 }}>
                                                    <Text
                                                        style={{
                                                            fontFamily: 'Outfit-Bold',
                                                            fontSize: 10,
                                                            letterSpacing: 0.4,
                                                            color,
                                                        }}
                                                    >
                                                        {String(problem.difficulty ?? '').toUpperCase()}
                                                    </Text>
                                                    <Text
                                                        style={{
                                                            fontFamily: 'Outfit-Regular',
                                                            fontSize: 11,
                                                            color: c.onSurfaceVariant,
                                                        }}
                                                    >
                                                        {problem.contest_points} pts
                                                    </Text>
                                                    {problem.solved ? (
                                                        <Text
                                                            style={{
                                                                fontFamily: 'Outfit-Bold',
                                                                fontSize: 11,
                                                                color: c.success,
                                                            }}
                                                        >
                                                            +{problem.points_awarded}
                                                        </Text>
                                                    ) : null}
                                                </View>
                                            </View>
                                            {locked ? (
                                                <Lock size={16} color={c.onSurfaceVariant} />
                                            ) : (
                                                <CaretRight size={16} color={c.primary} weight="bold" />
                                            )}
                                        </TouchableOpacity>
                                    );
                                })}

                                {!participant && contest.status === 'live' ? (
                                    <Text
                                        style={{
                                            fontFamily: 'Outfit-Regular',
                                            color: c.onSurfaceVariant,
                                            textAlign: 'center',
                                            marginTop: spacing.sm,
                                        }}
                                    >
                                        Join the contest to open the problems.
                                    </Text>
                                ) : participant && timeOver && contest.status === 'live' ? (
                                    <Text
                                        style={{
                                            fontFamily: 'Outfit-Regular',
                                            color: c.error,
                                            textAlign: 'center',
                                            marginTop: spacing.sm,
                                        }}
                                    >
                                        Your time for this contest has ended. Head to the leaderboard to see your rank.
                                    </Text>
                                ) : null}
                            </View>
                        ) : (
                            <View style={{ gap: spacing.sm }}>
                                {leaderboard?.me ? (
                                    <View
                                        style={[
                                            stylesSheet.meCard,
                                            neuSilkyRaised(isDark, 16),
                                            {
                                                backgroundColor: isDark ? c.surface : '#FFFFFF',
                                                borderColor: c.primary,
                                            },
                                        ]}
                                    >
                                        <Crown size={20} color={c.primary} weight="fill" />
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ fontFamily: 'Outfit-Bold', color: c.onSurface }}>
                                                You · Rank #{leaderboard.me.rank}
                                            </Text>
                                            <Text style={{ fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, fontSize: 12 }}>
                                                {leaderboard.me.total_score} points · {leaderboard.me.solved_count} solved
                                            </Text>
                                        </View>
                                    </View>
                                ) : null}

                                {leaderboard && leaderboard.entries.length > 0 ? (
                                    leaderboard.entries.map(renderLeaderboardRow)
                                ) : (
                                    <View style={[stylesSheet.empty, neuInset(isDark, 16)]}>
                                        <Users size={26} color={c.secondary} />
                                        <Text style={{ fontFamily: 'Outfit-Bold', color: c.onSurface }}>
                                            No submissions yet
                                        </Text>
                                        <Text
                                            style={{
                                                fontFamily: 'Outfit-Regular',
                                                color: c.onSurfaceVariant,
                                                textAlign: 'center',
                                            }}
                                        >
                                            The leaderboard updates as students solve problems.
                                        </Text>
                                    </View>
                                )}
                            </View>
                        )}
                    </>
                )}
            </ScrollView>
        </View>
    );
};

const stylesSheet = StyleSheet.create({
    container: { flex: 1 },
    card: {
        borderRadius: 18,
        borderWidth: 1,
        padding: spacing.lg,
        gap: spacing.sm,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
        marginBottom: 2,
    },
    statusPill: {
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    statusText: {
        fontFamily: 'Outfit-Bold',
        fontSize: 10,
        letterSpacing: 0.6,
    },
    scorePill: {
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
    },
    infoText: {
        fontFamily: 'Outfit-Regular',
        fontSize: 12.5,
        flex: 1,
    },
    countdown: {
        borderRadius: 14,
        padding: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        marginTop: 4,
    },
    primaryBtn: {
        marginTop: 6,
        borderRadius: 14,
        paddingVertical: 13,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    primaryBtnText: {
        fontFamily: 'Outfit-Bold',
        fontSize: 15,
        color: '#FFFFFF',
    },
    notice: {
        marginTop: 6,
        borderRadius: 14,
        borderWidth: 1,
        padding: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
    },
    problemRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: 14,
        borderWidth: 1,
    },
    problemIndex: {
        width: 32,
        height: 32,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
    },
    problemTitle: {
        fontFamily: 'Outfit-Bold',
        fontSize: 14.5,
    },
    meCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: 16,
        borderWidth: 1,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: 12,
        borderWidth: 1,
    },
    rankBox: {
        width: 26,
        alignItems: 'center',
    },
    rankText: {
        fontFamily: 'Outfit-Bold',
        fontSize: 13,
    },
    rowName: {
        fontFamily: 'Outfit-Bold',
        fontSize: 14,
    },
    rowMeta: {
        fontFamily: 'Outfit-Regular',
        fontSize: 11.5,
        marginTop: 2,
    },
    rowScore: {
        fontFamily: 'Outfit-ExtraBold',
        fontSize: 17,
    },
    empty: {
        borderRadius: 16,
        padding: spacing['3xl'],
        alignItems: 'center',
        gap: spacing.sm,
    },
});
