import api from "../services/api";
import {
  FeedbackAnalytics,
  FeedbackClassStatus,
  FeedbackQuestion,
} from "./types";

export const feedbackService = {
  getInstitutionOverview: async (): Promise<{
    template: FeedbackQuestion[];
    classes: FeedbackClassStatus[];
  }> => {
    const { data } = await api.get("/feedback/institution");
    return data;
  },

  updateTemplate: async (questions: FeedbackQuestion[]) => {
    const { data } = await api.put("/feedback/institution/template", {
      questions,
    });
    return data;
  },

  getClassEditor: async (
    subjectId: string,
  ): Promise<{
    class: { id: string; name: string; code?: string };
    questions: FeedbackQuestion[];
    source: "template" | "published";
    version: number | null;
    publishedAt: string | null;
  }> => {
    const { data } = await api.get(
      `/feedback/institution/classes/${subjectId}/editor`,
    );
    return data;
  },

  publishClass: async (subjectId: string, questions: FeedbackQuestion[]) => {
    const { data } = await api.post(
      `/feedback/institution/classes/${subjectId}/publish`,
      { questions },
    );
    return data;
  },

  getAnalytics: async (): Promise<FeedbackAnalytics> => {
    const { data } = await api.get("/feedback/institution/analytics");
    return data;
  },

  getStudentForm: async (
    subjectId: string,
  ): Promise<{
    form: null | {
      id: string;
      subject_id: string;
      subject_name: string;
      teacher_name: string;
      version: number;
      questions: FeedbackQuestion[];
      published_at: string;
    };
    submitted: boolean;
    submittedAt?: string;
  }> => {
    const { data } = await api.get(`/feedback/student/classes/${subjectId}`);
    return data;
  },

  submitStudentForm: async (
    subjectId: string,
    answers: Record<string, string | number>,
  ) => {
    const { data } = await api.post(`/feedback/student/classes/${subjectId}`, {
      answers,
    });
    return data;
  },
};
