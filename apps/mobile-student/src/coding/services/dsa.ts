/**
 * dsaService — React Native API client for the DSA module.
 * All calls go through NestJS → Code execution service.
 * The app NEVER talks to the code execution engine directly.
 */
import api from '../../services/api';

// ─── Types ────────────────────────────────────────────────────

export interface DsaCourse {
    id: string;
    title: string;
    slug: string;
    description?: string;
    is_active: boolean;
    created_at: string;
}

export interface DsaLanguage {
    id: string;
    name: string;
    slug: string;
    version: string;
    is_active: boolean;
}

export interface DsaChapter {
    id: string;
    course_id: string;
    title: string;
    slug: string;
    description?: string;
    sort_order: number;
    is_active: boolean;
    // Progress fields (from chapter progress endpoint)
    total_problems?: number;
    solved_problems?: number;
    progress_pct?: number;
}

export interface DsaLevel {
    id: string;
    chapter_id: string;
    title: string;
    description?: string;
    difficulty: 'beginner' | 'easy' | 'intermediate' | 'advanced' | 'challenge';
    sort_order: number;
    is_active: boolean;
}

export interface DsaProblem {
    id: string;
    level_id: string;
    title: string;
    slug: string;
    short_description?: string;
    difficulty: string;
    points: number;
    sort_order: number;
    is_published: boolean;
    // Full detail (returned from GET /problems/:id)
    problem_statement?: string;
    input_format?: string;
    output_format?: string;
    constraints?: string;
    explanation?: string;
    dsa_problem_examples?: ProblemExample[];
    dsa_problem_hints?: ProblemHint[];
}

export interface ProblemExample {
    id: string;
    input?: string;
    expected_output: string;
    explanation?: string;
    sort_order: number;
}

export interface ProblemHint {
    id: string;
    title: string;
    content: string;
    sort_order: number;
    penalty_points: number;
    is_active: boolean;
}

export interface ProblemLanguageContent {
    starter_code?: string;
    language_hint?: string;
    editor_template?: string;
    points?: number | null;
}

export interface ProblemProgress {
    problem_id: string;
    status: 'not_started' | 'attempted' | 'solved';
    attempt_count: number;
    best_score: number;
    first_solved_at: string | null;
    last_attempted_at: string | null;
}

export interface ChapterProgress extends DsaChapter {
    total_problems: number;
    solved_problems: number;
    progress_pct: number;
}

export interface DsaBestLanguage {
    language_id: string;
    name: string | null;
    slug: string | null;
    points: number;
    problems_solved: number;
}

export interface DsaProgressSummary {
    total_points: number;
    problems_solved: number;
    highest_score: number;
    best_language: DsaBestLanguage | null;
}

export interface RunCodeResult {
    mode: 'custom' | 'sample';
    results?: {
        test_case_id: string;
        input: string | null;
        expected: string;
        actual: string;
        passed: boolean;
        stderr: string | null;
    }[];
    passed?: number;
    total?: number;
    stdout?: string;
    stderr?: string;
    exit_code?: number;
    message?: string;
}

export interface SubmitCodeResult {
    submission_id: string;
    status: 'accepted' | 'wrong_answer' | 'compile_error' | 'runtime_error' | 'time_limit_exceeded' | 'internal_error';
    passed_test_cases: number;
    total_test_cases: number;
    score: number;
    is_first_solve: boolean;
    points_earned: number;
    error_message: string | null;
    failed_test_cases?: {
        input: string | null;
        expected: string;
        actual: string | null;
        stderr: string | null;
        is_hidden: boolean;
    }[];
}

export interface DsaSubmission {
    id: string;
    problem_id: string;
    language_id: string;
    status: string;
    passed_test_cases: number;
    total_test_cases: number;
    score: number;
    submitted_at: string;
}

// ─── Service ──────────────────────────────────────────────────

export interface DsaOverview {
    courses: DsaCourse[];
    chaptersByCourse: Record<string, ChapterProgress[]>;
    summary: DsaProgressSummary | null;
}

export interface ChapterCurriculum {
    levels: DsaLevel[];
    problemsByLevel: Record<string, DsaProblem[]>;
    progress: ProblemProgress[];
}

// In-memory cache: curriculum data changes only when the student solves
// something, so a short TTL makes back-navigation instant without risking
// stale progress for long. In-flight promises dedupe concurrent callers
// (e.g. double focus events) into a single network request.
const OVERVIEW_TTL_MS = 30_000;
const CHAPTER_TTL_MS = 30_000;
const LANGUAGES_TTL_MS = 5 * 60_000;

let overviewCache: { data: DsaOverview; at: number } | null = null;
let overviewInflight: Promise<DsaOverview> | null = null;
const chapterCache = new Map<string, { data: ChapterCurriculum; at: number }>();
const chapterInflight = new Map<string, Promise<ChapterCurriculum>>();
let languagesCache: { data: DsaLanguage[]; at: number } | null = null;
let languagesInflight: Promise<DsaLanguage[]> | null = null;

