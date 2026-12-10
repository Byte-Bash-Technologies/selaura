import React from 'react';
import {
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { CheckCircle } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import type { AptitudeFeatureQuestion } from '../types';
import { AptitudeMdx } from './AptitudeMdx';

interface Props {
    question: AptitudeFeatureQuestion;
    index: number;
    answer: string;
    onChange: (value: string) => void;
}

/**
 * One question inside a practice / mock / contest / speed session.
 * Presentation only: the parent owns answers and timing.
 */
export const AptitudeQuestionCard: React.FC<Props> = ({
    question,
    index,
    answer,
    onChange,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);

    const options = Array.isArray(question.options) ? question.options : [];
    const type =
        question.question_type ??
        (options.length > 0 ? 'multiple_choice' : 'fill_in_the_blank');
    const showOptions = type === 'multiple_choice' && options.length > 0;
    const showTrueFalse = type === 'true_false';
    const showInput = !showOptions && !showTrueFalse;

    const cardStyle = [
        styles.card,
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

    const optionStyle = (selected: boolean) => [
        styles.option,
        {
            borderColor: selected ? c.primary : c.outlineVariant,
            backgroundColor: selected
                ? `${c.primary}12`
                : isDark
                  ? 'rgba(255,255,255,0.02)'
                  : '#FFFFFF',
        },
    ];

    return (
        <View style={[cardStyle, styles.questionCard]}>
            <View style={styles.questionTop}>
                <Text style={[styles.questionNumber, { color: c.primary }]}>
                    Question {index + 1}
                </Text>
                {answer.trim() ? (
                    <View style={styles.answeredChip}>
                        <CheckCircle size={12} color="#10B981" weight="fill" />
                        <Text
                            style={[
                                styles.answeredText,
                                { color: isDark ? '#34D399' : '#059669' },
                            ]}
                        >
                            Answered
                        </Text>
                    </View>
                ) : null}
            </View>

            <AptitudeMdx
                source={question.question_text}
                variant="question"
                accentColor={c.primary}
                textStyle={styles.questionText}
                style={styles.questionMdx}
            />

            {showOptions
                ? options.map((option, optionIndex) => {
                      const selected = answer === option;
                      return (
                          <TouchableOpacity
                              key={`${question.id}-${optionIndex}`}
                              activeOpacity={0.85}
                              accessibilityRole="button"
                              accessibilityState={{ selected }}
                              onPress={() => onChange(option)}
                              style={optionStyle(selected)}
                          >
                              <View
                                  style={[
                                      styles.optionDot,
                                      {
                                          borderColor: selected
                                              ? c.primary
                                              : c.outlineVariant,
                                          backgroundColor: selected
                                              ? c.primary
                                              : 'transparent',
                                      },
                                  ]}
                              />
                              <Text
                                  style={[
                                      styles.optionText,
                                      { color: c.onSurface },
                                  ]}
                              >
                                  {option}
                              </Text>
                          </TouchableOpacity>
                      );
                  })
                : null}

            {showTrueFalse ? (
                <View style={styles.trueFalseRow}>
                    {['True', 'False'].map((option) => {
                        const selected = answer === option;
                        return (
                            <TouchableOpacity
                                key={option}
                                activeOpacity={0.85}
                                accessibilityRole="button"
                                accessibilityState={{ selected }}
                                onPress={() => onChange(option)}
                                style={[
                                    styles.trueFalseButton,
                                    {
                                        borderColor: selected
                                            ? c.primary
                                            : c.outlineVariant,
                                        backgroundColor: selected
                                            ? `${c.primary}12`
                                            : isDark
                                              ? 'rgba(255,255,255,0.02)'
                                              : '#FFFFFF',
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.trueFalseText,
                                        { color: c.onSurface },
                                    ]}
                                >
                                    {option}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            ) : null}

            {showInput ? (
                <View
                    style={[
                        styles.inputWrap,
                        {
                            borderColor: c.outlineVariant,
                            backgroundColor: isDark
                                ? 'rgba(255,255,255,0.03)'
                                : '#F7FCFB',
                        },
                    ]}
                >
                    <TextInput
                        value={answer}
                        onChangeText={onChange}
                        placeholder="Type your answer"
                        placeholderTextColor={c.onSurfaceVariant}
                        autoCapitalize="none"
                        autoCorrect={false}
                        returnKeyType="done"
                        style={[styles.input, { color: c.onSurface }]}
                    />
                </View>
            ) : null}
        </View>
    );
};

const styles = StyleSheet.create({
    card: { padding: spacing.lg, borderRadius: 20, borderWidth: 1 },
    questionCard: { width: '100%', minHeight: 0 },
    questionTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 5,
    },
    questionNumber: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.8,
        textTransform: 'uppercase',
    },
    answeredChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 6,
        backgroundColor: 'rgba(16,185,129,0.12)',
    },
    answeredText: { fontSize: 10.5, fontFamily: 'Outfit-Bold' },
    questionMdx: {
        marginBottom: spacing.sm,
    },
    questionText: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
        lineHeight: 23,
    },
    option: {
        minHeight: 48,
        borderRadius: 14,
        borderWidth: 1.5,
        marginTop: 7,
        paddingHorizontal: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    optionDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5 },
    optionText: { flex: 1, fontSize: 13.5, fontFamily: 'Outfit-Medium' },
    trueFalseRow: {
        flexDirection: 'row',
        gap: spacing.md,
        marginTop: spacing.xs,
    },
    trueFalseButton: {
        flex: 1,
        minHeight: 50,
        borderRadius: 14,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
    },
    trueFalseText: { fontSize: 15, fontFamily: 'Outfit-Bold' },
    inputWrap: {
        borderRadius: 14,
        borderWidth: 1.5,
        paddingHorizontal: spacing.md,
        marginTop: spacing.xs,
    },
    input: { height: 50, fontSize: 16, fontFamily: 'Outfit-Medium' },
});
