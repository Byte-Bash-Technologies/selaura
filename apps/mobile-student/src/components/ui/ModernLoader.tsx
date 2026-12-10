import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions, Platform } from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withTiming,
    withSequence,
    withDelay,
    Easing,
} from 'react-native-reanimated';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised, neuInset, neuLiquefiedBead } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { Brain, BookmarkSimple, ChatCircle, Student, BookOpen } from 'phosphor-react-native';
import { SelauraLogo } from './SelauraLogo';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface ModernLoaderProps {
    type?: 'spinner' | 'page' | 'skeleton-list' | 'skeleton-chat' | 'skeleton-exam';
    message?: string;
}

export const ModernLoader: React.FC<ModernLoaderProps> = ({
    type = 'page',
    message,
}) => {
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);

    // Shared values for Animations
    const rotateSpinner = useSharedValue(0);
    const pulseLogo = useSharedValue(0.9);
    const textOpacity = useSharedValue(0.4);
    const pulseBead = useSharedValue(0.5);

    // Skeleton shimmer/pulse values
    const shimmerValue = useSharedValue(0.3);

    useEffect(() => {
        // Continuous rotation for spinner
        rotateSpinner.value = withRepeat(
            withTiming(360, { duration: 1800, easing: Easing.bezier(0.4, 0, 0.2, 1) }),
            -1,
            false
        );

        // Core pulsing animation
        pulseLogo.value = withRepeat(
            withSequence(
                withTiming(1.1, { duration: 900, easing: Easing.inOut(Easing.ease) }),
                withTiming(0.9, { duration: 900, easing: Easing.inOut(Easing.ease) })
            ),
            -1,
            true
        );

        pulseBead.value = withRepeat(
            withSequence(
                withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) }),
                withTiming(0.5, { duration: 900, easing: Easing.inOut(Easing.ease) })
            ),
            -1,
            true
        );

        // Slow pulsing message text
        textOpacity.value = withRepeat(
            withSequence(
                withTiming(1, { duration: 1000 }),
                withTiming(0.4, { duration: 1000 })
            ),
            -1,
            true
        );

        // Shimmer loading pulse for skeleton view
        shimmerValue.value = withRepeat(
            withSequence(
                withTiming(0.85, { duration: 750, easing: Easing.inOut(Easing.ease) }),
                withTiming(0.3, { duration: 750, easing: Easing.inOut(Easing.ease) })
            ),
            -1,
            true
        );
    }, []);

    // Animated styles
    const spinnerStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${rotateSpinner.value}deg` }],
    }));

    const logoPulseStyle = useAnimatedStyle(() => ({
        transform: [{ scale: pulseLogo.value }],
    }));

    const beadPulseStyle = useAnimatedStyle(() => ({
        transform: [{ scale: pulseBead.value }],
    }));

    const textStyle = useAnimatedStyle(() => ({
        opacity: textOpacity.value,
    }));

    const skeletonStyle = useAnimatedStyle(() => ({
        opacity: shimmerValue.value,
    }));

    const activeColor = isDark ? '#4DB6AC' : '#1E8C81';

    // ─── RENDER HELPER SKELETON BLOCKS ───
    const ShimmerBlock = ({ w, h, rounded = false, style }: { w: number | string; h: number; rounded?: boolean; style?: any }) => (
        <Animated.View
            style={[
                skeletonStyle,
                {
                    width: w,
                    height: h,
                    borderRadius: rounded ? 999 : 8,
                    backgroundColor: c.skeleton,
                },
                style,
            ]}
        />
    );

    // ─── 1. FULL PAGE BRAND LOADERS ───
    if (type === 'page' || type === 'spinner') {
        const titleText = message || (type === 'page' ? 'Loading Selaura...' : 'Syncing updates...');
        return (
            <View style={[styles.centeredContainer, { backgroundColor: c.bg }]}>
                {/* Neumorphic Glowing Ring Holder */}
                <View style={[neuSilkyRaised(isDark, 32), styles.glassCard]}>
                    <View style={[neuInset(isDark, 999), styles.spinnerTrack]}>

                        {/* Orbiting Beads Ring */}
                        <Animated.View style={[styles.spinnerRing, spinnerStyle]}>
                            {/* Accent Orbital Bead 1 */}
                            <Animated.View style={[
                                styles.bead,
                                beadPulseStyle,
                                { backgroundColor: activeColor, top: 0, left: 24 }
                            ]} />
                            {/* Accent Orbital Bead 2 */}
                            <Animated.View style={[
                                styles.bead,
                                beadPulseStyle,
                                { backgroundColor: '#F59E0B', bottom: 12, right: 6 }
                            ]} />
                            {/* Accent Orbital Bead 3 */}
                            <Animated.View style={[
                                styles.bead,
                                beadPulseStyle,
                                { backgroundColor: '#10B981', bottom: 8, left: 10 }
                            ]} />
                        </Animated.View>

                        {/* Central Pulsing Branding Bead */}
                        <Animated.View style={[neuLiquefiedBead(isDark, 64), logoPulseStyle, styles.centerBead, { borderWidth: 0 }]}>
                            <SelauraLogo size={42} />
                        </Animated.View>

                    </View>

                    {/* Progress / Status Messaging */}
                    <Animated.Text style={[styles.loadingLabel, textStyle, { color: c.onSurface }]}>
                        {titleText}
                    </Animated.Text>

                    {/* Sub text indicators */}
                    <Text style={[styles.loadingSubText, { color: c.onSurfaceVariant }]}>
                        Teacher Dashboard Space
                    </Text>
                </View>
            </View>
        );
    }

    // ─── 2. SKELETON PREVIEW LIST (Perfect swap for regular lists) ───
    if (type === 'skeleton-list') {
        return (
            <View style={[styles.listContainer, { backgroundColor: c.bg }]}>
                {/* Header simulated card */}
                <View style={[neuSilkyRaised(isDark, 16), styles.skeletonHeader]}>
                    <ShimmerBlock w="30%" h={14} />
                    <ShimmerBlock w="60%" h={10} style={{ marginTop: spacing.xs }} />
                </View>

                {/* Staggered Row Lists */}
                {[1, 2, 3].map((item) => (
                    <View key={item} style={[neuSilkyRaised(isDark, 16), styles.skeletonRowCard]}>
                        <View style={[neuInset(isDark, 12), styles.skeletonIconBead]}>
                            <View style={{ width: 24, height: 24, backgroundColor: c.skeleton, borderRadius: 6 }} />
                        </View>
                        <View style={{ flex: 1, gap: 6 }}>
                            <ShimmerBlock w="85%" h={14} />
                            <View style={{ flexDirection: 'row', gap: 6 }}>
                                <ShimmerBlock w={50} h={10} rounded />
                                <ShimmerBlock w={70} h={10} rounded />
                            </View>
                        </View>
                        <ShimmerBlock w={16} h={16} rounded style={{ marginLeft: 8 }} />
                    </View>
                ))}
            </View>
        );
    }

    // ─── 3. CHAT COMPACT SKELETON (For quick rendering messages) ───
    if (type === 'skeleton-chat') {
        return (
            <View style={[styles.listContainer, { backgroundColor: c.bg }]}>
                {/* Top bar loading space */}
                <View style={{ gap: spacing.md, paddingVertical: spacing.md }}>
                    {[1, 2, 3, 4].map((item) => {
                        const isEven = item % 2 === 0;
                        return (
                            <View
                                key={item}
                                style={[
                                    styles.chatBubbleContainer,
                                    isEven ? { justifyContent: 'flex-end' } : { justifyContent: 'flex-start' }
                                ]}
                            >
                                {!isEven && <ShimmerBlock w={32} h={32} rounded style={{ marginRight: 8 }} />}
                                <View
                                    style={[
                                        neuSilkyRaised(isDark, 16),
                                        styles.chatBubbleSkeleton,
                                        isEven
                                            ? { backgroundColor: isDark ? 'rgba(77, 182, 172, 0.12)' : 'rgba(30, 140, 129, 0.08)' }
                                            : { backgroundColor: c.surface }
                                    ]}
                                >
                                    <ShimmerBlock w={isEven ? 140 : 200} h={12} style={{ marginBottom: 6 }} />
                                    <ShimmerBlock w={isEven ? 90 : 130} h={10} />
                                </View>
                            </View>
                        );
                    })}
                </View>
            </View>
        );
    }

    // ─── 4. EXAM AI MODE SKELETON ───
    if (type === 'skeleton-exam') {
        return (
            <View style={[styles.listContainer, { backgroundColor: c.bg }]}>
                <View style={[neuSilkyRaised(isDark, 20), styles.examTitleCard]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <SelauraLogo size={32} />
                        <View style={{ flex: 1 }}>
                            <ShimmerBlock w="60%" h={16} />
                            <ShimmerBlock w="30%" h={10} style={{ marginTop: 4 }} />
                        </View>
                    </View>
                </View>

                <Text style={[styles.labelSkeleton, { color: c.secondary }]}>AI-POWERED PREPARATION</Text>

                <View style={[neuSilkyRaised(isDark, 16), { padding: spacing.lg, gap: 12 }]}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <ShimmerBlock w="40%" h={14} />
                        <ShimmerBlock w="20%" h={14} />
                    </View>
                    <View style={[neuInset(isDark, 10), { height: 12, width: '100%', overflow: 'hidden' }]}>
                        <ShimmerBlock w="65%" h={12} rounded style={{ backgroundColor: activeColor + '80' }} />
                    </View>
                    <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
                        <View style={{ flex: 1 }}>
                            <ShimmerBlock w="100%" h={34} rounded />
                        </View>
                        <View style={{ flex: 1 }}>
                            <ShimmerBlock w="100%" h={34} rounded />
                        </View>
                    </View>
                </View>
            </View>
        );
    }

    return null;
};

const styles = StyleSheet.create({
    centeredContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.xl,
    },
    listContainer: {
        flex: 1,
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.md,
    },
    glassCard: {
        width: SCREEN_WIDTH * 0.8,
        maxWidth: 320,
        paddingVertical: spacing['3xl'],
        paddingHorizontal: spacing.xl,
        justifyContent: 'center',
        alignItems: 'center',
    },
    spinnerTrack: {
        width: 104,
        height: 104,
        borderRadius: 52,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: spacing.xl,
    },
    spinnerRing: {
        position: 'absolute',
        width: 80,
        height: 80,
        borderRadius: 40,
        justifyContent: 'center',
        alignItems: 'center',
    },
    centerBead: {
        position: 'absolute',
    },
    bead: {
        position: 'absolute',
        width: 10,
        height: 10,
        borderRadius: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 3,
        elevation: 2,
    },
    loadingLabel: {
        fontSize: 16,
        fontWeight: '700',
        textAlign: 'center',
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.2,
        marginBottom: 6,
    },
    loadingSubText: {
        fontSize: 11,
        fontWeight: '600',
        textAlign: 'center',
        fontFamily: 'Outfit-Regular',
        letterSpacing: 0.8,
        textTransform: 'uppercase',
        opacity: 0.6,
    },
    // Skeletons styles
    skeletonHeader: {
        padding: spacing.lg,
        marginBottom: spacing.lg,
    },
    skeletonRowCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: spacing.lg,
        marginBottom: spacing.md,
        gap: spacing.md,
    },
    skeletonIconBead: {
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    chatBubbleContainer: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        marginBottom: spacing.md,
        paddingHorizontal: spacing.xs,
    },
    chatBubbleSkeleton: {
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.lg,
        maxWidth: '75%',
    },
    examTitleCard: {
        padding: spacing.md,
        marginBottom: spacing.lg,
    },
    labelSkeleton: {
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 1,
        marginBottom: spacing.sm,
        marginLeft: spacing.xs,
    },
});
