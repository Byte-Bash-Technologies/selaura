import { Injectable } from '@nestjs/common';
import {
  LEVEL_THRESHOLDS,
  LEVEL_INCREMENT_AFTER_10,
} from './progression.constants';

export interface LevelInfo {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progressPercent: number;
  isMaxLevel: boolean;
}

/**
 * Centralized, reusable level calculation. Mirrors the Postgres
 * `level_from_xp()` / `xp_for_level()` functions so the API and the
 * database never disagree.
 */
@Injectable()
export class LevelService {
  levelFromXp(xp: number): number {
    const safeXp = Math.max(0, Math.floor(xp));
    let level = 1;
    for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
      if (safeXp >= LEVEL_THRESHOLDS[i]) level = i + 1;
    }
    if (safeXp >= LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1]) {
      level =
        10 +
        Math.floor(
          (safeXp - LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1]) /
            LEVEL_INCREMENT_AFTER_10,
        );
    }
    return level;
  }

  xpForLevel(level: number): number {
    if (level <= 1) return 0;
    if (level <= LEVEL_THRESHOLDS.length) return LEVEL_THRESHOLDS[level - 1];
    return (
      LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1] +
      (level - LEVEL_THRESHOLDS.length) * LEVEL_INCREMENT_AFTER_10
    );
  }

  /** Detail used to render the XP progress bar in the UI. */
  levelInfo(xp: number): LevelInfo {
    const level = this.levelFromXp(xp);
    const currentThreshold = this.xpForLevel(level);
    const nextThreshold = this.xpForLevel(level + 1);
    const xpIntoLevel = Math.max(0, Math.floor(xp) - currentThreshold);
    const span = nextThreshold - currentThreshold;
    const progressPercent =
      span > 0 ? Math.min(100, Math.round((xpIntoLevel / span) * 100)) : 100;
    return {
      level,
      xpIntoLevel,
      xpForNextLevel: nextThreshold,
      progressPercent,
      isMaxLevel: false,
    };
  }
}
