import { AppNotification } from '../types';

export type NotificationRouteTarget = {
    screen: string;
    params?: Record<string, any>;
} | null;

type TargetResolver = (n: AppNotification) => NotificationRouteTarget;

const teacherTargets: Record<string, TargetResolver> = {
    chat_message: (n) => (n.subject_id ? { screen: 'TeacherMain', params: { screen: 'Chat', params: { classId: n.subject_id } } } : null),
    assignment: (n) => (n.reference_id ? { screen: 'TeacherAssignmentDetails', params: { assignmentId: n.reference_id } } : null),
    assessment: (n) => (n.reference_id ? { screen: 'TeacherAnalytics', params: { assessmentId: n.reference_id } } : null),
    exam: (n) => (n.subject_id ? { screen: 'ExamMode', params: { classId: n.subject_id } } : null),
    grade: () => null,
    submission_pending: (n) => (n.reference_id ? { screen: 'TeacherAssignmentDetails', params: { assignmentId: n.reference_id } } : null),
    student_enrolled: (n) => (n.subject_id ? { screen: 'ClassSettings', params: { classId: n.subject_id } } : null),
    new_question: (n) => (n.subject_id ? { screen: 'ClassView', params: { classId: n.subject_id, initialTab: 'stream' } } : null),
};

const studentTargets: Record<string, TargetResolver> = {
    chat_message: (n) => (n.subject_id ? { screen: 'StudentMain', params: { screen: 'Chat', params: { classId: n.subject_id } } } : null),
    assignment: (n) => (n.reference_id ? { screen: 'StudentAssignmentSubmit', params: { assignmentId: n.reference_id } } : null),
    assessment: (n) => (n.reference_id ? { screen: 'StudentAssessmentFlow', params: { assessmentId: n.reference_id } } : null),
    exam: (n) => (n.subject_id ? { screen: 'ExamMode', params: { classId: n.subject_id } } : null),
    grade: (n) => (n.reference_id ? { screen: 'StudentAssignmentSubmit', params: { assignmentId: n.reference_id } } : null),
};

// HODs approve join requests from the dedicated Approval Requests page.
const adminTargets: Record<string, TargetResolver> = {
    approval_request: () => ({ screen: 'AdminMain', params: { screen: 'Approvals' } }),
    chat_message: (n) => (n.subject_id ? { screen: 'ClassView', params: { classId: n.subject_id, initialTab: 'chat' } } : null),
    assignment: (n) => (n.reference_id ? { screen: 'TeacherAssignmentDetails', params: { assignmentId: n.reference_id } } : null),
    assessment: (n) => (n.reference_id ? { screen: 'TeacherAnalytics', params: { assessmentId: n.reference_id } } : null),
    exam: (n) => (n.subject_id ? { screen: 'ExamMode', params: { classId: n.subject_id } } : null),
    grade: () => null,
};

export function resolveNotificationRoute(
    n: AppNotification,
    role?: string | null
): NotificationRouteTarget {
    const targets = role === 'teacher' ? teacherTargets : role === 'admin' ? adminTargets : studentTargets;
    const resolver = targets[n.type];
    return resolver ? resolver(n) : null;
}
