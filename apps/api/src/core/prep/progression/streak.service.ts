import { Injectable } from '@nestjs/common';

export interface StreakResult {
  currentStreak: number;
  /** true when today's activity advanced the streak (or started a new one) */
  incremented: boolean;
}

const startOfDay = (date: Date): Date => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

/**
 * Streak rules:
 *  - A streak only grows through meaningful learning activity (never login).
 *  - It advances at most once per calendar day.
 *  - Missing a day resets it back to 1 on the next activity.
 */
@Injectable()
export class StreakService {
  computeNextStreak(
    currentStreak: number,
    lastActivityDate: string | Date | null,
    today: Date = new Date(),
  ): StreakResult {
    const todayDay = startOfDay(today);
    const lastDay = lastActivityDate
      ? startOfDay(new Date(lastActivityDate))
      : null;

    if (!lastDay) {
      return { currentStreak: 1, incremented: true };
    }

    const diffDays = Math.round(
      (todayDay.getTime() - lastDay.getTime()) / (24 * 60 * 60 * 1000),
    );

    if (diffDays === 0) {
      // Already active today — never double-count.
      return { currentStreak, incremented: false };
    }
    if (diffDays === 1) {
      return { currentStreak: currentStreak + 1, incremented: true };
    }
    // Streak broken by inactivity.
    return { currentStreak: 1, incremented: true };
  }
}
