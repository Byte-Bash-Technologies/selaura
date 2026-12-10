/**
 * aptitudeService — API client for the Aptitude Arena.
 * Caches read responses briefly and invalidates them after writes.
 */
import api from '../../services/api';
import type {
    AptitudeAnalyticsResponse,
    AptitudeOverviewResponse,
    AptitudePracticeSessionResponse,
    AptitudeMockTest,
    AptitudeContest,
    AptitudeContestLeaderboard,
    AptitudeFormula,
    AptitudeMistake,
    CompleteNodeResponse,
    LeaderboardResponse,
    NodeDetailResponse,
    SubmitAnswerResponse,
    UnitDetailResponse,
} from '../types';
import type { AptitudeSpeedMode } from '../constants';

const TTL_MS = 20_000;

type CacheEntry<T> = { data: T; at: number };

const isFresh = (entry: CacheEntry<unknown> | null | undefined): boolean =>
    !!entry && Date.now() - entry.at < TTL_MS;

let overviewCache: CacheEntry<AptitudeOverviewResponse> | null = null;
let overviewInflight: Promise<AptitudeOverviewResponse> | null = null;

const unitCache = new Map<string, CacheEntry<UnitDetailResponse>>();
const unitInflight = new Map<string, Promise<UnitDetailResponse>>();

const nodeCache = new Map<string, CacheEntry<NodeDetailResponse>>();
const nodeInflight = new Map<string, Promise<NodeDetailResponse>>();

