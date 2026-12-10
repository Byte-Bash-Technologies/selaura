/**
 * TypeScript contracts for the Aptitude Arena.
 * These mirror the NestJS responses in `src/aptitude`.
 */

export type QuestionType =
    | 'multiple_choice'
    | 'fill_in_the_blank'
    | 'true_false';

export type NodeState = 'locked' | 'available' | 'in_progress' | 'completed';

export type VisualType =
    | 'none'
    | 'coin'
    | 'dice'
    | 'playing_cards'
    | 'spinner'
    | 'bar'
    | 'pie';

export type CardType = 'concept' | 'formula' | 'example' | 'visual' | 'summary';

export type UnitDifficulty = 'beginner' | 'intermediate' | 'advanced';

// ─── Core content ──────────────────────────────────────────────

export interface AptitudeUnit {
    id: string;
    slug: string;
    title: string;
    description: string | null;
    category: string;
    difficulty: UnitDifficulty;
    estimated_minutes: number;
    emoji: string;
    accent_color: string;
    sort_order: number;
    total_nodes: number;
    nodes_completed?: number;
    progress_pct?: number;
    xp_earned?: number;
    is_completed?: boolean;
}

export interface AptitudeNode {
    id: string;
    unit_id: string;
    node_number: number;
    title: string;
    concept: string | null;
    sort_order: number;
    state: NodeState;
    xp_earned: number;
    bonus_xp: number;
    is_perfect: boolean;
    completed_at: string | null;
    total_cards?: number;
    total_questions?: number;
}

export interface ConceptCard {
    id: string;
    node_id: string;
    card_type: CardType;
    title: string;
    body: string | null;
    visual_type: VisualType;
    visual_config: Record<string, any>;
    sort_order: number;
}

export interface QuestionProgress {
    attempts: number;
    is_correct: boolean;
    ever_failed: boolean;
    answer_given: string | null;
    xp_earned: number;
}

/** UI-side merged answer state (persisted progress + latest feedback). */
export interface AnswerState {
    attempts: number;
    is_correct: boolean;
    ever_failed: boolean;
    answer_given: string | null;
    xp_earned: number;
    correct_answer: string | null;
    hint: string | null;
}

export interface AptitudeQuestion {
    id: string;
    node_id: string;
    question_type: QuestionType;
    question_text: string;
    options: string[] | null;
    hint: string | null;
    visual_type: VisualType;
    visual_config: Record<string, any>;
    sort_order: number;
    difficulty_level: number;
    my_progress: QuestionProgress;
    correct_answer: string | null;
}

export interface NodeCompletion {
    node_id: string;
    completed_at: string;
    xp_earned: number;
    bonus_xp: number;
    is_perfect: boolean;
    streak_days: number;
}

// ─── Progress & stats ──────────────────────────────────────────

export interface AptitudeStats {
    total_xp: number;
    nodes_completed: number;
    current_streak: number;
    longest_streak: number;
    last_activity_date: string | null;
}

export interface UnitProgress {
    unit_id: string;
    nodes_completed: number;
    total_nodes: number;
    progress_pct: number;
    total_xp: number;
    is_completed: boolean;
}

// ─── API response shapes ───────────────────────────────────────

export interface AptitudeOverviewResponse {
    stats: AptitudeStats;
    units: AptitudeUnit[];
}

export interface UnitDetailResponse {
    unit: AptitudeUnit;
    nodes: AptitudeNode[];
    progress: UnitProgress;
    stats: AptitudeStats;
}

export interface NodeUnitRef {
    id: string;
    slug: string;
    title: string;
    emoji: string;
    accent_color: string;
}

export interface NodeDetailResponse {
    node: {
        id: string;
        unit_id: string;
        node_number: number;
        title: string;
        concept: string | null;
        state: NodeState;
        is_completed: boolean;
    };
    unit: NodeUnitRef;
    cards: ConceptCard[];
    questions: AptitudeQuestion[];
    completion: NodeCompletion | null;
    progress: UnitProgress;
    next_node_id: string | null;
    previous_node_id: string | null;
    stats: AptitudeStats;
}

export interface SubmitAnswerResponse {
    is_correct: boolean;
    correct_answer: string | null;
    hint: string | null;
    xp_earned: number;
    attempts: number;
    can_retry: boolean;
    ever_failed: boolean;
}

