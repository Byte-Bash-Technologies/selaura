import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CheckCircle } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import type { AptitudeFormula } from '../types';
import { getFormulaSandbox } from '../utils/formulaSandbox';

/**
 * Expanded formula detail: explanation, live sandbox and quick self-check.
 * Mount it only for the expanded row so its sandbox state resets naturally.
 */
export const FormulaStudio = ({ formula }: { formula: AptitudeFormula }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const sandbox = getFormulaSandbox(formula);
    const [sandboxA, setSandboxA] = useState(sandbox.defaultA);
    const [sandboxB, setSandboxB] = useState(sandbox.defaultB);
    const [quizChoice, setQuizChoice] = useState<number | null>(null);

    // The quick-check options change with the sandbox inputs, so clear the
    // previous answer whenever the inputs move.
    useEffect(() => {
        setQuizChoice(null);
    }, [sandboxA, sandboxB]);

    const calculation = sandbox.calculate(sandboxA, sandboxB);
    const quizOptions = [
        calculation.result,
        'Not enough information',
        'Try a different formula',
    ];

    return (
        <View
            style={[
                styles.studio,
                {
                    borderTopColor: c.outlineVariant,
                    backgroundColor: isDark ? c.bg : '#F7FBFA',
                },
            ]}
        >
            <View
                style={[
                    styles.panel,
                    {
                        borderColor: c.outlineVariant,
                        backgroundColor: c.surface,
                    },
                ]}
            >
                <Text style={[styles.sectionLabel, { color: c.primary }]}>
                    Understand the method
                </Text>
                <Text style={[styles.sectionText, { color: c.onSurface }]}>
                    {formula.explanation ??
                        'Identify the values, substitute them, and calculate carefully.'}
                </Text>
                {formula.example ? (
                    <View
                        style={[
                            styles.exampleBox,
                            {
                                backgroundColor: c.surfaceContainer,
                                borderColor: c.outlineVariant,
                            },
                        ]}
                    >
                        <Text
                            style={[
                                styles.sectionLabel,
                                { color: c.onSurfaceVariant },
                            ]}
                        >
                            Worked example
                        </Text>
                        <Text
                            style={[styles.sectionText, { color: c.onSurface }]}
                        >
                            {formula.example}
                        </Text>
                    </View>
                ) : null}
            </View>

            <View
                style={[
                    styles.panel,
                    {
                        borderColor: c.outlineVariant,
                        backgroundColor: c.surface,
                    },
                ]}
            >
                <View style={styles.readout}>
                    <Text
                        style={[
                            styles.sectionLabel,
                            { color: c.onSurfaceVariant },
                        ]}
                    >
                        Interactive sandbox
                    </Text>
                    <View
                        style={[
                            styles.liveBadge,
                            { backgroundColor: `${c.primary}12` },
                        ]}
                    >
                        <Text
                            style={[
                                styles.liveBadgeText,
                                { color: c.primary },
                            ]}
                        >
                            Live
                        </Text>
                    </View>
                </View>

                {[
                    {
                        key: 'a' as const,
                        label: sandbox.labelA,
                        value: sandboxA,
                        unit: sandbox.unitA,
                        step: sandbox.stepA,
                    },
                    {
                        key: 'b' as const,
                        label: sandbox.labelB,
                        value: sandboxB,
                        unit: sandbox.unitB,
                        step: sandbox.stepB,
                    },
                ].map((input) => (
                    <View
                        key={input.key}
                        style={[
                            styles.sandboxControl,
                            {
                                backgroundColor: c.surfaceContainer,
                                borderColor: c.outlineVariant,
                            },
                        ]}
                    >
                        <View style={styles.readout}>
                            <Text
                                style={[
                                    styles.sectionText,
                                    { color: c.onSurface },
                                ]}
                            >
                                {input.label}
                            </Text>
                            <Text
                                style={[
                                    styles.sandboxValue,
                                    { color: c.primary },
                                ]}
                            >
                                {input.value}
                                {input.unit ? ` ${input.unit}` : ''}
                            </Text>
                        </View>
                        <View style={styles.stepperRow}>
                            <TouchableOpacity
                                accessibilityRole="button"
                                accessibilityLabel={`Decrease ${input.label}`}
                                onPress={() =>
                                    input.key === 'a'
                                        ? setSandboxA((value) =>
                                              Math.max(1, value - input.step),
                                          )
                                        : setSandboxB((value) =>
                                              Math.max(1, value - input.step),
                                          )
                                }
                                style={[
                                    styles.stepperButton,
                                    { borderColor: c.outlineVariant },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.stepperText,
                                        { color: c.onSurface },
                                    ]}
                                >
                                    −
                                </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                accessibilityRole="button"
                                accessibilityLabel={`Increase ${input.label}`}
                                onPress={() =>
                                    input.key === 'a'
                                        ? setSandboxA((value) => value + input.step)
                                        : setSandboxB((value) => value + input.step)
                                }
                                style={[
                                    styles.stepperButton,
                                    { borderColor: c.outlineVariant },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.stepperText,
                                        { color: c.onSurface },
                                    ]}
                                >
                                    +
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                ))}

                <View
                    style={[
                        styles.sandboxResult,
                        {
                            backgroundColor: `${c.primary}12`,
                            borderColor: `${c.primary}35`,
                        },
                    ]}
                >
                    <Text
                        style={[
                            styles.sectionLabel,
                            { color: c.onSurfaceVariant },
                        ]}
                    >
                        Result
                    </Text>
                    <Text
                        style={[
                            styles.sandboxResultText,
                            { color: c.primary },
                        ]}
                    >
                        {calculation.result}
                    </Text>
                    <Text style={[styles.sectionText, { color: c.onSurface }]}>
                        {calculation.method}
                    </Text>
                </View>
            </View>

            <View
                style={[
                    styles.panel,
                    {
                        borderColor: c.outlineVariant,
                        backgroundColor: c.surface,
                    },
                ]}
            >
                <Text
                    style={[
                        styles.sectionLabel,
                        { color: c.onSurfaceVariant },
                    ]}
                >
                    Quick check
                </Text>
                <Text style={[styles.quizQuestion, { color: c.onSurface }]}>
                    {sandbox.question(sandboxA, sandboxB)}
                </Text>
                {quizOptions.map((option, index) => {
                    const selected = quizChoice === index;
                    const right = quizChoice !== null && index === 0;
                    const wrong = selected && index !== 0;
                    return (
                        <TouchableOpacity
                            key={option}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            onPress={() => setQuizChoice(index)}
                            style={[
                                styles.quizOption,
                                {
                                    borderColor: right
                                        ? '#10B981'
                                        : wrong
                                          ? '#EF4444'
                                          : c.outlineVariant,
                                    backgroundColor: right
                                        ? 'rgba(16,185,129,0.10)'
                                        : wrong
                                          ? 'rgba(239,68,68,0.08)'
                                          : c.surfaceContainer,
                                },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.sectionText,
                                    { color: c.onSurface },
                                ]}
                            >
                                {option}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
                {quizChoice !== null ? (
                    <View
                        style={[
                            styles.solutionBox,
                            {
                                backgroundColor:
                                    quizChoice === 0
                                        ? 'rgba(16,185,129,0.12)'
                                        : 'rgba(239,68,68,0.10)',
                                borderColor:
                                    quizChoice === 0 ? '#10B981' : '#EF4444',
                            },
                        ]}
                    >
                        <CheckCircle
                            size={18}
                            color={quizChoice === 0 ? '#10B981' : '#EF4444'}
                            weight="fill"
                        />
                        <Text
                            style={[
                                styles.solutionText,
                                { color: c.onSurface },
                            ]}
                        >
                            {quizChoice === 0
                                ? `Correct! ${calculation.method}`
                                : `Not quite. ${calculation.method}`}
                        </Text>
                    </View>
                ) : null}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    studio: {
        borderTopWidth: 1,
        padding: 14,
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    panel: {
        flexGrow: 1,
        flexBasis: 260,
        minWidth: 220,
        borderWidth: 1,
        borderRadius: 14,
        padding: 14,
        gap: 10,
    },
    sectionLabel: {
        fontSize: 11,
        textTransform: 'uppercase',
        fontFamily: 'Outfit-Bold',
    },
    sectionText: { fontSize: 13, lineHeight: 20, fontFamily: 'Outfit-Regular' },
    exampleBox: { borderWidth: 1, borderRadius: 14, padding: spacing.md },
    readout: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: spacing.md,
    },
    liveBadge: {
        height: 22,
        borderRadius: 999,
        paddingHorizontal: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    liveBadgeText: { fontSize: 10, fontFamily: 'Outfit-Bold' },
    sandboxControl: {
        borderWidth: 1,
        borderRadius: 14,
        padding: spacing.md,
    },
    sandboxValue: { fontSize: 16, fontFamily: 'Outfit-ExtraBold' },
    stepperRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 7,
        marginTop: spacing.sm,
    },
    stepperButton: {
        width: 40,
        height: 36,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepperText: {
        fontSize: 20,
        lineHeight: 22,
        fontFamily: 'Outfit-Bold',
    },
    sandboxResult: {
        borderWidth: 1,
        borderRadius: 14,
        padding: spacing.md,
        gap: 5,
    },
    sandboxResultText: {
        fontSize: 20,
        lineHeight: 26,
        fontFamily: 'Outfit-ExtraBold',
    },
    quizQuestion: {
        fontSize: 15,
        lineHeight: 22,
        fontFamily: 'Outfit-Bold',
    },
    quizOption: {
        minHeight: 48,
        borderWidth: 1,
        borderRadius: 14,
        paddingHorizontal: spacing.md,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    solutionBox: {
        borderWidth: 1,
        borderRadius: 14,
        padding: spacing.md,
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.sm,
    },
    solutionText: {
        flex: 1,
        fontSize: 13,
        lineHeight: 20,
        fontFamily: 'Outfit-Medium',
    },
});
