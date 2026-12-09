/**
 * @selaura/contracts - Shared TypeScript DTOs, Zod schemas, enums, permission keys, error codes
 * 
 * Single source of truth for all API contracts used by:
 * - @selaura/api (NestJS backend)
 * - @selaura/mobile-student (Expo student app)
 * - @selaura/mobile-staff (Expo staff app)
 * - @selaura/web-console (Web console)
 * 
 * IMPORTANT: Never duplicate DTO definitions. Add new types here and import from
 * wherever they are used. This prevents DTO drift between backend and clients.
 */

// ============================================================
// CAPABILITIES - Permission strings for capability-driven UI
// ============================================================

export const CAPABILITIES = {
  // LMS Student Access
  LMS_STUDENT_ACCESS: 'lms.student.access',

  // LMS Teacher Access
  LMS_TEACHER_CLASSES: 'lms.teacher.classes',
  LMS_TEACHER_SYLLABUS: 'lms.teacher.syllabus',
  LMS_TEACHER_ASSESSMENTS: 'lms.teacher.assessments',

  // LMS HOD Access
  LMS_HOD_DEPARTMENT_MANAGE: 'lms.hod.department_manage',
  LMS_INSTITUTION_OVERSIGHT: 'lms.institution.oversight',

  // LMS Feedback
  LMS_FEEDBACK_MANAGE: 'lms.feedback.manage',

  // PREP - Skill & Placement
  PREP_DSA_PRACTICE: 'prep.dsa.practice',
  PREP_APTITUDE_PRACTICE: 'prep.aptitude.practice',
  PREP_CONTESTS_PARTICIPATE: 'prep.contests.participate',
  PREP_INSIGHTS_VIEW: 'prep.insights.view',
  PREP_CONTENT_AUTHOR: 'prep.content.author',

  // EVENTS
  EVENTS_VIEW: 'events.view',
  EVENTS_CREATE: 'events.create',
  EVENTS_EDIT: 'events.edit',
  EVENTS_DELETE: 'events.delete',
  EVENTS_PUBLISH: 'events.publish',
  EVENTS_ASSIGN_CREATOR: 'events.assign_creator',
  EVENTS_DOCS_MANAGE: 'events.docs.manage',

  // ATTENDANCE
  ATTENDANCE_VIEW_OWN: 'attendance.view_own',
  ATTENDANCE_CLASS_MARK: 'attendance.class.mark',
  ATTENDANCE_EVENT_SCAN_GLOBAL: 'attendance.event.scan_global',
  ATTENDANCE_EVENT_MANUAL: 'attendance.event.manual',
  ATTENDANCE_EVENT_EDIT: 'attendance.event.edit',
  ATTENDANCE_REPORT_VIEW: 'attendance.report.view',
  ATTENDANCE_REPORT_EXPORT: 'attendance.report.export',

  // EXAM OPERATIONS
  EXAM_HALLS_MANAGE: 'exam_ops.halls.manage',
  EXAM_TIMETABLE_MANAGE: 'exam_ops.timetable.manage',
  EXAM_DUTY_ALLOCATE: 'exam_ops.duty.allocate',
  EXAM_DUTY_VIEW_OWN: 'exam_ops.duty.view_own',

  // PAYROLL
  PAYROLL_SLIP_VIEW_OWN: 'payroll.slip.view_own',
  PAYROLL_SLIP_APPROVE_OWN: 'payroll.slip.approve_own',
  PAYROLL_CYCLE_MANAGE: 'payroll.cycle.manage',
  PAYROLL_ENTRY_EDIT: 'payroll.entry.edit',
  PAYROLL_EXPORT: 'payroll.export',
  STAFF_PII_EDIT: 'staff.pii.edit',

  // ORGANIZATION
  ORG_USERS_MANAGE: 'org.users.manage',
  ORG_PERMISSIONS_GRANT: 'org.permissions.grant',

  // COPILOT
  COPILOT_QUERY: 'copilot.query',

  // PLATFORM TENANCY
  PLATFORM_TENANTS_MANAGE: 'platform.tenants.manage',
} as const;

export type Capability = (typeof CAPABILITIES)[keyof typeof CAPABILITIES];

// ============================================================
// MODULE KEYS - Module gating keys
// ============================================================

