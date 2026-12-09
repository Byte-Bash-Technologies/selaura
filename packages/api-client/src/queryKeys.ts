/**
 * @selaura/api-client - Query keys for TanStack Query
 * 
 * Centralized query key generation ensures consistent cache keys
 * across all apps (student, staff, web console).
 * 
 * Usage: useQuery(queryKeys.student.dashboard(), {...})
 */

export const queryKeys = {
  // Auth
  auth: ['auth'],

  // Student
  student: {
    dashboard: () => ['student', 'dashboard'],
    myClasses: () => ['student', 'my-classes'],
    classes: (classId?: string) => ['student', 'classes', classId],
    assignments: (classId?: string) => ['student', 'assignments', classId],
    assessments: (classId?: string) => ['student', 'assessments', classId],
    syllabus: (classId?: string) => ['student', 'syllabus', classId],
    examMode: (classId?: string) => ['student', 'exam-mode', classId],
    profile: () => ['student', 'profile'],
    joinClass: (classCode: string) => ['student', 'join-class', classCode],

    // Coding/DSA
    dsa: (section?: string) => ['student', 'dsa', section],
    course: (courseId?: string) => ['student', 'dsa', 'course', courseId],
    level: (levelId?: string) => ['student', 'dsa', 'level', levelId],
    problems: (section?: string) => ['student', 'dsa', 'problems', section],
    contest: (contestId?: string) => ['student', 'dsa', 'contest', contestId],

    // Aptitude
    aptitude: (section?: string) => ['student', 'aptitude', section],
    home: () => ['student', 'aptitude', 'home'],
    practice: (unitId?: string) => ['student', 'aptitude', 'practice', unitId],
    mockTests: () => ['student', 'aptitude', 'mock-tests'],
    contests: () => ['student', 'aptitude', 'contests'],
    speed: () => ['student', 'aptitude', 'speed'],
    formulas: () => ['student', 'aptitude', 'formulas'],
    mistakes: () => ['student', 'aptitude', 'mistakes'],
    analytics: () => ['student', 'aptitude', 'analytics'],
  },

  // Staff
  staff: {
    dashboard: () => ['staff', 'dashboard'],
    classes: (classId?: string) => ['staff', 'classes', classId],
    teacher: (classId?: string) => ['staff', 'teacher', classId],
    students: (classId?: string) => ['staff', 'students', classId],
    assignments: (classId?: string) => ['staff', 'assignments', classId],
    analytics: (classId?: string) => ['staff', 'analytics', classId],
    profile: () => ['staff', 'profile'],

    // Admin
    admin: {
      dashboard: () => ['admin', 'dashboard'],
      manageTeachers: () => ['admin', 'manage-teachers'],
      manageStudents: () => ['admin', 'manage-students'],
      reports: () => ['admin', 'reports'],
      subjectAssignments: () => ['admin', 'subject-assignments'],
      activityLogs: () => ['admin', 'activity-logs'],
    },

    // Events
    events: (filter?: string) => ['staff', 'events', filter],

    // Payroll
    payroll: {
      slips: () => ['staff', 'payroll', 'slips'],
      cycles: () => ['staff', 'payroll', 'cycles'],
    },

    // Notifications
    notifications: () => ['staff', 'notifications'],
  },
};