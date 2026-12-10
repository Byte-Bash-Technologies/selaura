import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Platform } from 'react-native';
import Svg, { Path, Ellipse, Rect, Circle, Polygon } from 'react-native-svg';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withSequence,
    withTiming,
    Easing,
} from 'react-native-reanimated';
import { Compass, Check, X } from 'phosphor-react-native';
import { spacing, borderRadius } from '../../../theme/tokens';
import type { ExamPrepTask } from '../../../types';

export const getNodeOffset = (idx: number, isDesktop: boolean): number => {
    const maxOffset = isDesktop ? 130 : 44;
    const mod = idx % 4;
    if (mod === 0) return 0;
    if (mod === 1) return -maxOffset;
    if (mod === 2) return 0;
    return maxOffset;
};

interface CurvedPathConnectorProps {
    prevOffset: number;
    currOffset: number;
    connectorHeight?: number;
    svgWidth?: number;
    isCompleted?: boolean;
    isDark?: boolean;
    primaryColor?: string;
    shadeColor?: string;
    underShadeColor?: string;
}

export const CurvedPathConnector: React.FC<CurvedPathConnectorProps> = ({
    prevOffset,
    currOffset,
    connectorHeight = 96,
    svgWidth = 460,
    isCompleted = false,
    isDark = false,
    primaryColor = '#F49C13',
    shadeColor = '#FCD24E',
    underShadeColor = '#F49C13',
}) => {
    const cx = svgWidth / 2;
    const x1 = cx + prevOffset;
    const y1 = 0;
    const x2 = cx + currOffset;
    const y2 = connectorHeight;

    const dx = x2 - x1;
    // Sweeping serpentine curve that bows outward dramatically like hand-drawn path
    const bulge = Math.abs(dx) > 60 ? 55 : 35;

    let cp1X: number;
    let cp1Y: number;
    let cp2X: number;
    let cp2Y: number;

    if (dx < 0) {
        // Sweeping outward arc to the left
        cp1X = Math.min(x1, x2) - bulge;
        cp1Y = connectorHeight * 0.25;
        cp2X = Math.min(x1, x2) - bulge * 0.55;
        cp2Y = connectorHeight * 0.78;
    } else if (dx > 0) {
        // Sweeping outward arc to the right
        cp1X = Math.max(x1, x2) + bulge;
        cp1Y = connectorHeight * 0.25;
        cp2X = Math.max(x1, x2) + bulge * 0.55;
        cp2Y = connectorHeight * 0.78;
    } else {
        const direction = prevOffset >= 0 ? 1 : -1;
        cp1X = x1 + direction * bulge;
        cp1Y = connectorHeight * 0.3;
        cp2X = x2 + direction * bulge * 0.6;
        cp2Y = connectorHeight * 0.7;
    }

    const pathD = `M ${x1} ${y1} C ${cp1X} ${cp1Y}, ${cp2X} ${cp2Y}, ${x2} ${y2}`;
    const trackColor = isDark ? 'rgba(255,255,255,0.22)' : '#CBD5E1';
    const activeColor = primaryColor || '#F49C13';

    return (
        <View
            pointerEvents="none"
            style={{
                width: '100%',
                height: connectorHeight,
                alignItems: 'center',
                justifyContent: 'center',
                marginVertical: -16,
                zIndex: 0,
            }}
        >
            <Svg width={svgWidth} height={connectorHeight} viewBox={`0 0 ${svgWidth} ${connectorHeight}`}>
                {/* Background road trail (- - - - dashed lines with clear distinct gaps) */}
                <Path
                    d={pathD}
                    stroke={trackColor}
                    strokeWidth={5.5}
                    strokeLinecap="round"
                    strokeDasharray="6 18"
                    fill="none"
                />
                {/* Active / Completed trail (- - - - dashed lines with warm golden-orange hue and clear gaps) */}
                {isCompleted && (
                    <Path
                        d={pathD}
                        stroke={activeColor}
                        strokeWidth={6}
                        strokeLinecap="round"
                        strokeDasharray="6 18"
                        fill="none"
                    />
                )}
            </Svg>
        </View>
    );
};

interface PulsingCircleWrapperProps {
    isPulsing: boolean;
    children: React.ReactNode;
    waveColor?: string;
}

