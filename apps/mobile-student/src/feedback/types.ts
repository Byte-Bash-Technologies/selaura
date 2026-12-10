export type FeedbackQuestion = {
  id: string;
  section: string;
  prompt: string;
  type: "choice" | "text" | "number";
  options?: string[];
  required?: boolean;
  scored?: boolean;
};

export type FeedbackClassStatus = {
  id: string;
  name: string;
  code?: string | null;
  teacherId?: string | null;
  teacherName?: string | null;
  enrolled: number;
  published: boolean;
  version?: number | null;
  publishedAt?: string | null;
  responses: number;
};

export type FeedbackAnalytics = {
  summary: {
    publishedClasses: number;
    responses: number;
    responseRate: number;
    averageScore: number | null;
  };
  staff: Array<{
    teacherId: string | null;
    teacherName: string;
    classCount: number;
    responseCount: number;
    averageScore: number | null;
  }>;
  classes: Array<{
    id: string;
    subjectId: string | null;
    subjectName: string;
    teacherId: string | null;
    teacherName: string;
    version: number;
    publishedAt: string;
    enrolled: number;
    responseCount: number;
    responseRate: number;
    averageScore: number | null;
    sections: Array<{ section: string; score: number }>;
    questions: Array<{
      id: string;
      prompt: string;
      section: string;
      score: number | null;
      responseCount: number;
      distribution: Record<string, number>;
    }>;
  }>;
};
