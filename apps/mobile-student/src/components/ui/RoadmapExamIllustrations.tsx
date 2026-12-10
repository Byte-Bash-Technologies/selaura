import React from 'react';
import { View, StyleSheet, Platform, StyleProp, ViewStyle } from 'react-native';
import Svg, {
    G, Path, Rect, Circle, Polygon, Defs, LinearGradient, Stop
} from 'react-native-svg';

interface CharacterIllustrationProps {
    width?: number;
    height?: number;
    style?: StyleProp<ViewStyle>;
}

/**
 * 1. StudentReadingCharacterIllustration
 * Character: Student sitting and engrossed in reading a large study book.
 * Palette: Pure orange theme (#F97316, #EA580C, #FBBF24, #C2410C) with transparent background.
 */
export const StudentReadingCharacterIllustration: React.FC<CharacterIllustrationProps> = ({
    width = 220,
    height = 200,
    style,
}) => {
    return (
        <View style={[styles.container, { width, height }, style]}>
            <Svg width={width} height={height} viewBox="0 0 220 200" fill="none">
                <Defs>
                    <LinearGradient id="orangeSweaterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <Stop offset="0%" stopColor="#FB923C" />
                        <Stop offset="100%" stopColor="#EA580C" />
                    </LinearGradient>
                    <LinearGradient id="orangeBookGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <Stop offset="0%" stopColor="#F97316" />
                        <Stop offset="100%" stopColor="#C2410C" />
                    </LinearGradient>
                </Defs>

                {/* Floating Orange Sparks & Thoughts */}
                <Circle cx="35" cy="45" r="4" fill="#F97316" opacity={0.7} />
                <Circle cx="48" cy="32" r="2.5" fill="#FBBF24" opacity={0.8} />
                <Circle cx="185" cy="40" r="3" fill="#FB923C" opacity={0.8} />
                <Circle cx="198" cy="55" r="2" fill="#EA580C" opacity={0.6} />

                {/* Character Sitting Legs / Pants */}
                <G fill="#334155">
                    {/* Left Thigh & Leg */}
                    <Path d="M78 140 C75 155 70 175 88 185 C98 190 115 186 112 178 C105 165 102 152 98 140 Z" />
                    {/* Right Leg bent underneath */}
                    <Path d="M125 140 C135 155 145 170 135 184 C125 190 108 188 114 178 C120 165 122 152 125 140 Z" />
                </G>
                {/* Shoes in Orange & White */}
                <Path d="M82 184 L102 186 C106 186 108 192 102 194 L76 193 C74 188 77 184 82 184 Z" fill="#EA580C" />
                <Path d="M128 183 L148 185 C152 185 154 191 148 193 L122 192 C120 187 123 183 128 183 Z" fill="#EA580C" />
                <Rect x="76" y="191" width="28" height="3" rx="1.5" fill="#FFFFFF" opacity={0.8} />
                <Rect x="122" y="190" width="28" height="3" rx="1.5" fill="#FFFFFF" opacity={0.8} />

                {/* Stool / Seat Shadow Base (Transparent, Minimal) */}
                <Path d="M68 152 Q110 156 152 152 L148 160 Q110 164 72 160 Z" fill="#E2E8F0" opacity={0.5} />

                {/* Character Torso: Vibrant Orange Hoodie */}
                <Path d="M82 88 C76 102 74 125 78 142 L142 142 C146 125 144 102 138 88 Z" fill="url(#orangeSweaterGrad)" />
                {/* Hoodie Kangaroo Pocket */}
                <Path d="M92 120 Q110 124 128 120 L125 136 Q110 140 95 136 Z" fill="#C2410C" opacity={0.5} />
                {/* Hoodie Drawstrings */}
                <Path d="M104 88 L103 105" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
                <Path d="M116 88 L117 105" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />

                {/* Character Head & Neck */}
                <Rect x="104" y="74" width="12" height="18" rx="4" fill="#FED7AA" />
                <Circle cx="110" cy="58" r="22" fill="#FED7AA" />

                {/* Facial Features (Focused Study Expression) */}
                {/* Eyes looking down at book */}
                <Path d="M102 58 Q106 63 110 58" stroke="#78350F" strokeWidth="2" fill="none" strokeLinecap="round" />
                <Path d="M114 58 Q118 63 122 58" stroke="#78350F" strokeWidth="2" fill="none" strokeLinecap="round" />
                {/* Soft Smile */}
                <Path d="M109 68 Q112 71 115 68" stroke="#78350F" strokeWidth="1.6" fill="none" strokeLinecap="round" />

                {/* Modern Hairstyle */}
                <Path d="M88 54 C88 34 102 32 118 32 C132 32 136 42 134 56 C130 52 126 50 122 52 C116 48 110 50 106 54 C98 52 92 53 88 54 Z" fill="#1E293B" />
                <Path d="M88 54 C88 64 92 70 94 72 C93 64 91 58 92 54 Z" fill="#1E293B" />

                {/* Arms Holding the Open Book */}
                {/* Left Arm in Orange Sleeve */}
                <Path d="M82 92 C74 104 76 122 92 124 L96 114 C86 112 84 102 88 94 Z" fill="#EA580C" />
                {/* Right Arm in Orange Sleeve */}
                <Path d="M138 92 C146 104 144 122 128 124 L124 114 C134 112 136 102 132 94 Z" fill="#EA580C" />
                {/* Hands holding the book */}
                <Circle cx="94" cy="122" r="5" fill="#FED7AA" />
                <Circle cx="126" cy="122" r="5" fill="#FED7AA" />

                {/* Big Open Book in Hands (Orange Cover, Clean Pages) */}
                <Polygon points="70,118 110,126 110,154 68,145" fill="#FFFFFF" stroke="#EA580C" strokeWidth="2" />
                <Polygon points="110,126 150,118 152,145 110,154" fill="#FFF7ED" stroke="#EA580C" strokeWidth="2" />
                {/* Book Spine */}
                <Path d="M110 126 L110 154" stroke="#C2410C" strokeWidth="2.5" />
                {/* Text lines on pages */}
                <Rect x="76" y="125" width="26" height="2" rx="1" fill="#F97316" />
                <Rect x="76" y="130" width="22" height="2" rx="1" fill="#FB923C" />
                <Rect x="76" y="135" width="28" height="2" rx="1" fill="#CBD5E1" />
                <Rect x="118" y="125" width="26" height="2" rx="1" fill="#F97316" />
                <Rect x="118" y="130" width="20" height="2" rx="1" fill="#FB923C" />
                <Rect x="118" y="135" width="24" height="2" rx="1" fill="#CBD5E1" />
            </Svg>
        </View>
    );
};

