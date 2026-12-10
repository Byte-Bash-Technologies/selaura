import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated , Platform} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';

interface TypingIndicatorProps {
    userNames: string[];
}

const BounceDot: React.FC<{ delay: number; color: string }> = ({ delay, color }) => {
    const anim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const bounce = Animated.loop(
            Animated.sequence([
                Animated.delay(delay),
                Animated.timing(anim, { toValue: -5, duration: 300, useNativeDriver: Platform.OS !== 'web' }),
                Animated.timing(anim, { toValue: 0, duration: 300, useNativeDriver: Platform.OS !== 'web' }),
                Animated.delay(600),
            ])
        );
        bounce.start();
        return () => bounce.stop();
    }, [anim, delay]);

    return (
        <Animated.View
            style={[
                styles.dot,
                { backgroundColor: color, transform: [{ translateY: anim }] },
            ]}
        />
    );
};

export const TypingIndicator: React.FC<TypingIndicatorProps> = ({ userNames }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);

    if (userNames.length === 0) return null;

    const text =
        userNames.length === 1
            ? `${userNames[0]} is typing`
            : userNames.length === 2
                ? `${userNames[0]} & ${userNames[1]} are typing`
                : `${userNames[0]} +${userNames.length - 1} others are typing`;

    return (
        <View style={styles.wrapper}>
            <View style={[styles.bubble, { backgroundColor: isDark ? 'rgba(45,212,191,0.08)' : 'rgba(13,148,136,0.06)', borderColor: isDark ? 'rgba(45,212,191,0.2)' : 'rgba(13,148,136,0.15)' }]}>
                <View style={styles.dotsRow}>
                    <BounceDot delay={0} color={c.primary} />
                    <BounceDot delay={150} color={c.primary} />
                    <BounceDot delay={300} color={c.primary} />
                </View>
                <Text style={[styles.text, { color: c.secondary }]}>{text}</Text>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    wrapper: {
        paddingHorizontal: spacing.md,
        paddingBottom: spacing.xs,
    },
    bubble: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs + 2,
        borderRadius: 20,
        borderWidth: 1,
        gap: spacing.sm,
    },
    dotsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        height: 16,
    },
    dot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    text: { fontSize: 12, fontStyle: 'italic', fontWeight: '500' },
});
