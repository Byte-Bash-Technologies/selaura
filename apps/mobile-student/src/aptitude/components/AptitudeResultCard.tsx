import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CheckCircle } from 'phosphor-react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import type { AptitudeSessionResult } from '../hooks/useAptitudeSession';

interface Props {
    result: AptitudeSessionResult;
    onDismiss: () => void;
    dismissLabel?: string;
}

export const AptitudeResultCard: React.FC<Props> = ({
    result,
    onDismiss,
    dismissLabel = 'Start another session',
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);

    const accuracy =
        result.accuracy_pct != null
            ? `${result.accuracy_pct}%`
            : `${result.correct_count ?? result.score ?? 0}/${result.__total}`;
    const correct =
        result.correct_count ?? result.correctCount ?? result.score ?? 0;
    const xp = result.xp_earned ?? result.xpEarned ?? 0;
    const isContest = result.max_score != null;
    const value = isContest
        ? `${result.score ?? 0}/${result.max_score}`
        : accuracy;
    const note = isContest
        ? `${correct} of ${result.__total} correct${
              result.rank ? ` · Rank #${result.rank}` : ''
          } · ${xp} XP earned`
        : `${correct} of ${result.__total} correct · ${xp} XP earned`;

    return (
        <View
            style={[
                styles.card,
                neuSilkyRaised(
                    isDark,
                    24,
                    isDark
                        ? 'rgba(45, 212, 191, 0.12)'
                        : 'rgba(13, 148, 136, 0.08)',
                ),
                {
                    backgroundColor: isDark ? c.surface : '#FFFFFF',
                    borderColor: isDark
                        ? 'rgba(45, 212, 191, 0.18)'
                        : 'rgba(13, 148, 136, 0.14)',
                },
            ]}
        >
            <View style={styles.icon}>
                <CheckCircle size={30} color="#10B981" weight="fill" />
            </View>
            <Text style={[styles.title, { color: c.onSurface }]}>
                {isContest ? 'Contest submitted' : 'Session complete'}
            </Text>
            <Text style={[styles.value, { color: c.primary }]}>{value}</Text>
            <Text style={[styles.note, { color: c.onSurfaceVariant }]}>
                {note}
            </Text>
            {result.__auto ? (
                <Text style={[styles.auto, { color: c.onSurfaceVariant }]}>
                    Time ran out — your answers were submitted automatically.
                </Text>
            ) : null}
            <TouchableOpacity
                style={[styles.button, { borderColor: c.primary }]}
                onPress={onDismiss}
            >
                <Text style={[styles.buttonText, { color: c.primary }]}>
                    {dismissLabel}
                </Text>
            </TouchableOpacity>
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        alignItems: 'center',
        paddingVertical: spacing['2xl'],
        paddingHorizontal: spacing.lg,
        borderRadius: 24,
        borderWidth: 1,
    },
    icon: {
        width: 68,
        height: 68,
        borderRadius: 34,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(16,185,129,0.14)',
        borderWidth: 2,
        borderColor: 'rgba(16,185,129,0.35)',
        marginBottom: spacing.sm,
    },
    title: { fontSize: 18, fontFamily: 'Outfit-ExtraBold' },
    value: {
        fontSize: 40,
        lineHeight: 46,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -1,
        marginTop: 2,
    },
    note: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        textAlign: 'center',
        marginTop: 2,
    },
    auto: {
        fontSize: 12,
        fontFamily: 'Outfit-Regular',
        textAlign: 'center',
        marginTop: spacing.sm,
        maxWidth: 360,
    },
    button: {
        marginTop: spacing.md,
        minHeight: 44,
        borderRadius: 12,
        borderWidth: 1,
        paddingHorizontal: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    buttonText: { fontSize: 12.5, fontFamily: 'Outfit-Bold' },
});