const isFresh = (at: number, ttl: number) => Date.now() - at < ttl;

async function legacyOverview(): Promise<DsaOverview> {
    // Fallback for backends without GET /dsa/overview/me:
    // courses + summary are independent — fetch together, then fan out
    // chapter progress in parallel instead of waiting for the summary.
    const [courses, summary] = await Promise.all([
        dsaService.listCourses(),
        dsaService.getProgressSummary().catch(() => null),
    ]);
    const chaptersByCourse: Record<string, ChapterProgress[]> = {};
    if (courses.length > 0) {
        const results = await Promise.all(
            courses.map((c) =>
                dsaService.getChapterProgress(c.id).catch(() => [] as ChapterProgress[]),
            ),
        );
        courses.forEach((c, i) => {
            chaptersByCourse[c.id] = [...results[i]].sort(
                (a, b) => a.sort_order - b.sort_order,
            );
        });
    }
    return { courses, chaptersByCourse, summary };
}

async function legacyChapterCurriculum(chapterId: string): Promise<ChapterCurriculum> {
    const [levelsData, progressData] = await Promise.all([
        dsaService.listLevels(chapterId),
        dsaService.getMyProgress({ chapter_id: chapterId }).catch(() => [] as ProblemProgress[]),
    ]);
    const problemsByLevel: Record<string, DsaProblem[]> = {};
    await Promise.all(
        levelsData.map(async (lvl) => {
            try {
                const probs = await dsaService.listProblems(lvl.id);
                problemsByLevel[lvl.id] = probs.sort((a, b) => a.sort_order - b.sort_order);
            } catch {
                problemsByLevel[lvl.id] = [];
            }
        }),
    );
    return {
        levels: [...levelsData].sort((a, b) => a.sort_order - b.sort_order),
        problemsByLevel,
        progress: progressData,
    };
}

