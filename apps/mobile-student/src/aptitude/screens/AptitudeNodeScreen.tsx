import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
    ArrowRight,
    Cards,
    Check,
    CheckCircle,
    Fire,
    Lightning,
    LockSimple,
    Sparkle,
    Trophy,
} from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { useIsWebWide } from '../../hooks/useIsWebWide';
import { ErrorView, LoadingView } from '../../components/ui/StateViews';
import { aptitudeService } from '../services/aptitude';
import type {
    AnswerState,
    AptitudeQuestion,
    CompleteNodeResponse,
    NodeDetailResponse,
} from '../types';
import { CHARM_TEAL } from '../constants';
import { AptitudeHeader } from '../components/AptitudeHeader';
import { AptitudeWebShell } from '../components/AptitudeWebShell';
import { ConceptCardDeck } from '../components/ConceptCardDeck';
import { QuestionPanel } from '../components/QuestionPanel';

type Phase = 'cards' | 'practice' | 'done';

interface DoneSummary {
    xp_earned: number;
    bonus_xp: number;
    is_perfect: boolean;
    streak_days: number;
    next_node_id: string | null;
    total_xp: number;
    streak_multiplier: number;
    already_completed: boolean;
}

const buildAnswerState = (
    question: AptitudeQuestion,
): AnswerState => ({
    attempts: question.my_progress?.attempts ?? 0,
    is_correct: question.my_progress?.is_correct ?? false,
    ever_failed: question.my_progress?.ever_failed ?? false,
    answer_given: question.my_progress?.answer_given ?? null,
    xp_earned: question.my_progress?.xp_earned ?? 0,
    correct_answer: question.correct_answer,
    hint: question.hint,
});