/**
 * 2. StudentExamQuizCharacterIllustration
 * Character: Student taking an exam, holding a clipboard checklist with an orange pen.
 * Palette: Pure orange theme with transparent background.
 */
export const StudentExamQuizCharacterIllustration: React.FC<CharacterIllustrationProps> = ({
    width = 220,
    height = 200,
    style,
}) => {
    return (
        <View style={[styles.container, { width, height }, style]}>
            <Svg width={width} height={height} viewBox="0 0 220 200" fill="none">
                <Defs>
                    <LinearGradient id="quizShirtGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <Stop offset="0%" stopColor="#F97316" />
                        <Stop offset="100%" stopColor="#D97706" />
                    </LinearGradient>
                </Defs>

                {/* Floating Exam Sparkles */}
                <Path d="M28 65 L36 65 M32 61 L32 69" stroke="#F97316" strokeWidth="2.5" strokeLinecap="round" />
                <Path d="M188 75 L196 75 M192 71 L192 79" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
                <Circle cx="180" cy="45" r="3.5" fill="#FB923C" />

                {/* Student Legs / Pants */}
                <Path d="M86 138 L84 185 C84 190 94 192 98 185 L102 138 Z" fill="#1E293B" />
                <Path d="M112 138 L114 185 C114 190 124 192 128 185 L126 138 Z" fill="#1E293B" />
                {/* Orange Sneakers */}
                <Path d="M80 184 L98 184 C102 184 104 190 98 192 L76 192 C74 187 77 184 80 184 Z" fill="#EA580C" />
                <Path d="M116 184 L134 184 C138 184 140 190 134 192 L112 192 C110 187 113 184 116 184 Z" fill="#EA580C" />

                {/* Torso: Orange College Crewneck */}
                <Path d="M78 86 C72 100 72 120 76 138 L134 138 C138 120 138 100 132 86 Z" fill="url(#quizShirtGrad)" />
                {/* College Emblem "S" on Shirt */}
                <Circle cx="94" cy="102" r="7" fill="#FFFFFF" opacity={0.3} />
                <Path d="M96 99 Q92 99 92 102 Q96 103 96 105 Q92 106 92 105" stroke="#FFFFFF" strokeWidth="1.5" fill="none" />

                {/* Head, Hair & Cap */}
                <Rect x="100" y="72" width="12" height="16" rx="4" fill="#FED7AA" />
                <Circle cx="106" cy="56" r="21" fill="#FED7AA" />

                {/* Modern Orange Backward Baseball Cap */}
                <Path d="M86 52 C86 36 96 34 108 34 C120 34 126 40 126 52 Z" fill="#EA580C" />
                <Rect x="80" y="50" width="16" height="5" rx="2.5" fill="#C2410C" />
                <Circle cx="106" cy="34" r="2.5" fill="#FDE047" />

                {/* Face Features: Cheerful Exam Taker */}
                <Circle cx="100" cy="54" r="2" fill="#78350F" />
                <Circle cx="112" cy="54" r="2" fill="#78350F" />
                <Path d="M102 62 Q106 66 110 62" stroke="#78350F" strokeWidth="1.8" fill="none" strokeLinecap="round" />

                {/* Big Exam Clipboard in Character's Hands */}
                <G transform="translate(118, 92) rotate(-8)">
                    {/* Clipboard Backboard */}
                    <Rect x="0" y="0" width="68" height="92" rx="8" fill="#78350F" />
                    {/* Clipboard Top Clamp */}
                    <Rect x="20" y="-4" width="28" height="10" rx="3" fill="#D97706" />
                    {/* Test Paper Sheet */}
                    <Rect x="4" y="6" width="60" height="82" rx="5" fill="#FFFFFF" />

                    {/* Question Checkmarks (Green & Orange) */}
                    <Path d="M10 20 L13 23 L18 17" stroke="#16A34A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <Rect x="22" y="19" width="36" height="3" rx="1.5" fill="#64748B" />

                    <Path d="M10 34 L13 37 L18 31" stroke="#16A34A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <Rect x="22" y="33" width="30" height="3" rx="1.5" fill="#64748B" />

                    <Path d="M10 48 L13 51 L18 45" stroke="#F97316" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    <Rect x="22" y="47" width="34" height="3" rx="1.5" fill="#F97316" />

                    <Circle cx="14" cy="62" r="4" stroke="#CBD5E1" strokeWidth="1.5" />
                    <Rect x="22" y="61" width="26" height="3" rx="1.5" fill="#CBD5E1" />

                    {/* Grade Score Stamp: 10/10 */}
                    <Rect x="36" y="70" width="24" height="14" rx="4" fill="rgba(249,115,22,0.15)" stroke="#F97316" strokeWidth="1.2" />
                    <Circle cx="44" cy="77" r="2" fill="#F97316" />
                    <Circle cx="52" cy="77" r="2" fill="#F97316" />
                </G>

                {/* Left Arm holding clipboard */}
                <Path d="M80 92 C74 105 85 125 118 122" stroke="url(#quizShirtGrad)" strokeWidth="12" strokeLinecap="round" fill="none" />
                <Circle cx="120" cy="120" r="5" fill="#FED7AA" />

                {/* Right Arm Holding Pen Writing on Paper */}
                <Path d="M130 92 C145 102 155 115 142 125" stroke="url(#quizShirtGrad)" strokeWidth="12" strokeLinecap="round" fill="none" />
                <Circle cx="140" cy="125" r="5" fill="#FED7AA" />
                {/* Stylized Orange Pen */}
                <Path d="M138 126 L148 116" stroke="#EA580C" strokeWidth="3.5" strokeLinecap="round" />
                <Circle cx="148" cy="116" r="2" fill="#FDE047" />
            </Svg>
        </View>
    );
};

