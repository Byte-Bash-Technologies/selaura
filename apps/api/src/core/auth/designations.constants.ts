export interface DefaultDesignation {
  code: string;
  name: string;
  levelHierarchy: number;
}

/**
 * Seeded for every new institution (1-click provisioning). `levelHierarchy`
 * is 1 = most senior and feeds the legacy hierarchy defaults in RbacService.
 */
export const DEFAULT_DESIGNATIONS: DefaultDesignation[] = [
  { code: 'PRINCIPAL', name: 'Principal', levelHierarchy: 1 },
  { code: 'DIRECTOR', name: 'Director', levelHierarchy: 2 },
  { code: 'DEAN', name: 'Dean', levelHierarchy: 3 },
  { code: 'DEPUTY_DEAN', name: 'Deputy Dean', levelHierarchy: 4 },
  { code: 'HOD', name: 'Head of Department', levelHierarchy: 5 },
  { code: 'FACULTY', name: 'Faculty', levelHierarchy: 6 },
  { code: 'EXAM_CELL', name: 'Exam Cell', levelHierarchy: 7 },
  { code: 'OFFICE_ADMIN', name: 'Office Admin', levelHierarchy: 7 },
  { code: 'ACCOUNTS', name: 'Accounts', levelHierarchy: 7 },
  { code: 'ACCOUNTS_MANAGER', name: 'Accounts Manager', levelHierarchy: 7 },
  { code: 'NON_TEACHING_STAFF', name: 'Non-Teaching Staff', levelHierarchy: 8 },
  { code: 'WARDEN', name: 'Warden', levelHierarchy: 9 },
  { code: 'HOUSEKEEPER', name: 'Housekeeper', levelHierarchy: 10 },
  { code: 'SECURITY', name: 'Security', levelHierarchy: 11 },
  { code: 'STUDENT', name: 'Student', levelHierarchy: 12 },
];

export type Persona =
  | 'platform_admin'
  | 'institution_owner'
  | 'teaching_staff'
  | 'non_teaching_staff'
  | 'student';

export type LegacyRole =
  | 'super_admin'
  | 'institution'
  | 'admin'
  | 'teacher'
  | 'student';

const TEACHING_CODES = new Set([
  'PRINCIPAL',
  'DIRECTOR',
  'DEAN',
  'DEPUTY_DEAN',
  'HOD',
  'FACULTY',
]);

export function personaForDesignation(code: string | null | undefined): Persona {
  const normalized = (code ?? '').toUpperCase();
  if (normalized === 'STUDENT') return 'student';
  if (TEACHING_CODES.has(normalized)) return 'teaching_staff';
  return 'non_teaching_staff';
}

export function legacyRoleForPersona(persona: string | null): LegacyRole {
  switch (persona) {
    case 'platform_admin':
      return 'super_admin';
    case 'institution_owner':
      return 'institution';
    case 'student':
      return 'student';
    case 'teaching_staff':
      return 'teacher';
    default:
      return 'admin';
  }
}
