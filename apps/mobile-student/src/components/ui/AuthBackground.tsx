import React, { useEffect } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Path, Defs, Stop, Circle, LinearGradient as SvgLinearGradient, RadialGradient as SvgRadialGradient } from 'react-native-svg';
import { LinearGradient as ExpoLinearGradient } from 'expo-linear-gradient';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withTiming,
    Easing,
} from 'react-native-reanimated';
import { useTheme } from '../../theme/ThemeContext';


export const AuthBackground: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
    const { isDark } = useTheme();
    const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = useWindowDimensions();

    const orbX = useSharedValue(0);
    const orbY = useSharedValue(0);

    useEffect(() => {
        orbX.value = withRepeat(withTiming(22, { duration: 8000, easing: Easing.inOut(Easing.ease) }), -1, true);
        orbY.value = withRepeat(withTiming(30, { duration: 9200, easing: Easing.inOut(Easing.ease) }), -1, true);
    }, []);

    const animOrb = useAnimatedStyle(() => ({
        transform: [{ translateX: orbX.value }, { translateY: orbY.value }, { scale: 1 + orbX.value / 300 }] as const,
    }));

    const mint = isDark ? '#26B8A8' : '#26A69A';
    const teal = isDark ? '#4DB6AC' : '#1E8C81';

    return (
        <View style={styles.root}>
            {/* Calm vertical wash */}
            <ExpoLinearGradient
                colors={isDark
                    ? ['#0B3231', '#0A5453', '#0B3F3E']
                    : ['#F2FBFA', '#EBF5F4', '#E4F3F0']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
            />

            {/* Soft radial aurora — bottom center */}
            <Animated.View style={[styles.blob, { top: SCREEN_HEIGHT * 0.82 - 260, left: SCREEN_WIDTH * 0.5 - 260 }, animOrb]}>
                <Svg height={520} width={520} pointerEvents="none">
                    <Defs>
                        <SvgRadialGradient id="auroraGrad" cx="50%" cy="50%" r="50%">
                            <Stop offset="0%" stopColor={mint} stopOpacity={isDark ? 0.30 : 0.20} />
                            <Stop offset="60%" stopColor={mint} stopOpacity={isDark ? 0.12 : 0.07} />
                            <Stop offset="100%" stopColor={mint} stopOpacity={0} />
                        </SvgRadialGradient>
                    </Defs>
                    <Circle cx={260} cy={260} r={260} fill="url(#auroraGrad)" />
                </Svg>
            </Animated.View>

            {/* Secondary soft glow — top right */}
            <View style={[styles.blob, { top: SCREEN_HEIGHT * 0.06 - 190, left: SCREEN_WIDTH * 0.9 - 190 }]}>
                <Svg height={380} width={380} pointerEvents="none">
                    <Defs>
                        <SvgRadialGradient id="mintGrad" cx="50%" cy="50%" r="50%">
                            <Stop offset="0%" stopColor={teal} stopOpacity={isDark ? 0.18 : 0.12} />
                            <Stop offset="70%" stopColor={teal} stopOpacity={isDark ? 0.06 : 0.04} />
                            <Stop offset="100%" stopColor={teal} stopOpacity={0} />
                        </SvgRadialGradient>
                    </Defs>
                    <Circle cx={190} cy={190} r={190} fill="url(#mintGrad)" />
                </Svg>
            </View>

            {/* Horizon glow near top (behind the card), soft */}
            <View pointerEvents="none" style={[styles.horizon, { top: SCREEN_HEIGHT * 0.18, height: SCREEN_HEIGHT * 0.5 }]}>
                <Svg height="100%" width="100%">
                    <Defs>
                        <SvgLinearGradient id="horizonGrad" x1="0%" y1="100%" x2="0%" y2="0%">
                            <Stop offset="0%" stopColor={'#FFFFFF'} stopOpacity={isDark ? 0.03 : 0.5} />
                            <Stop offset="100%" stopColor={'#FFFFFF'} stopOpacity={0} />
                        </SvgLinearGradient>
                    </Defs>
                    <Path d={`M 0,0 C ${SCREEN_WIDTH * 0.2},18 ${SCREEN_WIDTH * 0.8},40 ${SCREEN_WIDTH},18 L ${SCREEN_WIDTH},${SCREEN_HEIGHT} L 0,${SCREEN_HEIGHT} Z`} fill="url(#horizonGrad)" />
                </Svg>
            </View>

            {/* One fine organic line */}
            <Svg height="100%" width="100%" pointerEvents="none" style={StyleSheet.absoluteFill}>
                <Path
                    d={`M 0,${SCREEN_HEIGHT * 0.68} Q ${SCREEN_WIDTH * 0.3},${SCREEN_HEIGHT * 0.6} ${SCREEN_WIDTH * 0.6},${SCREEN_HEIGHT * 0.66} T ${SCREEN_WIDTH},${SCREEN_HEIGHT * 0.64}`}
                    fill="none"
                    stroke={teal}
                    strokeOpacity={isDark ? 0.10 : 0.06}
                    strokeWidth={1.5}
                />
            </Svg>

            <View style={{ flex: 1, zIndex: 1 }}>{children}</View>
        </View>
    );
};

const styles = StyleSheet.create({
    root: {
        flex: 1,
        overflow: 'hidden',
    },
    blob: {
        position: 'absolute',
        width: 520,
        height: 520,
    },
    horizon: {
        position: 'absolute',
        left: 0,
        right: 0,
    },
});