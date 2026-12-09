export const CAPABILITIES = {
  LMS_STUDENT_ACCESS: 'lms.student.access',
  LMS_TEACHER_CLASSES: 'lms.teacher.classes',
  LMS_TEACHER_SYLLABUS: 'lms.teacher.syllabus',
  LMS_TEACHER_ASSESSMENTS: 'lms.teacher.assessments',
  LMS_HOD_DEPARTMENT_MANAGE: 'lms.hod.department_manage',
  LMS_INSTITUTION_OVERSIGHT: 'lms.institution.oversight',
  LMS_FEEDBACK_MANAGE: 'lms.feedback.manage',

  PREP_DSA_PRACTICE: 'prep.dsa.practice',
  PREP_APTITUDE_PRACTICE: 'prep.aptitude.practice',
  PREP_CONTESTS_PARTICIPATE: 'prep.contests.participate',
  PREP_INSIGHTS_VIEW: 'prep.insights.view',
  PREP_CONTENT_AUTHOR: 'prep.content.author',

  EVENTS_VIEW: 'events.view',
  EVENTS_CREATE: 'events.create',
  EVENTS_EDIT: 'events.edit',
  EVENTS_DELETE: 'events.delete',
  EVENTS_PUBLISH: 'events.publish',
  EVENTS_ASSIGN_CREATOR: 'events.assign_creator',
  EVENTS_DOCS_MANAGE: 'events.docs.manage',

  ATTENDANCE_VIEW_OWN: 'attendance.view_own',
  ATTENDANCE_CLASS_MARK: 'attendance.class.mark',
  ATTENDANCE_EVENT_SCAN_GLOBAL: 'attendance.event.scan_global',
  ATTENDANCE_EVENT_MANUAL: 'attendance.event.manual',
  ATTENDANCE_EVENT_EDIT: 'attendance.event.edit',
  ATTENDANCE_REPORT_VIEW: 'attendance.report.view',
  ATTENDANCE_REPORT_EXPORT: 'attendance.report.export',

  EXAM_HALLS_MANAGE: 'exam_ops.halls.manage',
  EXAM_TIMETABLE_MANAGE: 'exam_ops.timetable.manage',
  EXAM_DUTY_ALLOCATE: 'exam_ops.duty.allocate',
  EXAM_DUTY_VIEW_OWN: 'exam_ops.duty.view_own',

  PAYROLL_SLIP_VIEW_OWN: 'payroll.slip.view_own',
  PAYROLL_SLIP_APPROVE_OWN: 'payroll.slip.approve_own',
  PAYROLL_CYCLE_MANAGE: 'payroll.cycle.manage',
  PAYROLL_ENTRY_EDIT: 'payroll.entry.edit',
  PAYROLL_EXPORT: 'payroll.export',
  STAFF_PII_EDIT: 'staff.pii.edit',

  ORG_USERS_MANAGE: 'org.users.manage',
  ORG_PERMISSIONS_GRANT: 'org.permissions.grant',
  COPILOT_QUERY: 'copilot.query',
  PLATFORM_TENANTS_MANAGE: 'platform.tenants.manage',
} as const;

export type Capability = (typeof CAPABILITIES)[keyof typeof CAPABILITIES];

export const MODULE_KEYS = {
  LMS: 'lms',
  PREP: 'prep',
  OPS_EVENTS: 'ops_events',
  OPS_EXAM_DUTY: 'ops_exam_duty',
  OPS_PAYROLL: 'ops_payroll',
  OPS_COPILOT: 'ops_copilot',
} as const;

export type ModuleKey = (typeof MODULE_KEYS)[keyof typeof MODULE_KEYS];

/** Legacy SMCE permission names accepted during the transition window. */
export const LEGACY_PERMISSION_MAP: Record<string, string[]> = {
  AGENDA_VIEW: [CAPABILITIES.EVENTS_VIEW],
  AGENDA_CREATE: [CAPABILITIES.EVENTS_CREATE],
  AGENDA_EDIT: [CAPABILITIES.EVENTS_EDIT],
  AGENDA_DELETE: [CAPABILITIES.EVENTS_DELETE],
  AGENDA_PUBLISH: [CAPABILITIES.EVENTS_PUBLISH],
  AGENDA_ASSIGN_CREATOR: [CAPABILITIES.EVENTS_ASSIGN_CREATOR],
  AGENDA_DOCS_MANAGE: [CAPABILITIES.EVENTS_DOCS_MANAGE],
  ATTENDANCE_VIEW: [CAPABILITIES.ATTENDANCE_VIEW_OWN],
  ATTENDANCE_SCAN: [CAPABILITIES.ATTENDANCE_EVENT_SCAN_GLOBAL],
  ATTENDANCE_MANUAL: [CAPABILITIES.ATTENDANCE_EVENT_MANUAL],
  ATTENDANCE_EDIT: [CAPABILITIES.ATTENDANCE_EVENT_EDIT],
  ATTENDANCE_REPORT: [
    CAPABILITIES.ATTENDANCE_REPORT_VIEW,
    CAPABILITIES.ATTENDANCE_REPORT_EXPORT,
  ],
  SALARY_VIEW: [CAPABILITIES.PAYROLL_SLIP_VIEW_OWN],
  SALARY_APPROVE: [CAPABILITIES.PAYROLL_SLIP_APPROVE_OWN],
  SALARY_MANAGE: [
    CAPABILITIES.PAYROLL_CYCLE_MANAGE,
    CAPABILITIES.PAYROLL_ENTRY_EDIT,
    CAPABILITIES.PAYROLL_EXPORT,
  ],
  STAFF_PII_EDIT: [CAPABILITIES.STAFF_PII_EDIT],
  EXAM_DUTY_MANAGE: [
    CAPABILITIES.EXAM_HALLS_MANAGE,
    CAPABILITIES.EXAM_TIMETABLE_MANAGE,
    CAPABILITIES.EXAM_DUTY_ALLOCATE,
  ],
  EXAM_DUTY_VIEW: [CAPABILITIES.EXAM_DUTY_VIEW_OWN],
  USER_MANAGE: [CAPABILITIES.ORG_USERS_MANAGE],
  PERMISSION_GRANT: [CAPABILITIES.ORG_PERMISSIONS_GRANT],
  COPILOT_QUERY: [CAPABILITIES.COPILOT_QUERY],
};

export function expandPermissionNames(names: string[]): string[] {
  const result = new Set<string>();
  for (const raw of names) {
    if (!raw) continue;
    const name = raw.trim();
    const mapped = LEGACY_PERMISSION_MAP[name];
    if (mapped) {
      mapped.forEach((value) => result.add(value));
    } else {
      result.add(name);
    }
  }
  return [...result];
}
