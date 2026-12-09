import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import {
  CAPABILITIES,
  expandPermissionNames,
} from '../../common/capabilities';

export interface CapabilityResolutionInput {
  accountId: string;
  institutionId: string | null;
  persona: string | null;
  legacyRole: string | null;
  designationCode: string | null;
  isPlatformAdmin: boolean;
}

export interface CapabilityResolution {
  capabilities: string[];
  permissions: string[];
}

const ALL_CAPABILITIES = Object.values(CAPABILITIES);

const PERSONA_DEFAULTS: Record<string, string[]> = {
  platform_admin: ALL_CAPABILITIES,
  institution_owner: ALL_CAPABILITIES.filter(
    (cap) => cap !== CAPABILITIES.PLATFORM_TENANTS_MANAGE,
  ),
  teaching_staff: [
    CAPABILITIES.LMS_TEACHER_CLASSES,
    CAPABILITIES.LMS_TEACHER_SYLLABUS,
    CAPABILITIES.LMS_TEACHER_ASSESSMENTS,
    CAPABILITIES.PREP_DSA_PRACTICE,
    CAPABILITIES.PREP_APTITUDE_PRACTICE,
    CAPABILITIES.EVENTS_VIEW,
    CAPABILITIES.EVENTS_CREATE,
    CAPABILITIES.ATTENDANCE_VIEW_OWN,
    CAPABILITIES.ATTENDANCE_CLASS_MARK,
    CAPABILITIES.EXAM_DUTY_VIEW_OWN,
    CAPABILITIES.PAYROLL_SLIP_VIEW_OWN,
    CAPABILITIES.PAYROLL_SLIP_APPROVE_OWN,
    CAPABILITIES.LMS_FEEDBACK_MANAGE,
  ],
  non_teaching_staff: [
    CAPABILITIES.EVENTS_VIEW,
    CAPABILITIES.ATTENDANCE_VIEW_OWN,
    CAPABILITIES.EXAM_DUTY_VIEW_OWN,
    CAPABILITIES.PAYROLL_SLIP_VIEW_OWN,
    CAPABILITIES.PAYROLL_SLIP_APPROVE_OWN,
  ],
  student: [
    CAPABILITIES.LMS_STUDENT_ACCESS,
    CAPABILITIES.PREP_DSA_PRACTICE,
    CAPABILITIES.PREP_APTITUDE_PRACTICE,
    CAPABILITIES.PREP_CONTESTS_PARTICIPATE,
    CAPABILITIES.PREP_INSIGHTS_VIEW,
    CAPABILITIES.EVENTS_VIEW,
    CAPABILITIES.ATTENDANCE_VIEW_OWN,
  ],
};

