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
import {
    ArrowRight,
    Brain,
    Lightning,
    Notebook,
    Target,
    Trophy,
    X,
} from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { AptitudePage } from '../components/AptitudePage';
import {
    AptitudeErrorState,
    AptitudeInlineError,
    AptitudeLoading,
} from '../components/AptitudeStateViews';
import { AptitudeResultCard } from '../components/AptitudeResultCard';
import { AptitudeSessionRunner } from '../components/AptitudeSessionRunner';
import { AptitudeTimerPill } from '../components/AptitudeTimerPill';
import { useAptitudeSession } from '../hooks/useAptitudeSession';
import { aptitudeService } from '../services/aptitude';
import {
    QUESTION_DIFFICULTY_COLOR,
    QUESTION_DIFFICULTY_LABEL,
    UNIT_DIFFICULTY_LABEL,
} from '../constants';
import { aptitudeSharedStyles as shared } from '../styles/shared';
import { errorMessage } from '../utils/format';
import type { AptitudeUnit } from '../types';

const PRACTICE_MODES = [
    {
        key: 'topic',
        label: 'Topic Practice',
        note: 'Choose a unit and strengthen one skill',
        icon: Brain,
    },
    {
        key: 'difficulty',
        label: 'Difficulty Practice',
        note: 'Filter questions from Easy to Expert',
        icon: Lightning,
    },
    {
        key: 'random',
        label: 'Random Mix',
        note: 'A balanced set from every available topic',
        icon: Trophy,
    },
    {
        key: 'mistakes',
        label: 'Mistake Repractice',
        note: 'Only questions from your Mistake Book',
        icon: Notebook,
    },
    {
        key: 'adaptive',
        label: 'Adaptive Practice',
        note: 'Questions tuned to your current level',
        icon: Target,
    },
] as const;

