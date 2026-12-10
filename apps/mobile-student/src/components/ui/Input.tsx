import React, { useState } from 'react';
import {
    View, TextInput as RNTextInput, Text, StyleSheet,
    TextInputProps as RNTextInputProps, ViewStyle, TextStyle, Platform,
} from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { borderRadius, spacing, typography } from '../../theme/tokens';

interface InputProps extends RNTextInputProps {
    label?: string;
    error?: string;
    icon?: React.ReactNode;
    rightIcon?: React.ReactNode;
    containerStyle?: ViewStyle;
}

export const Input: React.FC<InputProps> = ({
    label, error, icon, rightIcon, containerStyle, style, ...props
}) => {
    const { colors } = useTheme();
    const [focused, setFocused] = useState(false);

    return (
        <View style={[styles.container, containerStyle]}>
            {label && (
                <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
            )}
            <View
                style={[
                    styles.inputWrapper,
                    {
                        backgroundColor: colors.inputBg,
                        borderColor: error ? colors.error : focused ? `${colors.brand}80` : 'transparent',
                        borderWidth: 1.5,
                    },
                ]}
            >
                {icon && <View style={styles.icon}>{icon}</View>}
                <RNTextInput
                    {...props}
                    // @ts-ignore
                    style={[
                        styles.input,
                        { 
                            color: colors.textPrimary,
                            backgroundColor: 'transparent',
                        },
                        icon ? { paddingLeft: 0 } as TextStyle : undefined,
                        Platform.OS === 'web' && ({ 
                            outlineStyle: 'none',
                            // Fix for Web Autofill background color and text color issues
                            boxShadow: `0 0 0 30px ${colors.inputBg} inset`,
                            WebkitBoxShadow: `0 0 0 30px ${colors.inputBg} inset`,
                            WebkitTextFillColor: colors.textPrimary,
                        } as any),
                        style,
                    ]}
                    placeholderTextColor={colors.textMuted}
                    onFocus={(e) => {
                        setFocused(true);
                        props.onFocus?.(e);
                    }}
                    onBlur={(e) => {
                        setFocused(false);
                        props.onBlur?.(e);
                    }}
                />
                {rightIcon && <View style={styles.rightIcon}>{rightIcon}</View>}
            </View>
            {error && <Text style={[styles.error, { color: colors.error }]}>{error}</Text>}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        marginBottom: spacing.lg,
    },
    label: {
        fontSize: 13,
        fontWeight: '500',
        marginBottom: spacing.xs,
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 16,
        paddingHorizontal: spacing.md,
    },
    icon: {
        marginRight: spacing.sm,
    },
    rightIcon: {
        marginLeft: spacing.sm,
    },
    input: {
        flex: 1,
        minWidth: 0,
        height: 46,
        fontSize: 15,
        paddingVertical: 0,
        textAlignVertical: 'center',
    },
    error: {
        fontSize: 12,
        marginTop: spacing.xs,
    },
});
