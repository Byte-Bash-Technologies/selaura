import React, { useCallback, useMemo, useRef, useState } from 'react';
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
    Clock,
    Code,
    Trophy,
    Users,
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised, neuInset } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import {
    codingContestsService,
    type CodingContest,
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

const formatDate = (iso: string) =>
    new Date(iso).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });

const durationLabel = (seconds: number) => {
    const total = Math.max(0, Number(seconds));
    const hours = Math.floor(total / 3600);
    const minutes = Math.round((total % 3600) / 60);
    if (!hours) return `${minutes}m`;
    return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
};

export const CodingContestsScreen = ({
    navigation,
}: {
    navigation: any;
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();
    const requestId = useRef(0);

    const [contests, setContests] = useState<CodingContest[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [hasLoaded, setHasLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async (refresh = false) => {
        const id = ++requestId.current;
        if (refresh) setRefreshing(true);
        else setLoading(true);
        setError(null);
        try {
            const data = await codingContestsService.list();
            if (id !== requestId.current) return;
            setContests(data.contests ?? []);
            setHasLoaded(true);
        } catch (err: any) {
            if (id !== requestId.current) return;
            setError(
                err?.response?.data?.message ||
                    err?.message ||
                    'Could not load contests.',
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
            void load(false);
        }, [load]),
    );

    const { live, upcoming, completed } = useMemo(() => {
        const groups: Record<'live' | 'upcoming' | 'completed', CodingContest[]> = {
            live: [],
            upcoming: [],
            completed: [],
        };
        for (const contest of contests) {
            if (contest.status === 'live') groups.live.push(contest);
            else if (contest.status === 'upcoming') groups.upcoming.push(contest);
            else groups.completed.push(contest);
        }
        return groups;
    }, [contests]);

    const openContest = (contest: CodingContest) => {
        Haptics.selectionAsync();
        navigation.navigate('CodingContest', {
            contestId: contest.id,
            contestTitle: contest.title,
        });
    };

    const renderCard = (contest: CodingContest) => {
        const meta = STATUS_META[contest.status] ?? STATUS_META.upcoming;
        const participant = contest.my_participant;
        return (
            <TouchableOpacity
                key={contest.id}
                activeOpacity={0.85}
                onPress={() => openContest(contest)}
                style={[
                    stylesCard.card,
                    {
                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                        borderColor: isDark
                            ? 'rgba(45, 212, 191, 0.18)'
                            : 'rgba(13, 148, 136, 0.14)',
                    },
                ]}
            >
                <View style={stylesCard.header}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                            style={[stylesCard.title, { color: c.onSurface }]}
                            numberOfLines={2}
                        >
                            {contest.title}
                        </Text>
                        {contest.description ? (
                            <Text
                                style={[stylesCard.description, { color: c.onSurfaceVariant }]}
                                numberOfLines={2}
                            >
                                {contest.description}
                            </Text>
                        ) : null}
                    </View>
                    <View style={[stylesCard.statusPill, { backgroundColor: meta.tint }]}>
                        <Text style={[stylesCard.statusText, { color: meta.color }]}>
                            {meta.label}
                        </Text>
                    </View>
                </View>

                <View style={stylesCard.metaRow}>
                    <CalendarBlank size={14} color={c.onSurfaceVariant} />
                    <Text style={[stylesCard.metaText, { color: c.onSurfaceVariant }]}>
                        {formatDate(contest.starts_at)} → {formatDate(contest.ends_at)}
                    </Text>
                </View>
                <View style={stylesCard.metaRow}>
                    <Clock size={14} color={c.onSurfaceVariant} />
                    <Text style={[stylesCard.metaText, { color: c.onSurfaceVariant }]}>
                        {durationLabel(contest.duration_seconds)} per student
                    </Text>
                </View>
                <View style={stylesCard.metaRow}>
                    <Code size={14} color={c.onSurfaceVariant} />
                    <Text style={[stylesCard.metaText, { color: c.onSurfaceVariant }]}>
                        {contest.problem_count} problems · {contest.max_score} points
                    </Text>
                </View>
                {participant ? (
                    <View style={stylesCard.metaRow}>
                        <Users size={14} color={c.onSurfaceVariant} />
                        <Text style={[stylesCard.metaText, { color: c.onSurfaceVariant }]}>
                            Your score: {participant.total_score} · {participant.solved_count} solved
                        </Text>
                    </View>
                ) : null}

                <View style={[stylesCard.footer, { borderTopColor: c.outlineVariant }]}>
                    <Text style={[stylesCard.footerText, { color: c.primary }]}>
                        {contest.can_join
                            ? 'Join contest'
                            : participant
                              ? 'View contest'
                              : 'View details'}
                    </Text>
                    <CaretRight size={16} color={c.primary} weight="bold" />
                </View>
            </TouchableOpacity>
        );
    };

    const section = (title: string, rows: CodingContest[]) =>
        rows.length ? (
            <View style={{ gap: spacing.md }}>
                <Text
                    style={[
                        stylesCard.sectionTitle,
                        { color: c.onSurfaceVariant },
                    ]}
                >
                    {title} · {rows.length}
                </Text>
                {rows.map(renderCard)}
            </View>
        ) : null;

    return (
        <View style={[stylesCard.container, { backgroundColor: c.bg }]}>
            <StatusBar style={isDark ? 'light' : 'dark'} backgroundColor="transparent" translucent />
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
                                fontSize: 24,
                                fontFamily: 'Outfit-Bold',
                                color: isDark ? c.onSurface : '#FFFFFF',
                                letterSpacing: -0.5,
                            }}
                            numberOfLines={1}
                        >
                            Contests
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
                            Compete, solve and climb the leaderboard
                        </Text>
                    </View>
                    <Trophy size={26} color={isDark ? c.onSurface : '#FFFFFF'} weight="fill" />
                </View>
            </ImageBackground>

            <ScrollView
                contentContainerStyle={{
                    padding: spacing.xl,
                    paddingBottom: spacing.xl + insets.bottom + 24,
                    width: '100%',
                    maxWidth: 960,
                    alignSelf: 'center',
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
                {loading && !hasLoaded ? (
                    <View style={{ alignItems: 'center', paddingVertical: 60, gap: 14 }}>
                        <ActivityIndicator size="large" color={c.primary} />
                        <Text style={{ fontFamily: 'Outfit-Regular', color: c.secondary }}>
                            Loading contests…
                        </Text>
                    </View>
                ) : error && !hasLoaded ? (
                    <View style={{ alignItems: 'center', paddingVertical: 50, gap: 14 }}>
                        <Trophy size={30} color={c.error} />
                        <Text style={{ fontFamily: 'Outfit-Regular', color: c.onSurfaceVariant, textAlign: 'center' }}>
                            {error}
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
                ) : contests.length === 0 ? (
                    <View style={[stylesCard.empty, neuInset(isDark, 16)]}>
                        <Trophy size={32} color={c.secondary} />
                        <Text style={{ fontFamily: 'Outfit-Bold', color: c.onSurface }}>
                            No contests yet
                        </Text>
                        <Text
                            style={{
                                fontFamily: 'Outfit-Regular',
                                color: c.onSurfaceVariant,
                                textAlign: 'center',
                            }}
                        >
                            Coding contests published by your institution will appear here.
                        </Text>
                    </View>
                ) : (
                    <View style={{ gap: spacing.xl }}>
                        {error ? (
                            <Text style={{ fontFamily: 'Outfit-Regular', color: c.error }}>
                                {error}
                            </Text>
                        ) : null}
                        {section('Live now', live)}
                        {section('Upcoming', upcoming)}
                        {section('Completed', completed)}
                    </View>
                )}
            </ScrollView>
        </View>
    );
};

const stylesCard = StyleSheet.create({
    container: { flex: 1 },
    card: {
        borderRadius: 18,
        borderWidth: 1,
        padding: spacing.lg,
        gap: 8,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.md,
    },
    title: {
        fontFamily: 'Outfit-Bold',
        fontSize: 17,
        letterSpacing: -0.2,
    },
    description: {
        fontFamily: 'Outfit-Regular',
        fontSize: 13,
        marginTop: 3,
        lineHeight: 18,
    },
    statusPill: {
        borderRadius: 999,
        paddingHorizontal: 9,
        paddingVertical: 4,
    },
    statusText: {
        fontFamily: 'Outfit-Bold',
        fontSize: 10,
        letterSpacing: 0.6,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
    },
    metaText: {
        fontFamily: 'Outfit-Regular',
        fontSize: 12.5,
        flex: 1,
    },
    footer: {
        marginTop: 4,
        paddingTop: 11,
        borderTopWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    footerText: {
        fontFamily: 'Outfit-Bold',
        fontSize: 13,
    },
    sectionTitle: {
        fontFamily: 'Outfit-Bold',
        fontSize: 12,
        letterSpacing: 1,
        textTransform: 'uppercase',
        marginBottom: 2,
    },
    empty: {
        borderRadius: 16,
        padding: spacing['3xl'],
        alignItems: 'center',
        gap: spacing.md,
    },
});