const DESIGNATION_DEFAULTS: Record<string, string[]> = {
  PRINCIPAL: [
    CAPABILITIES.LMS_INSTITUTION_OVERSIGHT,
    CAPABILITIES.LMS_FEEDBACK_MANAGE,
    CAPABILITIES.EVENTS_VIEW,
    CAPABILITIES.EVENTS_CREATE,
    CAPABILITIES.EVENTS_EDIT,
    CAPABILITIES.EVENTS_DELETE,
    CAPABILITIES.EVENTS_PUBLISH,
    CAPABILITIES.EVENTS_ASSIGN_CREATOR,
    CAPABILITIES.EVENTS_DOCS_MANAGE,
    CAPABILITIES.ATTENDANCE_VIEW_OWN,
    CAPABILITIES.ATTENDANCE_EVENT_SCAN_GLOBAL,
    CAPABILITIES.ATTENDANCE_EVENT_MANUAL,
    CAPABILITIES.ATTENDANCE_EVENT_EDIT,
    CAPABILITIES.ATTENDANCE_REPORT_VIEW,
    CAPABILITIES.ATTENDANCE_REPORT_EXPORT,
    CAPABILITIES.EXAM_HALLS_MANAGE,
    CAPABILITIES.EXAM_TIMETABLE_MANAGE,
    CAPABILITIES.EXAM_DUTY_ALLOCATE,
    CAPABILITIES.EXAM_DUTY_VIEW_OWN,
    CAPABILITIES.PAYROLL_CYCLE_MANAGE,
    CAPABILITIES.PAYROLL_ENTRY_EDIT,
    CAPABILITIES.PAYROLL_EXPORT,
    CAPABILITIES.STAFF_PII_EDIT,
    CAPABILITIES.ORG_USERS_MANAGE,
    CAPABILITIES.ORG_PERMISSIONS_GRANT,
    CAPABILITIES.COPILOT_QUERY,
  ],
  DIRECTOR: [],
  DEAN: [
    CAPABILITIES.LMS_INSTITUTION_OVERSIGHT,
    CAPABILITIES.EVENTS_VIEW,
    CAPABILITIES.EVENTS_CREATE,
    CAPABILITIES.EVENTS_EDIT,
    CAPABILITIES.EVENTS_PUBLISH,
    CAPABILITIES.ATTENDANCE_EVENT_MANUAL,
    CAPABILITIES.ATTENDANCE_REPORT_VIEW,
    CAPABILITIES.ATTENDANCE_REPORT_EXPORT,
    CAPABILITIES.ORG_USERS_MANAGE,
    CAPABILITIES.ORG_PERMISSIONS_GRANT,
    CAPABILITIES.COPILOT_QUERY,
  ],
  DEPUTY_DEAN: [],
  HOD: [
    CAPABILITIES.LMS_HOD_DEPARTMENT_MANAGE,
    CAPABILITIES.EVENTS_VIEW,
    CAPABILITIES.EVENTS_CREATE,
    CAPABILITIES.EVENTS_EDIT,
    CAPABILITIES.ATTENDANCE_EVENT_MANUAL,
    CAPABILITIES.ATTENDANCE_REPORT_VIEW,
    CAPABILITIES.ORG_USERS_MANAGE,
  ],
  FACULTY: [
    CAPABILITIES.EVENTS_CREATE,
    CAPABILITIES.EVENTS_EDIT,
    CAPABILITIES.LMS_FEEDBACK_MANAGE,
  ],
  ACCOUNTS: [
    CAPABILITIES.PAYROLL_CYCLE_MANAGE,
    CAPABILITIES.PAYROLL_ENTRY_EDIT,
    CAPABILITIES.PAYROLL_EXPORT,
    CAPABILITIES.STAFF_PII_EDIT,
    CAPABILITIES.ATTENDANCE_REPORT_VIEW,
    CAPABILITIES.ATTENDANCE_REPORT_EXPORT,
  ],
  ACCOUNTS_MANAGER: [],
  EXAM_CELL: [
    CAPABILITIES.EXAM_HALLS_MANAGE,
    CAPABILITIES.EXAM_TIMETABLE_MANAGE,
    CAPABILITIES.EXAM_DUTY_ALLOCATE,
    CAPABILITIES.EXAM_DUTY_VIEW_OWN,
    CAPABILITIES.ATTENDANCE_REPORT_VIEW,
  ],
  OFFICE_ADMIN: [
    CAPABILITIES.ORG_USERS_MANAGE,
    CAPABILITIES.EVENTS_CREATE,
    CAPABILITIES.ATTENDANCE_REPORT_VIEW,
  ],
  WARDEN: [
    CAPABILITIES.EVENTS_CREATE,
    CAPABILITIES.ATTENDANCE_EVENT_MANUAL,
    CAPABILITIES.ATTENDANCE_REPORT_VIEW,
  ],
  SECURITY: [
    CAPABILITIES.ATTENDANCE_EVENT_SCAN_GLOBAL,
  ],
  HOUSEKEEPER: [],
  NON_TEACHING_STAFF: [],
  STUDENT: [],
};

@Injectable()
export class RbacService {
  constructor(private readonly db: DatabaseService) {}

  async resolve(
    input: CapabilityResolutionInput,
  ): Promise<CapabilityResolution> {
    if (input.isPlatformAdmin) {
      return {
        capabilities: [...ALL_CAPABILITIES],
        permissions: this.legacyFromCapabilities(ALL_CAPABILITIES),
      };
    }

    const caps = new Set<string>(
      PERSONA_DEFAULTS[input.persona ?? ''] ?? [],
    );

    let designationCodes: string[] = input.designationCode
      ? [input.designationCode]
      : [];
    if (input.institutionId) {
      const codes = await this.db
        .query<{ code: string }>(
          `select distinct d.code
             from core.designations d
             join core.institution_memberships m
               on m.designation_id = d.id
              and m.institution_id = $1
              and m.account_id = $2
            union
           select distinct d.code
             from core.designation_users du
             join core.designations d on d.id = du.designation_id
            where du.institution_id = $1
              and du.account_id = $2`,
          [input.institutionId, input.accountId],
        )
        .then((result) => result.rows.map((row) => row.code));
      designationCodes = [...new Set([...designationCodes, ...codes])];
    }

    for (const code of designationCodes) {
      const designationCaps = DESIGNATION_DEFAULTS[code] ?? [];
      // Alias the common ACCOUNTS_MANAGER / DEPUTY_DEAN / DIRECTOR rows to
      // their parent designation defaults.
      const parent =
        code === 'ACCOUNTS_MANAGER'
          ? DESIGNATION_DEFAULTS.ACCOUNTS
          : code === 'DEPUTY_DEAN'
            ? DESIGNATION_DEFAULTS.DEAN
            : code === 'DIRECTOR'
              ? DESIGNATION_DEFAULTS.PRINCIPAL
              : [];
      for (const cap of [...designationCaps, ...parent]) caps.add(cap);
    }

    const grantNames: string[] = [];
    if (input.institutionId) {
      const [designationGrants, userGrants, creatorGrants] = await Promise.all([
        designationCodes.length > 0
          ? this.db
              .query<{ permission_name: string }>(
                `select dpg.permission_name
                   from core.designation_permission_grants dpg
                   join core.designations d on d.id = dpg.designation_id
                  where dpg.institution_id = $1
                    and d.institution_id = $1
                    and d.code = any($2::text[])`,
                [input.institutionId, designationCodes],
              )
              .then((r) => r.rows)
          : Promise.resolve([]),
        this.db
          .query<{ permission_name: string }>(
            `select permission_name
               from core.user_permission_grants
              where institution_id = $1 and account_id = $2
                and is_active = true and revoked_at is null`,
            [input.institutionId, input.accountId],
          )
          .then((r) => r.rows),
        this.db
          .query<{
            can_create_agenda: boolean;
            can_edit_agenda: boolean;
            can_scan_attendance: boolean;
            can_view_department_staff: boolean;
            can_view_department_events: boolean;
            can_view_committee_events: boolean;
          }>(
            `select can_create_agenda, can_edit_agenda, can_scan_attendance,
                    can_view_department_staff, can_view_department_events,
                    can_view_committee_events
               from core.creator_permissions
              where institution_id = $1 and account_id = $2
                and is_active = true and revoked_at is null
                and valid_from <= now()
                and (valid_until is null or valid_until > now())`,
            [input.institutionId, input.accountId],
          )
          .then((r) => r.rows),
      ]);

      for (const row of [...designationGrants, ...userGrants]) {
        for (const cap of expandPermissionNames([row.permission_name])) {
          caps.add(cap);
        }
        grantNames.push(row.permission_name);
      }
      for (const row of creatorGrants) {
        if (row.can_create_agenda) caps.add(CAPABILITIES.EVENTS_CREATE);
        if (row.can_edit_agenda) caps.add(CAPABILITIES.EVENTS_EDIT);
        if (row.can_scan_attendance)
          caps.add(CAPABILITIES.ATTENDANCE_EVENT_SCAN_GLOBAL);
        if (row.can_view_department_staff)
          caps.add(CAPABILITIES.ORG_USERS_MANAGE);
        if (row.can_view_department_events)
          caps.add(CAPABILITIES.EVENTS_VIEW);
        if (row.can_view_committee_events)
          caps.add(CAPABILITIES.EVENTS_VIEW);
      }
    }

    const capabilities = [...caps];
    const permissions = new Set<string>([
      ...grantNames,
      ...this.legacyFromCapabilities(capabilities),
    ]);
    return { capabilities, permissions: [...permissions] };
  }