const PracticePicker = ({
    mode,
    units,
    starting,
    onClose,
    onStartTopic,
    onStartDifficulty,
}: {
    mode: 'topic' | 'difficulty';
    units: AptitudeUnit[];
    starting: boolean;
    onClose: () => void;
    onStartTopic: (unitId: string) => void;
    onStartDifficulty: (level: number) => void;
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const isTopic = mode === 'topic';

    return (
        <View style={[shared.card, { borderColor: c.outlineVariant, backgroundColor: isDark ? c.surface : '#FFFFFF' }]}>
            <View style={styles.pickerHeader}>
                <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.pickerEyebrow, { color: c.primary }]}>
                        {isTopic ? 'TOPIC PRACTICE' : 'DIFFICULTY PRACTICE'}
                    </Text>
                    <Text style={[styles.pickerTitle, { color: c.onSurface }]}>
                        {isTopic ? 'Choose a unit' : 'Choose a difficulty'}
                    </Text>
                    <Text style={[styles.pickerNote, { color: c.onSurfaceVariant }]}>
                        {isTopic
                            ? 'Your 10 questions will come from the unit you pick.'
                            : 'Your 10 questions will all match the level you pick.'}
                    </Text>
                </View>
                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Close practice picker"
                    onPress={onClose}
                    style={[
                        styles.pickerClose,
                        {
                            backgroundColor: isDark
                                ? 'rgba(255,255,255,0.05)'
                                : '#F2F6F5',
                        },
                    ]}
                >
                    <X size={16} color={c.onSurfaceVariant} />
                </TouchableOpacity>
            </View>

            {isTopic ? (
                units.length ? (
                    <View style={styles.pickerGrid}>
                        {units.map((unit) => (
                            <TouchableOpacity
                                key={unit.id}
                                accessibilityRole="button"
                                accessibilityLabel={`Practise ${unit.title}`}
                                activeOpacity={0.85}
                                disabled={starting}
                                onPress={() => onStartTopic(unit.id)}
                                style={[
                                    styles.pickerOption,
                                    { borderColor: c.outlineVariant },
                                ]}
                            >
                                <View
                                    style={[
                                        styles.pickerBadge,
                                        {
                                            backgroundColor: `${unit.accent_color || c.primary}1F`,
                                        },
                                    ]}
                                >
                                    <Text style={styles.pickerBadgeText}>
                                        {unit.emoji || '📘'}
                                    </Text>
                                </View>
                                <View style={styles.pickerOptionCopy}>
                                    <Text
                                        numberOfLines={1}
                                        style={[
                                            styles.pickerOptionTitle,
                                            { color: c.onSurface },
                                        ]}
                                    >
                                        {unit.title}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={[
                                            styles.pickerOptionMeta,
                                            { color: c.onSurfaceVariant },
                                        ]}
                                    >
                                        {UNIT_DIFFICULTY_LABEL[unit.difficulty] ??
                                            unit.difficulty}{' '}
                                        · {unit.total_nodes} topics
                                    </Text>
                                </View>
                                <ArrowRight
                                    size={14}
                                    color={c.primary}
                                    weight="bold"
                                />
                            </TouchableOpacity>
                        ))}
                    </View>
                ) : (
                    <View style={styles.pickerEmpty}>
                        <Text
                            style={[
                                styles.pickerOptionMeta,
                                { color: c.onSurfaceVariant },
                            ]}
                        >
                            No units are available yet.
                        </Text>
                    </View>
                )
            ) : (
                <View style={styles.pickerGrid}>
                    {[1, 2, 3, 4, 5].map((level) => {
                        const tint =
                            QUESTION_DIFFICULTY_COLOR[level] ?? c.primary;
                        return (
                            <TouchableOpacity
                                key={level}
                                accessibilityRole="button"
                                accessibilityLabel={`Start ${QUESTION_DIFFICULTY_LABEL[level]} practice`}
                                activeOpacity={0.85}
                                disabled={starting}
                                onPress={() => onStartDifficulty(level)}
                                style={[
                                    styles.pickerOption,
                                    { borderColor: c.outlineVariant },
                                ]}
                            >
                                <View
                                    style={[
                                        styles.difficultyBadge,
                                        { backgroundColor: `${tint}1F` },
                                    ]}
                                >
                                    <View
                                        style={[
                                            styles.difficultyDot,
                                            { backgroundColor: tint },
                                        ]}
                                    />
                                </View>
                                <View style={styles.pickerOptionCopy}>
                                    <Text
                                        style={[
                                            styles.pickerOptionTitle,
                                            { color: c.onSurface },
                                        ]}
                                    >
                                        {QUESTION_DIFFICULTY_LABEL[level]}
                                    </Text>
                                    <Text
                                        style={[
                                            styles.pickerOptionMeta,
                                            { color: c.onSurfaceVariant },
                                        ]}
                                    >
                                        Level {level} · 10 questions
                                    </Text>
                                </View>
                                <ArrowRight
                                    size={14}
                                    color={c.primary}
                                    weight="bold"
                                />
                            </TouchableOpacity>
                        );
                    })}
                </View>
            )}

            <TouchableOpacity
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Back to practice modes"
                style={styles.pickerBack}
            >
                <Text
                    style={[
                        styles.pickerBackText,
                        { color: c.onSurfaceVariant },
                    ]}
                >
                    Back to practice modes
                </Text>
            </TouchableOpacity>
        </View>
    );
};

