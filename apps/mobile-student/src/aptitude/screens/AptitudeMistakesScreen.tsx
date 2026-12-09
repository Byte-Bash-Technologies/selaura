import React, { useCallback, useRef, useState } from 'react';
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { ArrowRight, CheckCircle, Notebook } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { AptitudePage } from '../components/AptitudePage';
import { AptitudeMdx } from '../components/AptitudeMdx';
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
import type { AptitudeMistake } from '../types';

export const AptitudeMistakesScreen = () => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const scrollRef = useRef<ScrollView | null>(null);
    const requestId = useRef(0);

    const [mistakes, setMistakes] = useState<AptitudeMistake[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [hasLoaded, setHasLoaded] = useState(false);
    const [starting, setStarting] = useState(false);
    const [masteringId, setMasteringId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async (refresh = false) => {
        const id = ++requestId.current;
        if (refresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const data = await aptitudeService.fetchMistakes();
            if (id !== requestId.current) return;
            setMistakes(data.mistakes ?? []);
            setHasLoaded(true);
        } catch (err: any) {
            if (id !== requestId.current) return;
            setError(errorMessage(err, 'Could not load your Mistake Book.'));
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

    const startMistakesPractice = () => {
        session.guardStart(() => {
            void (async () => {
                setStarting(true);
                setError(null);
                try {
                    const data = await aptitudeService.startPractice({
                        mode: 'mistakes',
                        question_count: 10,
                    });
                    if (!data.questions?.length) {
                        setError(
                            'No unmastered mistakes are available right now.',
                        );
                        return;
                    }
                    session.start({
                        kind: 'practice',
                        id: data.session.id,
                        questions: data.questions,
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
                            'Could not start mistake practice. Please try again.',
                        ),
                    );
                } finally {
                    setStarting(false);
                }
            })();
        });
    };

    const masterMistake = async (questionId: string) => {
        setMasteringId(questionId);
        setError(null);
        try {
            await aptitudeService.masterMistake(questionId);
            await load(true);
        } catch (err: any) {
            setError(
                errorMessage(
                    err,
                    'Could not update this mistake. Please try again.',
                ),
            );
        } finally {
            setMasteringId(null);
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

    const unmastered = mistakes.filter((mistake) => !mistake.mastered);

    return (
        <AptitudePage
            section="mistakes"
            scrollRef={scrollRef}
            refreshing={refreshing}
            onRefresh={() => load(true)}
            headerRight={<AptitudeTimerPill seconds={session.timeLeft} />}
            keyboardAvoiding
            contentContainerStyle={styles.wideContent}
        >
            {!hasLoaded && loading ? (
                <AptitudeLoading message="Loading your Mistake Book…" />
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
                            dismissLabel="Back to Mistake Book"
                        />
                    ) : null}

                    {session.session ? (
                        <AptitudeSessionRunner
                            kind="practice"
                            questions={session.questions}
                            answers={session.answers}
                            timeLeft={session.timeLeft}
                            submitting={session.submitting}
                            onAnswer={session.setAnswer}
                            onSubmit={() => session.submit(false)}
                        />
                    ) : mistakes.length === 0 ? (
                        <AptitudeEmptyState
                            icon={
                                <Notebook
                                    size={30}
                                    color={c.primary}
                                    weight="duotone"
                                />
                            }
                            title="Your Mistake Book is empty"
                            note="Questions you miss in practice, mock tests, contests and speed runs will collect here for another attempt."
                        />
                    ) : (
                        <View style={shared.stack}>
                            <View
                                style={[
                                    styles.summary,
                                    {
                                        backgroundColor: isDark
                                            ? 'rgba(225, 29, 72, 0.12)'
                                            : '#FFF1F2',
                                        borderColor: isDark
                                            ? 'rgba(251, 113, 133, 0.25)'
                                            : 'rgba(225, 29, 72, 0.18)',
                                    },
                                ]}
                            >
                                <View style={{ flex: 1, minWidth: 0 }}>
                                    <Text
                                        style={[
                                            styles.summaryTitle,
                                            { color: c.onSurface },
                                        ]}
                                    >
                                        {unmastered.length} question
                                        {unmastered.length === 1 ? '' : 's'} to
                                        revisit
                                    </Text>
                                    <Text
                                        style={[
                                            styles.summaryNote,
                                            {
                                                color: c.onSurfaceVariant,
                                            },
                                        ]}
                                    >
                                        Practise the exact questions you got
                                        wrong, then mark them mastered.
                                    </Text>
                                </View>
                                {unmastered.length ? (
                                    <TouchableOpacity
                                        disabled={starting}
                                        onPress={startMistakesPractice}
                                        style={[
                                            styles.practiseButton,
                                            { backgroundColor: c.primary },
                                        ]}
                                    >
                                        {starting ? (
                                            <ActivityIndicator
                                                size="small"
                                                color="#FFFFFF"
                                            />
                                        ) : (
                                            <>
                                                <Text
                                                    style={
                                                        styles.practiseButtonText
                                                    }
                                                >
                                                    Practise
                                                </Text>
                                                <ArrowRight
                                                    size={14}
                                                    color="#FFFFFF"
                                                    weight="bold"
                                                />
                                            </>
                                        )}
                                    </TouchableOpacity>
                                ) : null}
                            </View>

                            <View style={shared.listStack}>
                                {mistakes.map((mistake) => (
                                    <View
                                        key={mistake.id}
                                        style={cardStyle}
                                    >
                                        <View style={shared.cardHeader}>
                                            <View
                                                style={{
                                                    flex: 1,
                                                    minWidth: 0,
                                                }}
                                            >
                                                <AptitudeMdx
                                                    source={
                                                        mistake.question
                                                            ?.question_text ??
                                                        'Review question'
                                                    }
                                                    variant="compact"
                                                    accentColor={c.primary}
                                                    textStyle={{
                                                        color: c.onSurface,
                                                        fontSize: 16.5,
                                                        fontFamily:
                                                            'Outfit-Bold',
                                                        lineHeight: 22,
                                                    }}
                                                    style={{
                                                        marginBottom: 5,
                                                    }}
                                                />
                                                <Text
                                                    style={[
                                                        shared.meta,
                                                        {
                                                            color: '#EF4444',
                                                        },
                                                    ]}
                                                >
                                                    {mistake.mistake_count}{' '}
                                                    mistake
                                                    {mistake.mistake_count ===
                                                    1
                                                        ? ''
                                                        : 's'}
                                                </Text>
                                            </View>
                                            {mistake.mastered ? (
                                                <View
                                                    style={
                                                        styles.masteredBadge
                                                    }
                                                >
                                                    <CheckCircle
                                                        size={14}
                                                        color="#10B981"
                                                        weight="fill"
                                                    />
                                                    <Text
                                                        style={
                                                            styles.masteredText
                                                        }
                                                    >
                                                        MASTERED
                                                    </Text>
                                                </View>
                                            ) : null}
                                        </View>

                                        {mistake.last_answer ? (
                                            <Text
                                                style={[
                                                    shared.cardText,
                                                    {
                                                        color: c.onSurfaceVariant,
                                                        marginTop:
                                                            spacing.sm,
                                                    },
                                                ]}
                                            >
                                                Your last answer:{' '}
                                                <Text
                                                    style={{
                                                        color: c.onSurface,
                                                        fontFamily:
                                                            'Outfit-Bold',
                                                    }}
                                                >
                                                    {mistake.last_answer}
                                                </Text>
                                            </Text>
                                        ) : null}

                                        {!mistake.mastered ? (
                                            <TouchableOpacity
                                                style={[
                                                    shared.secondaryButton,
                                                    {
                                                        borderColor:
                                                            '#10B981',
                                                    },
                                                ]}
                                                disabled={
                                                    masteringId ===
                                                    mistake.question_id
                                                }
                                                onPress={() =>
                                                    masterMistake(
                                                        mistake.question_id,
                                                    )
                                                }
                                            >
                                                {masteringId ===
                                                mistake.question_id ? (
                                                    <ActivityIndicator
                                                        size="small"
                                                        color="#10B981"
                                                    />
                                                ) : (
                                                    <Text
                                                        style={[
                                                            shared.secondaryButtonText,
                                                            {
                                                                color: '#10B981',
                                                            },
                                                        ]}
                                                    >
                                                        Mark mastered
                                                    </Text>
                                                )}
                                            </TouchableOpacity>
                                        ) : null}
                                    </View>
                                ))}
                            </View>
                        </View>
                    )}
                </>
            )}
        </AptitudePage>
    );
};

const styles = StyleSheet.create({
    wideContent: {
        width: '100%',
        maxWidth: 1180,
        alignSelf: 'center',
    },
    summary: {
        borderRadius: 18,
        borderWidth: 1,
        padding: spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        flexWrap: 'wrap',
    },
    summaryTitle: {
        fontSize: 17,
        fontFamily: 'Outfit-ExtraBold',
        marginBottom: 3,
    },
    summaryNote: {
        fontSize: 12.5,
        lineHeight: 18,
        fontFamily: 'Outfit-Regular',
    },
    practiseButton: {
        minHeight: 44,
        borderRadius: 12,
        paddingHorizontal: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    practiseButtonText: {
        color: '#FFFFFF',
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
    },
    masteredBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
        backgroundColor: 'rgba(16,185,129,0.12)',
    },
    masteredText: {
        color: '#059669',
        fontSize: 9.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.5,
    },
});
