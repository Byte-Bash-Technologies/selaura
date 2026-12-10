import React, { useEffect, useRef, useState } from 'react';
import {
    Animated,
    Easing,
    Platform,
    StyleProp,
    StyleSheet,
    Text,
    View,
    ViewStyle,
} from 'react-native';
import { Fire } from 'phosphor-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { spacing } from '../../theme/tokens';

const STORAGE_PREFIX = '@selaura/last-seen-streak/';
const SPARK_COLORS = ['#F97316', '#FBBF24', '#EF4444', '#FDBA74'];

export type StreakCounterVariant = 'hero' | 'stat' | 'pill';

export interface AnimatedStreakCounterProps {
    /** Current streak value. */
    value: number;
    isDark: boolean;
    variant?: StreakCounterVariant;
    /** Optional caption below (hero/stat variants). */
    label?: string;
    /** Rendered after the number, e.g. "d". */
    suffix?: string;
    color?: string;
    textColor?: string;
    labelColor?: string;
    style?: StyleProp<ViewStyle>;
    haptics?: boolean;
    /**
     * User-scoped persistence key. When supplied, the counter compares the
     * current value with the last value seen on this device and plays the
     * increase animation the first time the streak grows.
     */
    storageKey?: string;
    onIncrease?: (next: number, previous: number) => void;
    /**
     * Debug-only: increment this number to replay the increase animation
     * without changing the streak value. Used by dev builds to preview the
     * effect on demand.
     */
    debugReplayNonce?: number;
}

/**
 * Flame stage shared by every variant: breathing glow, burst ring and sparks.
 * Animated values live in the parent so the stage never remounts mid-animation.
 */
