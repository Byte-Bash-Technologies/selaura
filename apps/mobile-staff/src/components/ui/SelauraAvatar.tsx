import React from 'react';
import { View, Image, ViewStyle, ImageStyle, StyleSheet } from 'react-native';
import teacherAvatarsSheet from '../../../assets/teacher-avatars.png';
import studentAvatarsSheet from '../../../assets/student-avatars.png';

interface SelauraAvatarProps {
    /**
     * Index of the avatar in the sprite sheet grid (1 to 15).
     */
    index: number;
    /** Size of the rendered avatar (width & height), defaults to 48 */
    size?: number;
    /** Avatar type to determine which sprite sheet to use */
    type?: 'teacher' | 'student';
    /** Additional container styling */
    style?: ViewStyle;
}

const TEACHER_AVATAR_COORDS = [
    { left: 53, top: 86, w: 171, h: 184 },
    { left: 242, top: 86, w: 172, h: 182 },
    { left: 430, top: 86, w: 171, h: 183 },
    { left: 620, top: 86, w: 172, h: 184 },
    { left: 806, top: 86, w: 171, h: 183 },
    { left: 53, top: 305, w: 171, h: 181 },
    { left: 241, top: 305, w: 172, h: 181 },
    { left: 432, top: 305, w: 171, h: 181 },
    { left: 620, top: 305, w: 172, h: 181 },
    { left: 804, top: 305, w: 171, h: 181 },
    { left: 55, top: 538, w: 170, h: 182 },
    { left: 240, top: 538, w: 172, h: 182 },
    { left: 429, top: 538, w: 172, h: 182 },
    { left: 618, top: 538, w: 172, h: 182 },
    { left: 808, top: 538, w: 172, h: 182 },
];

const STUDENT_AVATAR_COORDS = [
    // Row 1 (Top row)
    { left: 27, top: 60, w: 150, h: 150 },
    { left: 232, top: 53, w: 150, h: 150 },
    { left: 437, top: 53, w: 150, h: 150 },
    { left: 641, top: 53, w: 150, h: 150 },
    // { left: 846, top: 53, w: 150, h: 150 },
    // Row 2 (Middle row)
    { left: 27, top: 315, w: 150, h: 150 },
    { left: 232, top: 309, w: 150, h: 150 },
    { left: 437, top: 309, w: 150, h: 150 },
    { left: 641, top: 320, w: 150, h: 150 },
    { left: 846, top: 309, w: 150, h: 150 },
    // Row 3 (Bottom row)
    { left: 27, top: 590, w: 150, h: 150 },
    { left: 232, top: 590, w: 150, h: 150 },
    { left: 437, top: 590, w: 150, h: 150 },
    { left: 641, top: 590, w: 150, h: 150 },
    { left: 846, top: 590, w: 150, h: 150 },
];

export const TEACHER_AVATAR_COUNT = TEACHER_AVATAR_COORDS.length;
export const STUDENT_AVATAR_COUNT = STUDENT_AVATAR_COORDS.length;

/**
 * Renders a sliced circular profile avatar from Selaura's custom avatar sprite sheet.
 */
export const SelauraAvatar: React.FC<SelauraAvatarProps> = ({ index, size = 48, type = 'teacher', style }) => {
    const isStudent = type === 'student';
    // Convert 1-based index (1-15) to 0-based coordinate index (0-14)
    const coordIndex = Math.min(Math.max(1, index), 15) - 1;

    // Safely fallback to the first avatar (index 0) if a coordinate is commented out or missing
    const studentCoord = STUDENT_AVATAR_COORDS[coordIndex] || STUDENT_AVATAR_COORDS[0];
    const teacherCoord = TEACHER_AVATAR_COORDS[coordIndex] || TEACHER_AVATAR_COORDS[0];

    const coord = isStudent ? studentCoord : teacherCoord;
    const sourceSheet = isStudent ? studentAvatarsSheet : teacherAvatarsSheet;

    // Extract border styles so they don't affect standard inset layout of absolute child
    const flatStyle = StyleSheet.flatten(style) || {};
    const { borderWidth, borderColor, ...restStyle } = flatStyle;

    const containerStyle: ViewStyle = {
        width: size,
        height: size,
        borderRadius: 999,
        overflow: 'hidden',
        position: 'relative',
        backgroundColor: '#E6F5F2', // Match neutral avatar background
    };

    // Calculate dimensions and alignments based on exact crop bounding boxes
    const imgWidth = (1024 / coord.w) * size;
    const imgHeight = (1024 / coord.h) * size;

    const imageStyle: ImageStyle = {
        width: imgWidth,
        height: imgHeight,
        position: 'absolute',
        left: -(coord.left / coord.w) * size,
        top: -(coord.top / coord.h) * size,
    };

    return (
        <View style={[containerStyle, restStyle]}>
            <Image
                source={sourceSheet}
                style={imageStyle}
                resizeMode="stretch"
            />
            {!!borderWidth && (
                <View style={{
                    position: 'absolute',
                    top: 0, left: 0, right: 0, bottom: 0,
                    borderRadius: 999,
                    borderWidth,
                    borderColor,
                }} />
            )}
        </View>
    );
};