export const aptitudeService = {
    async fetchOverview(force = false): Promise<AptitudeOverviewResponse> {
        if (!force && isFresh(overviewCache)) return overviewCache!.data;
        if (!force && overviewInflight) return overviewInflight;

        const run = (async () => {
            const { data } = await api.get<AptitudeOverviewResponse>(
                '/aptitude/overview/me',
            );
            overviewCache = { data, at: Date.now() };
            return data;
        })();

        overviewInflight = run;
        try {
            return await run;
        } finally {
            overviewInflight = null;
        }
    },

    async fetchUnit(unitId: string, force = false): Promise<UnitDetailResponse> {
        const cached = unitCache.get(unitId);
        if (!force && isFresh(cached)) return cached!.data;

        const inflight = unitInflight.get(unitId);
        if (!force && inflight) return inflight;

        const run = (async () => {
            const { data } = await api.get<UnitDetailResponse>(
                `/aptitude/units/${unitId}`,
            );
            unitCache.set(unitId, { data, at: Date.now() });
            return data;
        })();

        unitInflight.set(unitId, run);
        try {
            return await run;
        } finally {
            unitInflight.delete(unitId);
        }
    },

    async fetchNode(nodeId: string, force = false): Promise<NodeDetailResponse> {
        const cached = nodeCache.get(nodeId);
        if (!force && isFresh(cached)) return cached!.data;

        const inflight = nodeInflight.get(nodeId);
        if (!force && inflight) return inflight;

        const run = (async () => {
            const { data } = await api.get<NodeDetailResponse>(
                `/aptitude/nodes/${nodeId}`,
            );
            nodeCache.set(nodeId, { data, at: Date.now() });
            return data;
        })();

        nodeInflight.set(nodeId, run);
        try {
            return await run;
        } finally {
            nodeInflight.delete(nodeId);
        }
    },

    async submitAnswer(
        nodeId: string,
        questionId: string,
        answer: string,
    ): Promise<SubmitAnswerResponse> {
        const { data } = await api.post<SubmitAnswerResponse>(
            `/aptitude/nodes/${nodeId}/submit`,
            { question_id: questionId, answer },
        );

        // Attempt counts and XP changed: read paths must not serve stale data.
        nodeCache.delete(nodeId);
        unitCache.clear();
        overviewCache = null;

        return data;
    },

    async completeNode(nodeId: string): Promise<CompleteNodeResponse> {
        const { data } = await api.post<CompleteNodeResponse>(
            `/aptitude/nodes/${nodeId}/complete`,
            { tz_offset_minutes: -new Date().getTimezoneOffset() },
        );

        nodeCache.clear();
        unitCache.clear();
        overviewCache = null;

        return data;
    },

    async fetchLeaderboard(unitId: string): Promise<LeaderboardResponse> {
        const { data } = await api.get<LeaderboardResponse>(
            `/aptitude/leaderboard/${unitId}`,
        );
        return data;
    },

    async startPractice(payload: { mode?: string; difficulty_level?: number; question_count?: number; unit_id?: string }) {
        const { data } = await api.post<AptitudePracticeSessionResponse>('/aptitude/practice/start', payload);
        return data;
    },

    async submitPractice(sessionId: string, answers: { question_id: string; answer: string; time_taken_ms?: number }[]) {
        const { data } = await api.post(`/aptitude/practice/${sessionId}/submit`, { answers });
        overviewCache = null;
        return data;
    },

    async fetchMockTests(): Promise<{ tests: AptitudeMockTest[] }> {
        const { data } = await api.get<{ tests: AptitudeMockTest[] }>('/aptitude/mock-tests');
        return data;
    },

    async startMockTest(testId: string): Promise<{ test: AptitudeMockTest; attempt: any; questions: any[] }> {
        const { data } = await api.post(`/aptitude/mock-tests/${testId}/start`);
        return data;
    },

    async submitMockTest(testId: string, answers: { question_id: string; answer: string; time_taken_ms?: number }[], timeTakenSeconds = 0) {
        const { data } = await api.post(`/aptitude/mock-tests/${testId}/submit`, { answers, time_taken_seconds: timeTakenSeconds });
        this.invalidateAll();
        return data;
    },

    async fetchContests(): Promise<{ contests: AptitudeContest[] }> {
        const { data } = await api.get<{ contests: AptitudeContest[] }>('/aptitude/contests');
        return data;
    },

    async startContest(contestId: string): Promise<{ contest: AptitudeContest; attempt: any; questions: any[]; max_score?: number }> {
        const { data } = await api.post(`/aptitude/contests/${contestId}/start`);
        return data;
    },

    async fetchContestLeaderboard(contestId: string): Promise<AptitudeContestLeaderboard> {
        const { data } = await api.get<AptitudeContestLeaderboard>(`/aptitude/contests/${contestId}/leaderboard`);
        return data;
    },

    async submitContest(contestId: string, answers: { question_id: string; answer: string; time_taken_ms?: number }[]) {
        const { data } = await api.post(`/aptitude/contests/${contestId}/submit`, { answers });
        this.invalidateAll();
        return data;
    },

    async fetchMistakes(): Promise<{ mistakes: AptitudeMistake[] }> {
        const { data } = await api.get<{ mistakes: AptitudeMistake[] }>('/aptitude/mistakes');
        return data;
    },

    async masterMistake(questionId: string) {
        const { data } = await api.post(`/aptitude/mistakes/${questionId}/master`);
        return data;
    },

    async fetchFormulas(): Promise<{ formulas: AptitudeFormula[] }> {
        const { data } = await api.get<{ formulas: AptitudeFormula[] }>('/aptitude/formulas');
        return data;
    },

    async saveFormula(shortcutId: string) {
        const { data } = await api.post(`/aptitude/formulas/${shortcutId}/save`);
        return data;
    },

    async unsaveFormula(shortcutId: string) {
        const { data } = await api.delete(`/aptitude/formulas/${shortcutId}/save`);
        return data;
    },

    async fetchAnalytics(): Promise<AptitudeAnalyticsResponse> {
        const { data } = await api.get<AptitudeAnalyticsResponse>('/aptitude/analytics/me');
        return data;
    },

    async startSpeed(mode: AptitudeSpeedMode) {
        const { data } = await api.post('/aptitude/speed/start', { mode });
        return data;
    },

    async submitSpeed(runId: string, answers: { question_id: string; answer: string; time_taken_ms?: number }[]) {
        const { data } = await api.post(`/aptitude/speed/${runId}/submit`, { answers });
        this.invalidateAll();
        return data;
    },

    invalidateAll() {
        overviewCache = null;
        unitCache.clear();
        nodeCache.clear();
    },

    invalidateNode(nodeId?: string) {
        if (nodeId) nodeCache.delete(nodeId);
        else nodeCache.clear();
        unitCache.clear();
        overviewCache = null;
    },
};
