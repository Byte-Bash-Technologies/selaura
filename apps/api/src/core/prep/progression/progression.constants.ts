/**
 * Central configuration for the Student Progression System.
 * XP / coin values are authoritative here and (mirrored by) the
 * Postgres RPC functions in migrations/024_student_progression.sql.
 */

export const XP_VALUES = {
  SUMMARY_READ: 20,
  FLASHCARDS_COMPLETED: 40,
  MODULE_COMPLETED: 100,
  ASSESSMENT_PASSED: 150,
  PERFECT_SCORE_BONUS: 50,
  DAILY_CHALLENGE: 80,
  IMPROVEMENT_BONUS: 20,
} as const;

export const COIN_VALUES = {
  SUMMARY_READ: 5,
  FLASHCARDS_COMPLETED: 10,
  MODULE_COMPLETED: 20,
  ASSESSMENT_PASSED: 30,
  PERFECT_SCORE_BONUS: 10,
  DAILY_CHALLENGE: 20,
  IMPROVEMENT_BONUS: 5,
} as const;

export const PASS_THRESHOLD = 70;
export const PERFECT_SCORE = 100;

/** Students inactive for this many days are flagged as "at risk". */
export const INACTIVE_DAYS_THRESHOLD = 7;

export const REWARD_ACTIONS = {
  SUMMARY_READ: 'summary_read',
  FLASHCARDS_COMPLETED: 'flashcards_completed',
  MODULE_COMPLETED: 'module_completed',
  ASSESSMENT_PASSED: 'assessment_passed',
  PERFECT_SCORE_BONUS: 'perfect_score_bonus',
  DAILY_CHALLENGE: 'daily_challenge',
  IMPROVEMENT_BONUS: 'improvement_bonus',
} as const;

export const ACHIEVEMENT_KEYS = {
  FIRST_MODULE: 'first_module_completed',
  STREAK_7_DAYS: 'streak_7_days',
  STREAK_30_DAYS: 'streak_30_days',
  XP_1000: 'xp_1000',
  PERFECT_SCORE: 'perfect_score',
  FLASHCARD_MASTER: 'flashcard_master',
  SUMMARY_READER: 'summary_reader',
  FAST_LEARNER: 'fast_learner',
} as const;

/** Level thresholds (index = level - 1). Mirrors level_from_xp() in SQL. */
export const LEVEL_THRESHOLDS = [
  0, 500, 1200, 2200, 3400, 4800, 6400, 8200, 10200, 12400,
];

/** Extra XP required per level beyond level 10. */
export const LEVEL_INCREMENT_AFTER_10 = 1600;
