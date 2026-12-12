import api from '../api';

export interface DsaLeaderboardEntry {
  student_id: string;
  full_name: string | null;
  total_points: number;
  problems_solved: number;
}

export interface DsaSummary {
  total_points: number;
  problems_solved: number;
  highest_score: number;
  best_language: {
    language_id: string;
    name: string | null;
    slug: string | null;
    points: number;
    problems_solved: number;
  } | null;
}

export const dsaInsightsApi = {
  getLeaderboard: async (params?: { limit?: number; institutionId?: string }) => {
    const { data } = await api.get('/dsa/insights/leaderboard', { params });
    return (Array.isArray(data) ? data : data?.data ?? []) as DsaLeaderboardEntry[];
  },
  getStudentSummary: async (studentId: string) => {
    const { data } = await api.get(`/dsa/insights/students/${studentId}/summary`);
    return data as DsaSummary;
  },
  getStudentProgress: async (studentId: string, params?: Record<string, string>) => {
    const { data } = await api.get(`/dsa/insights/students/${studentId}/progress`, { params });
    return (Array.isArray(data) ? data : data?.data ?? []) as any[];
  },
  getStudentChapterProgress: async (studentId: string, courseId: string) => {
    const { data } = await api.get(`/dsa/insights/students/${studentId}/chapters/${courseId}`);
    return (Array.isArray(data) ? data : data?.data ?? []) as any[];
  },
  getStudentSubmissions: async (studentId: string, page = 1, limit = 20) => {
    const { data } = await api.get(`/dsa/insights/students/${studentId}/submissions`, {
      params: { page, limit },
    });
    return data as { submissions: any[]; total: number; page: number; limit: number };
  },
  listCourses: async () => {
    const { data } = await api.get('/dsa/courses');
    return (Array.isArray(data) ? data : data?.data ?? []) as any[];
  },
};