export interface CompleteNodeResponse {
    success: boolean;
    already_completed: boolean;
    xp_earned: number;
    base_xp: number;
    bonus_xp: number;
    streak_multiplier: number;
    total_xp: number;
    streak_days: number;
    is_perfect: boolean;
    next_node_id: string | null;
    unit_progress: UnitProgress;
}

export interface LeaderboardEntry {
    rank: number;
    user_id: string;
    display_name: string;
    avatar_no: number;
    total_xp: number;
    nodes_completed: number;
    is_me: boolean;
}

export interface LeaderboardResponse {
    unit_id: string;
    entries: LeaderboardEntry[];
    me: LeaderboardEntry | null;
}

export type AptitudeSection =
    | 'aptitude'
    | 'mock-tests'
    | 'practice'
    | 'contests'
    | 'mistakes'
    | 'formulas'
    | 'analytics'
    | 'speed';

export interface AptitudeFeatureQuestion {
    id: string;
    question_type: QuestionType;
    question_text: string;
    options: string[] | null;
    hint: string | null;
    visual_type: VisualType;
    visual_config: Record<string, any>;
    sort_order: number;
    difficulty_level: number;
}

export interface AptitudePracticeSessionResponse {
    session: Record<string, any>;
    questions: AptitudeFeatureQuestion[];
}

export interface AptitudeMockTest {
    id: string;
    title: string;
    description: string | null;
    category: string;
    difficulty: UnitDifficulty;
    duration_seconds: number;
    question_count: number;
    negative_marking: number;
    max_score: number;
}

export interface AptitudeContest {
    id: string;
    title: string;
    description: string | null;
    status: 'draft' | 'upcoming' | 'live' | 'completed' | 'cancelled';
    duration_seconds: number;
    question_count: number;
    max_score: number;
    starts_at: string | null;
    ends_at: string | null;
    is_published?: boolean;
    institution_id?: string | null;
    my_attempt: {
        status?: string;
        score?: number;
        rank?: number | null;
        submitted_at?: string | null;
    } | null;
}

export interface AptitudeContestLeaderboardEntry {
    rank: number;
    user_id: string;
    display_name: string;
    score: number;
    correct_count: number;
    submitted_at: string | null;
    is_me: boolean;
}

export interface AptitudeContestLeaderboard {
    contest_id: string;
    title: string;
    max_score: number;
    entries: AptitudeContestLeaderboardEntry[];
    me: AptitudeContestLeaderboardEntry | null;
}

export interface AptitudeFormula {
    id: string;
    title: string;
    topic: string;
    formula: string;
    explanation: string | null;
    example: string | null;
    shortcut_tip: string | null;
    difficulty_level: number;
    is_saved?: boolean;
}

// ─── Analytics & review ────────────────────────────────────────

export interface AptitudeAnalyticsUnitBreakdown {
    unit_id: string;
    title: string;
    category: string;
    question_count: number;
    correct_count: number;
    accuracy_pct: number;
}

export interface AptitudeAnalyticsCategoryBreakdown {
    category: string;
    question_count: number;
    correct_count: number;
    accuracy_pct: number;
}

export interface AptitudeRecentPractice {
    unit_id: string | null;
    unit_title: string | null;
    score: number;
    correct_count: number;
    question_count: number;
    xp_earned: number;
    completed_at: string;
}

export interface AptitudeAnalyticsResponse {
    stats: AptitudeStats;
    accuracy_pct: number;
    average_time_ms: number;
    mistakes_count: number;
    mastered_count: number;
    recent_practice: AptitudeRecentPractice[];
    unit_breakdown: AptitudeAnalyticsUnitBreakdown[];
    weakest_units: AptitudeAnalyticsUnitBreakdown[];
    category_breakdown: AptitudeAnalyticsCategoryBreakdown[];
    activity_breakdown: Record<string, number>;
}

export interface AptitudeMistake {
    id: string;
    user_id: string;
    question_id: string;
    mistake_count: number;
    last_answer: string | null;
    mastered: boolean;
    last_mistake_at: string;
    mastered_at: string | null;
    question: AptitudeFeatureQuestion | null;
}