export const PulsingCircleWrapper: React.FC<PulsingCircleWrapperProps> = ({
    isPulsing,
    children,
    waveColor = '#F49C13',
}) => {
    const pulseScale = useSharedValue(1);
    const wave1Scale = useSharedValue(1);
    const wave1Opacity = useSharedValue(0.7);
    const wave2Scale = useSharedValue(1);
    const wave2Opacity = useSharedValue(0.7);

    useEffect(() => {
        if (isPulsing) {
            pulseScale.value = withRepeat(
                withSequence(
                    withTiming(1.07, { duration: 800, easing: Easing.inOut(Easing.ease) }),
                    withTiming(0.96, { duration: 800, easing: Easing.inOut(Easing.ease) }),
                    withTiming(1.0, { duration: 200, easing: Easing.inOut(Easing.ease) })
                ),
                -1,
                true
            );

            // Fading wave 1
            wave1Scale.value = withRepeat(
                withTiming(1.5, { duration: 1800, easing: Easing.out(Easing.ease) }),
                -1,
                false
            );
            wave1Opacity.value = withRepeat(
                withTiming(0, { duration: 1800, easing: Easing.out(Easing.ease) }),
                -1,
                false
            );

            // Fading wave 2 (staggered delay)
            const timeout = setTimeout(() => {
                wave2Scale.value = withRepeat(
                    withTiming(1.5, { duration: 1800, easing: Easing.out(Easing.ease) }),
                    -1,
                    false
                );
                wave2Opacity.value = withRepeat(
                    withTiming(0, { duration: 1800, easing: Easing.out(Easing.ease) }),
                    -1,
                    false
                );
            }, 900);

            return () => clearTimeout(timeout);
        } else {
            pulseScale.value = withTiming(1, { duration: 200 });
            wave1Scale.value = 1;
            wave1Opacity.value = 0;
            wave2Scale.value = 1;
            wave2Opacity.value = 0;
        }
    }, [isPulsing, pulseScale, wave1Scale, wave1Opacity, wave2Scale, wave2Opacity]);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: pulseScale.value }],
    }));

    const wave1Style = useAnimatedStyle(() => ({
        transform: [{ scale: wave1Scale.value }],
        opacity: wave1Opacity.value,
    }));

    const wave2Style = useAnimatedStyle(() => ({
        transform: [{ scale: wave2Scale.value }],
        opacity: wave2Opacity.value,
    }));

    if (!isPulsing) {
        return <>{children}</>;
    }

    return (
        <View style={{ position: 'relative', alignItems: 'center', justifyContent: 'center' }}>
            {/* Animated Fading Waves radiating outward around current active circle */}
            <Animated.View
                pointerEvents="none"
                style={[
                    modalStyles.fadingWaveRing,
                    { borderColor: waveColor },
                    wave1Style,
                ]}
            />
            <Animated.View
                pointerEvents="none"
                style={[
                    modalStyles.fadingWaveRing,
                    { borderColor: waveColor },
                    wave2Style,
                ]}
            />
            <Animated.View style={animatedStyle}>
                {children}
            </Animated.View>
        </View>
    );
};

interface Duolingo3DButtonProps {
    faceColor: string;
    baseColor: string;
    size?: number;
    depth?: number;
    children: React.ReactNode;
    style?: any;
}

export const Duolingo3DButton: React.FC<Duolingo3DButtonProps> = ({
    faceColor,
    baseColor,
    size = 84,
    depth = 7,
    children,
    style,
}) => {
    const h = size - depth;
    const r = h / 2;

    return (
        <View style={[{ width: size, height: size, position: 'relative' }, style]}>
            <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                {/* 3D Extrusion Cylinder Base */}
                <Rect x={0} y={r} width={size} height={depth} fill={baseColor} />
                <Ellipse cx={size / 2} cy={r + depth} rx={size / 2} ry={r} fill={baseColor} />

                {/* 3D Top Face */}
                <Ellipse cx={size / 2} cy={r} rx={size / 2} ry={r} fill={faceColor} />
            </Svg>

            {/* Centered Icon on the Top Face */}
            <View
                style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: size,
                    height: h,
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                {children}
            </View>
        </View>
    );
};

interface JumpAheadModalProps {
    visible: boolean;
    targetTask: ExamPrepTask | null;
    onClose: () => void;
    onConfirm: () => void;
    isDark: boolean;
    primaryColor?: string;
}

