import React, { useCallback, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { CalendarBlank, Clock, Medal, Trophy, X } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { AptitudePage } from '../components/AptitudePage';
import {
    AptitudeEmptyState,
    AptitudeErrorState,
    AptitudeInlineError,
    AptitudeLoading,
} from '../components/AptitudeStateViews';
import { AptitudeResultCard } from '../components/AptitudeResultCard';
import { AptitudeSessionRunner } from '../components/AptitudeSessionRunner';
import { AptitudeTimerPill } from '../components/AptitudeTimerPill';
import { useAptitudeSession } from '../hooks/useAptitudeSession';
import { aptitudeService } from '../services/aptitude';
import { aptitudeSharedStyles as shared } from '../styles/shared';
import { errorMessage } from '../utils/format';
import type { AptitudeContest, AptitudeContestLeaderboard } from '../types';

const CONTEST_ACCENT = '#D97706';

const CONTEST_STATUS: Record<string, { label: string; color: string; tint: string }> = {
    draft: { label: 'DRAFT', color: '#64748B', tint: 'rgba(100,116,139,0.14)' },
    upcoming: { label: 'UPCOMING', color: '#3B82F6', tint: 'rgba(59,130,246,0.14)' },
    live: { label: 'LIVE', color: '#16A34A', tint: 'rgba(34,197,94,0.16)' },
    completed: { label: 'ENDED', color: '#6366F1', tint: 'rgba(99,102,241,0.14)' },
    cancelled: { label: 'CANCELLED', color: '#EF4444', tint: 'rgba(239,68,68,0.14)' },
};

const formatContestDate = (iso?: string | null) =>
    iso
        ? new Date(iso).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
          })
        : '—';