/**
 * 3. StudentThinkingCharacterIllustration
 * Character: Student with hand on chin in deep thought, idea lightbulb overhead.
 * Palette: Pure orange theme with transparent background.
 */
export const StudentThinkingCharacterIllustration: React.FC<CharacterIllustrationProps> = ({
    width = 220,
    height = 200,
    style,
}) => {
    return (
        <View style={[styles.container, { width, height }, style]}>
            <Svg width={width} height={height} viewBox="0 0 220 200" fill="none">
                <Defs>
                    <LinearGradient id="orangeJacketGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <Stop offset="0%" stopColor="#FB923C" />
                        <Stop offset="100%" stopColor="#EA580C" />
                    </LinearGradient>
                </Defs>

                {/* Glowing Idea Lightbulb Hovering Above Head (Orange Theme) */}
                <G transform="translate(100, 16)">
                    <Path d="M12 0 L12 5 M22 5 L18 8 M2 5 L6 8" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
                    <Path d="M6 14 C3 19 7 25 12 25 C17 25 21 19 18 14 C16 11 8 11 6 14 Z" fill="#FDE047" stroke="#F97316" strokeWidth="1.5" />
                    <Path d="M10 25 L14 25 M11 27 L13 27" stroke="#D97706" strokeWidth="1.5" strokeLinecap="round" />
                </G>

                {/* Floating Knowledge Star Sparks */}
                <Circle cx="45" cy="55" r="3" fill="#F97316" />
                <Circle cx="175" cy="65" r="3.5" fill="#F59E0B" />
                <Path d="M185 45 L190 49 L185 53 L180 49 Z" fill="#FB923C" />

                {/* Legs / Jeans */}
                <Path d="M88 142 L86 186 C86 191 96 193 100 186 L104 142 Z" fill="#334155" />
                <Path d="M112 142 L114 186 C114 191 124 193 128 186 L126 142 Z" fill="#334155" />
                {/* Orange Shoes */}
                <Path d="M82 186 L100 186 C104 186 106 191 100 193 L78 193 C76 188 79 186 82 186 Z" fill="#EA580C" />
                <Path d="M116 186 L134 186 C138 186 140 191 134 193 L112 193 C110 188 113 186 116 186 Z" fill="#EA580C" />

                {/* Character Torso: Open Orange Jacket with White T-Shirt */}
                <Path d="M80 90 C74 104 74 124 78 142 L134 142 C138 124 138 104 132 90 Z" fill="url(#orangeJacketGrad)" />
                {/* White Inner Shirt */}
                <Polygon points="98,90 114,90 118,142 94,142" fill="#FFFFFF" />
                <Path d="M98 90 Q106 95 114 90" stroke="#E2E8F0" strokeWidth="2" fill="none" />

                {/* Student Backpack Strap across shoulder */}
                <Path d="M84 90 C84 105 88 125 90 138" stroke="#78350F" strokeWidth="4" strokeLinecap="round" fill="none" />

                {/* Head, Hair & Glasses */}
                <Rect x="100" y="74" width="12" height="18" rx="4" fill="#FED7AA" />
                <Circle cx="106" cy="58" r="21" fill="#FED7AA" />

                {/* Stylish Dark Hair with Wave */}
                <Path d="M86 55 C86 35 100 34 116 34 C128 34 134 42 132 58 C128 54 122 52 118 54 C112 50 106 52 102 56 C96 54 90 54 86 55 Z" fill="#0F172A" />

                {/* Smart Round Glasses in Orange */}
                <Circle cx="98" cy="57" r="6" stroke="#EA580C" strokeWidth="1.8" fill="none" />
                <Circle cx="114" cy="57" r="6" stroke="#EA580C" strokeWidth="1.8" fill="none" />
                <Path d="M104 57 L108 57" stroke="#EA580C" strokeWidth="1.8" />
                {/* Inquisitive Eyes inside glasses */}
                <Circle cx="99" cy="56" r="2" fill="#1E293B" />
                <Circle cx="115" cy="56" r="2" fill="#1E293B" />

                {/* Left Arm Raised with Hand on Chin (Thinking Pose) */}
                <Path d="M82 92 C74 108 80 125 100 118 L104 78" stroke="url(#orangeJacketGrad)" strokeWidth="11" strokeLinecap="round" fill="none" />
                {/* Hand on Chin */}
                <Circle cx="106" cy="74" r="5" fill="#FED7AA" />

                {/* Right Arm at Side */}
                <Path d="M130 92 C138 105 138 120 132 135" stroke="url(#orangeJacketGrad)" strokeWidth="11" strokeLinecap="round" fill="none" />
                <Circle cx="132" cy="138" r="5" fill="#FED7AA" />
            </Svg>
        </View>
    );
};

