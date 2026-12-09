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
import { ArrowRight, Timer } from 'phosphor-react-native';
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
import type { AptitudeMockTest } from '../types';

export const AptitudeMockTestsScreen = () => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const scrollRef = useRef<ScrollView | null>(null);
    const requestId = useRef(0);

    const [tests, setTests] = useState<AptitudeMockTest[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [hasLoaded, setHasLoaded] = useState(false);
    const [starting, setStarting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async (refresh = false) => {
        const id = ++requestId.current;
        if (refresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const data = await aptitudeService.fetchMockTests();
            if (id !== requestId.current) return;
            setTests(data.tests ?? []);
            setHasLoaded(true);
        } catch (err: any) {
            if (id !== requestId.current) return;
            setError(errorMessage(err, 'Could not load mock tests.'));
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

    const startMockTest = (test: AptitudeMockTest) => {
        session.guardStart(() => {
            void (async () => {
                setStarting(true);
                setError(null);
                try {
                    const data = await aptitudeService.startMockTest(test.id);
                    if (!data.questions?.length) {
                        setError('This mock test does not have any questions yet.');
                        return;
                    }
                    session.start({
                        kind: 'mock',
                        id: data.attempt.id,
                        mockTestId: test.id,
                        questions: data.questions,
                        durationSeconds:
                            data.test?.duration_seconds ??
                            test.duration_seconds,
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
                            'Could not start this mock test. Please try again.',
                        ),
                    );
                } finally {
                    setStarting(false);
                }
            })();
        });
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
            section="mock-tests"
            scrollRef={scrollRef}
            refreshing={refreshing}
            onRefresh={() => load(true)}
            headerRight={<AptitudeTimerPill seconds={session.timeLeft} />}
            keyboardAvoiding
            contentContainerStyle={styles.wideContent}
        >
            {!hasLoaded && loading ? (
                <AptitudeLoading message="Loading mock tests…" />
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
                            dismissLabel="Take another test"
                        />
                    ) : null}

                    {session.session ? (
                        <AptitudeSessionRunner
                            kind="mock"
                            questions={session.questions}
                            answers={session.answers}
                            timeLeft={session.timeLeft}
                            submitting={session.submitting}
                            onAnswer={session.setAnswer}
                            onSubmit={() => session.submit(false)}
                        />
                    ) : tests.length === 0 ? (
                        <AptitudeEmptyState
                            icon={
                                <Timer
                                    size={30}
                                    color={c.primary}
                                    weight="duotone"
                                />
                            }
                            title="No mock tests yet"
                            note="New placement-style tests will appear here as soon as they are published."
                        />
                    ) : (
                        <View style={shared.listStack}>
                            {tests.map((test) => (
                                <View key={test.id} style={cardStyle}>
                                    <View style={shared.cardHeader}>
                                        <View style={{ flex: 1, minWidth: 0 }}>
                                            <Text
                                                style={[
                                                    shared.cardTitle,
                                                    { color: c.onSurface },
                                                ]}
                                            >
                                                {test.title}
                                            </Text>
                                            {test.description ? (
                                                <Text
                                                    style={[
                                                        shared.cardText,
                                                        {
                                                            color: c.onSurfaceVariant,
                                                        },
                                                    ]}
                                                >
                                                    {test.description}
                                                </Text>
                                            ) : null}
                                        </View>
                                        <Timer size={22} color={c.primary} />
                                    </View>
                                    <Text
                                        style={[
                                            shared.meta,
                                            { color: c.onSurfaceVariant },
                                        ]}
                                    >
                                        {test.question_count} questions ·{' '}
                                        {Math.round(
                                            (test.duration_seconds ?? 0) / 60,
                                        )}{' '}
                                        min
                                    </Text>
                                    <TouchableOpacity
                                        disabled={starting}
                                        style={[
                                            shared.secondaryButton,
                                            { borderColor: c.primary },
                                        ]}
                                        onPress={() => startMockTest(test)}
                                    >
                                        <Text
                                            style={[
                                                shared.secondaryButtonText,
                                                { color: c.primary },
                                            ]}
                                        >
                                            Start test
                                        </Text>
                                        <ArrowRight
                                            size={15}
                                            color={c.primary}
                                        />
                                    </TouchableOpacity>
                                </View>
                            ))}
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
                                        Preparing your test…
                                    </Text>
                                </View>
                            ) : null}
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
});
