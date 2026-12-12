import React from 'react';
import type { CSSProperties } from 'react';

// Coordinate tables mirror the mobile app's SelauraAvatar sprite sheets.
const TEACHER_COORDS = [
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

const STUDENT_COORDS = [
  { left: 27, top: 60, w: 150, h: 150 },
  { left: 232, top: 53, w: 150, h: 150 },
  { left: 437, top: 53, w: 150, h: 150 },
  { left: 641, top: 53, w: 150, h: 150 },
  { left: 27, top: 315, w: 150, h: 150 },
  { left: 232, top: 309, w: 150, h: 150 },
  { left: 437, top: 309, w: 150, h: 150 },
  { left: 641, top: 320, w: 150, h: 150 },
  { left: 846, top: 309, w: 150, h: 150 },
  { left: 27, top: 590, w: 150, h: 150 },
  { left: 232, top: 590, w: 150, h: 150 },
  { left: 437, top: 590, w: 150, h: 150 },
  { left: 641, top: 590, w: 150, h: 150 },
  { left: 846, top: 590, w: 150, h: 150 },
];

interface SpriteAvatarProps {
  index: number;
  role?: string;
  size?: number;
  style?: CSSProperties;
}

export default function SpriteAvatar({
  index,
  role = 'teacher',
  size = 110,
  style,
}: SpriteAvatarProps) {
  const isStudent = role === 'student';
  const coords = isStudent ? STUDENT_COORDS : TEACHER_COORDS;
  const coordIndex = Math.min(Math.max(1, index || 1), 15) - 1;
  const c = coords[coordIndex] || coords[0];
  const sheet = isStudent
    ? '/avatars/student-avatars.png'
    : '/avatars/teacher-avatars.png';

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        overflow: 'hidden',
        backgroundImage: `url(${sheet})`,
        backgroundSize: `${(1024 / c.w) * size}px ${(1024 / c.h) * size}px`,
        backgroundPosition: `${-(c.left / c.w) * size}px ${-(c.top / c.h) * size}px`,
        backgroundRepeat: 'no-repeat',
        ...style,
      }}
    />
  );
}