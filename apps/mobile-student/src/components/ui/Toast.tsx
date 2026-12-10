import React, { useEffect, useRef } from 'react';
import { Text, StyleSheet, Animated, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeContext';
import { useUIStore } from '../../stores/uiStore';
import { spacing, borderRadius } from '../../theme/tokens';
import { useResponsiveLayout } from '../../hooks/useResponsiveLayout';

export const Toast: React.FC = () => {
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    const { isDesktop } = useResponsiveLayout();
    const { toast } = useUIStore();
    const opacity = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (toast.visible) {
            opacity.stopAnimation();
            Animated.sequence([
                Animated.timing(opacity, { toValue: 1, duration: 150, useNativeDriver: Platform.OS !== 'web' }),
                Animated.delay(3500),
                Animated.timing(opacity, { toValue: 0, duration: 250, useNativeDriver: Platform.OS !== 'web' }),
            ]).start(({ finished }) => {
                if (finished) {
                    useUIStore.setState((s) => ({ ...s, toast: { message: '', visible: false } }));
                }
            });
        }
    }, [toast.visible, toast.message]);

    if (!toast.visible) return null;

    return (
        <Animated.View
            style={[
                styles.container,
                {
                    bottom: isDesktop ? spacing['3xl'] : (insets.bottom || spacing.xl) + 80,
                    backgroundColor: colors.brand,
                    shadowColor: colors.brand,
                    borderWidth: 1,
                    borderColor: colors.brandLight,
                    opacity,
                },
                isDesktop && styles.desktopContainer,
            ]}
            pointerEvents="none"
        >
            <Text style={[styles.text, { color: '#ffffff' }]}>{toast.message}</Text>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        left: spacing['2xl'],
        right: spacing['2xl'],
        zIndex: 99999,
        elevation: 100,
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.lg,
        borderRadius: borderRadius.full,
        alignItems: 'center',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 12,
    },
    desktopContainer: {
        left: undefined,
        right: undefined,
        alignSelf: 'center',
        width: 420,
        maxWidth: '90%',
    },
    text: {
        fontSize: 14,
        fontWeight: '500',
    },
});
