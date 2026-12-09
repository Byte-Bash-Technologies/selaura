import React, { useRef, useState } from 'react';
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { Timer } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { AptitudePage } from '../components/AptitudePage';
import { AptitudeInlineError } from '../components/AptitudeStateViews';
import { AptitudeResultCard } from '../components/AptitudeResultCard';
import { AptitudeSessionRunner } from '../components/AptitudeSessionRunner';
import { AptitudeTimerPill } from '../components/AptitudeTimerPill';
import { useAptitudeSession } from '../hooks/useAptitudeSession';
import { aptitudeService } from '../services/aptitude';
import {
    APTITUDE_SPEED_LIMITS,
    APTITUDE_SPEED_MODES,
    type AptitudeSpeedMode,
} from '../constants';
import { aptitudeSharedStyles as shared } from '../styles/shared';
import { errorMessage, formatTime } from '../utils/format';

export const AptitudeSpeedScreen = () => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const scrollRef = useRef<ScrollView | null>(null);
    const [starting, setStarting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const session = useAptitudeSession({ onError: setError });

    const startSpeed = (mode: AptitudeSpeedMode) => {
        session.guardStart(() => {
            void (async () => {
                setStarting(true);
                setError(null);
                try {
                    const data = await aptitudeService.startSpeed(mode);
                    if (!data.questions?.length) {
                        setError(
                            'No questions are available for this speed mode yet.',
                        );
                        return;
                    }
                    session.start({
                        kind: 'speed',
                        id: data.run.id,
                        questions: data.questions,
                        durationSeconds:
                            data.run?.time_limit_seconds ??
                            APTITUDE_SPEED_LIMITS[mode],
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
                            'Could not start this speed run. Please try again.',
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
            section="speed"
            scrollRef={scrollRef}
            headerRight={<AptitudeTimerPill seconds={session.timeLeft} />}
            keyboardAvoiding
            contentContainerStyle={styles.wideContent}
        >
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
                    dismissLabel="Try another round"
                />
            ) : null}

            {session.session ? (
                <AptitudeSessionRunner
                    kind="speed"
                    questions={session.questions}
                    answers={session.answers}
                    timeLeft={session.timeLeft}
                    submitting={session.submitting}
                    onAnswer={session.setAnswer}
                    onSubmit={() => session.submit(false)}
                />
            ) : (
                <View style={shared.grid}>
                    {APTITUDE_SPEED_MODES.map((mode) => (
                        <TouchableOpacity
                            key={mode.key}
                            accessibilityRole="button"
                            accessibilityLabel={`Start ${mode.label}`}
                            disabled={starting}
                            activeOpacity={0.85}
                            style={[cardStyle, shared.gridCard]}
                            onPress={() => startSpeed(mode.key)}
                        >
                            <View
                                style={[
                                    shared.iconTile,
                                    { backgroundColor: `${c.primary}14` },
                                ]}
                            >
                                <Timer
                                    size={24}
                                    color={c.primary}
                                    weight="duotone"
                                />
                            </View>
                            <Text
                                style={[
                                    shared.cardTitle,
                                    { color: c.onSurface },
                                ]}
                            >
                                {mode.label}
                            </Text>
                            <Text
                                style={[
                                    shared.cardText,
                                    { color: c.onSurfaceVariant },
                                ]}
                            >
                                {mode.note}
                            </Text>
                            <Text
                                style={[shared.meta, { color: c.primary }]}
                            >
                                {formatTime(APTITUDE_SPEED_LIMITS[mode.key])} time
                                limit
                            </Text>
                        </TouchableOpacity>
                    ))}
                    {starting ? (
                        <View style={shared.startingRow}>
                            <ActivityIndicator size="small" color={c.primary} />
                            <Text
                                style={[
                                    shared.startingText,
                                    { color: c.onSurfaceVariant },
                                ]}
                            >
                                Preparing your run…
                            </Text>
                        </View>
                    ) : null}
                </View>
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
