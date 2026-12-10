/**
 * Aptitude constants — XP rules, visual labels, charm & teal theme tokens.
 */

// ─── Charm & Teal Theme Tokens ─────────────────────────────────

export const CHARM_TEAL = {
    // Primary Teals
    primary: '#0D9488',
    primaryLight: '#14B8A6',
    primaryLighter: '#2DD4BF',
    primaryPale: '#CCFBF1',
    primaryDark: '#0F766E',
    primaryDeep: '#115E59',
    primarySubtleLight: 'rgba(13, 148, 136, 0.08)',
    primarySubtleDark: 'rgba(45, 212, 191, 0.14)',
    glowLight: 'rgba(20, 184, 166, 0.22)',
    glowDark: 'rgba(45, 212, 191, 0.32)',
    borderLight: 'rgba(20, 184, 166, 0.22)',
    borderDark: 'rgba(45, 212, 191, 0.24)',

    // Gradient Sets
    gradientTeal: ['#0D9488', '#0F766E'] as const,
    gradientTealBright: ['#14B8A6', '#0D9488'] as const,
    gradientTealDark: ['#115E59', '#042F2E'] as const,
    gradientCyanTeal: ['#06B6D4', '#0D9488'] as const,
    gradientCardLight: ['#FFFFFF', '#F0FDFA'] as const,
    gradientCardDark: ['#141D26', '#0F1E24'] as const,

    // Charm Accents
    gold: '#F59E0B',
    goldGlow: 'rgba(245, 158, 11, 0.22)',
    amber: '#D97706',
    emerald: '#10B981',
    emeraldGlow: 'rgba(16, 185, 129, 0.20)',
    coral: '#F43F5E',
    violet: '#8B5CF6',
    sky: '#0284C7',
    indigo: '#6366F1',
};

// ─── XP rules (mirror `002_aptitude_functions.sql`) ────────────

export const XP_PER_DIFFICULTY_LEVEL = 10;
export const XP_PERFECT_NODE_BONUS = 20;
export const STREAK_MULTIPLIER = 1.5;
export const STREAK_MULTIPLIER_MIN_DAYS = 3;

/** Unlimited retries; the answer is revealed on the 2nd wrong attempt. */
export const REVEAL_ANSWER_AFTER_ATTEMPTS = 2;

// ─── Difficulty ────────────────────────────────────────────────

export const QUESTION_DIFFICULTY_LABEL: Record<number, string> = {
    1: 'Starter',
    2: 'Easy',
    3: 'Medium',
    4: 'Hard',
    5: 'Expert',
};

export const QUESTION_DIFFICULTY_COLOR: Record<number, string> = {
    1: '#0D9488', // Charming Emerald Teal for starter
    2: '#10B981',
    3: '#F59E0B',
    4: '#F97316',
    5: '#EF4444',
};

export const UNIT_DIFFICULTY_COLOR: Record<string, string> = {
    beginner: '#0D9488', // Teal-aligned beginner
    intermediate: '#F59E0B',
    advanced: '#F43F5E',
};

export const UNIT_DIFFICULTY_LABEL: Record<string, string> = {
    beginner: 'Beginner',
    intermediate: 'Intermediate',
    advanced: 'Advanced',
};

// ─── Node states ───────────────────────────────────────────────

export const NODE_STATE_CONFIG = {
    locked: { label: 'Locked', icon: '🔒' },
    available: { label: 'Start', icon: '▶️' },
    in_progress: { label: 'Continue', icon: '🔥' },
    completed: { label: 'Review', icon: '✅' },
} as const;

export const NODE_STATE_COLOR: Record<string, string> = {
    locked: '#94A3B8',
    available: '#0D9488',
    in_progress: '#F59E0B',
    completed: '#10B981',
};

// ─── Card types ────────────────────────────────────────────────

export const CARD_TYPE_LABEL: Record<string, string> = {
    concept: 'Concept',
    formula: 'Formula',
    example: 'Example',
    visual: 'Explore',
    summary: 'Summary',
};

export const CARD_TYPE_COLOR: Record<string, string> = {
    concept: '#0D9488',
    formula: '#0284C7',
    example: '#D97706',
    visual: '#8B5CF6',
    summary: '#14B8A6',
};

// ─── Question types ────────────────────────────────────────────

export const QUESTION_TYPE_LABEL: Record<string, string> = {
    multiple_choice: 'Multiple choice',
    fill_in_the_blank: 'Fill in the blank',
    true_false: 'True or false',
};

// ─── Playing cards ─────────────────────────────────────────────

export const SUIT_SYMBOL: Record<string, string> = {
    hearts: '♥',
    diamonds: '♦',
    clubs: '♣',
    spades: '♠',
};

export const SUIT_COLOR: Record<string, string> = {
    hearts: '#DC2626',
    diamonds: '#DC2626',
    clubs: '#0F172A',
    spades: '#0F172A',
};

export const RANKS = [
    'A',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
    '9',
    '10',
    'J',
    'Q',
    'K',
] as const;

export const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'] as const;

// ─── Speed modes ───────────────────────────────────────────────

export type AptitudeSpeedMode =
    | '60_second_sprint'
    | '3_minute_blitz'
    | '5_question_round'
    | 'survival'
    | 'perfect_run';

export const APTITUDE_SPEED_LIMITS: Record<AptitudeSpeedMode, number> = {
    '60_second_sprint': 60,
    '3_minute_blitz': 180,
    '5_question_round': 300,
    survival: 300,
    perfect_run: 300,
};

export const APTITUDE_SPEED_MODES: Array<{
    key: AptitudeSpeedMode;
    label: string;
    note: string;
}> = [
    {
        key: '60_second_sprint',
        label: '60-second Sprint',
        note: 'Answer as many as possible',
    },
    {
        key: '3_minute_blitz',
        label: '3-minute Blitz',
        note: 'Fast recall under pressure',
    },
    {
        key: '5_question_round',
        label: '5-question Round',
        note: 'A quick accuracy check',
    },
    {
        key: 'survival',
        label: 'Survival',
        note: 'Keep going until you miss',
    },
    {
        key: 'perfect_run',
        label: 'Perfect Run',
        note: 'Finish without a mistake',
    },
];

// ─── Animation ─────────────────────────────────────────────────

export const APTITUDE_ANIM = {
    cardTransition: 220,
    feedbackFlash: 350,
    xpCountUp: 700,
} as const;