export const MODULE_KEYS = {
  LMS: 'lms',
  PREP: 'prep',
  OPS_EVENTS: 'ops_events',
  OPS_EXAM_DUTY: 'ops_exam_duty',
  OPS_PAYROLL: 'ops_payroll',
  OPS_COPILOT: 'ops_copilot',
} as const;

export type ModuleKey = (typeof MODULE_KEYS)[keyof typeof MODULE_KEYS];

// ============================================================
// LEGACY PERMISSION MAP - Compatibility map for SMCE migration
// ============================================================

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

// ============================================================
// Permission expansion utility
// ============================================================

/**
 * Expand legacy permission names to canonical capability names.
 * Accepts an array of raw permission names and returns deduplicated canonical names.
 * 
 * @param names - Array of raw permission strings (legacy or canonical)
 * @returns Deduplicated array of canonical capability strings
 */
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

// ==========================================================//   Export type utilities
// ============================================================

/**
 * Check if a user has a specific capability.
 * 
 * @param capabilities - The user's capability array from /auth/me
 * @param capability - The capability to check for
 * @returns true if the user has the capability, false otherwise
 */
export function hasCapability(capabilities: string[], capability: string): boolean {
  return capabilities.includes(capability);
}

/**
 * Check if a user has any of the given capabilities.
 * 
 * @param capabilities - The user's capability array from /auth/me
 * @param capabilitiesToCheck - Array of capabilities to check for
 * @returns true if the user has at least one of the capabilities, false otherwise
 */
export function hasAnyCapability(
  capabilities: string[],
  capabilitiesToCheck: string[],
): boolean {
  return capabilitiesToCheck.some((cap) => capabilities.includes(cap));
}

/**
 * Check if a user has all of the given capabilities.
 * 
 * @param capabilities - The user's capability array from /auth/me
 * @param capabilitiesToCheck - Array of capabilities to check for
 * @returns true if the user has all of the capabilities, false otherwise
 */
export function hasAllCapabilities(
  capabilities: string[],
  capabilitiesToCheck: string[],
): boolean {
  return capabilitiesToCheck.every((cap) => capabilities.includes(cap));
}

// ============================================================
// API Response Envelopes
// ============================================================

/**
 * Standard API response envelope shape.
 * Every endpoint should return this format for consistent client handling.
 */
export interface ApiResponse<T = any> {
  statusCode: number;
  code: string;
  message: string;
  timestamp: string;
  path: string;
  data: T;
}

/**
 * Pagination metadata for API responses.
 */
export interface PaginationMeta {
  totalItems: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

/**
 * Paginated API response envelope.
 */
export interface PaginatedResponse<T = any> extends ApiResponse {
  data: {
    items: T[];
    meta: PaginationMeta;
  };
}

// ============================================================
// Error Codes
// ============================================================

/**
 * Standard error codes used across the platform.
 * Defined once here and imported by both backend and clients.
 */
export const ERROR_CODES = {
  // Module/Capability related
  MODULE_NOT_ENABLED: 'MODULE_NOT_ENABLED',
  CAPABILITY_DENIED: 'CAPABILITY_DENIED',
  QUOTA_EXCEEDED: 'QUOTA_EXCEEDED',

  // Account/Authentication related
  AWAITING_APPROVAL: 'AWAITING_APPROVAL',
  ACCOUNT_REJECTED: 'ACCOUNT_REJECTED',

  // Data related
  DUPLICATE_RESOURCE: 'DUPLICATE_RESOURCE',
  INVALID_REFERENCE: 'INVALID_REFERENCE',
  MISSING_REQUIRED_FIELD: 'MISSING_REQUIRED_FIELD',
  INVALID_INPUT: 'INVALID_INPUT',

  // Database related
  CHECK_CONSTRAINT: 'CHECK_CONSTRAINT',
  DATABASE_PERMISSION_DENIED: 'DATABASE_PERMISSION_DENIED',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

// ============================================================
// Export all
// ============================================================

export type {
  Capability,
  ModuleKey,
  ErrorCode,
  ApiResponse,
  PaginatedResponse,
  PaginationMeta,
  hasCapability,
  hasAnyCapability,
  hasAllCapabilities,
  expandPermissionNames,
};