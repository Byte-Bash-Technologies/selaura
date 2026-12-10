import React from 'react';
import {
    TouchableOpacity, Text, StyleSheet, ActivityIndicator,
    ViewStyle, TextStyle, TouchableOpacityProps,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../theme/ThemeContext';
import { borderRadius, spacing, typography } from '../../theme/tokens';

interface ButtonProps extends TouchableOpacityProps {
    title: string;
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg';
    loading?: boolean;
    icon?: React.ReactNode;
    fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
    title, variant = 'primary', size = 'md', loading = false,
    icon, fullWidth = false, disabled, style, ...props
}) => {
    const { colors } = useTheme();

    const handlePress = (e: any) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        props.onPress?.(e);
    };

    const bgColors = {
        primary: colors.brand,
        secondary: colors.tertiaryBg,
        outline: 'transparent',
        ghost: 'transparent',
        danger: colors.error,
    };

    const textColors = {
        primary: '#ffffff',
        secondary: colors.textPrimary,
        outline: colors.brand,
        ghost: colors.brand,
        danger: '#ffffff',
    };

    const heights = { sm: 36, md: 44, lg: 52 };
    const fontSizes = { sm: 13, md: 15, lg: 16 };
    const paddings = { sm: spacing.md, md: spacing.lg, lg: spacing.xl };

    return (
        <TouchableOpacity
            {...props}
            onPress={handlePress}
            disabled={disabled || loading}
            activeOpacity={0.8}
            style={[
                styles.base,
                {
                    backgroundColor: bgColors[variant],
                    height: heights[size],
                    paddingHorizontal: paddings[size],
                    borderColor: variant === 'outline' ? colors.brand : 'transparent',
                    borderWidth: variant === 'outline' ? 1.5 : 0,
                    opacity: disabled ? 0.5 : 1,
                },
                fullWidth && styles.fullWidth,
                style as ViewStyle,
            ]}
        >
            {loading ? (
                <ActivityIndicator color={textColors[variant]} size="small" />
            ) : (
                <>
                    {icon && <>{icon}</>}
                    <Text
                        style={[
                            styles.text,
                            {
                                color: textColors[variant],
                                fontSize: fontSizes[size],
                                marginLeft: icon ? spacing.sm : 0,
                            },
                        ]}
                    >
                        {title}
                    </Text>
                </>
            )}
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    base: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 16,
    },
    fullWidth: {
        width: '100%',
    },
    text: {
        fontWeight: '600',
    },
});