/**
 * 4. StudentCelebrationCharacterIllustration
 * Character: Student with graduation cap, jumping / arms up celebrating passing the exam with A+.
 * Palette: Pure orange theme with transparent background.
 */
export const StudentCelebrationCharacterIllustration: React.FC<CharacterIllustrationProps> = ({
    width = 220,
    height = 200,
    style,
}) => {
    return (
        <View style={[styles.container, { width, height }, style]}>
            <Svg width={width} height={height} viewBox="0 0 220 200" fill="none">
                <Defs>
                    <LinearGradient id="celebOrangeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <Stop offset="0%" stopColor="#F97316" />
                        <Stop offset="100%" stopColor="#EA580C" />
                    </LinearGradient>
                </Defs>

                {/* Celebratory Confetti Burst Around Character (Orange, Gold & Amber) */}
                <Path d="M40 38 L45 42 L40 46 L35 42 Z" fill="#F59E0B" />
                <Path d="M180 32 L185 36 L180 40 L175 36 Z" fill="#F97316" />
                <Circle cx="30" cy="80" r="3.5" fill="#FB923C" />
                <Circle cx="190" cy="85" r="3" fill="#FBBF24" />
                <Circle cx="50" cy="120" r="2.5" fill="#EA580C" />
                <Circle cx="170" cy="125" r="3.5" fill="#F59E0B" />
                <Rect x="42" y="60" width="8" height="3" rx="1.5" fill="#FDE047" transform="rotate(25 42 60)" />
                <Rect x="175" y="60" width="8" height="3" rx="1.5" fill="#FB923C" transform="rotate(-25 175 60)" />

                {/* Jumping Legs (Dynamic Joyful Stance) */}
                <G fill="#1E293B">
                    {/* Left Leg bent outward */}
                    <Path d="M90 136 C80 150 72 168 80 182 C86 186 96 182 96 174 C96 160 98 148 100 136 Z" />
                    {/* Right Leg bent in celebration */}
                    <Path d="M116 136 C124 150 136 168 130 182 C124 186 114 182 114 174 C114 160 114 148 112 136 Z" />
                </G>
                {/* Orange Sneakers with White Soles */}
                <Path d="M72 180 L90 180 C94 180 96 186 90 188 L68 188 C66 183 69 180 72 180 Z" fill="#EA580C" />
                <Path d="M122 180 L140 180 C144 180 146 186 140 188 L118 188 C116 183 119 180 122 180 Z" fill="#EA580C" />
                <Rect x="68" y="186" width="22" height="2" fill="#FFFFFF" />
                <Rect x="118" y="186" width="22" height="2" fill="#FFFFFF" />

                {/* Torso: Bright Orange Celebration Hoodie */}
                <Path d="M84 86 C78 100 76 120 80 138 L132 138 C136 120 134 100 128 86 Z" fill="url(#celebOrangeGrad)" />
                {/* Large "A+" Badge on Chest */}
                <Circle cx="106" cy="110" r="14" fill="#FFFFFF" />
                <Path d="M102 116 L104 104 L108 104 L110 116 M103 112 L109 112" stroke="#EA580C" strokeWidth="2" strokeLinecap="round" />
                <Path d="M112 108 L116 108 M114 106 L114 110" stroke="#EA580C" strokeWidth="1.8" strokeLinecap="round" />

                {/* Head & Neck */}
                <Rect x="100" y="72" width="12" height="16" rx="4" fill="#FED7AA" />
                <Circle cx="106" cy="56" r="21" fill="#FED7AA" />

                {/* Big Happy Smile & Eyes */}
                <Circle cx="100" cy="54" r="2" fill="#78350F" />
                <Circle cx="112" cy="54" r="2" fill="#78350F" />
                <Path d="M100 62 Q106 70 112 62 Z" fill="#DC2626" />
                <Path d="M102 62 Q106 65 110 62" stroke="#FFFFFF" strokeWidth="1.5" fill="none" />

                {/* Graduation Cap (Mortarboard) with Orange Tassel */}
                <G transform="translate(106, 32)">
                    {/* Mortarboard Diamond Top */}
                    <Polygon points="0,-14 36,-3 0,8 -36,-3" fill="#1E293B" />
                    {/* Cap Base */}
                    <Path d="M-18 -2 C-18 10 18 10 18 -2 Z" fill="#0F172A" />
                    {/* Golden Button & Orange Tassel */}
                    <Circle cx="0" cy="-4" r="2.5" fill="#F59E0B" />
                    <Path d="M0 -4 Q18 0 22 14" stroke="#F97316" strokeWidth="2.5" fill="none" />
                    <Polygon points="20,14 24,14 26,22 18,22" fill="#F59E0B" />
                </G>

                {/* Raised Left Arm Holding Certificate */}
                <Path d="M84 90 C72 75 62 60 52 48" stroke="url(#celebOrangeGrad)" strokeWidth="12" strokeLinecap="round" fill="none" />
                <Circle cx="50" cy="46" r="5" fill="#FED7AA" />
                {/* Certificate Diploma Tied with Orange Ribbon */}
                <G transform="translate(32, 28) rotate(-25)">
                    <Rect x="0" y="0" width="34" height="12" rx="3" fill="#FFF7ED" stroke="#F97316" strokeWidth="1.5" />
                    <Rect x="14" y="-1" width="6" height="14" rx="1.5" fill="#EA580C" />
                </G>

                {/* Raised Right Arm in Fist Pump */}
                <Path d="M128 90 C140 75 150 60 160 48" stroke="url(#celebOrangeGrad)" strokeWidth="12" strokeLinecap="round" fill="none" />
                <Circle cx="162" cy="46" r="6" fill="#FED7AA" />
            </Svg>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
        ...Platform.select({
            web: { pointerEvents: 'none' } as any,
            default: {},
        }),
    },
});
