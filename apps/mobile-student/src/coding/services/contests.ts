/**
 * codingContestsService — API client for coding contests.
 * Students join a contest, solve problems through the contest judge and
 * appear on the contest leaderboard.
 */
import api from '../../services/api';

export type CodingContestStatus =
    | 'draft'
    | 'upcoming'
    | 'live'
    | 'completed';

export interface CodingContestParticipant {
    id: string;
    contest_id: string;
    user_id: string;
    status: 'in_progress' | 'submitted' | 'disqualified';
    joined_at: string;
    deadline_at: string;
    remaining_seconds?: number;
    total_score: number;
    solved_count: number;
    last_accepted_at: string | null;
}

export interface CodingContest {
    id: string;
    title: string;
    description: string | null;
    institution_id: string | null;
    starts_at: string;
    ends_at: string;
    duration_seconds: number;
    is_published: boolean;
    status: CodingContestStatus;
    problem_count: number;
    max_score: number;
    my_participant: CodingContestParticipant | null;
    can_join: boolean;
}

export interface CodingContestProblem {
    id: string;
    title: string;
    slug: string;
    short_description?: string | null;
    difficulty: string;
    points: number;
    level_id: string;
    contest_points: number;
    sort_order: number;
    solved: boolean;
    points_awarded: number;
}

export interface CodingContestDetail {
    contest: CodingContest;
    problems: CodingContestProblem[];
    participant: CodingContestParticipant | null;
}

export interface CodingContestLeaderboardEntry {
    rank: number;
    user_id: string;
    display_name: string;
    total_score: number;
    solved_count: number;
    last_accepted_at: string | null;
    status: string;
    is_me: boolean;
}

export interface CodingContestLeaderboard {
    contest_id: string;
    title: string;
    problem_count: number;
    max_score: number;
    entries: CodingContestLeaderboardEntry[];
    me: CodingContestLeaderboardEntry | null;
}

export interface ContestRunResult {
    mode: 'sample' | 'custom';
    results?: { test_case_id: string; input: string | null; expected: string; actual: string; passed: boolean; stderr: string | null }[];
    passed?: number;
    total?: number;
    stdout?: string;
    stderr?: string | null;
    exit_code?: number;
    message?: string | null;
}

export interface ContestSubmitResult {
    submission_id?: string;
    status: string;
    passed_test_cases: number;
    total_test_cases: number;
    score: number;
    is_first_solve?: boolean;
    points_earned?: number;
    error_message: string | null;
    failed_test_cases?: { input: string | null; expected: string; actual: string | null; stderr: string | null; is_hidden: boolean }[];
    contest_id: string;
    problem_id: string;
    contest_points_awarded: number;
    contest_total_score: number;
    contest_solved_count: number;
    already_solved: boolean;
}

export interface ContestSubmission {
    id: string;
    problem_id: string;
    language_id: string;
    status: string;
    passed_test_cases: number;
    total_test_cases: number;
    score: number;
    contest_points: number;
    is_accepted: boolean;
    submitted_at: string;
}

export const codingContestsService = {
    list: async (): Promise<{ contests: CodingContest[] }> => {
        const { data } = await api.get('/coding-contests');
        return data;
    },

    get: async (contestId: string): Promise<CodingContestDetail> => {
        const { data } = await api.get(`/coding-contests/${contestId}`);
        return data;
    },

    join: async (contestId: string): Promise<CodingContestDetail> => {
        const { data } = await api.post(`/coding-contests/${contestId}/join`);
        return data;
    },

    run: async (
        contestId: string,
        problemId: string,
        payload: { language_id: string; source_code: string; custom_input?: string },
    ): Promise<ContestRunResult> => {
        const { data } = await api.post(
            `/coding-contests/${contestId}/problems/${problemId}/run`,
            payload,
            { timeout: 30_000 },
        );
        return data;
    },

    submit: async (
        contestId: string,
        problemId: string,
        payload: { language_id: string; source_code: string },
    ): Promise<ContestSubmitResult> => {
        const { data } = await api.post(
            `/coding-contests/${contestId}/problems/${problemId}/submit`,
            payload,
            { timeout: 90_000 },
        );
        return data;
    },

    leaderboard: async (contestId: string): Promise<CodingContestLeaderboard> => {
        const { data } = await api.get(`/coding-contests/${contestId}/leaderboard`);
        return data;
    },

    mySubmissions: async (
        contestId: string,
    ): Promise<{ submissions: ContestSubmission[] }> => {
        const { data } = await api.get(
            `/coding-contests/${contestId}/submissions/me`,
        );
        return data;
    },
};
