import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { borderRadius, shadows, spacing } from '../../theme/tokens';

interface CardProps {
    children: React.ReactNode;
    style?: StyleProp<ViewStyle>;
    title?: string;
    subtitle?: string;
    headerRight?: React.ReactNode;
    noPadding?: boolean;
}

export const Card: React.FC<CardProps> = ({
    children, style, title, subtitle, headerRight, noPadding,
}) => {
    const { colors } = useTheme();

    return (
        <View
            style={[
                styles.card,
                shadows.md,
                {
                    backgroundColor: colors.cardBg,
                    borderColor: colors.border,
                },
                style,
            ]}
        >
            {(title || headerRight) && (
                <View style={styles.header}>
                    <View style={styles.headerText}>
                        {title && (
                            <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
                        )}
                        {subtitle && (
                            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
                        )}
                    </View>
                    {headerRight}
                </View>
            )}
            <View style={noPadding ? undefined : styles.body}>{children}</View>
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        borderRadius: borderRadius.lg,
        borderWidth: 1,
        overflow: 'hidden',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.lg,
        paddingBottom: spacing.sm,
    },
    headerText: {
        flex: 1,
    },
    title: {
        fontSize: 16,
        fontWeight: '600',
    },
    subtitle: {
        fontSize: 13,
        marginTop: 2,
    },
    body: {
        padding: spacing.lg,
    },
});