export const JumpAheadModal: React.FC<JumpAheadModalProps> = ({
    visible,
    targetTask,
    onClose,
    onConfirm,
    isDark,
    primaryColor = '#0D9488'
}) => {
    if (!targetTask) return null;

    const unitName = targetTask.chapter_name || targetTask.title.replace(/^(Quest \d+:\s*|Quiz:\s*)/i, '');

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <View style={modalStyles.backdrop}>
                <View style={[modalStyles.card, { backgroundColor: isDark ? '#141D26' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                    {/* Compass Icon */}
                    <View style={[modalStyles.iconCircle, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDF4' }]}>
                        <Compass size={38} color={primaryColor} weight="duotone" />
                    </View>

                    <Text style={[modalStyles.title, { color: isDark ? '#F0F6FC' : '#0F172A' }]}>
                        Jump Ahead to this Lesson?
                    </Text>

                    <Text style={[modalStyles.desc, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                        You haven't finished the earlier paths yet. Do you want to do this task now?
                    </Text>

                    {/* Lesson Box Preview */}
                    <View style={[modalStyles.targetBox, { backgroundColor: isDark ? '#0D1117' : '#F8FAFC', borderColor: isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0' }]}>
                        <Text style={[modalStyles.targetBadge, { color: primaryColor }]}>
                            TARGET LESSON & QUIZ
                        </Text>
                        <Text style={[modalStyles.targetTitle, { color: isDark ? '#F0F6FC' : '#1E293B' }]} numberOfLines={2}>
                            {unitName}
                        </Text>
                        <Text style={[modalStyles.targetHint, { color: isDark ? '#8B949E' : '#64748B' }]}>
                            This unit's Study Quest and its paired Mastery Quiz will move to your active position next.
                        </Text>
                    </View>

                    {/* Buttons */}
                    <View style={modalStyles.btnRow}>
                        <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={onClose}
                            style={[modalStyles.cancelBtn, { borderColor: isDark ? 'rgba(255,255,255,0.15)' : '#CBD5E1' }]}
                        >
                            <Text style={[modalStyles.cancelBtnText, { color: isDark ? '#94A3B8' : '#64748B' }]}>
                                Stay on Track
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={onConfirm}
                            style={[modalStyles.confirmBtn, { backgroundColor: primaryColor }]}
                        >
                            <Check size={18} color="#FFFFFF" weight="bold" />
                            <Text style={modalStyles.confirmBtnText}>
                                Yes, Jump Here
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const modalStyles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        alignItems: 'center',
        justifyContent: 'center',
        padding: spacing.xl,
    },
    card: {
        width: '100%',
        maxWidth: 440,
        borderRadius: 24,
        borderWidth: 1,
        padding: spacing.xl,
        alignItems: 'center',
        ...Platform.select({
            web: { boxShadow: '0 20px 45px rgba(0,0,0,0.25)' },
            default: { elevation: 12 },
        }),
    },
    iconCircle: {
        width: 72,
        height: 72,
        borderRadius: 36,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.md,
    },
    title: {
        fontSize: 20,
        fontFamily: 'Outfit-Bold',
        textAlign: 'center',
    },
    desc: {
        fontSize: 14,
        fontFamily: 'Outfit-Medium',
        textAlign: 'center',
        marginTop: 6,
        lineHeight: 20,
    },
    targetBox: {
        width: '100%',
        borderRadius: 16,
        borderWidth: 1,
        padding: spacing.md,
        marginVertical: spacing.lg,
    },
    targetBadge: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
        letterSpacing: 0.6,
    },
    targetTitle: {
        fontSize: 16,
        fontFamily: 'Outfit-Bold',
        marginTop: 2,
    },
    targetHint: {
        fontSize: 12,
        fontFamily: 'Outfit-Regular',
        marginTop: 4,
        lineHeight: 16,
    },
    btnRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        width: '100%',
    },
    cancelBtn: {
        flex: 1,
        height: 48,
        borderRadius: 14,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cancelBtnText: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
    },
    confirmBtn: {
        flex: 1.2,
        height: 48,
        borderRadius: 14,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    confirmBtnText: {
        fontSize: 14,
        fontFamily: 'Outfit-Bold',
        color: '#FFFFFF',
    },
    fadingWaveRing: {
        position: 'absolute',
        top: '50%',
        left: '50%',
        width: 86,
        height: 86,
        marginTop: -43,
        marginLeft: -43,
        borderRadius: 43,
        borderWidth: 2.5,
        backgroundColor: 'rgba(244, 156, 19, 0.08)',
        zIndex: 0,
    },
});

/* =========================================================================
   FREE-SPACE ROADMAP ILLUSTRATORS (DUOLINGO-STYLE VIGNETTES)
   ========================================================================= */

export const RoadmapOwlMascot: React.FC<{ speech?: string; isDark?: boolean }> = ({ speech = "Study Time!", isDark }) => (
    <View style={illustratorStyles.container}>
        {speech && (
            <View style={[illustratorStyles.speechBubble, { backgroundColor: isDark ? '#1E293B' : '#FFFFFF', borderColor: isDark ? 'rgba(255,255,255,0.1)' : '#E2E8F0' }]}>
                <Text style={[illustratorStyles.speechText, { color: isDark ? '#F0F6FC' : '#1E293B' }]}>{speech}</Text>
                <View style={[illustratorStyles.speechPointer, { borderTopColor: isDark ? '#1E293B' : '#FFFFFF' }]} />
            </View>
        )}
        <Svg width={74} height={78} viewBox="0 0 80 84">
            {/* Owl Body */}
            <Ellipse cx={40} cy={48} rx={28} ry={26} fill="#10B981" />
            <Ellipse cx={40} cy={52} rx={18} ry={18} fill="#A7F3D0" />
            {/* Feet */}
            <Ellipse cx={32} cy={74} rx={6} ry={3} fill="#F59E0B" />
            <Ellipse cx={48} cy={74} rx={6} ry={3} fill="#F59E0B" />
            {/* Wings */}
            <Ellipse cx={14} cy={48} rx={6} ry={14} fill="#059669" transform="rotate(-15 14 48)" />
            <Ellipse cx={66} cy={44} rx={6} ry={14} fill="#059669" transform="rotate(30 66 44)" />
            {/* Big Eyes */}
            <Circle cx={31} cy={38} r={9} fill="#FFFFFF" />
            <Circle cx={49} cy={38} r={9} fill="#FFFFFF" />
            <Circle cx={33} cy={38} r={5} fill="#0F172A" />
            <Circle cx={51} cy={38} r={5} fill="#0F172A" />
            <Circle cx={34.5} cy={36.5} r={2} fill="#FFFFFF" />
            <Circle cx={52.5} cy={36.5} r={2} fill="#FFFFFF" />
            {/* Beak */}
            <Polygon points="40,43 36,49 44,49" fill="#F59E0B" />
            {/* Graduation Cap */}
            <Polygon points="40,14 18,22 40,30 62,22" fill="#1E293B" />
            <Rect x={32} y={26} width={16} height={6} rx={2} fill="#0F172A" />
            <Circle cx={40} cy={22} r={2.5} fill="#FCD24E" />
            <Path d="M 40 22 C 45 22, 54 26, 56 34" stroke="#F59E0B" strokeWidth={2} fill="none" />
            <Circle cx={56} cy={35} r={2} fill="#FCD24E" />
        </Svg>
    </View>
);

export const RoadmapTreasureChest: React.FC<{ label?: string; isDark?: boolean }> = ({ label = "Exam Vault", isDark }) => (
    <View style={illustratorStyles.container}>
        <Svg width={74} height={70} viewBox="0 0 80 76">
            <Polygon points="20,12 22,18 28,20 22,22 20,28 18,22 12,20 18,18" fill="#FCD24E" />
            <Polygon points="64,24 65,28 69,29 65,30 64,34 63,30 59,29 63,28" fill="#FCD24E" />
            <Rect x={16} y={38} width={48} height={28} rx={6} fill="#B45309" />
            <Rect x={20} y={38} width={40} height={26} rx={4} fill="#78350F" />
            <Path d="M 14 36 C 14 20, 66 20, 66 36 Z" fill="#92400E" />
            <Path d="M 18 36 C 18 24, 62 24, 62 36 Z" fill="#B45309" />
            <Ellipse cx={40} cy={36} rx={18} ry={6} fill="#FCD24E" />
            <Circle cx={34} cy={34} r={4} fill="#F59E0B" />
            <Circle cx={44} cy={33} r={5} fill="#FDE047" />
            <Circle cx={40} cy={35} r={4.5} fill="#F59E0B" />
            <Rect x={24} y={38} width={6} height={28} fill="#F59E0B" />
            <Rect x={50} y={38} width={6} height={28} fill="#F59E0B" />
            <Rect x={36} y={38} width={8} height={9} rx={2} fill="#FCD24E" />
            <Circle cx={40} cy={42} r={1.5} fill="#78350F" />
        </Svg>
        {label && (
            <View style={[illustratorStyles.labelPill, { backgroundColor: isDark ? 'rgba(245,158,11,0.18)' : '#FEF3C7' }]}>
                <Text style={illustratorStyles.labelText}>{label}</Text>
            </View>
        )}
    </View>
);

export const RoadmapScholarDesk: React.FC<{ label?: string; isDark?: boolean }> = ({ label = "Study Hub", isDark }) => (
    <View style={illustratorStyles.container}>
        <Svg width={74} height={70} viewBox="0 0 80 76">
            <Polygon points="64,14 66,18 70,19 66,20 64,24 62,20 58,19 62,18" fill="#38BDF8" />
            <Rect x={16} y={50} width={48} height={12} rx={3} fill="#0F766E" />
            <Rect x={18} y={52} width={42} height={8} fill="#14B8A6" />
            <Rect x={14} y={50} width={6} height={12} rx={2} fill="#0D9488" />
            <Rect x={20} y={38} width={42} height={12} rx={3} fill="#6366F1" />
            <Rect x={22} y={40} width={36} height={8} fill="#818CF8" />
            <Rect x={18} y={38} width={6} height={12} rx={2} fill="#4F46E5" />
            <Rect x={24} y={26} width={36} height={12} rx={3} fill="#D97706" />
            <Rect x={26} y={28} width={30} height={8} fill="#F59E0B" />
            <Rect x={22} y={26} width={6} height={12} rx={2} fill="#B45309" />
            <Path d="M 44 26 L 44 42 L 47 39 L 50 42 L 50 26 Z" fill="#EF4444" />
            <Rect x={54} y={16} width={6} height={24} rx={2} fill="#FBBF24" transform="rotate(30 54 16)" />
            <Polygon points="64,36 67,42 61,40" fill="#F43F5E" />
        </Svg>
        {label && (
            <View style={[illustratorStyles.labelPill, { backgroundColor: isDark ? 'rgba(20,184,166,0.18)' : '#F0FDF4' }]}>
                <Text style={[illustratorStyles.labelText, { color: '#0F766E' }]}>{label}</Text>
            </View>
        )}
    </View>
);

export const RoadmapTrophyPodium: React.FC<{ label?: string; isDark?: boolean }> = ({ label = "Exam Target", isDark }) => (
    <View style={illustratorStyles.container}>
        <Svg width={74} height={70} viewBox="0 0 80 76">
            <Polygon points="18,16 20,20 24,21 20,22 18,26 16,22 12,21 16,20" fill="#FCD24E" />
            <Polygon points="62,18 64,22 68,23 64,24 62,28 60,24 56,23 60,22" fill="#FCD24E" />
            <Path d="M 28 20 L 52 20 C 52 38, 28 38, 28 20 Z" fill="#F59E0B" />
            <Path d="M 31 22 L 49 22 C 49 35, 31 35, 31 22 Z" fill="#FCD24E" />
            <Path d="M 28 22 C 20 22, 20 32, 28 32" stroke="#F59E0B" strokeWidth={3} fill="none" />
            <Path d="M 52 22 C 60 22, 60 32, 52 32" stroke="#F59E0B" strokeWidth={3} fill="none" />
            <Rect x={38} y={36} width={4} height={12} fill="#D97706" />
            <Polygon points="32,48 48,48 52,58 28,58" fill="#F59E0B" />
            <Rect x={26} y={58} width={28} height={6} rx={2} fill="#78350F" />
            <Circle cx={40} cy={27} r={4} fill="#F59E0B" />
            <Polygon points="40,24 41.5,27 44,27 42,28.5 43,31 40,29.5 37,31 38,28.5 36,27 38.5,27" fill="#FFFFFF" />
        </Svg>
        {label && (
            <View style={[illustratorStyles.labelPill, { backgroundColor: isDark ? 'rgba(244,156,19,0.18)' : '#FEF3C7' }]}>
                <Text style={illustratorStyles.labelText}>{label}</Text>
            </View>
        )}
    </View>
);

const illustratorStyles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
        width: 110,
    },
    speechBubble: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: 6,
        alignItems: 'center',
        position: 'relative',
        ...Platform.select({
            web: { boxShadow: '0 2px 8px rgba(0,0,0,0.08)' },
            default: { elevation: 2 },
        }),
    },
    speechText: {
        fontSize: 11,
        fontFamily: 'Outfit-Bold',
    },
    speechPointer: {
        position: 'absolute',
        bottom: -5,
        alignSelf: 'center',
        width: 0,
        height: 0,
        borderLeftWidth: 5,
        borderRightWidth: 5,
        borderTopWidth: 5,
        borderLeftColor: 'transparent',
        borderRightColor: 'transparent',
    },
    labelPill: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
        marginTop: 4,
    },
    labelText: {
        fontSize: 10,
        fontFamily: 'Outfit-Bold',
        color: '#D97706',
    },
});

