import React, { useEffect, useRef } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, TouchableOpacity, Animated , Platform, Image, ImageSourcePropType } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuRaised, neuInset, neuSilkyRaised } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { AlertCircle, RefreshCw, Inbox } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { NoDataIllustration } from './NoDataIllustration';

interface LoadingViewProps {
    message?: string;
}

export const LoadingView: React.FC<LoadingViewProps> = ({ message = 'Loading...' }) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    return (
        <View style={[styles.center, { backgroundColor: c.bg }]}>
            <ActivityIndicator size="large" color={c.primary} />
            <Text style={[styles.message, { color: c.onSurfaceVariant }]}>{message}</Text>
        </View>
    );
};

interface ErrorViewProps {
    message?: string;
    onRetry?: () => void;
}

export const ErrorView: React.FC<ErrorViewProps> = ({
    message = 'Something went wrong', onRetry,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    return (
        <View style={styles.center}>
            <AlertCircle size={48} color={c.error} />
            <Text style={[styles.errorTitle, { color: c.onSurface }]}>Oops!</Text>
            <Text style={[styles.message, { color: c.onSurfaceVariant }]}>{message}</Text>
            {onRetry && (
                <TouchableOpacity
                    style={[styles.retryButton, { backgroundColor: c.primary }]}
                    onPress={onRetry}
                    activeOpacity={0.8}
                >
                    <RefreshCw size={16} color="#fff" />
                    <Text style={styles.retryText}>Try Again</Text>
                </TouchableOpacity>
            )}
        </View>
    );
};

interface EmptyViewProps {
    title?: string;
    message?: string;
    icon?: React.ReactNode;
    image?: ImageSourcePropType;
    action?: React.ReactNode;
}

export const EmptyView: React.FC<EmptyViewProps> = ({
    title = 'Create Your Classes Now!',
    message,
    icon,
    image,
    action,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    // Illustrated empty state: no card — just the picture, text and CTA button.
    if (image) {
        return (
            <View style={[styles.center, styles.centerBare]}>
                <Image source={image} style={styles.emptyImageLarge} resizeMode="contain" />
                <Text style={[styles.emptyTitleLarge, { color: c.onSurface }]}>{title}</Text>
                {/* <Text style={[styles.message, { color: c.onSurfaceVariant }]}>{message}</Text> */}
                {action && <View style={{ marginTop: spacing.xl, alignItems: 'center' }}>{action}</View>}
            </View>
        );
    }
    return (
        <View style={[styles.center, neuRaised(isDark, 20), { backgroundColor: c.surface, borderWidth: 0, shadowOpacity: 0, width: '100%', maxWidth: 680, alignSelf: 'center', marginVertical: 'auto' }]}>
            {icon ? (
                icon
            ) : (
                <NoDataIllustration width={340} height={227} style={{ marginBottom: spacing.md }} />
            )}
            <Text style={[styles.emptyTitle, { color: c.onSurface }]}>{title}</Text>
            {message ? <Text style={[styles.message, { color: c.onSurfaceVariant, maxWidth: 440 }]}>{message}</Text> : null}
            {action && <View style={{ marginTop: spacing.lg, width: '100%', alignItems: 'center' }}>{action}</View>}
        </View>
    );
};

/** Modern neu-themed CTA button for illustrated empty states. */
export const EmptyCTAButton: React.FC<{ title: string; icon?: React.ReactNode; onPress: () => void }> = ({
    title, icon, onPress,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    return (
        <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                onPress();
            }}
            style={[
                neuSilkyRaised(isDark, 18),
                {
                    backgroundColor: c.primary,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingVertical: spacing.lg,
                    paddingHorizontal: spacing['3xl'],
                },
            ]}
        >
            {icon}
            <Text style={{ fontSize: 16, fontFamily: 'Outfit-Bold', color: '#fff', marginLeft: icon ? spacing.sm : 0 }}>
                {title}
            </Text>
        </TouchableOpacity>
    );
};

const PulsingBlock = ({ width, height, style, rounded = false, c }: { width?: number | string; height: number; style?: any; rounded?: boolean; c: ReturnType<typeof useNeuColors> }) => {    const opacity = useRef(new Animated.Value(0.3)).current;
    useEffect(() => {
        const anim = Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, { toValue: 0.7, duration: 900, useNativeDriver: Platform.OS !== 'web' }),
                Animated.timing(opacity, { toValue: 0.3, duration: 900, useNativeDriver: Platform.OS !== 'web' }),
            ]),
        );
        anim.start();
        return () => anim.stop();
    }, []);
    return <Animated.View style={[{ width, height, borderRadius: rounded ? 999 : 6, backgroundColor: c.skeleton, opacity }, style]} />;
};

export const ClassListSkeleton: React.FC<{ isDark: boolean }> = ({ isDark }) => {
    const c = useNeuColors(isDark);
    return (
        <View style={{ flex: 1, backgroundColor: c.bg }}>
            <View style={[neuRaised(isDark, 12), { alignItems: 'center', marginHorizontal: spacing.xl, marginTop: spacing.md, marginBottom: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <PulsingBlock width={20} height={20} rounded c={c} />
                    <PulsingBlock width={120} height={18} c={c} />
                </View>
            </View>
            <View style={{ paddingHorizontal: spacing.lg, flex: 1 }}>
                {[0, 1, 2].map(i => (
                    <View key={i} style={[neuRaised(isDark, 16), { padding: spacing.lg, marginBottom: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md, opacity: isDark ? 0.15 : 1 }]}>
                        <View style={[neuInset(isDark, 12), { width: 48, height: 48, backgroundColor: c.skeleton, borderRadius: 12 }]} />
                        <View style={{ flex: 1 }}>
                            <PulsingBlock width="70%" height={14} style={{ marginBottom: 8 }} c={c} />
                            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                                <PulsingBlock width={50} height={10} rounded c={c} />
                                <PulsingBlock width={70} height={10} rounded c={c} />
                            </View>
                        </View>
                        <PulsingBlock width={16} height={16} c={c} />
                    </View>
                ))}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: spacing['3xl'],
    },
    centerBare: {
        backgroundColor: 'transparent',
        paddingTop: spacing.sm,
    },
    message: {
        fontSize: 14,
        textAlign: 'center',
        marginTop: spacing.sm,
    },
    errorTitle: {
        fontSize: 20,
        fontWeight: '700',
        marginTop: spacing.lg,
    },
    emptyTitle: {
        fontSize: 18,
        fontWeight: '600',
        marginTop: spacing.lg,
    },
    emptyImage: {
        width: 180,
        height: 180,
        borderRadius: 24,
    },
    emptyImageLarge: {
        width: 300,
        height: 300,
        borderRadius: 40,
    },
    emptyTitleLarge: {
        fontSize: 20,
        fontWeight: '700',
        marginTop: spacing.xl,
        textAlign: 'center',
    },
    retryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.md,
        borderRadius: 10,
        marginTop: spacing.xl,
        gap: spacing.sm,
    },
    retryText: {
        color: '#fff',
        fontWeight: '600',
        fontSize: 14,
    },
});