export const dsaService = {
    // Courses & Languages
    listCourses: async (): Promise<DsaCourse[]> => {
        const { data } = await api.get('/dsa/courses');
        return Array.isArray(data) ? data : data.data ?? [];
    },

    listLanguages: async (): Promise<DsaLanguage[]> => {
        if (languagesCache && isFresh(languagesCache.at, LANGUAGES_TTL_MS)) {
            return languagesCache.data;
        }
        if (languagesInflight) return languagesInflight;
        languagesInflight = (async () => {
            const { data } = await api.get('/dsa/languages');
            const langs = Array.isArray(data) ? data : data.data ?? [];
            languagesCache = { data: langs, at: Date.now() };
            return langs;
        })();
        try {
            return await languagesInflight;
        } finally {
            languagesInflight = null;
        }
    },

    // Chapters
    listChapters: async (courseId: string): Promise<DsaChapter[]> => {
        const { data } = await api.get(`/dsa/courses/${courseId}/chapters`);
        return Array.isArray(data) ? data : data.data ?? [];
    },

    getChapter: async (chapterId: string): Promise<DsaChapter> => {
        const { data } = await api.get(`/dsa/chapters/${chapterId}`);
        return data;
    },

    // Levels
    listLevels: async (chapterId: string): Promise<DsaLevel[]> => {
        const { data } = await api.get(`/dsa/chapters/${chapterId}/levels`);
        return Array.isArray(data) ? data : data.data ?? [];
    },

    // Problems
    listProblems: async (levelId: string): Promise<DsaProblem[]> => {
        const { data } = await api.get(`/dsa/levels/${levelId}/problems`);
        return Array.isArray(data) ? data : data.data ?? [];
    },

    getProblem: async (problemId: string): Promise<DsaProblem> => {
        const { data } = await api.get(`/dsa/problems/${problemId}`);
        return data;
    },

    getLanguageContent: async (problemId: string, languageId: string): Promise<ProblemLanguageContent> => {
        const { data } = await api.get(`/dsa/problems/${problemId}/language-content`, {
            params: { language_id: languageId },
        });
        return data;
    },

    // Progress
    getMyProgress: async (params?: { chapter_id?: string; level_id?: string; course_id?: string }): Promise<ProblemProgress[]> => {
        const { data } = await api.get('/dsa/progress/me', { params });
        return Array.isArray(data) ? data : data.data ?? [];
    },

    getChapterProgress: async (courseId: string): Promise<ChapterProgress[]> => {
        const { data } = await api.get(`/dsa/courses/${courseId}/progress/me`);
        return Array.isArray(data) ? data : data.data ?? [];
    },

    getProgressSummary: async (): Promise<DsaProgressSummary> => {
        const { data } = await api.get('/dsa/progress/me/summary');
        return data;
    },

    /**
     * Bulk curriculum overview — ONE request (GET /dsa/overview/me) instead
     * of the old 1 + N(courses) + 1 waterfall. Results are cached for
     * OVERVIEW_TTL_MS so back-navigation renders instantly; pass
     * force=true (pull-to-refresh) to bypass the cache. Falls back to the
     * legacy fan-out on backends that 404 the new endpoint.
     */
    getOverview: async (force = false): Promise<DsaOverview> => {
        if (!force && overviewCache && isFresh(overviewCache.at, OVERVIEW_TTL_MS)) {
            return overviewCache.data;
        }
        if (!force && overviewInflight) return overviewInflight;
        const run = (async (): Promise<DsaOverview> => {
            try {
                const { data } = await api.get('/dsa/overview/me');
                const overview: DsaOverview = {
                    courses: Array.isArray(data?.courses) ? data.courses : [],
                    chaptersByCourse: data?.chaptersByCourse ?? {},
                    summary: data?.summary ?? null,
                };
                // Keep chapter arrays sorted even if the server order drifts.
                for (const key of Object.keys(overview.chaptersByCourse)) {
                    overview.chaptersByCourse[key] = [...overview.chaptersByCourse[key]].sort(
                        (a, b) => a.sort_order - b.sort_order,
                    );
                }
                overviewCache = { data: overview, at: Date.now() };
                return overview;
            } catch (e: any) {
                if (e?.response?.status === 404) {
                    const legacy = await legacyOverview();
                    overviewCache = { data: legacy, at: Date.now() };
                    return legacy;
                }
                throw e;
            }
        })();
        overviewInflight = run;
        try {
            return await run;
        } finally {
            overviewInflight = null;
        }
    },

    /**
     * Single-call chapter curriculum (levels + problems + progress).
     * Cached per chapter; falls back to the legacy fan-out on 404.
     */
    getChapterCurriculum: async (chapterId: string, force = false): Promise<ChapterCurriculum> => {
        const cached = chapterCache.get(chapterId);
        if (!force && cached && isFresh(cached.at, CHAPTER_TTL_MS)) {
            return cached.data;
        }
        if (!force) {
            const inflight = chapterInflight.get(chapterId);
            if (inflight) return inflight;
        }
        const run = (async (): Promise<ChapterCurriculum> => {
            try {
                const { data } = await api.get(`/dsa/chapters/${chapterId}/curriculum/me`);
                const curriculum: ChapterCurriculum = {
                    levels: Array.isArray(data?.levels) ? data.levels : [],
                    problemsByLevel: data?.problemsByLevel ?? {},
                    progress: Array.isArray(data?.progress) ? data.progress : [],
                };
                chapterCache.set(chapterId, { data: curriculum, at: Date.now() });
                return curriculum;
            } catch (e: any) {
                if (e?.response?.status === 404) {
                    const legacy = await legacyChapterCurriculum(chapterId);
                    chapterCache.set(chapterId, { data: legacy, at: Date.now() });
                    return legacy;
                }
                throw e;
            }
        })();
        chapterInflight.set(chapterId, run);
        try {
            return await run;
        } finally {
            chapterInflight.delete(chapterId);
        }
    },

    /** Drop cached curriculum (call after a solve so progress refreshes). */
    invalidateOverview: () => {
        overviewCache = null;
    },

    invalidateChapter: (chapterId?: string) => {
        if (chapterId) chapterCache.delete(chapterId);
        else chapterCache.clear();
        // Chapter progress rolls up into the overview — refresh it too.
        overviewCache = null;
    },

    // Run code (sample test cases only — does NOT award points)
    runCode: async (
        problemId: string,
        payload: { language_id: string; source_code: string; custom_input?: string },
    ): Promise<RunCodeResult> => {
        const { data } = await api.post(`/dsa/problems/${problemId}/run`, payload, {
            timeout: 30_000,
        });
        return data;
    },

    // Submit code (hidden test cases — awards points on first solve)
    submitCode: async (
        problemId: string,
        payload: { language_id: string; source_code: string },
    ): Promise<SubmitCodeResult> => {
        const { data } = await api.post(`/dsa/problems/${problemId}/submit`, payload, {
            timeout: 60_000,
        });
        // Progress changed — drop cached curriculum so the next visit refetches.
        overviewCache = null;
        chapterCache.clear();
        return data;
    },

    // Submission history
    getMySubmissions: async (page = 1, limit = 20): Promise<{ submissions: DsaSubmission[]; total: number }> => {
        const { data } = await api.get('/dsa/submissions/me', { params: { page, limit } });
        return data;
    },

    getProblemSubmissions: async (problemId: string): Promise<DsaSubmission[]> => {
        const { data } = await api.get(`/dsa/problems/${problemId}/submissions`);
        return Array.isArray(data) ? data : data.data ?? [];
    },

    // Tags
    listTags: async () => {
        const { data } = await api.get('/dsa/tags');
        return Array.isArray(data) ? data : data.data ?? [];
    },
};