const StepBar: React.FC<{ phase: Phase; accent: string }> = ({
    phase,
    accent,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const steps: Array<{ key: Phase | 'reward'; label: string; icon: any }> = [
        { key: 'cards', label: 'Learn', icon: Cards },
        { key: 'practice', label: 'Practice', icon: Lightning },
        { key: 'reward', label: 'Reward', icon: Trophy },
    ];
    const activeIndex =
        phase === 'cards' ? 0 : phase === 'practice' ? 1 : 2;

    return (
        <View
            style={[
                styles.stepContainer,
                {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#FFFFFF',
                    borderColor: isDark ? 'rgba(45, 212, 191, 0.16)' : 'rgba(13, 148, 136, 0.14)',
                },
            ]}
        >
            {steps.map((step, index) => {
                const active = index === activeIndex;
                const done = index < activeIndex;
                const Icon = step.icon;

                return (
                    <React.Fragment key={step.key}>
                        <View style={styles.stepItem}>
                            <View
                                style={[
                                    styles.stepDot,
                                    {
                                        backgroundColor: done
                                            ? '#10B981'
                                            : active
                                              ? CHARM_TEAL.primary
                                              : isDark
                                                ? 'rgba(255,255,255,0.06)'
                                                : 'rgba(13, 148, 136, 0.08)',
                                        borderColor: done
                                            ? '#10B981'
                                            : active
                                              ? CHARM_TEAL.primary
                                              : isDark
                                                ? 'rgba(255,255,255,0.1)'
                                                : 'rgba(13, 148, 136, 0.15)',
                                    },
                                ]}
                            >
                                {done ? (
                                    <Check
                                        size={11}
                                        color="#FFFFFF"
                                        weight="bold"
                                    />
                                ) : (
                                    <Icon
                                        size={12}
                                        color={active ? '#FFFFFF' : c.onSurfaceVariant}
                                        weight={active ? 'fill' : 'bold'}
                                    />
                                )}
                            </View>
                            <Text
                                style={[
                                    styles.stepLabel,
                                    {
                                        color: active
                                            ? isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary
                                            : done
                                              ? '#059669'
                                              : c.onSurfaceVariant,
                                        fontFamily: active ? 'Outfit-Bold' : 'Outfit-Medium',
                                    },
                                ]}
                            >
                                {step.label}
                            </Text>
                        </View>
                        {index < steps.length - 1 ? (
                            <View
                                style={[
                                    styles.stepLine,
                                    {
                                        backgroundColor: index < activeIndex
                                            ? '#10B981'
                                            : isDark
                                              ? 'rgba(255,255,255,0.06)'
                                              : 'rgba(13, 148, 136, 0.12)',
                                    },
                                ]}
                            />
                        ) : null}
                    </React.Fragment>
                );
            })}
        </View>
    );
};

export const AptitudeNodeScreen = ({
    navigation,
    route,
}: {
    navigation: any;
    route: any;
}) => {
    const { nodeId, unitId, nodeTitle, unitTitle, accentColor } =
        route.params ?? {};
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const isWebWide = useIsWebWide();

    const [data, setData] = useState<NodeDetailResponse | null>(null);
    const [answers, setAnswers] = useState<Record<string, AnswerState>>({});
    const [phase, setPhase] = useState<Phase>('cards');
    const [currentIndex, setCurrentIndex] = useState(0);
    const [completion, setCompletion] = useState<CompleteNodeResponse | null>(
        null,
    );
    const [completing, setCompleting] = useState(false);
    const [claimError, setClaimError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const completingRef = useRef(false);
    const requestId = useRef(0);

    const accent = accentColor || data?.unit.accent_color || CHARM_TEAL.primary;

    const load = useCallback(async () => {
        const id = ++requestId.current;
        setLoading(true);
        setError(null);

        try {
            const detail = await aptitudeService.fetchNode(nodeId, true);
            if (id !== requestId.current) return;

            const initial: Record<string, AnswerState> = {};
            detail.questions.forEach((question) => {
                initial[question.id] = buildAnswerState(question);
            });

            const firstUnsolved = detail.questions.findIndex(
                (question) => !initial[question.id]?.is_correct,
            );

            setData(detail);
            setAnswers(initial);
            setCompletion(null);
            setCompleting(false);
            setClaimError(null);
            completingRef.current = false;
            setCurrentIndex(firstUnsolved >= 0 ? firstUnsolved : 0);
            setPhase(detail.cards.length > 0 ? 'cards' : 'practice');
        } catch (err: any) {
            if (id !== requestId.current) return;
            setError(
                err?.response?.data?.message ??
                    err?.message ??
                    'Could not load this node.',
            );
        } finally {
            if (id === requestId.current) setLoading(false);
        }
    }, [nodeId]);

    useEffect(() => {
        load();
    }, [load]);

    const effectiveUnitId = unitId ?? data?.unit?.id;
    const effectiveUnitTitle = unitTitle ?? data?.unit?.title;

    const goBack = () => {
        if (effectiveUnitId) {
            navigation.navigate('AptitudeUnit', {
                unitId: effectiveUnitId,
                unitTitle: effectiveUnitTitle,
            });
            return;
        }
        if (navigation.canGoBack?.()) navigation.goBack();
        else navigation.navigate('Aptitude');
    };

    const questions = data?.questions ?? [];
    const question = questions[currentIndex];
    const allSolved =
        questions.length > 0 &&
        questions.every((item) => answers[item.id]?.is_correct);

    const claimCompletion = useCallback(async () => {
        if (completingRef.current) return;
        completingRef.current = true;
        setCompleting(true);
        setClaimError(null);

        try {
            const res = await aptitudeService.completeNode(nodeId);
            setCompletion(res);
            setPhase('done');
        } catch (err: any) {
            setClaimError(
                err?.response?.data?.message ??
                    err?.message ??
                    'Node completed, but XP could not be finalized.',
            );
        } finally {
            setCompleting(false);
            completingRef.current = false;
        }
    }, [nodeId]);

    const advance = () => {
        if (currentIndex < questions.length - 1) {
            setCurrentIndex((value) => value + 1);
            return;
        }
        if (allSolved) {
            claimCompletion();
        }
    };

    if (loading && !data) {
        return (
            <AptitudeWebShell activeSection="units">
                <View style={{ flex: 1, backgroundColor: c.bg }}>
                    <StatusBar style={isDark ? 'light' : 'dark'} />
                    <AptitudeHeader
                        title={nodeTitle ?? 'Node'}
                        onBack={goBack}
                        wideMaxWidth={800}
                    />
                    <LoadingView message="Loading node..." />
                </View>
            </AptitudeWebShell>
        );
    }

    if (error && !data) {
        return (
            <AptitudeWebShell activeSection="units">
                <View style={{ flex: 1, backgroundColor: c.bg }}>
                    <StatusBar style={isDark ? 'light' : 'dark'} />
                    <AptitudeHeader
                        title={nodeTitle ?? 'Node'}
                        onBack={goBack}
                        wideMaxWidth={800}
                    />
                    <ErrorView message={error} onRetry={load} />
                </View>
            </AptitudeWebShell>
        );
    }

    if (!data) return null;

    const solvedCount = questions.filter(
        (item) => answers[item.id]?.is_correct,
    ).length;

    const summary: DoneSummary | null = completion
        ? {
              xp_earned: completion.xp_earned,
              bonus_xp: completion.bonus_xp,
              is_perfect: completion.is_perfect,
              streak_days: completion.streak_days,
              next_node_id: completion.next_node_id,
              total_xp: completion.total_xp,
              streak_multiplier: completion.streak_multiplier,
              already_completed: completion.already_completed,
          }
        : data.completion
          ? {
                xp_earned: data.completion.xp_earned,
                bonus_xp: data.completion.bonus_xp,
                is_perfect: data.completion.is_perfect,
                streak_days: data.completion.streak_days,
                next_node_id: data.next_node_id,
                total_xp: data.stats.total_xp,
                streak_multiplier: 1,
                already_completed: true,
            }
          : null;

    return (
        <AptitudeWebShell activeSection="units">
            <View style={{ flex: 1, backgroundColor: c.bg }}>
                <StatusBar style={isDark ? 'light' : 'dark'} />
                <AptitudeHeader
                    title={nodeTitle ?? data.node.title}
                    subtitle={`${data.unit.title} · Node ${data.node.node_number}`}
                    onBack={goBack}
                    wideMaxWidth={800}
                    badge={data.node.is_completed ? 'COMPLETED' : `NODE ${data.node.node_number}`}
                    right={
                        <View
                            style={[
                                styles.xpPill,
                                {
                                    backgroundColor: isDark
                                        ? 'rgba(45, 212, 191, 0.12)'
                                        : 'rgba(13, 148, 136, 0.08)',
                                    borderColor: isDark
                                        ? 'rgba(45, 212, 191, 0.3)'
                                        : 'rgba(13, 148, 136, 0.22)',
                                },
                            ]}
                        >
                            <Lightning size={14} color={isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary} weight="fill" />
                            <Text style={[styles.xpPillText, { color: isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary }]}>
                                {data.progress.total_xp} XP
                            </Text>
                        </View>
                    }
                />

                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0}
                >
                    <ScrollView
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={styles.scrollContent}
                    >
                        <View
                            style={[
                                styles.content,
                                isWebWide && styles.contentWide,
                            ]}
                        >
                            <StepBar phase={phase} accent={accent} />

                            {phase === 'cards' ? (
                                <>
                                    <View style={styles.phaseHeader}>
                                        <View style={{ flex: 1 }}>
                                            <Text
                                                style={[
                                                    styles.phaseTitle,
                                                    { color: c.onSurface },
                                                ]}
                                            >
                                                Learn Concepts
                                            </Text>
                                            <Text
                                                style={[
                                                    styles.phaseNote,
                                                    {
                                                        color: c.onSurfaceVariant,
                                                    },
                                                ]}
                                            >
                                                Review these {data.cards.length}{' '}
                                                {data.cards.length === 1
                                                    ? 'visual card'
                                                    : 'visual cards'}{' '}
                                                before starting practice.
                                            </Text>
                                        </View>
                                        <TouchableOpacity
                                            activeOpacity={0.8}
                                            accessibilityRole="button"
                                            accessibilityLabel="Skip the concept cards and start practice"
                                            onPress={() => setPhase('practice')}
                                            style={[
                                                styles.skipButton,
                                                {
                                                    borderColor: isDark
                                                        ? 'rgba(45, 212, 191, 0.35)'
                                                        : 'rgba(13, 148, 136, 0.25)',
                                                    backgroundColor: isDark
                                                        ? 'rgba(45, 212, 191, 0.12)'
                                                        : 'rgba(13, 148, 136, 0.08)',
                                                },
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.skipText,
                                                    { color: isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary },
                                                ]}
                                            >
                                                Skip to Practice
                                            </Text>
                                        </TouchableOpacity>
                                    </View>

                                    <ConceptCardDeck
                                        cards={data.cards}
                                        accentColor={accent}
                                        onFinish={() => setPhase('practice')}
                                    />
                                </>
                            ) : null}

                            {phase === 'practice' && question ? (
                                <>
                                    <View style={styles.phaseHeader}>
                                        <View style={{ flex: 1 }}>
                                            <Text
                                                style={[
                                                    styles.phaseTitle,
                                                    { color: c.onSurface },
                                                ]}
                                            >
                                                Practice Arena
                                            </Text>
                                            <Text
                                                style={[
                                                    styles.phaseNote,
                                                    {
                                                        color: c.onSurfaceVariant,
                                                    },
                                                ]}
                                            >
                                                Unlimited retries. Full solution revealed on 2nd wrong try.
                                            </Text>
                                        </View>
                                        <View style={[styles.solvedPill, { backgroundColor: isDark ? 'rgba(45, 212, 191, 0.12)' : 'rgba(13, 148, 136, 0.08)' }]}>
                                            <Text
                                                style={[
                                                    styles.solvedText,
                                                    { color: isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary },
                                                ]}
                                            >
                                                {solvedCount}/{questions.length} Solved
                                            </Text>
                                        </View>
                                    </View>

                                    <View style={styles.questionProgress}>
                                        {questions.map((item, index) => {
                                            const solved =
                                                answers[item.id]?.is_correct;
                                            return (
                                                <View
                                                    key={item.id}
                                                    style={[
                                                        styles.questionBar,
                                                        {
                                                            backgroundColor: solved
                                                                ? '#10B981'
                                                                : index ===
                                                                    currentIndex
                                                                  ? CHARM_TEAL.primary
                                                                  : isDark
                                                                    ? 'rgba(255,255,255,0.08)'
                                                                    : 'rgba(13, 148, 136, 0.12)',
                                                        },
                                                    ]}
                                                />
                                            );
                                        })}
                                    </View>

                                    <QuestionPanel
                                        key={question.id}
                                        question={question}
                                        index={currentIndex}
                                        total={questions.length}
                                        accentColor={accent}
                                        answer={
                                            answers[question.id] ??
                                            buildAnswerState(question)
                                        }
                                        isCompleting={completing}
                                        isLast={currentIndex === questions.length - 1}
                                        isReview={data.node.is_completed}
                                        onResult={(questionId, result) =>
                                            setAnswers((prev) => ({
                                                ...prev,
                                                [questionId]: result,
                                            }))
                                        }
                                        onNext={advance}
                                    />

                                    {claimError ? (
                                        <View
                                            style={[
                                                styles.claimError,
                                                {
                                                    backgroundColor:
                                                        'rgba(239,68,68,0.08)',
                                                    borderColor:
                                                        'rgba(239,68,68,0.25)',
                                                },
                                            ]}
                                        >
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.claimErrorTitle}>
                                                    Answers solved, but XP claim encountered an issue.
                                                </Text>
                                                <Text style={styles.claimErrorNote}>
                                                    {claimError}
                                                </Text>
                                            </View>
                                            <TouchableOpacity
                                                activeOpacity={0.8}
                                                onPress={() => setClaimError(null)}
                                                style={[
                                                    styles.claimRetry,
                                                    { backgroundColor: CHARM_TEAL.primary },
                                                ]}
                                            >
                                                <Text style={styles.claimRetryText}>
                                                    Retry
                                                </Text>
                                            </TouchableOpacity>
                                        </View>
                                    ) : null}
                                </>
                            ) : null}

                            {phase === 'practice' && !question ? (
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
                                        No practice questions yet
                                    </Text>
                                    <Text
                                        style={[
                                            styles.emptyNote,
                                            { color: c.onSurfaceVariant },
                                        ]}
                                    >
                                        This node has concept cards but no questions yet. Check back soon.
                                    </Text>
                                    <TouchableOpacity
                                        activeOpacity={0.85}
                                        onPress={goBack}
                                        style={[
                                            styles.emptyCta,
                                            { backgroundColor: CHARM_TEAL.primary },
                                        ]}
                                    >
                                        <Text style={styles.emptyCtaText}>
                                            Back to Unit
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            ) : null}

                            {/* ── Charming Celebration Reward View ── */}
                            {phase === 'done' && summary ? (
                                <View
                                    style={[
                                        styles.doneCard,
                                        neuSilkyRaised(isDark, 26, isDark ? 'rgba(45,212,191,0.2)' : 'rgba(13,148,136,0.15)'),
                                        {
                                            backgroundColor: isDark ? c.surface : '#FFFFFF',
                                            borderColor: isDark ? 'rgba(45, 212, 191, 0.25)' : 'rgba(13, 148, 136, 0.2)',
                                        },
                                    ]}
                                >
                                    <View
                                        style={[
                                            styles.doneIcon,
                                            {
                                                backgroundColor: 'rgba(16,185,129,0.14)',
                                                borderColor: 'rgba(16,185,129,0.35)',
                                            },
                                        ]}
                                    >
                                        <CheckCircle
                                            size={48}
                                            color="#10B981"
                                            weight="fill"
                                        />
                                    </View>

                                    <Text
                                        style={[
                                            styles.doneTitle,
                                            { color: c.onSurface },
                                        ]}
                                    >
                                        {summary.already_completed
                                            ? 'Review Complete!'
                                            : 'Node Mastered!'}
                                    </Text>
                                    <Text
                                        style={[
                                            styles.doneSubtitle,
                                            { color: c.onSurfaceVariant },
                                        ]}
                                    >
                                        {summary.already_completed
                                            ? 'Node is saved in your trophy case. Excellent revision!'
                                            : 'Every challenge in this node is completed flawlessly.'}
                                    </Text>

                                    {summary.xp_earned > 0 ? (
                                        <View
                                            style={[
                                                styles.xpBox,
                                                {
                                                    backgroundColor: isDark
                                                        ? 'rgba(45, 212, 191, 0.12)'
                                                        : 'rgba(13, 148, 136, 0.08)',
                                                    borderColor: isDark
                                                        ? 'rgba(45, 212, 191, 0.28)'
                                                        : 'rgba(13, 148, 136, 0.22)',
                                                },
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.xpBoxLabel,
                                                    { color: isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary },
                                                ]}
                                            >
                                                APTITUDE XP EARNED
                                            </Text>
                                            <Text
                                                style={[
                                                    styles.xpBoxValue,
                                                    { color: isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary },
                                                ]}
                                            >
                                                +{summary.xp_earned}
                                            </Text>
                                            {summary.streak_multiplier > 1 ? (
                                                <Text
                                                    style={[
                                                        styles.xpBoxMultiplier,
                                                        { color: '#D97706' },
                                                    ]}
                                                >
                                                    Includes {summary.streak_multiplier}× streak bonus!
                                                </Text>
                                            ) : null}
                                        </View>
                                    ) : (
                                        <Text
                                            style={[
                                                styles.reviewNote,
                                                { color: c.onSurfaceVariant },
                                            ]}
                                        >
                                            Reviewing a mastered node keeps your original XP secure.
                                        </Text>
                                    )}

                                    {/* Charming Badges */}
                                    <View style={styles.badgeRow}>
                                        {summary.is_perfect ? (
                                            <View
                                                style={[
                                                    styles.badge,
                                                    {
                                                        backgroundColor: 'rgba(245,158,11,0.14)',
                                                        borderColor: 'rgba(245,158,11,0.35)',
                                                    },
                                                ]}
                                            >
                                                <Sparkle
                                                    size={14}
                                                    color="#D97706"
                                                    weight="fill"
                                                />
                                                <Text
                                                    style={[
                                                        styles.badgeText,
                                                        { color: '#B45309' },
                                                    ]}
                                                >
                                                    Perfect +{summary.bonus_xp} XP
                                                </Text>
                                            </View>
                                        ) : null}

                                        <View
                                            style={[
                                                styles.badge,
                                                {
                                                    backgroundColor: 'rgba(245,158,11,0.12)',
                                                    borderColor: 'rgba(245,158,11,0.3)',
                                                },
                                            ]}
                                        >
                                            <Fire
                                                size={14}
                                                color="#D97706"
                                                weight="fill"
                                            />
                                            <Text
                                                style={[
                                                    styles.badgeText,
                                                    { color: '#B45309' },
                                                ]}
                                            >
                                                {summary.streak_days} day streak
                                            </Text>
                                        </View>

                                        <View
                                            style={[
                                                styles.badge,
                                                {
                                                    backgroundColor: isDark
                                                        ? 'rgba(45, 212, 191, 0.12)'
                                                        : 'rgba(13, 148, 136, 0.08)',
                                                    borderColor: isDark
                                                        ? 'rgba(45, 212, 191, 0.28)'
                                                        : 'rgba(13, 148, 136, 0.2)',
                                                },
                                            ]}
                                        >
                                            <Lightning
                                                size={14}
                                                color={isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary}
                                                weight="fill"
                                            />
                                            <Text
                                                style={[
                                                    styles.badgeText,
                                                    { color: isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary },
                                                ]}
                                            >
                                                {summary.total_xp} total XP
                                            </Text>
                                        </View>
                                    </View>

                                    {/* Action Buttons */}
                                    {summary.next_node_id ? (
                                        <TouchableOpacity
                                            activeOpacity={0.88}
                                            onPress={() => {
                                                const nextId = summary.next_node_id;
                                                if (!nextId) return;
                                                navigation.replace('AptitudeNode', {
                                                    nodeId: nextId,
                                                    unitId: effectiveUnitId,
                                                    unitTitle: effectiveUnitTitle,
                                                    accentColor: accent,
                                                });
                                            }}
                                            style={[
                                                styles.donePrimary,
                                                { backgroundColor: CHARM_TEAL.primary },
                                            ]}
                                        >
                                            <Text style={styles.donePrimaryText}>
                                                Next Node
                                            </Text>
                                            <ArrowRight size={17} color="#FFFFFF" weight="bold" />
                                        </TouchableOpacity>
                                    ) : (
                                        <TouchableOpacity
                                            activeOpacity={0.88}
                                            onPress={() =>
                                                navigation.navigate('AptitudeUnit', {
                                                    unitId: effectiveUnitId,
                                                    unitTitle: effectiveUnitTitle,
                                                })
                                            }
                                            style={[
                                                styles.donePrimary,
                                                { backgroundColor: CHARM_TEAL.primary },
                                            ]}
                                        >
                                            <Text style={styles.donePrimaryText}>
                                                Back to Unit Path
                                            </Text>
                                            <ArrowRight size={17} color="#FFFFFF" weight="bold" />
                                        </TouchableOpacity>
                                    )}

                                    <View style={styles.doneSecondaryRow}>
                                        <TouchableOpacity
                                            activeOpacity={0.8}
                                            onPress={() =>
                                                navigation.navigate('AptitudeUnit', {
                                                    unitId: effectiveUnitId,
                                                    unitTitle: effectiveUnitTitle,
                                                })
                                            }
                                            style={[
                                                styles.doneSecondary,
                                                {
                                                    borderColor: isDark
                                                        ? 'rgba(255,255,255,0.08)'
                                                        : 'rgba(13, 148, 136, 0.18)',
                                                },
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    styles.doneSecondaryText,
                                                    { color: c.onSurfaceVariant },
                                                ]}
                                            >
                                                Unit Overview
                                            </Text>
                                        </TouchableOpacity>

                                        <TouchableOpacity
                                            activeOpacity={0.8}
                                            onPress={() =>
                                                navigation.navigate('AptitudeLeaderboard', {
                                                    unitId: effectiveUnitId,
                                                    unitTitle: effectiveUnitTitle,
                                                })
                                            }
                                            style={[
                                                styles.doneSecondary,
                                                {
                                                    borderColor: isDark
                                                        ? 'rgba(255,255,255,0.08)'
                                                        : 'rgba(13, 148, 136, 0.18)',
                                                },
                                            ]}
                                        >
                                            <Trophy
                                                size={15}
                                                color="#D97706"
                                                weight="fill"
                                            />
                                            <Text
                                                style={[
                                                    styles.doneSecondaryText,
                                                    { color: c.onSurfaceVariant },
                                                ]}
                                            >
                                                Leaderboard
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            ) : null}
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </View>
        </AptitudeWebShell>
    );
};

