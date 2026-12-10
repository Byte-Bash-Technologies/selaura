import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
    ArrowRight,
    CalendarBlank,
    Clock,
    Code,
    Trophy,
} from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import type { NeuColors } from '../../theme/neuTheme';
import { neuInset, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { styles } from '../styles';
import {
    codingContestsService,
    type CodingContest,
    type CodingContestStatus,
} from '../services/contests';

interface ContestsProps {
    isDark: boolean;
    c: NeuColors;
    navigation?: any;
}

const STATUS_COLOR: Record<CodingContestStatus, string> = {
    draft: '#64748B',
    upcoming: '#3B82F6',
    live: '#16A34A',
    completed: '#6366F1',
};

const formatRange = (start: string, end: string) => {
    const opts: Intl.DateTimeFormatOptions = {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    };
    return `${new Date(start).toLocaleString(undefined, opts)} → ${new Date(
        end,
    ).toLocaleString(undefined, opts)}`;
};

/** Contests tab — live coding contests from the contest API. */
export const Contests = ({ isDark, c, navigation }: ContestsProps) => {
    const requestId = useRef(0);
    const [contests, setContests] = useState<CodingContest[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        const id = ++requestId.current;
        setLoading(true);
        setError(null);
        try {
            const data = await codingContestsService.list();
            if (id !== requestId.current) return;
            setContests(data.contests ?? []);
        } catch (err: any) {
            if (id !== requestId.current) return;
            setError(
                err?.response?.data?.message ||
                    err?.message ||
                    'Could not load contests.',
            );
        } finally {
            if (id === requestId.current) setLoading(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            void load();
        }, [load]),
    );

    const openContest = (contest: CodingContest) => {
        Haptics.selectionAsync();
        navigation?.navigate?.('CodingContest', {
            contestId: contest.id,
            contestTitle: contest.title,
        });
    };

    const rows = [...contests].sort((a, b) => {
        const order: Record<string, number> = {
            live: 0,
            upcoming: 1,
            completed: 2,
            draft: 3,
        };
        return (order[a.status] ?? 9) - (order[b.status] ?? 9);
    });

    return (
        <View style={styles.pathwaySection}>
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: spacing.md,
                    gap: spacing.md,
                }}
            >
                <View style={{ flex: 1 }}>
                    <Text
                        style={{
                            fontFamily: 'Outfit-Bold',
                            fontSize: 20,
                            color: c.onSurface,
                        }}
                    >
                        Coding Contests
                    </Text>
                    <Text
                        style={{
                            fontFamily: 'Outfit-Regular',
                            fontSize: 13,
                            color: c.onSurfaceVariant,
                            marginTop: 2,
                        }}
                    >
                        Solve contest problems, earn points and climb the leaderboard.
                    </Text>
                </View>
                {navigation ? (
                    <TouchableOpacity
                        activeOpacity={0.8}
                        onPress={() => {
                            Haptics.selectionAsync();
                            navigation.navigate('CodingContests');
                        }}
                        style={[
                            neuSilkyRaised(isDark, 12),
                            {
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 6,
                                paddingHorizontal: spacing.md,
                                paddingVertical: 9,
                                backgroundColor: isDark ? c.surface : '#FFFFFF',
                            },
                        ]}
                    >
                        <Text
                            style={{
                                fontFamily: 'Outfit-Bold',
                                fontSize: 12.5,
                                color: c.primary,
                            }}
                        >
                            All contests
                        </Text>
                        <ArrowRight size={14} color={c.primary} weight="bold" />
                    </TouchableOpacity>
                ) : null}
            </View>

            {loading ? (
                <View style={{ alignItems: 'center', paddingVertical: 36, gap: 12 }}>
                    <ActivityIndicator size="small" color={c.primary} />
                    <Text
                        style={{
                            fontFamily: 'Outfit-Regular',
                            color: c.onSurfaceVariant,
                        }}
                    >
                        Loading contests…
                    </Text>
                </View>
            ) : error ? (
                <View
                    style={[
                        neuInset(isDark, 16),
                        { padding: spacing.lg, alignItems: 'center', gap: 10 },
                    ]}
                >
                    <Text
                        style={{
                            fontFamily: 'Outfit-Regular',
                            color: c.error,
                            textAlign: 'center',
                        }}
                    >
                        {error}
                    </Text>
                    <TouchableOpacity onPress={() => load()}>
                        <Text
                            style={{
                                fontFamily: 'Outfit-Bold',
                                color: c.primary,
                            }}
                        >
                            Try again
                        </Text>
                    </TouchableOpacity>
                </View>
            ) : rows.length === 0 ? (
                <View
                    style={[
                        neuInset(isDark, 16),
                        { padding: spacing['3xl'], alignItems: 'center', gap: 10 },
                    ]}
                >
                    <Trophy size={30} color={c.primary} weight="fill" />
                    <Text
                        style={{
                            fontFamily: 'Outfit-Bold',
                            fontSize: 16,
                            color: c.onSurface,
                        }}
                    >
                        No contests yet
                    </Text>
                    <Text
                        style={{
                            fontFamily: 'Outfit-Regular',
                            color: c.onSurfaceVariant,
                            textAlign: 'center',
                        }}
                    >
                        Published coding contests will appear here.
                    </Text>
                </View>
            ) : (
                <View style={{ gap: spacing.sm }}>
                    {rows.map((contest) => {
                        const color = STATUS_COLOR[contest.status] ?? '#64748B';
                        return (
                            <TouchableOpacity
                                key={contest.id}
                                activeOpacity={0.85}
                                onPress={() => openContest(contest)}
                                style={[
                                    neuSilkyRaised(isDark, 16),
                                    {
                                        padding: spacing.lg,
                                        borderRadius: 16,
                                        backgroundColor: isDark
                                            ? c.surface
                                            : '#FFFFFF',
                                        borderWidth: 1,
                                        borderColor: c.outlineVariant,
                                        gap: 6,
                                    },
                                ]}
                            >
                                <View
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: spacing.sm,
                                    }}
                                >
                                    <View
                                        style={{
                                            width: 34,
                                            height: 34,
                                            borderRadius: 17,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            backgroundColor: `${color}18`,
                                        }}
                                    >
                                        <Trophy size={17} color={color} weight="fill" />
                                    </View>
                                    <View style={{ flex: 1, minWidth: 0 }}>
                                        <Text
                                            style={{
                                                fontFamily: 'Outfit-Bold',
                                                fontSize: 15,
                                                color: c.onSurface,
                                            }}
                                            numberOfLines={1}
                                        >
                                            {contest.title}
                                        </Text>
                                        <Text
                                            style={{
                                                fontFamily: 'Outfit-Bold',
                                                fontSize: 9.5,
                                                letterSpacing: 0.6,
                                                color,
                                                marginTop: 1,
                                            }}
                                        >
                                            {contest.status.toUpperCase()}
                                            {contest.my_participant
                                                ? ` · ${contest.my_participant.total_score} PTS · ${contest.my_participant.solved_count} SOLVED`
                                                : ''}
                                        </Text>
                                    </View>
                                    <ArrowRight size={16} color={c.primary} weight="bold" />
                                </View>

                                <View
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 6,
                                    }}
                                >
                                    <CalendarBlank size={13} color={c.onSurfaceVariant} />
                                    <Text
                                        style={{
                                            fontFamily: 'Outfit-Regular',
                                            fontSize: 11.5,
                                            color: c.onSurfaceVariant,
                                            flex: 1,
                                        }}
                                        numberOfLines={1}
                                    >
                                        {formatRange(contest.starts_at, contest.ends_at)}
                                    </Text>
                                </View>
                                <View
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 14,
                                    }}
                                >
                                    <View
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 5,
                                        }}
                                    >
                                        <Code size={13} color={c.onSurfaceVariant} />
                                        <Text
                                            style={{
                                                fontFamily: 'Outfit-Regular',
                                                fontSize: 11.5,
                                                color: c.onSurfaceVariant,
                                            }}
                                        >
                                            {contest.problem_count} problems
                                        </Text>
                                    </View>
                                    <View
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 5,
                                        }}
                                    >
                                        <Clock size={13} color={c.onSurfaceVariant} />
                                        <Text
                                            style={{
                                                fontFamily: 'Outfit-Regular',
                                                fontSize: 11.5,
                                                color: c.onSurfaceVariant,
                                            }}
                                        >
                                            {Math.round(contest.duration_seconds / 60)}m
                                        </Text>
                                    </View>
                                    <Text
                                        style={{
                                            fontFamily: 'Outfit-Bold',
                                            fontSize: 11.5,
                                            color: c.primary,
                                        }}
                                    >
                                        {contest.max_score} pts
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            )}
        </View>
    );
};
