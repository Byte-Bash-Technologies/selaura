import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
    View, Text, StyleSheet, Animated, Easing, Dimensions, Platform, TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/ThemeContext';
import { useNeuColors, neuSilkyRaised, neuInset } from '../../theme/neuTheme';
import { spacing } from '../../theme/tokens';
import { Fire, Lightning, Trophy, ArrowRight, Star } from 'phosphor-react-native';
import * as Haptics from 'expo-haptics';
import { playSoundSafely } from '../../utils/soundPlayer';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

// ── Confetti Particle ─────────────────────────────────────────
const PARTICLE_COUNT = 28;
const CONFETTI_COLORS = [
    '#F97316', '#FBBF24', '#EF4444', '#1E8C81', '#4DB6AC',
    '#8B5CF6', '#EC4899', '#10B981', '#3B82F6', '#F59E0B',
];

interface ParticleConfig {
    x: number;
    delay: number;
    color: string;
    size: number;
    rotation: number;
    shape: 'circle' | 'square' | 'star';
}

const ConfettiParticle = ({ config }: { config: ParticleConfig }) => {
    const anim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const timeout = setTimeout(() => {
            Animated.loop(
                Animated.timing(anim, {
                    toValue: 1,
                    duration: 2400 + Math.random() * 1200,
                    easing: Easing.linear,
                    useNativeDriver: Platform.OS !== 'web',
                })
            ).start();
        }, config.delay);
        return () => clearTimeout(timeout);
    }, []);

    const translateY = anim.interpolate({
        inputRange: [0, 1],
        outputRange: [-40, SCREEN_H + 40],
    });

    const translateX = anim.interpolate({
        inputRange: [0, 0.25, 0.5, 0.75, 1],
        outputRange: [0, 15, -10, 20, 0],
    });

    const rotate = anim.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', `${config.rotation}deg`],
    });

    const opacity = anim.interpolate({
        inputRange: [0, 0.1, 0.85, 1],
        outputRange: [0, 1, 1, 0],
    });

    return (
        <Animated.View
            style={[{
                position: 'absolute',
                left: config.x,
                top: -30,
                width: config.size,
                height: config.size,
                borderRadius: config.shape === 'circle' ? config.size / 2 : config.shape === 'star' ? 2 : 3,
                backgroundColor: config.color,
                opacity,
                transform: [{ translateY }, { translateX }, { rotate }],
            }]}
        />
    );
};

// ── Main Screen ───────────────────────────────────────────────
interface StreakCelebrationParams {
    oldStreak: number;
    newStreak: number;
    totalXp?: number;
    level?: number;
}