export const AptitudeContestsScreen = () => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const scrollRef = useRef<ScrollView | null>(null);
    const requestId = useRef(0);

    const [contests, setContests] = useState<AptitudeContest[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [hasLoaded, setHasLoaded] = useState(false);
    const [starting, setStarting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [boardContest, setBoardContest] = useState<AptitudeContest | null>(null);
    const [board, setBoard] = useState<AptitudeContestLeaderboard | null>(null);
    const [boardLoading, setBoardLoading] = useState(false);
    const [boardError, setBoardError] = useState<string | null>(null);

    const load = useCallback(async (refresh = false) => {
        const id = ++requestId.current;
        if (refresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const data = await aptitudeService.fetchContests();
            if (id !== requestId.current) return;
            setContests(data.contests ?? []);
            setHasLoaded(true);
        } catch (err: any) {
            if (id !== requestId.current) return;
            setError(errorMessage(err, 'Could not load contests.'));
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

    const session = useAptitudeSession({
        onError: setError,
        onSubmitted: () => {
            void load(true);
        },
    });

    const startContest = (contest: AptitudeContest) => {
        session.guardStart(() => {
            void (async () => {
                setStarting(true);
                setError(null);
                try {
                    const data = await aptitudeService.startContest(
                        contest.id,
                    );
                    if (!data.questions?.length) {
                        setError(
                            'This contest does not have any questions yet.',
                        );
                        return;
                    }
                    session.start({
                        kind: 'contest',
                        id: data.attempt.id,
                        contestId: contest.id,
                        questions: data.questions,
                        durationSeconds: data.attempt?.deadline_at
                            ? Math.max(
                                  0,
                                  Math.floor(
                                      (new Date(
                                          data.attempt.deadline_at,
                                      ).getTime() -
                                          Date.now()) /
                                          1000,
                                  ),
                              )
                            : (data.contest?.duration_seconds ??
                              contest.duration_seconds),
                    });
                    requestAnimationFrame(() =>
                        scrollRef.current?.scrollTo({
                            y: 0,
                            animated: false,
                        }),
                    );
                } catch (err: any) {
                    setError(
                        errorMessage(
                            err,
                            'Could not enter this contest. Please try again.',
                        ),
                    );
                } finally {
                    setStarting(false);
                }
            })();
        });
    };

    const openLeaderboard = async (contest: AptitudeContest) => {
        setBoardContest(contest);
        setBoard(null);
        setBoardError(null);
        setBoardLoading(true);
        try {
            const data = await aptitudeService.fetchContestLeaderboard(contest.id);
            setBoard(data);
        } catch (err: any) {
            setBoardError(errorMessage(err, 'Could not load the leaderboard.'));
        } finally {
            setBoardLoading(false);
        }
    };

    const cardStyle = [
        shared.card,
        neuSilkyRaised(
            isDark,
            20,
            isDark ? 'rgba(45, 212, 191, 0.12)' : 'rgba(13, 148, 136, 0.08)',
        ),
        {
            backgroundColor: isDark ? c.surface : '#FFFFFF',
            borderColor: isDark
                ? 'rgba(45, 212, 191, 0.18)'
                : 'rgba(13, 148, 136, 0.14)',
        },
    ];

    return (
        <AptitudePage
            section="contests"
            scrollRef={scrollRef}
            refreshing={refreshing}
            onRefresh={() => load(true)}
            headerRight={<AptitudeTimerPill seconds={session.timeLeft} />}
            keyboardAvoiding
            contentContainerStyle={styles.wideContent}
        >
            {!hasLoaded && loading ? (
                <AptitudeLoading message="Loading contests…" />
            ) : !hasLoaded && error ? (
                <AptitudeErrorState
                    message={error}
                    onRetry={() => load(true)}
                />
            ) : (
                <>
                    {error ? (
                        <AptitudeInlineError
                            message={error}
                            onDismiss={() => setError(null)}
                        />
                    ) : null}

                    {session.result ? (
                        <AptitudeResultCard
                            result={session.result}
                            onDismiss={session.clearResult}
                            dismissLabel="Back to contests"
                        />
                    ) : null}

                    {session.session ? (
                        <AptitudeSessionRunner
                            kind="contest"
                            questions={session.questions}
                            answers={session.answers}
                            timeLeft={session.timeLeft}
                            submitting={session.submitting}
                            onAnswer={session.setAnswer}
                            onSubmit={() => session.submit(false)}
                        />
                    ) : contests.length === 0 ? (
                        <AptitudeEmptyState
                            icon={
                                <Trophy
                                    size={30}
                                    color={CONTEST_ACCENT}
                                    weight="fill"
                                />
                            }
                            title="No contests yet"
                            note="Live and upcoming contests will appear here when your institution publishes them."
                        />
                    ) : (
                        <View style={shared.listStack}>
                            {contests.map((contest) => {
                                const live = contest.status === 'live';
                                const meta =
                                    CONTEST_STATUS[contest.status] ??
                                    CONTEST_STATUS.upcoming;
                                const attempt = contest.my_attempt;
                                const submitted = attempt?.status === 'submitted';
                                const canEnter = live && !submitted;
                                const buttonLabel = submitted
                                    ? 'Submitted'
                                    : !live
                                      ? contest.status === 'upcoming'
                                          ? `Opens ${formatContestDate(contest.starts_at)}`
                                          : 'Contest ended'
                                      : attempt
                                        ? 'Resume contest'
                                        : 'Enter contest';
                                return (
                                    <View key={contest.id} style={cardStyle}>
                                        <View style={shared.cardHeader}>
                                            <View
                                                style={{
                                                    flex: 1,
                                                    minWidth: 0,
                                                }}
                                            >
                                                <Text
                                                    style={[
                                                        shared.cardTitle,
                                                        {
                                                            color: c.onSurface,
                                                        },
                                                    ]}
                                                >
                                                    {contest.title}
                                                </Text>
                                                {contest.description ? (
                                                    <Text
                                                        style={[
                                                            shared.cardText,
                                                            {
                                                                color:
                                                                    c.onSurfaceVariant,
                                                            },
                                                        ]}
                                                    >
                                                        {contest.description}
                                                    </Text>
                                                ) : null}
                                            </View>
                                            <View
                                                style={{
                                                    borderRadius: 999,
                                                    paddingHorizontal: 9,
                                                    paddingVertical: 4,
                                                    backgroundColor: meta.tint,
                                                }}
                                            >
                                                <Text
                                                    style={{
                                                        fontFamily:
                                                            'Outfit-Bold',
                                                        fontSize: 10,
                                                        letterSpacing: 0.6,
                                                        color: meta.color,
                                                    }}
                                                >
                                                    {meta.label}
                                                </Text>
                                            </View>
                                        </View>

                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                gap: 6,
                                            }}
                                        >
                                            <CalendarBlank
                                                size={13}
                                                color={c.onSurfaceVariant}
                                            />
                                            <Text
                                                style={[
                                                    shared.meta,
                                                    {
                                                        color:
                                                            c.onSurfaceVariant,
                                                        flex: 1,
                                                    },
                                                ]}
                                            >
                                                {formatContestDate(
                                                    contest.starts_at,
                                                )}{' '}
                                                →{' '}
                                                {formatContestDate(
                                                    contest.ends_at,
                                                )}
                                            </Text>
                                        </View>
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                gap: 6,
                                            }}
                                        >
                                            <Clock
                                                size={13}
                                                color={c.onSurfaceVariant}
                                            />
                                            <Text
                                                style={[
                                                    shared.meta,
                                                    {
                                                        color:
                                                            c.onSurfaceVariant,
                                                    },
                                                ]}
                                            >
                                                {Math.round(
                                                    contest.duration_seconds /
                                                        60,
                                                )}{' '}
                                                minutes ·{' '}
                                                {contest.question_count}{' '}
                                                questions ·{' '}
                                                {contest.max_score} marks
                                            </Text>
                                        </View>

                                        {submitted ? (
                                            <View
                                                style={{
                                                    flexDirection: 'row',
                                                    alignItems: 'center',
                                                    gap: 10,
                                                    paddingVertical: 6,
                                                }}
                                            >
                                                <Medal
                                                    size={16}
                                                    color={CONTEST_ACCENT}
                                                    weight="fill"
                                                />
                                                <Text
                                                    style={{
                                                        fontFamily:
                                                            'Outfit-Bold',
                                                        color: c.onSurface,
                                                        fontSize: 13,
                                                    }}
                                                >
                                                    {attempt?.score ?? 0}/
                                                    {contest.max_score} marks
                                                    {attempt?.rank
                                                        ? ` · Rank #${attempt.rank}`
                                                        : ''}
                                                </Text>
                                            </View>
                                        ) : null}

                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                gap: 8,
                                            }}
                                        >
                                            <TouchableOpacity
                                                style={[
                                                    shared.secondaryButton,
                                                    {
                                                        flex: 1,
                                                        borderColor: canEnter
                                                            ? c.primary
                                                            : c.outlineVariant,
                                                    },
                                                ]}
                                                onPress={() =>
                                                    startContest(contest)
                                                }
                                                disabled={
                                                    starting || !canEnter
                                                }
                                            >
                                                <Text
                                                    style={[
                                                        shared.secondaryButtonText,
                                                        {
                                                            color: canEnter
                                                                ? c.primary
                                                                : c.onSurfaceVariant,
                                                        },
                                                    ]}
                                                    numberOfLines={1}
                                                >
                                                    {buttonLabel}
                                                </Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                style={[
                                                    shared.secondaryButton,
                                                    {
                                                        borderColor:
                                                            c.outlineVariant,
                                                    },
                                                ]}
                                                onPress={() =>
                                                    openLeaderboard(contest)
                                                }
                                            >
                                                <Text
                                                    style={[
                                                        shared.secondaryButtonText,
                                                        {
                                                            color: c.primary,
                                                        },
                                                    ]}
                                                >
                                                    Leaderboard
                                                </Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                );
                            })}
                            {starting ? (
                                <View style={shared.startingRow}>
                                    <ActivityIndicator
                                        size="small"
                                        color={c.primary}
                                    />
                                    <Text
                                        style={[
                                            shared.startingText,
                                            { color: c.onSurfaceVariant },
                                        ]}
                                    >
                                        Entering contest…
                                    </Text>
                                </View>
                            ) : null}
                        </View>
                    )}
                </>
            )}

            <Modal
                visible={!!boardContest}
                animationType="slide"
                transparent
                onRequestClose={() => setBoardContest(null)}
            >
                <View
                    style={{
                        flex: 1,
                        backgroundColor: 'rgba(0,0,0,0.45)',
                        justifyContent: 'flex-end',
                    }}
                >
                    <View
                        style={{
                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                            borderTopLeftRadius: 24,
                            borderTopRightRadius: 24,
                            padding: spacing.xl,
                            maxHeight: '82%',
                            gap: spacing.md,
                        }}
                    >
                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: spacing.md,
                            }}
                        >
                            <Trophy
                                size={22}
                                color={CONTEST_ACCENT}
                                weight="fill"
                            />
                            <View style={{ flex: 1, minWidth: 0 }}>
                                <Text
                                    style={{
                                        fontFamily: 'Outfit-Bold',
                                        fontSize: 17,
                                        color: c.onSurface,
                                    }}
                                    numberOfLines={1}
                                >
                                    {boardContest?.title ?? 'Leaderboard'}
                                </Text>
                                <Text
                                    style={{
                                        fontFamily: 'Outfit-Regular',
                                        fontSize: 12,
                                        color: c.onSurfaceVariant,
                                    }}
                                >
                                    Aptitude contest leaderboard
                                </Text>
                            </View>
                            <TouchableOpacity
                                onPress={() => setBoardContest(null)}
                                style={{
                                    width: 34,
                                    height: 34,
                                    borderRadius: 17,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    backgroundColor: isDark
                                        ? c.bg
                                        : '#F1F5F9',
                                }}
                            >
                                <X
                                    size={17}
                                    color={c.onSurfaceVariant}
                                    weight="bold"
                                />
                            </TouchableOpacity>
                        </View>

                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.xl }}
                        >
                            {boardLoading ? (
                                <View
                                    style={{
                                        alignItems: 'center',
                                        paddingVertical: 36,
                                        gap: 10,
                                    }}
                                >
                                    <ActivityIndicator
                                        size="small"
                                        color={c.primary}
                                    />
                                    <Text
                                        style={{
                                            fontFamily: 'Outfit-Regular',
                                            color: c.onSurfaceVariant,
                                        }}
                                    >
                                        Loading leaderboard…
                                    </Text>
                                </View>
                            ) : boardError ? (
                                <Text
                                    style={{
                                        fontFamily: 'Outfit-Regular',
                                        color: c.error,
                                        textAlign: 'center',
                                        paddingVertical: 24,
                                    }}
                                >
                                    {boardError}
                                </Text>
                            ) : !board || board.entries.length === 0 ? (
                                <Text
                                    style={{
                                        fontFamily: 'Outfit-Regular',
                                        color: c.onSurfaceVariant,
                                        textAlign: 'center',
                                        paddingVertical: 28,
                                    }}
                                >
                                    No one has submitted this contest yet.
                                </Text>
                            ) : (
                                board.entries.map((entry) => (
                                    <View
                                        key={`${entry.user_id}-${entry.rank}`}
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: spacing.md,
                                            padding: spacing.md,
                                            borderRadius: 12,
                                            borderWidth: 1,
                                            borderColor: entry.is_me
                                                ? c.primary
                                                : c.outlineVariant,
                                            backgroundColor: entry.is_me
                                                ? isDark
                                                    ? 'rgba(45,212,191,0.10)'
                                                    : 'rgba(13,148,136,0.06)'
                                                : 'transparent',
                                        }}
                                    >
                                        <View
                                            style={{
                                                width: 26,
                                                alignItems: 'center',
                                            }}
                                        >
                                            {entry.rank <= 3 ? (
                                                <Medal
                                                    size={18}
                                                    color={
                                                        entry.rank === 1
                                                            ? '#F59E0B'
                                                            : entry.rank === 2
                                                              ? '#94A3B8'
                                                              : '#B45309'
                                                    }
                                                    weight="fill"
                                                />
                                            ) : (
                                                <Text
                                                    style={{
                                                        fontFamily:
                                                            'Outfit-Bold',
                                                        fontSize: 13,
                                                        color:
                                                            c.onSurfaceVariant,
                                                    }}
                                                >
                                                    {entry.rank}
                                                </Text>
                                            )}
                                        </View>
                                        <View
                                            style={{ flex: 1, minWidth: 0 }}
                                        >
                                            <Text
                                                style={{
                                                    fontFamily: 'Outfit-Bold',
                                                    fontSize: 14,
                                                    color: c.onSurface,
                                                }}
                                                numberOfLines={1}
                                            >
                                                {entry.display_name}
                                                {entry.is_me ? ' (you)' : ''}
                                            </Text>
                                            <Text
                                                style={{
                                                    fontFamily:
                                                        'Outfit-Regular',
                                                    fontSize: 11.5,
                                                    color:
                                                        c.onSurfaceVariant,
                                                    marginTop: 2,
                                                }}
                                            >
                                                {entry.correct_count} correct ·{' '}
                                                {formatContestDate(
                                                    entry.submitted_at,
                                                )}
                                            </Text>
                                        </View>
                                        <Text
                                            style={{
                                                fontFamily:
                                                    'Outfit-ExtraBold',
                                                fontSize: 17,
                                                color: c.primary,
                                            }}
                                        >
                                            {entry.score}
                                        </Text>
                                    </View>
                                ))
                            )}
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </AptitudePage>
    );
};

const styles = StyleSheet.create({
    wideContent: {
        width: '100%',
        maxWidth: 1180,
        alignSelf: 'center',
    },
});
