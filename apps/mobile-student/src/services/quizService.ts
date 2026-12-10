import api from './api';

// Types
export interface QuizQuestion {
  id: string;
  quiz_id: string;
  question_text: string;
  question_type: string;
  position: number;
  points: number;
  explanation?: string;
  options: QuizOption[];
}

export interface QuizOption {
  id: string;
  question_id: string;
  option_text: string;
  position: number;
  is_correct?: boolean; // Only for teacher view
}

export interface Quiz {
  id: string;
  teacher_id: string;
  subject_id?: string;
  title: string;
  topic?: string;
  description?: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'mixed';
  status: 'draft' | 'ready' | 'archived';
  created_at: string;
  updated_at: string;
  questions?: QuizQuestion[];
  question_count?: number;
}

export interface QuizContest {
  id: string;
  quiz_id: string;
  teacher_id: string;
  contest_code: string;
  status: 'waiting' | 'active' | 'completed' | 'cancelled';
  current_question?: number;
  started_at?: string;
  ended_at?: string;
  created_at: string;
  quiz?: Quiz;
  participant_count?: number;
}

export interface ContestParticipant {
  id: string;
  contest_id: string;
  student_id: string;
  score: number;
  correct_answers: number;
  wrong_answers: number;
  rank?: number;
  joined_at: string;
  completed_at?: string;
  student_name?: string;
}

export interface LeaderboardEntry {
  rank: number;
  student_id: string;
  student_name: string;
  score: number;
  correct_answers: number;
  wrong_answers: number;
  participant_id?: string;
}

export interface StudentQuizHistoryItem {
  contest_id: string;
  quiz_title: string;
  contest_code: string;
  score: number;
  rank?: number;
  correct_answers: number;
  wrong_answers: number;
  played_at: string;
}

// Student-safe question (no correct answer)
export interface ContestQuestion {
  id: string;
  question_text: string;
  question_number: number;
  total_questions: number;
  points: number;
  timer: number;
  options: { id: string; option_text: string; position: number }[];
}

// ─── Response normalizers ───────────────────────────────────────────────────
// The backend returns snake_case + nested shapes (quiz_questions /
// quiz_question_options / quizzes). These mappers align them with the typed
// interfaces used by the screens.

const mapQuizSummary = (raw: any): Quiz => ({
  ...raw,
  question_count:
    raw.question_count ??
    raw.quiz_questions?.[0]?.count ??
    raw.questions?.length ??
    0,
});

const mapQuizDetail = (raw: any): Quiz => {
  const rawQuestions = raw.questions ?? raw.quiz_questions ?? [];
  return {
    ...raw,
    question_count: raw.question_count ?? rawQuestions.length,
    questions: rawQuestions.map((q: any) => ({
      ...q,
      options: q.options ?? q.quiz_question_options ?? [],
    })),
  };
};

const mapContest = (raw: any): QuizContest => ({
  ...raw,
  quiz: raw.quiz ?? raw.quizzes,
  participant_count:
    raw.participant_count ??
    raw.quiz_contest_participants?.[0]?.count ??
    raw.quiz_contest_participants?.length ??
    0,
});

const mapLeaderboard = (list: any[]): LeaderboardEntry[] =>
  (list || []).map((e: any) => ({
    rank: e?.rank ?? 0,
    student_id: e?.student_id ?? e?.id ?? '',
    student_name: e?.users?.full_name ?? e?.student_name ?? 'Student',
    score: e?.score ?? 0,
    correct_answers: e?.correct_answers ?? 0,
    wrong_answers: e?.wrong_answers ?? 0,
    participant_id: e?.participant_id ?? e?.id,
  }));

const mapHistoryItem = (h: any): StudentQuizHistoryItem => ({
  contest_id: h.contest_id,
  quiz_title: h.quiz_title ?? h.quiz_contests?.quizzes?.title ?? 'Untitled Quiz',
  contest_code: h.contest_code ?? h.quiz_contests?.contest_code ?? '',
  score: h.score ?? 0,
  rank: h.rank,
  correct_answers: h.correct_answers ?? 0,
  wrong_answers: h.wrong_answers ?? 0,
  played_at:
    h.played_at ??
    h.completed_at ??
    h.joined_at ??
    h.quiz_contests?.ended_at ??
    h.quiz_contests?.started_at ??
    '',
});

