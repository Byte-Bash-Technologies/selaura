import { OpsCopilotService } from './copilot.service';
import { AuthUser } from '../../common/interfaces/auth-user.interface';

const INSTITUTION_ID = '11111111-1111-1111-1111-111111111111';

function makeUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: '22222222-2222-2222-2222-222222222222',
    accountId: '22222222-2222-2222-2222-222222222222',
    email: 'principal@example.edu',
    fullName: 'Principal',
    firstName: null,
    lastName: null,
    phoneNumber: null,
    avatarNo: 1,
    isPlatformAdmin: false,
    status: 'active',
    institutionId: INSTITUTION_ID,
    institutionName: 'Test Institution',
    institutionSlug: 'test',
    institutionSettings: {},
    membershipId: null,
    persona: 'institution_owner',
    legacyRole: null,
    role: null,
    designationId: null,
    designationCode: 'PRINCIPAL',
    designationName: 'Principal',
    designation: null,
    roleName: null,
    departmentId: null,
    departmentName: null,
    cohortId: null,
    barcodeValue: null,
    registerNumber: null,
    rollNumber: null,
    yearOfStudy: null,
    membershipStatus: 'active',
    memberships: [],
    capabilities: [],
    permissions: [],
    enabledModules: [],
    accessToken: '',
    ...overrides,
  } as AuthUser;
}

describe('OpsCopilotService.validateSql', () => {
  const service = new OpsCopilotService(
    null as any,
    null as any,
    null as any,
  );

  it('accepts a tenant-scoped SELECT', () => {
    expect(() =>
      service.validateSql(
        `SELECT full_name FROM core.accounts WHERE institution_id = '${INSTITUTION_ID}' LIMIT 10`,
        makeUser(),
      ),
    ).not.toThrow();
  });

  it('rejects writes', () => {
    expect(() =>
      service.validateSql(
        `DELETE FROM core.accounts WHERE institution_id = '${INSTITUTION_ID}'`,
        makeUser(),
      ),
    ).toThrow(/Only SELECT/);
    expect(() =>
      service.validateSql(
        `SELECT 1; DROP TABLE core.accounts -- ${INSTITUTION_ID}`,
        makeUser(),
      ),
    ).toThrow(/multiple statements|DROP/);
  });

  it('rejects unscoped queries', () => {
    expect(() =>
      service.validateSql('SELECT * FROM ops.agendas LIMIT 5', makeUser()),
    ).toThrow(/scoped to your institution/);
  });

  it('blocks payroll PII without payroll.export', () => {
    expect(() =>
      service.validateSql(
        `SELECT aadhaar_number FROM core.staff_hr_profiles WHERE institution_id = '${INSTITUTION_ID}'`,
        makeUser(),
      ),
    ).toThrow(/payroll PII/);
    expect(() =>
      service.validateSql(
        `SELECT aadhaar_number FROM core.staff_hr_profiles WHERE institution_id = '${INSTITUTION_ID}'`,
        makeUser({ capabilities: ['payroll.export'] }),
      ),
    ).not.toThrow();
  });
});
