export interface MembershipSummary {
  id: string;
  institutionId: string;
  institutionName: string;
  institutionSlug: string;
  persona: string;
  legacyRole: string | null;
  status: string;
  designationId: string | null;
  designationCode: string | null;
  designationName: string | null;
  departmentId: string | null;
  departmentName: string | null;
  cohortId: string | null;
  barcodeValue: string | null;
  registerNumber: string | null;
  rollNumber: string | null;
  yearOfStudy: number | null;
}

export interface AuthUser {
  /** Canonical account id (equals auth.users.id). */
  id: string;
  accountId: string;
  email: string;
  fullName: string | null;
  firstName: string | null;
  lastName: string | null;
  phoneNumber: string | null;
  avatarNo: number;
  isPlatformAdmin: boolean;
  status: string;

  institutionId: string | null;
  institutionName: string | null;
  institutionSlug: string | null;
  institutionSettings: Record<string, any>;

  membershipId: string | null;
  persona: string | null;
  legacyRole: string | null;
  /** Compatibility alias used by ported SMCE code. */
  role: string | null;
  designationId: string | null;
  designationCode: string | null;
  designationName: string | null;
  /** Compatibility alias used by ported SMCE code. */
  designation: string | null;
  roleName: string | null;
  departmentId: string | null;
  departmentName: string | null;
  cohortId: string | null;
  barcodeValue: string | null;
  registerNumber: string | null;
  rollNumber: string | null;
  membershipStatus: string | null;

  memberships: MembershipSummary[];

  /** Canonical capability keys. */
  capabilities: string[];
  /** Legacy SMCE permissions (uppercase) retained for transition. */
  permissions: string[];
  enabledModules: string[];
  accessToken: string;
}
