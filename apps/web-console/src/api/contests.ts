import api from '../api';

export type ContestKind = 'aptitude' | 'coding';

export interface ContestQuestionSelection {
  question_id: string;
  marks?: number;
  sort_order?: number;
}

export interface ContestProblemSelection {
  problem_id: string;
  points?: number;
  sort_order?: number;
}

export interface ContestListFilters {
  search?: string;
  status?: string;
  institutionId?: string;
}

const base = (kind: ContestKind) =>
  kind === 'aptitude' ? '/aptitude/admin/contests' : '/coding-contests/admin/contests';

export const contestsApi = {
  list: async (kind: ContestKind, params?: ContestListFilters) => {
    const { data } = await api.get(base(kind), { params });
    return (data?.contests ?? []) as any[];
  },
  get: async (kind: ContestKind, id: string) => {
    const { data } = await api.get(`${base(kind)}/${id}`);
    return data as any;
  },
  create: async (kind: ContestKind, payload: any) => {
    const { data } = await api.post(base(kind), payload);
    return data as any;
  },
  update: async (kind: ContestKind, id: string, payload: any) => {
    const { data } = await api.patch(`${base(kind)}/${id}`, payload);
    return data as any;
  },
  remove: async (kind: ContestKind, id: string) => {
    const { data } = await api.delete(`${base(kind)}/${id}`);
    return data as any;
  },
  institutions: async () => {
    const { data } = await api.get('/super-admin/institutions');
    return (Array.isArray(data) ? data : []) as any[];
  },
  aptitudeUnits: async () => {
    const { data } = await api.get('/aptitude/admin/units');
    return (data?.units ?? []) as any[];
  },
  aptitudeQuestions: async (params: {
    search?: string;
    unitId?: string;
    difficulty?: number;
    page?: number;
    limit?: number;
  }) => {
    const { data } = await api.get('/aptitude/admin/questions', { params });
    return data as {
      questions: any[];
      total: number;
      page: number;
      limit: number;
      total_pages: number;
    };
  },
  codingProblems: async () => {
    const { data } = await api.get('/coding-contests/admin/problems');
    return (data?.courses ?? []) as any[];
  },
};