const FlameStage = ({
    size,
    color,
    breathe,
    pop,
    ringScale,
    ringOpacity,
    spark,
    sparkCount,
    sparkDistance,
    showGlow,
    showRing,
}: {
    size: number;
    color: string;
    breathe: Animated.Value;
    pop: Animated.Value;
    ringScale: Animated.Value;
    ringOpacity: Animated.Value;
    spark: Animated.Value;
    sparkCount: number;
    sparkDistance: number;
    showGlow: boolean;
    showRing: boolean;
}) => {
    const glowScale = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.06] });
    const glowOpacity = breathe.interpolate({ inputRange: [0, 1], outputRange: [0.14, 0.24] });
    const flameScale = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] });
    const flameRotate = breathe.interpolate({ inputRange: [0, 1], outputRange: ['-2deg', '2deg'] });

    return (
        <View
            style={{
                width: size * 1.2,
                height: size * 1.2,
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            {showGlow && (
                <Animated.View
                    style={{
                        position: 'absolute',
                        width: size * 1.5,
                        height: size * 1.5,
                        borderRadius: size * 0.75,
                        backgroundColor: color,
                        opacity: glowOpacity,
                        transform: [{ scale: glowScale }],
                    }}
                />
            )}

            {showRing && (
                <Animated.View
                    style={{
                        position: 'absolute',
                        width: size * 1.55,
                        height: size * 1.55,
                        borderRadius: size * 0.775,
                        borderWidth: Math.max(1, Math.round(size * 0.05)),
                        borderColor: color,
                        opacity: ringOpacity,
                        transform: [{ scale: ringScale }],
                    }}
                />
            )}

            {Array.from({ length: sparkCount }).map((_, i) => {
                const angle = (Math.PI * 2 * i) / sparkCount - Math.PI / 2 + (i % 2 === 0 ? 0.22 : -0.22);
                const distance = sparkDistance * (0.8 + ((i * 37) % 10) / 25);
                const dot = Math.max(2, Math.round(size * 0.055) + ((i * 13) % 2));
                return (
                    <Animated.View
                        key={`streak-spark-${i}`}
                        style={{
                            position: 'absolute',
                            width: dot,
                            height: dot,
                            borderRadius: dot / 2,
                            backgroundColor: SPARK_COLORS[i % SPARK_COLORS.length],
                            opacity: spark.interpolate({
                                inputRange: [0, 0.12, 0.72, 1],
                                outputRange: [0, 1, 0.75, 0],
                            }),
                            transform: [
                                {
                                    translateX: spark.interpolate({
                                        inputRange: [0, 1],
                                        outputRange: [0, Math.cos(angle) * distance],
                                    }),
                                },
                                {
                                    translateY: spark.interpolate({
                                        inputRange: [0, 1],
                                        outputRange: [0, Math.sin(angle) * distance],
                                    }),
                                },
                                {
                                    scale: spark.interpolate({
                                        inputRange: [0, 0.15, 1],
                                        outputRange: [0.4, 1, 0.15],
                                    }),
                                },
                            ],
                        }}
                    />
                );
            })}

            <Animated.View style={{ transform: [{ scale: pop }] }}>
                <Animated.View
                    style={{
                        transform: [
                            { scale: flameScale },
                            { rotate: flameRotate },
                        ],
                    }}
                >
                    <Fire size={size} color={color} weight="fill" />
                </Animated.View>
            </Animated.View>
        </View>
    );
};

export const AnimatedStreakCounter = ({
    value,
    isDark,
    variant = 'stat',
    label,
    suffix = '',
    color = '#F97316',
    textColor,
    labelColor,
    style,
    haptics = true,
    storageKey,
    onIncrease,
    debugReplayNonce,
}: AnimatedStreakCounterProps) => {
    const resolvedText = textColor ?? (isDark ? '#F0F6FC' : '#0D1B2A');
    const resolvedLabel = labelColor ?? (isDark ? '#8B949E' : '#64748B');

    // Hide the number until the persisted comparison is known so the counter
    // never flashes the new value before counting up from the old one.
    const [display, setDisplay] = useState(storageKey ? 0 : value);
    const [ready, setReady] = useState(!storageKey);

    const breathe = useRef(new Animated.Value(0)).current;
    const pop = useRef(new Animated.Value(1)).current;
    const ringScale = useRef(new Animated.Value(0.55)).current;
    const ringOpacity = useRef(new Animated.Value(0)).current;
    const spark = useRef(new Animated.Value(0)).current;
    const count = useRef(new Animated.Value(0)).current;
    const numberScale = useRef(new Animated.Value(1)).current;

    const mountedRef = useRef(true);
    const prevRef = useRef(value);
    const targetRef = useRef(value);
    const countListenerRef = useRef<string | null>(null);
    const breatheLoopRef = useRef<Animated.CompositeAnimation | null>(null);
    const debugNonceRef = useRef(debugReplayNonce ?? 0);

    // Keep the latest target available to the async storage read.
    useEffect(() => {
        targetRef.current = value;
    }, [value]);

    // Gentle flame breathing loop.
    useEffect(() => {
        const native = Platform.OS !== 'web';
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(breathe, {
                    toValue: 1,
                    duration: 1200,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: native,
                }),
                Animated.timing(breathe, {
                    toValue: 0,
                    duration: 1200,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: native,
                }),
            ]),
        );
        breatheLoopRef.current = loop;
        loop.start();
        return () => loop.stop();
    }, [breathe]);

    // Unmount cleanup.
    useEffect(() => {
        return () => {
            mountedRef.current = false;
            breatheLoopRef.current?.stop();
            if (countListenerRef.current) {
                count.removeListener(countListenerRef.current);
                countListenerRef.current = null;
            }
        };
    }, [count]);

    const clearCountListener = () => {
        if (countListenerRef.current) {
            count.removeListener(countListenerRef.current);
            countListenerRef.current = null;
        }
    };

    const persist = (next: number) => {
        if (!storageKey) return;
        AsyncStorage.setItem(`${STORAGE_PREFIX}${storageKey}`, String(next)).catch(() => {});
    };

    const playBurst = (from: number, to: number) => {
        const native = Platform.OS !== 'web';

        pop.stopAnimation();
        pop.setValue(1);
        Animated.sequence([
            Animated.timing(pop, {
                toValue: 1.24,
                duration: 110,
                easing: Easing.out(Easing.quad),
                useNativeDriver: native,
            }),
            Animated.spring(pop, {
                toValue: 1,
                friction: 4,
                tension: 120,
                useNativeDriver: native,
            }),
        ]).start();

        ringScale.stopAnimation();
        ringOpacity.stopAnimation();
        ringScale.setValue(0.55);
        ringOpacity.setValue(0.55);
        Animated.parallel([
            Animated.timing(ringScale, {
                toValue: 1.65,
                duration: 620,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: native,
            }),
            Animated.timing(ringOpacity, {
                toValue: 0,
                duration: 620,
                useNativeDriver: native,
            }),
        ]).start();

        spark.stopAnimation();
        spark.setValue(0);
        Animated.timing(spark, {
            toValue: 1,
            duration: 780,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: native,
        }).start();

        // Light tick when the flame pops, success buzz when the number lands.
        if (haptics && Platform.OS !== 'web') {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }

        onIncrease?.(to, from);
    };

    const finishIncrease = () => {
        const native = Platform.OS !== 'web';
        numberScale.stopAnimation();
        numberScale.setValue(1.28);
        Animated.spring(numberScale, {
            toValue: 1,
            friction: 5,
            tension: 110,
            useNativeDriver: native,
        }).start();

        if (haptics && Platform.OS !== 'web') {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        }
    };

    const startIncrease = (from: number, to: number) => {
        if (to <= from) {
            setDisplay(to);
            persist(to);
            return;
        }

        setDisplay(from);
        playBurst(from, to);

        clearCountListener();
        count.stopAnimation();
        count.setValue(0);

        countListenerRef.current = count.addListener(({ value: progress }) => {
            const next = Math.round(from + (to - from) * progress);
            setDisplay((current) => (current === next ? current : next));
        });

        const duration = Math.min(1500, Math.max(460, 380 + (to - from) * 70));
        Animated.timing(count, {
            toValue: 1,
            duration,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
        }).start(({ finished }) => {
            clearCountListener();
            if (!finished || !mountedRef.current) return;
            setDisplay(to);
            persist(to);
            finishIncrease();
        });
    };

    /**
     * Debug helper: replay the increase motion without altering the streak.
     * Counts up from a few days back when there is a value to count from; a
     * zero streak still pops the flame so the motion can be inspected.
     */
    const replayIncrease = (delta = 5) => {
        const to = targetRef.current;
        if (to > 0) {
            const from = Math.max(0, to - Math.max(1, delta));
            startIncrease(from, to);
            return;
        }
        playBurst(0, 0);
        finishIncrease();
    };

    // Compare against the last streak seen on this device.
    useEffect(() => {
        let cancelled = false;
        let timer: ReturnType<typeof setTimeout> | null = null;

        (async () => {
            let stored: number | null = null;
            if (storageKey) {
                try {
                    const raw = await AsyncStorage.getItem(`${STORAGE_PREFIX}${storageKey}`);
                    if (raw != null) {
                        const parsed = Number.parseInt(raw, 10);
                        if (Number.isFinite(parsed)) stored = parsed;
                    }
                } catch {
                    // Ignore storage failures — the counter still works.
                }
            }
            if (cancelled || !mountedRef.current) return;

            const current = targetRef.current;
            prevRef.current = current;

            if (stored != null && current > stored) {
                setDisplay(stored);
                setReady(true);
                // Let the screen settle before replaying the missed increase.
                timer = setTimeout(() => {
                    if (!cancelled && mountedRef.current) startIncrease(stored, current);
                }, 420);
            } else {
                setDisplay(current);
                setReady(true);
            }
            persist(current);
        })();

        return () => {
            cancelled = true;
            if (timer) clearTimeout(timer);
        };
        // The read only needs to re-run when the user (storage key) changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [storageKey]);

    // Animate live value changes after the initial load.
    useEffect(() => {
        if (!ready) return;
        const previous = prevRef.current;
        if (value === previous) return;
        prevRef.current = value;
        if (value > previous) {
            startIncrease(previous, value);
        } else {
            setDisplay(value);
            persist(value);
        }
        // startIncrease intentionally uses the current render's props.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value, ready]);

    // Debug-only on-demand replay (increment `debugReplayNonce` from a button).
    useEffect(() => {
        if (debugReplayNonce == null || !ready) return;
        if (debugReplayNonce === debugNonceRef.current) return;
        debugNonceRef.current = debugReplayNonce;
        replayIncrease();
        // replayIncrease intentionally uses the current render's props.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [debugReplayNonce, ready]);

    const numberStyle = variant === 'hero'
        ? styles.heroNumber
        : variant === 'pill'
            ? styles.pillValue
            : styles.statValue;

    const number = (
        <Animated.Text
            style={[
                numberStyle,
                {
                    color: resolvedText,
                    opacity: ready ? 1 : 0,
                    transform: [{ scale: numberScale }],
                },
            ]}
        >
            {display}{suffix}
        </Animated.Text>
    );

    if (variant === 'hero') {
        return (
            <View style={[styles.hero, style]} accessibilityLabel={`${value} day streak`}>
                <FlameStage
                    size={64}
                    color={color}
                    breathe={breathe}
                    pop={pop}
                    ringScale={ringScale}
                    ringOpacity={ringOpacity}
                    spark={spark}
                    sparkCount={8}
                    sparkDistance={34}
                    showGlow
                    showRing
                />
                {number}
                {label ? <Text style={[styles.heroLabel, { color: resolvedLabel }]}>{label}</Text> : null}
            </View>
        );
    }

    if (variant === 'pill') {
        return (
            <View
                style={[
                    styles.pill,
                    {
                        backgroundColor: isDark ? 'rgba(249,115,22,0.14)' : 'rgba(249,115,22,0.09)',
                        borderColor: isDark ? 'rgba(249,115,22,0.38)' : 'rgba(249,115,22,0.28)',
                    },
                    style,
                ]}
                accessibilityLabel={`${value} day streak`}
            >
                <FlameStage
                    size={11}
                    color={color}
                    breathe={breathe}
                    pop={pop}
                    ringScale={ringScale}
                    ringOpacity={ringOpacity}
                    spark={spark}
                    sparkCount={4}
                    sparkDistance={9}
                    showGlow={false}
                    showRing={false}
                />
                {number}
            </View>
        );
    }

    return (
        <View style={[styles.stat, style]} accessibilityLabel={`${value} day streak`}>
            <FlameStage
                size={15}
                color={color}
                breathe={breathe}
                pop={pop}
                ringScale={ringScale}
                ringOpacity={ringOpacity}
                spark={spark}
                sparkCount={5}
                sparkDistance={12}
                showGlow={false}
                showRing
            />
            <View>
                {number}
                {label ? <Text style={[styles.statLabel, { color: resolvedLabel }]}>{label}</Text> : null}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    hero: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    heroNumber: {
        fontSize: 64,
        fontFamily: 'Outfit-Bold',
        letterSpacing: -2,
        lineHeight: 64,
        marginTop: 2,
        textAlign: 'center',
        fontVariant: ['tabular-nums'],
    },
    heroLabel: {
        fontSize: 16,
        fontFamily: 'Outfit-Medium',
        marginTop: spacing.xs,
        textAlign: 'center',
    },
    stat: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
    },
    statValue: {
        fontSize: 14,
        fontFamily: 'Outfit-ExtraBold',
        letterSpacing: -0.2,
        fontVariant: ['tabular-nums'],
    },
    statLabel: {
        fontSize: 9.5,
        fontFamily: 'Outfit-Medium',
        textTransform: 'uppercase',
        letterSpacing: 0.6,
    },
    pill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 999,
        borderWidth: 1,
        alignSelf: 'flex-start',
    },
    pillValue: {
        fontSize: 9.5,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.2,
        fontVariant: ['tabular-nums'],
    },
});