export const quizService = {
  // Teacher - Quiz CRUD
  generateQuiz: async (payload: {
    title: string; topic: string; subject: string; subjectId?: string;
    count: number; difficulty: string;
  }): Promise<Quiz> => {
    const { data } = await api.post('/quiz/generate', payload);
    return data;
  },

  createQuiz: async (payload: any): Promise<Quiz> => {
    const { data } = await api.post('/quiz', payload);
    return data;
  },

  getTeacherQuizzes: async (): Promise<Quiz[]> => {
    const { data } = await api.get('/quiz');
    const list = Array.isArray(data) ? data : data.quizzes || [];
    return list.map(mapQuizSummary);
  },

  getQuiz: async (id: string): Promise<Quiz> => {
    const { data } = await api.get(`/quiz/${id}`);
    return mapQuizDetail(data);
  },

  updateQuiz: async (id: string, payload: any): Promise<Quiz> => {
    const { data } = await api.patch(`/quiz/${id}`, payload);
    return data;
  },

  deleteQuiz: async (id: string): Promise<void> => {
    await api.delete(`/quiz/${id}`);
  },

  // Contest management
  createContest: async (quizId: string): Promise<QuizContest> => {
    const { data } = await api.post(`/quiz/${quizId}/contest`, {});
    return data;
  },

  getTeacherContests: async (): Promise<QuizContest[]> => {
    const { data } = await api.get('/quiz/contests/teacher');
    const list = Array.isArray(data) ? data : data.contests || [];
    return list.map(mapContest);
  },

  getContest: async (contestId: string): Promise<QuizContest> => {
    const { data } = await api.get(`/quiz/contest/${contestId}`);
    return mapContest(data);
  },

  joinContest: async (contestCode: string): Promise<{ contestId: string; participantId: string; quizId: string }> => {
    const { data } = await api.post('/quiz/contest/join', { contestCode });
    return {
      contestId: data?.contest?.id,
      participantId: data?.participant?.id,
      quizId: data?.contest?.quiz_id,
    };
  },

  startContest: async (contestId: string): Promise<QuizContest> => {
    const { data } = await api.post(`/quiz/contest/${contestId}/start`, {});
    return data;
  },

  submitAnswer: async (payload: {
    contestId: string; questionId: string; selectedOptionId: string; responseTimeMs?: number;
  }): Promise<{ isCorrect: boolean; pointsAwarded: number }> => {
    const { data } = await api.post(`/quiz/contest/${payload.contestId}/answer`, payload);
    return data;
  },

  nextQuestion: async (contestId: string): Promise<void> => {
    await api.post(`/quiz/contest/${contestId}/next`, {});
  },

  endContest: async (contestId: string): Promise<void> => {
    await api.post(`/quiz/contest/${contestId}/end`, {});
  },

  getLeaderboard: async (contestId: string): Promise<LeaderboardEntry[]> => {
    const { data } = await api.get(`/quiz/contest/${contestId}/leaderboard`);
    const list = Array.isArray(data) ? data : data.leaderboard || [];
    return mapLeaderboard(list);
  },

  getContestParticipants: async (contestId: string): Promise<any[]> => {
    const { data } = await api.get(`/quiz/contest/${contestId}/participants`);
    const list = Array.isArray(data) ? data : data.participants || [];
    return list;
  },

  /**
   * Answers submitted since a cursor — replaces the `contest:answer_result`
   * broadcast on the teacher's live screen.
   *
   * Returns the answers plus the next cursor and whether the page was
   * truncated, so the caller can loop without missing a burst of submissions.
   */
  getAnswersSince: async (
    contestId: string,
    since?: string | null,
    limit = 100,
    questionId?: string | null,
  ): Promise<{ answers: any[]; cursor: string; hasMore: boolean }> => {
    const params: any = { limit };
    if (since) params.since = since;
    if (questionId) params.questionId = questionId;
    const { data } = await api.get(`/quiz/contest/${contestId}/answers`, { params });
    return {
      answers: Array.isArray(data?.answers) ? data.answers : [],
      cursor: data?.cursor || new Date().toISOString(),
      hasMore: !!data?.hasMore,
    };
  },

  getCurrentQuestion: async (contestId: string): Promise<ContestQuestion> => {
    const { data } = await api.get(`/quiz/contest/${contestId}/current-question`);
    return data;
  },

  getContestResults: async (contestId: string): Promise<any> => {
    const { data } = await api.get(`/quiz/contest/${contestId}/results`);
    return data;
  },

  getStudentQuizHistory: async (): Promise<StudentQuizHistoryItem[]> => {
    const { data } = await api.get('/quiz/history/student');
    const list = Array.isArray(data) ? data : data.history || [];
    return list.map(mapHistoryItem);
  },
};
