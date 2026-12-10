import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { borderRadius, spacing } from '../../theme/tokens';

interface BadgeProps {
    text: string;
    variant?: 'default' | 'success' | 'error' | 'warning' | 'info' | 'brand';
    size?: 'sm' | 'md';
    style?: ViewStyle;
}

export const Badge: React.FC<BadgeProps> = ({ text, variant = 'default', size = 'sm', style }) => {
    const { colors } = useTheme();

    const bgMap = {
        default: colors.tertiaryBg,
        success: colors.success + '20',
        error: colors.error + '20',
        warning: colors.warning + '20',
        info: colors.info + '20',
        brand: colors.brand + '20',
    };

    const textColorMap = {
        default: colors.textSecondary,
        success: colors.success,
        error: colors.error,
        warning: colors.warning,
        info: colors.info,
        brand: colors.brand,
    };

    return (
        <View style={[styles.badge, { backgroundColor: bgMap[variant] }, size === 'md' && styles.md, style]}>
            <Text style={[styles.text, { color: textColorMap[variant] }, size === 'md' && styles.mdText]}>
                {text}
            </Text>
        </View>
    );
};

const styles = StyleSheet.create({
    badge: {
        paddingHorizontal: spacing.sm,
        paddingVertical: 2,
        borderRadius: borderRadius.full,
        alignSelf: 'flex-start',
    },
    md: {
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
    },
    text: {
        fontSize: 11,
        fontWeight: '600',
    },
    mdText: {
        fontSize: 13,
    },
});