const styles = StyleSheet.create({
    scrollContent: {
        paddingBottom: spacing['5xl'],
    },
    content: {
        padding: spacing.lg,
        gap: spacing.md,
    },
    contentWide: {
        width: '100%',
        maxWidth: 800,
        alignSelf: 'center',
        paddingTop: spacing.xl,
    },
    xpPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        borderWidth: 1,
    },
    xpPillText: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Bold',
    },

    // StepBar
    stepContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.lg,
        paddingVertical: 10,
        borderRadius: 999,
        borderWidth: 1,
        marginBottom: spacing.xs,
    },
    stepItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    stepDot: {
        width: 24,
        height: 24,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
    },
    stepLabel: {
        fontSize: 12,
        letterSpacing: -0.1,
    },
    stepLine: {
        flex: 1,
        height: 1.5,
        marginHorizontal: 8,
        borderRadius: 1,
    },

    // Phase Header
    phaseHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.md,
    },
    phaseTitle: {
        fontSize: 21,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.4,
    },
    phaseNote: {
        fontSize: 12,
        fontFamily: 'Outfit-Regular',
        lineHeight: 18,
        marginTop: 2,
    },
    skipButton: {
        borderRadius: 10,
        borderWidth: 1,
        paddingHorizontal: 12,
        paddingVertical: 7,
        alignItems: 'center',
        justifyContent: 'center',
    },
    skipText: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Bold',
    },
    solvedPill: {
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 7,
    },
    solvedText: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Bold',
    },

    // Question progress
    questionProgress: {
        flexDirection: 'row',
        gap: 5,
        marginTop: -2,
    },
    questionBar: {
        flex: 1,
        height: 6,
        borderRadius: 3,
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

    // Done celebration
    doneCard: {
        alignItems: 'center',
        padding: spacing['2xl'],
        borderRadius: 26,
        borderWidth: 1,
    },
    doneIcon: {
        width: 86,
        height: 86,
        borderRadius: 43,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        marginBottom: spacing.md,
    },
    doneTitle: {
        fontSize: 26,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.5,
        marginTop: spacing.xs,
        textAlign: 'center',
    },
    doneSubtitle: {
        fontSize: 13,
        fontFamily: 'Outfit-Regular',
        lineHeight: 19,
        marginTop: 4,
        textAlign: 'center',
    },
    xpBox: {
        width: '100%',
        alignItems: 'center',
        paddingVertical: spacing.lg,
        borderRadius: 18,
        borderWidth: 1,
        marginTop: spacing.lg,
        gap: 2,
    },
    xpBoxLabel: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 1.2,
    },
    xpBoxValue: {
        fontSize: 40,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -1,
        lineHeight: 46,
    },
    xpBoxMultiplier: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        marginTop: 2,
    },
    reviewNote: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Medium',
        textAlign: 'center',
        lineHeight: 18,
        marginTop: spacing.lg,
        maxWidth: 340,
    },
    badgeRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: spacing.sm,
        marginTop: spacing.lg,
    },
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 11,
        paddingVertical: 6,
        borderRadius: 999,
        borderWidth: 1,
    },
    badgeText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    donePrimary: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 15,
        borderRadius: 14,
        marginTop: spacing.xl,
        shadowColor: CHARM_TEAL.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 4,
    },
    donePrimaryText: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        color: '#FFFFFF',
    },
    doneSecondaryRow: {
        flexDirection: 'row',
        gap: spacing.sm,
        width: '100%',
        marginTop: spacing.sm,
    },
    doneSecondary: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        paddingVertical: 12,
        borderRadius: 12,
        borderWidth: 1,
    },
    doneSecondaryText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    claimError: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: 14,
        borderWidth: 1,
    },
    claimErrorTitle: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Bold',
        color: '#B91C1C',
    },
    claimErrorNote: {
        fontSize: 11,
        fontFamily: 'Outfit-Regular',
        color: '#DC2626',
        marginTop: 1,
    },
    claimRetry: {
        paddingHorizontal: spacing.md,
        paddingVertical: 8,
        borderRadius: 9,
    },
    claimRetryText: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Bold',
        color: '#FFFFFF',
    },
});