  private legacyFromCapabilities(capabilities: string[]): string[] {
    const legacy = new Set<string>();
    const add = (cap: string, names: string[]) => {
      if (capabilities.includes(cap)) names.forEach((n) => legacy.add(n));
    };
    add(CAPABILITIES.EVENTS_VIEW, ['AGENDA_VIEW']);
    add(CAPABILITIES.EVENTS_CREATE, ['AGENDA_CREATE']);
    add(CAPABILITIES.EVENTS_EDIT, ['AGENDA_EDIT']);
    add(CAPABILITIES.EVENTS_DELETE, ['AGENDA_DELETE']);
    add(CAPABILITIES.EVENTS_PUBLISH, ['AGENDA_PUBLISH']);
    add(CAPABILITIES.EVENTS_DOCS_MANAGE, ['AGENDA_DOCS_MANAGE']);
    add(CAPABILITIES.ATTENDANCE_VIEW_OWN, ['ATTENDANCE_VIEW']);
    add(CAPABILITIES.ATTENDANCE_EVENT_SCAN_GLOBAL, ['ATTENDANCE_SCAN']);
    add(CAPABILITIES.ATTENDANCE_EVENT_MANUAL, ['ATTENDANCE_MANUAL']);
    add(CAPABILITIES.ATTENDANCE_EVENT_EDIT, ['ATTENDANCE_EDIT']);
    add(CAPABILITIES.ATTENDANCE_REPORT_VIEW, ['ATTENDANCE_REPORT']);
    add(CAPABILITIES.ATTENDANCE_REPORT_EXPORT, ['ATTENDANCE_REPORT']);
    add(CAPABILITIES.PAYROLL_SLIP_VIEW_OWN, ['SALARY_VIEW']);
    add(CAPABILITIES.PAYROLL_SLIP_APPROVE_OWN, ['SALARY_APPROVE']);
    add(CAPABILITIES.PAYROLL_CYCLE_MANAGE, ['SALARY_MANAGE']);
    add(CAPABILITIES.PAYROLL_ENTRY_EDIT, ['SALARY_MANAGE']);
    add(CAPABILITIES.PAYROLL_EXPORT, ['SALARY_MANAGE']);
    add(CAPABILITIES.STAFF_PII_EDIT, ['STAFF_PII_EDIT']);
    add(CAPABILITIES.EXAM_DUTY_ALLOCATE, ['EXAM_DUTY_MANAGE']);
    add(CAPABILITIES.EXAM_DUTY_VIEW_OWN, ['EXAM_DUTY_VIEW']);
    add(CAPABILITIES.ORG_USERS_MANAGE, ['USER_MANAGE']);
    add(CAPABILITIES.ORG_PERMISSIONS_GRANT, ['PERMISSION_GRANT']);
    add(CAPABILITIES.COPILOT_QUERY, ['COPILOT_QUERY']);
    return [...legacy];
  }
}