export const StreakCelebrationScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
    const { oldStreak = 0, newStreak = 1, totalXp = 0, level = 1 } = (route.params ?? {}) as StreakCelebrationParams;
    const { isDark } = useTheme();
    const c = useNeuColors(isDark);
    const insets = useSafeAreaInsets();

    // ── Animation Values ──────────────────────────────────────
    const fadeIn = useRef(new Animated.Value(0)).current;
    const scaleIn = useRef(new Animated.Value(0.3)).current;
    const ringPulse = useRef(new Animated.Value(0.85)).current;
    const ringOpacity = useRef(new Animated.Value(0)).current;
    const outerRingScale = useRef(new Animated.Value(0.5)).current;
    const outerRingOpacity = useRef(new Animated.Value(0)).current;
    const numberScale = useRef(new Animated.Value(2.5)).current;
    const numberOpacity = useRef(new Animated.Value(0)).current;
    const subtitleOpacity = useRef(new Animated.Value(0)).current;
    const statsSlide = useRef(new Animated.Value(60)).current;
    const statsOpacity = useRef(new Animated.Value(0)).current;
    const buttonSlide = useRef(new Animated.Value(40)).current;
    const buttonOpacity = useRef(new Animated.Value(0)).current;
    const fireGlow = useRef(new Animated.Value(0.4)).current;
    const shineRotation = useRef(new Animated.Value(0)).current;
    const oldStreakOpacity = useRef(new Animated.Value(1)).current;
    const oldStreakScale = useRef(new Animated.Value(1)).current;

    const [displayedStreak, setDisplayedStreak] = useState(oldStreak);
    const [phase, setPhase] = useState<'old' | 'transition' | 'new'>('old');

    const playerRef = useRef<any>(null);

    // ── Confetti Particles ────────────────────────────────────
    const particles = useMemo<ParticleConfig[]>(() =>
        Array.from({ length: PARTICLE_COUNT }).map((_, i) => ({
            x: Math.random() * SCREEN_W,
            delay: Math.random() * 2000,
            color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
            size: 6 + Math.random() * 10,
            rotation: 360 + Math.random() * 720,
            shape: (['circle', 'square', 'star'] as const)[Math.floor(Math.random() * 3)],
        })), []);

    // ── Play Sound ────────────────────────────────────────────
    const playSound = async () => {
        try {
            const player = await playSoundSafely(require('../../../assets/edumint/notification_sound.wav'), 0.8);
            playerRef.current = player;
        } catch (e) {
            console.warn('StreakCelebration: sound playback failed', e);
        }
    };

    useEffect(() => {
        return () => {
            if (playerRef.current) {
                try {
                    playerRef.current.remove?.();
                    playerRef.current.unloadAsync?.();
                } catch (e) {
                    // Ignore cleanup error
                }
            }
        };
    }, []);

    // ── Orchestrated Animation Sequence ───────────────────────
    useEffect(() => {
        const nativeDriver = Platform.OS !== 'web';

        // Phase 1 — Fade in background + show old streak
        Animated.parallel([
            Animated.timing(fadeIn, { toValue: 1, duration: 600, useNativeDriver: nativeDriver }),
            Animated.spring(scaleIn, { toValue: 1, friction: 6, tension: 80, useNativeDriver: nativeDriver }),
            Animated.timing(ringOpacity, { toValue: 1, duration: 400, useNativeDriver: nativeDriver }),
        ]).start();

        // Ring pulse loop
        Animated.loop(
            Animated.sequence([
                Animated.timing(ringPulse, { toValue: 1.1, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: nativeDriver }),
                Animated.timing(ringPulse, { toValue: 0.85, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: nativeDriver }),
            ])
        ).start();

        // Fire glow loop
        Animated.loop(
            Animated.sequence([
                Animated.timing(fireGlow, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: nativeDriver }),
                Animated.timing(fireGlow, { toValue: 0.4, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: nativeDriver }),
            ])
        ).start();

        // Shine rotation loop
        Animated.loop(
            Animated.timing(shineRotation, { toValue: 1, duration: 6000, easing: Easing.linear, useNativeDriver: nativeDriver })
        ).start();

        // Phase 2 — After 1.2s, transition old → new streak
        const transitionTimer = setTimeout(() => {
            setPhase('transition');

            // Animate old streak fading up
            Animated.parallel([
                Animated.timing(oldStreakOpacity, { toValue: 0, duration: 400, useNativeDriver: nativeDriver }),
                Animated.timing(oldStreakScale, { toValue: 0.5, duration: 400, useNativeDriver: nativeDriver }),
            ]).start();

            // Count up the number
            const diff = newStreak - oldStreak;
            const steps = Math.min(diff, 30);
            const stepDuration = Math.max(60, 600 / steps);
            let currentStep = 0;

            const countInterval = setInterval(() => {
                currentStep++;
                const progress = currentStep / steps;
                const currentValue = Math.round(oldStreak + diff * progress);
                setDisplayedStreak(currentValue);

                // Haptic on each step
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => { });

                if (currentStep >= steps) {
                    clearInterval(countInterval);
                    setDisplayedStreak(newStreak);
                    setPhase('new');

                    // Big haptic burst for new streak reveal
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
                    playSound();

                    // Outer ring burst
                    Animated.parallel([
                        Animated.spring(outerRingScale, { toValue: 1.5, friction: 4, tension: 60, useNativeDriver: nativeDriver }),
                        Animated.sequence([
                            Animated.timing(outerRingOpacity, { toValue: 0.6, duration: 200, useNativeDriver: nativeDriver }),
                            Animated.timing(outerRingOpacity, { toValue: 0, duration: 600, useNativeDriver: nativeDriver }),
                        ]),
                    ]).start();

                    // New number pop
                    Animated.parallel([
                        Animated.spring(numberScale, { toValue: 1, friction: 5, tension: 100, useNativeDriver: nativeDriver }),
                        Animated.timing(numberOpacity, { toValue: 1, duration: 300, useNativeDriver: nativeDriver }),
                    ]).start();

                    // Subtitle
                    setTimeout(() => {
                        Animated.timing(subtitleOpacity, { toValue: 1, duration: 400, useNativeDriver: nativeDriver }).start();
                    }, 300);

                    // Stats row
                    setTimeout(() => {
                        Animated.parallel([
                            Animated.spring(statsSlide, { toValue: 0, friction: 6, tension: 70, useNativeDriver: nativeDriver }),
                            Animated.timing(statsOpacity, { toValue: 1, duration: 400, useNativeDriver: nativeDriver }),
                        ]).start();
                    }, 600);

                    // Continue button
                    setTimeout(() => {
                        Animated.parallel([
                            Animated.spring(buttonSlide, { toValue: 0, friction: 6, tension: 70, useNativeDriver: nativeDriver }),
                            Animated.timing(buttonOpacity, { toValue: 1, duration: 400, useNativeDriver: nativeDriver }),
                        ]).start();
                    }, 900);
                }
            }, stepDuration);
        }, 1200);

        return () => {
            clearTimeout(transitionTimer);
        };
    }, []);

    const shineSpin = shineRotation.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '360deg'],
    });

    const handleContinue = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        navigation.goBack();
    };

    const milestoneLabel = newStreak === 1
        ? '🔥 Streak started!'
        : newStreak % 30 === 0
            ? `🏆 ${newStreak}-day milestone!`
            : newStreak % 7 === 0
                ? `⭐ ${newStreak / 7}-week streak!`
                : `🔥 ${newStreak}-day streak!`;

    return (
        <Animated.View style={[styles.container, {
            backgroundColor: isDark ? '#060C14' : '#EBF5F4',
            opacity: fadeIn,
        }]}>
            {/* Confetti Layer */}
            {phase === 'new' && particles.map((p, i) => (
                <ConfettiParticle key={i} config={p} />
            ))}

            {/* Radial Glow Background */}
            <Animated.View style={[styles.radialGlow, {
                backgroundColor: isDark ? '#F97316' : '#F97316',
                opacity: fireGlow,
                transform: [{ scale: ringPulse }],
            }]} />

            {/* Spinning Shine Lines */}
            <Animated.View style={[styles.shineContainer, {
                transform: [{ rotate: shineSpin }],
            }]}>
                {Array.from({ length: 12 }).map((_, i) => (
                    <View key={i} style={[styles.shineLine, {
                        backgroundColor: isDark ? '#F9731615' : '#F9731610',
                        transform: [{ rotate: `${i * 30}deg` }],
                    }]} />
                ))}
            </Animated.View>

            {/* Main Content */}
            <Animated.View style={[styles.centerContent, {
                transform: [{ scale: scaleIn }],
            }]}>
                {/* Outer burst ring */}
                <Animated.View style={[styles.outerRing, {
                    borderColor: '#F97316',
                    opacity: outerRingOpacity,
                    transform: [{ scale: outerRingScale }],
                }]} />

                {/* Pulsing Ring */}
                <Animated.View style={[styles.pulseRing, {
                    borderColor: isDark ? '#F9731640' : '#F9731630',
                    opacity: ringOpacity,
                    transform: [{ scale: ringPulse }],
                }]}>
                    {/* Inner glassmorphic circle */}
                    <View style={[styles.innerCircle, {
                        backgroundColor: isDark ? '#1a100a' : '#FFF7ED',
                        borderColor: isDark ? '#F9731640' : '#F9731625',
                    }]}>
                        {/* Fire Icon */}
                        <View style={styles.fireContainer}>
                            <Fire size={56} color="#F97316" weight="fill" />
                        </View>

                        {/* Old Streak Number (fades out) */}
                        {(phase === 'old' || phase === 'transition') && (
                            <Animated.Text style={[styles.streakNumber, {
                                color: isDark ? '#F97316' : '#EA580C',
                                opacity: oldStreakOpacity,
                                transform: [{ scale: oldStreakScale }],
                            }]}>
                                {phase === 'transition' ? displayedStreak : oldStreak}
                            </Animated.Text>
                        )}

                        {/* New Streak Number (pops in) */}
                        {phase === 'new' && (
                            <Animated.Text style={[styles.streakNumber, {
                                color: isDark ? '#F97316' : '#EA580C',
                                opacity: numberOpacity,
                                transform: [{ scale: numberScale }],
                            }]}>
                                {newStreak}
                            </Animated.Text>
                        )}

                        <Text style={[styles.dayLabel, {
                            color: isDark ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.5)',
                        }]}>
                            {phase === 'new' ? 'Day Streak' : 'Previous'}
                        </Text>
                    </View>
                </Animated.View>
            </Animated.View>

            {/* Subtitle */}
            <Animated.View style={[styles.subtitleContainer, { opacity: subtitleOpacity }]}>
                <Text style={[styles.streakTitle, { color: isDark ? '#FFFFFF' : '#0D1B2A' }]}>
                    {milestoneLabel}
                </Text>
                <Text style={[styles.streakCaption, { color: isDark ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.5)' }]}>
                    {newStreak > oldStreak && oldStreak > 0
                        ? `Streak extended from ${oldStreak} to ${newStreak} days`
                        : 'Keep learning every day to grow your streak!'}
                </Text>
            </Animated.View>

            {/* Stats Row */}
            <Animated.View style={[
                styles.statsRow,
                neuSilkyRaised(isDark, 20),
                {
                    opacity: statsOpacity,
                    transform: [{ translateY: statsSlide }],
                },
            ]}>
                {[
                    { icon: Lightning, value: newStreak, label: 'Streak', color: '#F97316' },
                    { icon: Star, value: totalXp, label: 'Total XP', color: '#FBBF24' },
                    { icon: Trophy, value: level, label: 'Level', color: '#8B5CF6' },
                ].map((stat, idx, arr) => {
                    const Icon = stat.icon;
                    return (
                        <React.Fragment key={stat.label}>
                            <View style={styles.statItem}>
                                <View style={[neuInset(isDark, 14), styles.statIcon]}>
                                    <Icon size={18} color={stat.color} weight="fill" />
                                </View>
                                <Text style={[styles.statValue, { color: c.onSurface }]}>{stat.value.toLocaleString()}</Text>
                                <Text style={[styles.statLabel, { color: c.secondary }]}>{stat.label}</Text>
                            </View>
                            {idx < arr.length - 1 && (
                                <View style={[styles.statDivider, { backgroundColor: c.outlineVariant }]} />
                            )}
                        </React.Fragment>
                    );
                })}
            </Animated.View>

            {/* Continue Button */}
            <Animated.View style={[styles.buttonContainer, {
                opacity: buttonOpacity,
                transform: [{ translateY: buttonSlide }],
                paddingBottom: Math.max(insets.bottom, spacing.xl),
            }]}>
                <TouchableOpacity
                    style={[styles.continueButton, {
                        backgroundColor: '#F97316',
                        shadowColor: '#F97316',
                    }]}
                    onPress={handleContinue}
                    activeOpacity={0.85}
                >
                    <Text style={styles.continueText}>Continue</Text>
                    <ArrowRight size={20} color="#FFFFFF" weight="bold" />
                </TouchableOpacity>
            </Animated.View>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    radialGlow: {
        position: 'absolute',
        width: 320,
        height: 320,
        borderRadius: 160,
        opacity: 0.08,
    },
    shineContainer: {
        position: 'absolute',
        width: 500,
        height: 500,
        alignItems: 'center',
        justifyContent: 'center',
    },
    shineLine: {
        position: 'absolute',
        width: 2,
        height: 250,
        borderRadius: 1,
        transformOrigin: 'center center',
    },
    centerContent: {
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.xl,
    },
    outerRing: {
        position: 'absolute',
        width: 240,
        height: 240,
        borderRadius: 120,
        borderWidth: 3,
    },
    pulseRing: {
        width: 210,
        height: 210,
        borderRadius: 105,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    innerCircle: {
        width: 190,
        height: 190,
        borderRadius: 95,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#F97316',
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.2,
        shadowRadius: 30,
        elevation: 8,
    },
    fireContainer: {
        marginBottom: spacing.xs,
    },
    streakNumber: {
        fontSize: 56,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -3,
        lineHeight: 60,
    },
    dayLabel: {
        fontSize: 13,
        fontFamily: 'Outfit-Medium',
        marginTop: 2,
        letterSpacing: 0.5,
    },
    subtitleContainer: {
        alignItems: 'center',
        marginBottom: spacing['2xl'],
        paddingHorizontal: spacing['3xl'],
    },
    streakTitle: {
        fontSize: 24,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -0.5,
        textAlign: 'center',
    },
    streakCaption: {
        fontSize: 14,
        fontFamily: 'Outfit-Regular',
        textAlign: 'center',
        marginTop: spacing.xs,
        lineHeight: 20,
    },
    statsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-evenly',
        paddingVertical: spacing.lg,
        paddingHorizontal: spacing.lg,
        marginHorizontal: spacing.xl,
        marginBottom: spacing['2xl'],
    },
    statItem: {
        alignItems: 'center',
        gap: 4,
        flex: 1,
    },
    statIcon: {
        width: 36,
        height: 36,
        alignItems: 'center',
        justifyContent: 'center',
    },
    statValue: {
        fontSize: 18,
        fontFamily: 'Outfit-Bold',
    },
    statLabel: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.6,
        textTransform: 'uppercase',
    },
    statDivider: {
        width: 1,
        height: 40,
    },
    buttonContainer: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        paddingHorizontal: spacing.xl,
    },
    continueButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
        borderRadius: 16,
        gap: spacing.sm,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.35,
        shadowRadius: 12,
        elevation: 6,
    },
    continueText: {
        fontSize: 17,
        fontFamily: 'Outfit-Bold',
        color: '#FFFFFF',
        letterSpacing: 0.3,
    },
});
