import React, { useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Keyboard,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import {
    CheckCircle,
    Lightbulb,
    SealCheck,
    Target,
    XCircle,
} from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuInset, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import {
    CHARM_TEAL,
    QUESTION_DIFFICULTY_COLOR,
    QUESTION_DIFFICULTY_LABEL,
    REVEAL_ANSWER_AFTER_ATTEMPTS,
} from '../constants';
import { aptitudeService } from '../services/aptitude';
import type { AnswerState, AptitudeQuestion } from '../types';
import { AptitudeMdx } from './AptitudeMdx';
import { AptitudeVisual } from './Visuals';

interface Props {
    question: AptitudeQuestion;
    index: number;
    total: number;
    accentColor: string;
    answer: AnswerState;
    isCompleting: boolean;
    isLast: boolean;
    isReview?: boolean;
    onResult: (questionId: string, result: AnswerState) => void;
    onNext: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export const QuestionPanel: React.FC<Props> = ({
    question,
    index,
    total,
    accentColor,
    answer,
    isCompleting,
    isLast,
    isReview,
    onResult,
    onNext,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const [choice, setChoice] = useState<string>('');
    const [input, setInput] = useState<string>('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const locked = answer.is_correct;
    const difficultyColor =
        QUESTION_DIFFICULTY_COLOR[question.difficulty_level] ?? CHARM_TEAL.primary;

    const options = useMemo(
        () => (Array.isArray(question.options) ? question.options : []),
        [question.options],
    );

    useEffect(() => {
        setChoice(
            locked && answer.answer_given && options.includes(answer.answer_given)
                ? answer.answer_given
                : '',
        );
        setInput(locked ? answer.answer_given ?? '' : '');
        setError(null);
        setSubmitting(false);
    }, [question.id]); // eslint-disable-line react-hooks/exhaustive-deps

    const selected =
        question.question_type === 'fill_in_the_blank' ? input.trim() : choice;

    const submit = async () => {
        if (locked || submitting) return;
        if (!selected) {
            setError('Please choose or enter an answer first.');
            return;
        }

        Keyboard.dismiss();
        setSubmitting(true);
        setError(null);

        try {
            const result = await aptitudeService.submitAnswer(
                question.node_id,
                question.id,
                selected,
            );

            onResult(question.id, {
                attempts: result.attempts,
                is_correct: result.is_correct,
                ever_failed: result.ever_failed,
                answer_given: selected,
                xp_earned:
                    result.xp_earned > 0
                        ? result.xp_earned
                        : answer.xp_earned,
                correct_answer:
                    result.correct_answer ?? answer.correct_answer,
                hint: result.hint ?? answer.hint,
            });
        } catch (err: any) {
            setError(
                err?.response?.data?.message ??
                    err?.message ??
                    'Could not submit your answer.',
            );
        } finally {
            setSubmitting(false);
        }
    };

    const showReveal =
        !answer.is_correct &&
        answer.attempts >= REVEAL_ANSWER_AFTER_ATTEMPTS &&
        !!answer.correct_answer;

    return (
        <View>
            <View style={styles.metaRow}>
                <View style={[styles.counterPill, { backgroundColor: isDark ? 'rgba(45, 212, 191, 0.12)' : 'rgba(13, 148, 136, 0.08)' }]}>
                    <Target size={13} color={isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary} weight="bold" />
                    <Text style={[styles.counter, { color: isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary }]}>
                        Question {index + 1} of {total}
                    </Text>
                </View>

                <View
                    style={[
                        styles.difficultyChip,
                        {
                            backgroundColor: `${difficultyColor}16`,
                            borderColor: `${difficultyColor}40`,
                        },
                    ]}
                >
                    <View
                        style={[
                            styles.difficultyDot,
                            { backgroundColor: difficultyColor },
                        ]}
                    />
                    <Text
                        style={[
                            styles.difficultyText,
                            { color: difficultyColor },
                        ]}
                    >
                        {(
                            QUESTION_DIFFICULTY_LABEL[
                                question.difficulty_level
                            ] ?? 'Practice'
                        ).toUpperCase()}
                    </Text>
                </View>
            </View>

            <View
                style={[
                    styles.card,
                    neuSilkyRaised(isDark, 24, isDark ? 'rgba(45, 212, 191, 0.12)' : 'rgba(13, 148, 136, 0.08)'),
                    {
                        backgroundColor: isDark ? c.surface : '#FFFFFF',
                        borderColor: isDark ? 'rgba(45, 212, 191, 0.18)' : 'rgba(13, 148, 136, 0.14)',
                    },
                ]}
            >
                <AptitudeMdx
                    source={question.question_text}
                    variant="question"
                    accentColor={accentColor}
                    textStyle={{ color: c.onSurface }}
                    style={styles.question}
                />

                {question.visual_type !== 'none' ? (
                    <View
                        style={[
                            styles.visualBox,
                            {
                                backgroundColor: isDark
                                    ? 'rgba(255,255,255,0.02)'
                                    : '#F7FCFB',
                                borderColor: isDark
                                    ? 'rgba(45, 212, 191, 0.15)'
                                    : 'rgba(13, 148, 136, 0.12)',
                            },
                        ]}
                    >
                        <AptitudeVisual
                            type={question.visual_type}
                            config={question.visual_config}
                        />
                    </View>
                ) : null}

                {question.question_type === 'multiple_choice' ? (
                    <View style={styles.options}>
                        {options.map((option, optionIndex) => {
                            const isSelected = choice === option;
                            const isRight =
                                locked && answer.correct_answer === option;
                            return (
                                <TouchableOpacity
                                    key={`${option}-${optionIndex}`}
                                    activeOpacity={0.8}
                                    accessibilityRole="button"
                                    accessibilityLabel={option}
                                    accessibilityState={{ selected: isSelected }}
                                    disabled={locked || submitting}
                                    onPress={() => {
                                        setChoice(option);
                                        setError(null);
                                    }}
                                    style={[
                                        styles.option,
                                        {
                                            borderColor: isRight
                                                ? '#10B981'
                                                : isSelected
                                                  ? CHARM_TEAL.primary
                                                  : isDark
                                                    ? 'rgba(255,255,255,0.08)'
                                                    : 'rgba(13, 148, 136, 0.15)',
                                            backgroundColor: isRight
                                                ? isDark ? 'rgba(16, 185, 129, 0.16)' : '#ECFDF5'
                                                : isSelected
                                                  ? isDark ? 'rgba(45, 212, 191, 0.14)' : '#E6F7F5'
                                                  : isDark
                                                    ? 'rgba(255,255,255,0.02)'
                                                    : '#FBFEFD',
                                        },
                                    ]}
                                >
                                    <View
                                        style={[
                                            styles.optionLetter,
                                            {
                                                backgroundColor: isRight
                                                    ? '#10B981'
                                                    : isSelected
                                                      ? CHARM_TEAL.primary
                                                      : isDark
                                                        ? 'rgba(255,255,255,0.08)'
                                                        : '#E0F2F1',
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.optionLetterText,
                                                {
                                                    color:
                                                        isRight || isSelected
                                                            ? '#FFFFFF'
                                                            : c.onSurfaceVariant,
                                                },
                                            ]}
                                        >
                                            {OPTION_LETTERS[optionIndex] ?? '•'}
                                        </Text>
                                    </View>
                                    <Text
                                        style={[
                                            styles.optionText,
                                            {
                                                color: c.onSurface,
                                                fontFamily: isSelected
                                                    ? 'Outfit-Bold'
                                                    : 'Outfit-Medium',
                                            },
                                        ]}
                                    >
                                        {option}
                                    </Text>
                                    {isRight ? (
                                        <CheckCircle
                                            size={20}
                                            color="#10B981"
                                            weight="fill"
                                        />
                                    ) : null}
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                ) : null}

                {question.question_type === 'true_false' ? (
                    <View style={styles.trueFalseRow}>
                        {['True', 'False'].map((option) => {
                            const isSelected = choice === option;
                            const isRight =
                                locked && answer.correct_answer === option;
                            return (
                                <TouchableOpacity
                                    key={option}
                                    activeOpacity={0.8}
                                    disabled={locked || submitting}
                                    onPress={() => {
                                        setChoice(option);
                                        setError(null);
                                    }}
                                    style={[
                                        styles.trueFalseButton,
                                        {
                                            borderColor: isRight
                                                ? '#10B981'
                                                : isSelected
                                                  ? CHARM_TEAL.primary
                                                  : isDark
                                                    ? 'rgba(255,255,255,0.08)'
                                                    : 'rgba(13, 148, 136, 0.15)',
                                            backgroundColor: isRight
                                                ? isDark ? 'rgba(16, 185, 129, 0.16)' : '#ECFDF5'
                                                : isSelected
                                                  ? isDark ? 'rgba(45, 212, 191, 0.14)' : '#E6F7F5'
                                                  : isDark
                                                    ? 'rgba(255,255,255,0.02)'
                                                    : '#FBFEFD',
                                        },
                                    ]}
                                >
                                    <Text
                                        style={[
                                            styles.trueFalseText,
                                            {
                                                color: isRight
                                                    ? '#059669'
                                                    : isSelected
                                                      ? isDark ? CHARM_TEAL.primaryLighter : CHARM_TEAL.primary
                                                      : c.onSurface,
                                            },
                                        ]}
                                    >
                                        {option}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                ) : null}

                {question.question_type === 'fill_in_the_blank' ? (
                    <View
                        style={[
                            styles.inputWrap,
                            neuInset(isDark, 14),
                            {
                                borderColor: isDark ? 'rgba(45, 212, 191, 0.25)' : 'rgba(13, 148, 136, 0.25)',
                                backgroundColor: isDark
                                    ? 'rgba(255,255,255,0.03)'
                                    : '#F7FCFB',
                            },
                        ]}
                    >
                        <TextInput
                            value={input}
                            onChangeText={(value) => {
                                setInput(value);
                                setError(null);
                            }}
                            editable={!locked && !submitting}
                            placeholder="Type your answer"
                            placeholderTextColor={c.onSurfaceVariant}
                            autoCapitalize="none"
                            autoCorrect={false}
                            onSubmitEditing={submit}
                            returnKeyType="done"
                            style={[
                                styles.input,
                                { color: c.onSurface },
                            ]}
                        />
                    </View>
                ) : null}

                {error ? (
                    <Text style={[styles.errorText, { color: c.error }]}>
                        {error}
                    </Text>
                ) : null}

                {/* Feedback */}
                {answer.is_correct ? (
                    <View style={[styles.feedback, styles.successFeedback]}>
                        <SealCheck
                            size={22}
                            color={isDark ? '#34D399' : '#059669'}
                            weight="fill"
                        />
                        <View style={{ flex: 1 }}>
                            <Text
                                style={[
                                    styles.successTitle,
                                    { color: isDark ? '#34D399' : '#059669' },
                                ]}
                            >
                                Correct!
                            </Text>
                            <Text
                                style={[
                                    styles.feedbackSub,
                                    { color: isDark ? '#6EE7B7' : '#059669' },
                                ]}
                            >
                                {answer.xp_earned > 0
                                    ? `+${answer.xp_earned} Aptitude XP claimed!`
                                    : 'Already solved — great practice!'}
                            </Text>
                        </View>
                    </View>
                ) : answer.attempts > 0 ? (
                    <View style={[styles.feedback, styles.wrongFeedback]}>
                        <XCircle
                            size={22}
                            color={isDark ? '#F87171' : '#DC2626'}
                            weight="fill"
                        />
                        <View style={{ flex: 1 }}>
                            <Text
                                style={[
                                    styles.wrongTitle,
                                    { color: isDark ? '#F87171' : '#DC2626' },
                                ]}
                            >
                                {showReveal
                                    ? 'Here is the correct answer'
                                    : 'Not quite — try again'}
                            </Text>
                            {showReveal ? (
                                <Text
                                    style={[
                                        styles.revealAnswer,
                                        {
                                            color: isDark
                                                ? '#F8FAFC'
                                                : '#0F172A',
                                        },
                                    ]}
                                >
                                    {answer.correct_answer}
                                </Text>
                            ) : null}
                            {answer.hint ? (
                                <View style={styles.hintRow}>
                                    <Lightbulb
                                        size={15}
                                        color={isDark ? '#FCD34D' : '#D97706'}
                                        weight="fill"
                                    />
                                    <AptitudeMdx
                                        source={answer.hint}
                                        variant="compact"
                                        accentColor={
                                            isDark ? '#FCD34D' : '#D97706'
                                        }
                                        style={styles.hintMdx}
                                        textStyle={{
                                            color: isDark
                                                ? '#FCD34D'
                                                : '#92400E',
                                        }}
                                    />
                                </View>
                            ) : null}
                            {showReveal ? (
                                <Text
                                    style={[
                                        styles.retryNote,
                                        {
                                            color: isDark
                                                ? '#94A3B8'
                                                : '#64748B',
                                        },
                                    ]}
                                >
                                    Unlimited retries — enter it once to confirm mastery.
                                </Text>
                            ) : null}
                        </View>
                    </View>
                ) : null}

                {!locked ? (
                    <TouchableOpacity
                        activeOpacity={0.88}
                        disabled={submitting}
                        onPress={submit}
                        style={[
                            styles.submitButton,
                            { backgroundColor: CHARM_TEAL.primary },
                            submitting && { opacity: 0.7 },
                        ]}
                    >
                        {submitting ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                            <Text style={styles.submitText}>
                                {answer.attempts > 0
                                    ? 'Try Again'
                                    : 'Check Answer'}
                            </Text>
                        )}
                    </TouchableOpacity>
                ) : null}

                {locked && !isCompleting ? (
                    <TouchableOpacity
                        activeOpacity={0.88}
                        onPress={onNext}
                        style={[styles.submitButton, { backgroundColor: CHARM_TEAL.primary }]}
                    >
                        <Text style={styles.submitText}>
                            {isLast
                                ? isReview
                                    ? 'Finish Review'
                                    : 'Finish & Claim XP'
                                : 'Next Question'}
                        </Text>
                    </TouchableOpacity>
                ) : null}

                {isCompleting ? (
                    <View style={styles.completingRow}>
                        <ActivityIndicator size="small" color={CHARM_TEAL.primary} />
                        <Text
                            style={[
                                styles.completingText,
                                { color: c.onSurfaceVariant },
                            ]}
                        >
                            Calculating your XP reward…
                        </Text>
                    </View>
                ) : null}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.md,
    },
    counterPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 8,
    },
    counter: {
        fontSize: 12,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.2,
    },
    difficultyChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        borderWidth: 1,
    },
    difficultyDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    difficultyText: {
        fontSize: 10.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
    },
    card: {
        padding: spacing.xl,
        borderRadius: 24,
        borderWidth: 1,
    },
    question: {
        marginBottom: spacing.md,
    },
    visualBox: {
        borderRadius: 18,
        borderWidth: 1,
        marginBottom: spacing.md,
        overflow: 'hidden',
    },
    options: {
        gap: spacing.sm,
        marginTop: spacing.xs,
    },
    option: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: 16,
        borderWidth: 1.5,
    },
    optionLetter: {
        width: 30,
        height: 30,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    optionLetterText: {
        fontSize: 13,
        fontFamily: 'Outfit-Bold',
    },
    optionText: {
        flex: 1,
        fontSize: 14.5,
        lineHeight: 20,
    },
    trueFalseRow: {
        flexDirection: 'row',
        gap: spacing.md,
        marginTop: spacing.xs,
    },
    trueFalseButton: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: spacing.lg,
        borderRadius: 16,
        borderWidth: 1.5,
    },
    trueFalseText: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
    },
    inputWrap: {
        borderRadius: 16,
        borderWidth: 1,
        paddingHorizontal: spacing.md,
        marginTop: spacing.xs,
    },
    input: {
        height: 52,
        fontSize: 16,
        fontFamily: 'Outfit-Medium',
    },
    errorText: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Medium',
        marginTop: spacing.sm,
    },
    feedback: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.sm,
        padding: spacing.md,
        borderRadius: 16,
        marginTop: spacing.md,
        borderWidth: 1,
    },
    successFeedback: {
        backgroundColor: 'rgba(16, 185, 129, 0.12)',
        borderColor: 'rgba(16, 185, 129, 0.35)',
    },
    wrongFeedback: {
        backgroundColor: 'rgba(239, 68, 68, 0.08)',
        borderColor: 'rgba(239, 68, 68, 0.25)',
    },
    successTitle: {
        fontSize: 14.5,
        fontFamily: 'Outfit-Bold',
        color: '#059669',
    },
    wrongTitle: {
        fontSize: 14.5,
        fontFamily: 'Outfit-Bold',
        color: '#DC2626',
        marginBottom: 2,
    },
    feedbackSub: {
        fontSize: 12.5,
        fontFamily: 'Outfit-Medium',
        color: '#059669',
        marginTop: 1,
    },
    revealAnswer: {
        fontSize: 20,
        fontFamily: 'Outfit-ExtraBold',
        color: '#0F172A',
        marginTop: 4,
    },
    hintRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 6,
        marginTop: 6,
    },
    hintMdx: {
        flex: 1,
    },
    retryNote: {
        fontSize: 11.5,
        fontFamily: 'Outfit-Medium',
        color: '#64748B',
        marginTop: 6,
    },
    submitButton: {
        marginTop: spacing.lg,
        borderRadius: 14,
        paddingVertical: 15,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: CHARM_TEAL.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
        elevation: 4,
    },
    submitText: {
        fontSize: 15,
        fontFamily: 'Outfit-Bold',
        color: '#FFFFFF',
        letterSpacing: 0.2,
    },
    completingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        marginTop: spacing.lg,
    },
    completingText: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
    },
});