export const AptitudePracticeScreen = () => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const scrollRef = useRef<ScrollView | null>(null);
    const requestId = useRef(0);

    const [units, setUnits] = useState<AptitudeUnit[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [hasLoaded, setHasLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [picker, setPicker] = useState<'topic' | 'difficulty' | null>(null);
    const [starting, setStarting] = useState(false);

    const load = useCallback(async (refresh = false) => {
        const id = ++requestId.current;
        if (refresh) setRefreshing(true);
        else setLoading(true);
        setError(null);

        try {
            const data = await aptitudeService.fetchOverview(refresh);
            if (id !== requestId.current) return;
            setUnits(data.units ?? []);
            setHasLoaded(true);
        } catch (err: any) {
            if (id !== requestId.current) return;
            setError(errorMessage(err, 'Could not load practice modes.'));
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

    const session = useAptitudeSession({ onError: setError });

    const startPractice = (
        mode: string,
        options?: { unit_id?: string; difficulty_level?: number },
    ) => {
        session.guardStart(() => {
            void (async () => {
                setStarting(true);
                setError(null);
                try {
                    const data = await aptitudeService.startPractice({
                        mode,
                        question_count: 10,
                        ...options,
                    });
                    if (!data.questions?.length) {
                        setError(
                            'No questions are available for this practice mode yet.',
                        );
                        return;
                    }
                    setPicker(null);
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
                            'Could not start practice. Please try again.',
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
            section="practice"
            scrollRef={scrollRef}
            refreshing={refreshing}
            onRefresh={() => load(true)}
            headerRight={<AptitudeTimerPill seconds={session.timeLeft} />}
            keyboardAvoiding
            contentContainerStyle={styles.wideContent}
        >
            {!hasLoaded && loading ? (
                <AptitudeLoading message="Loading practice modes…" />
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
                    ) : (
                        <View style={styles.content}>
                            <View
                                style={[
                                    styles.intro,
                                    {
                                        backgroundColor: isDark
                                            ? '#123C39'
                                            : '#DDF3EF',
                                        borderColor: isDark
                                            ? '#1B625B'
                                            : '#BCE4DE',
                                    },
                                ]}
                            >
                                <View style={styles.introCopy}>
                                    <Text
                                        style={[
                                            styles.introEyebrow,
                                            { color: c.primary },
                                        ]}
                                    >
                                        Choose how you want to practise
                                    </Text>
                                    <Text
                                        style={[
                                            styles.introTitle,
                                            { color: c.onSurface },
                                        ]}
                                    >
                                        Turn a few minutes into real progress.
                                    </Text>
                                    <Text
                                        style={[
                                            styles.introText,
                                            { color: c.onSurfaceVariant },
                                        ]}
                                    >
                                        Each session has 10 questions and
                                        adapts to the way you learn.
                                    </Text>
                                </View>
                                <View
                                    style={[
                                        styles.count,
                                        {
                                            backgroundColor: isDark
                                                ? 'rgba(255,255,255,0.08)'
                                                : 'rgba(255,255,255,0.72)',
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.countValue,
                                            { color: c.primary },
                                        ]}
                                    >
                                        10
                                    </Text>
                                    <Text
                                        style={[
                                            styles.countLabel,
                                            {
                                                color: c.onSurfaceVariant,
                                            },
                                        ]}
                                    >
                                        questions{'\n'}per session
                                    </Text>
                                </View>
                            </View>

                            {picker ? (
                                <PracticePicker
                                    mode={picker}
                                    units={units}
                                    starting={starting}
                                    onClose={() => setPicker(null)}
                                    onStartTopic={(unitId) =>
                                        startPractice('topic', {
                                            unit_id: unitId,
                                        })
                                    }
                                    onStartDifficulty={(level) =>
                                        startPractice('difficulty', {
                                            difficulty_level: level,
                                        })
                                    }
                                />
                            ) : (
                                <View style={shared.grid}>
                                    {PRACTICE_MODES.map((mode) => {
                                        const Icon = mode.icon;
                                        const needsChoice =
                                            mode.key === 'topic' ||
                                            mode.key === 'difficulty';
                                        return (
                                            <TouchableOpacity
                                                key={mode.key}
                                                accessibilityRole="button"
                                                accessibilityLabel={mode.label}
                                                activeOpacity={0.82}
                                                disabled={starting}
                                                style={[
                                                    cardStyle,
                                                    shared.gridCard,
                                                    styles.practiceCard,
                                                ]}
                                                onPress={() =>
                                                    needsChoice
                                                        ? setPicker(
                                                              mode.key as
                                                                  | 'topic'
                                                                  | 'difficulty',
                                                          )
                                                        : startPractice(
                                                              mode.key,
                                                          )
                                                }
                                            >
                                                <View
                                                    style={[
                                                        shared.iconTile,
                                                        {
                                                            backgroundColor: `${c.primary}14`,
                                                        },
                                                    ]}
                                                >
                                                    <Icon
                                                        size={24}
                                                        color={c.primary}
                                                        weight="duotone"
                                                    />
                                                </View>
                                                <Text
                                                    style={[
                                                        shared.cardTitle,
                                                        {
                                                            color: c.onSurface,
                                                        },
                                                    ]}
                                                >
                                                    {mode.label}
                                                </Text>
                                                <Text
                                                    style={[
                                                        shared.cardText,
                                                        {
                                                            color: c.onSurfaceVariant,
                                                        },
                                                    ]}
                                                >
                                                    {mode.note}
                                                </Text>
                                                <View style={styles.cardAction}>
                                                    <Text
                                                        style={[
                                                            styles.cardActionText,
                                                            {
                                                                color: c.primary,
                                                            },
                                                        ]}
                                                    >
                                                        {mode.key === 'topic'
                                                            ? 'Choose a unit'
                                                            : mode.key ===
                                                                'difficulty'
                                                              ? 'Choose a difficulty'
                                                              : 'Start practice'}
                                                    </Text>
                                                    <ArrowRight
                                                        size={14}
                                                        color={c.primary}
                                                        weight="bold"
                                                    />
                                                </View>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                            )}

                            {starting ? (
                                <View style={shared.startingRow}>
                                    <ActivityIndicator
                                        size="small"
                                        color={c.primary}
                                    />
                                    <Text
                                        style={[
                                            shared.startingText,
                                            {
                                                color: c.onSurfaceVariant,
                                            },
                                        ]}
                                    >
                                        Preparing your session…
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
    content: { gap: spacing.lg, width: '100%' },
    intro: {
        minHeight: 128,
        borderRadius: 22,
        borderWidth: 1,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.lg,
    },
    introCopy: { flex: 1, minWidth: 0 },
    introEyebrow: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
        marginBottom: 5,
    },
    introTitle: {
        fontSize: 21,
        lineHeight: 27,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.3,
        marginBottom: 4,
    },
    introText: {
        fontSize: 12.5,
        lineHeight: 19,
        fontFamily: 'Outfit-Regular',
    },
    count: {
        minWidth: 104,
        minHeight: 84,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 10,
    },
    countValue: {
        fontSize: 28,
        lineHeight: 31,
        fontFamily: 'Outfit-ExtraBold',
    },
    countLabel: {
        textAlign: 'center',
        fontSize: 11,
        lineHeight: 14,
        fontFamily: 'Outfit-Medium',
    },
    practiceCard: { minHeight: 176 },
    cardAction: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        marginTop: 'auto',
        paddingTop: spacing.md,
    },
    cardActionText: { fontSize: 11.5, fontFamily: 'Outfit-Bold' },
    pickerHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.md,
        marginBottom: spacing.md,
    },
    pickerEyebrow: {
        fontSize: 10.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
    },
    pickerTitle: {
        fontSize: 19,
        fontFamily: 'Outfit-ExtraBold',
        marginTop: 3,
    },
    pickerNote: {
        fontSize: 12.5,
        lineHeight: 18,
        fontFamily: 'Outfit-Regular',
        marginTop: 3,
    },
    pickerClose: {
        width: 32,
        height: 32,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pickerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    pickerOption: {
        flexGrow: 1,
        flexBasis: 250,
        minHeight: 64,
        borderRadius: 14,
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingVertical: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    pickerBadge: {
        width: 38,
        height: 38,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pickerBadgeText: { fontSize: 18 },
    difficultyBadge: {
        width: 38,
        height: 38,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
    },
    difficultyDot: { width: 14, height: 14, borderRadius: 7 },
    pickerOptionCopy: { flex: 1, minWidth: 0 },
    pickerOptionTitle: { fontSize: 13.5, fontFamily: 'Outfit-Bold' },
    pickerOptionMeta: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Medium',
        marginTop: 2,
    },
    pickerEmpty: {
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.lg,
    },
    pickerBack: { alignSelf: 'flex-start', marginTop: spacing.md, paddingVertical: 4 },
    pickerBackText: { fontSize: 12, fontFamily: 'Outfit-Bold' },
});
