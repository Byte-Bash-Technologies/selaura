-- ============================================================
-- 0003_core_identity_rbac.sql
-- Accounts (= auth.users.id), memberships, org structure,
-- hybrid RBAC (designations, committees, capabilities),
-- entitlements and usage counters.
-- ============================================================

begin;

-- ---------- Accounts & org structure ----------

create table core.accounts (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  phone_number text,
  avatar_no smallint not null default 1 check (avatar_no between 1 and 15),
  is_platform_admin boolean not null default false,
  status text not null default 'active'
    check (status in ('active', 'suspended', 'deleted')),
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index accounts_email_lower_key on core.accounts (lower(email));

create trigger trg_accounts_updated_at
  before update on core.accounts
  for each row execute function core.set_updated_at();

create table core.departments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  name text not null,
  code text,
  hod_account_id uuid references core.accounts(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index departments_institution_code_key
  on core.departments (institution_id, code) where code is not null;
create index departments_institution_idx on core.departments (institution_id);

create trigger trg_departments_updated_at
  before update on core.departments
  for each row execute function core.set_updated_at();

create table core.cohorts (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  department_id uuid references core.departments(id) on delete set null,
  name text not null,
  year integer check (year between 1 and 10),
  batch text,
  section text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index cohorts_identity_key on core.cohorts (
  institution_id,
  coalesce(department_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(year, 0),
  coalesce(batch, ''),
  coalesce(section, '')
);
create index cohorts_institution_idx on core.cohorts (institution_id);

create trigger trg_cohorts_updated_at
  before update on core.cohorts
  for each row execute function core.set_updated_at();

create table core.designations (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  code text not null,
  name text not null,
  level_hierarchy integer not null default 50,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index designations_institution_code_key
  on core.designations (institution_id, code);

create trigger trg_designations_updated_at
  before update on core.designations
  for each row execute function core.set_updated_at();

-- Secondary designations/portfolios (e.g. FACULTY also holding EXAM_CELL).
create table core.designation_users (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  designation_id uuid not null references core.designations(id) on delete cascade,
  account_id uuid not null references core.accounts(id) on delete cascade,
  role text not null default 'MEMBER',
  assigned_by uuid references core.accounts(id) on delete set null,
  assigned_at timestamptz not null default now(),
  unique (designation_id, account_id)
);

create index designation_users_account_idx on core.designation_users (account_id);

create table core.committees (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  name text not null,
  code text,
  group_name text,
  event_series text,
  head_account_id uuid references core.accounts(id) on delete set null,
  meeting_count integer not null default 0,
  requires_department boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index committees_institution_code_key
  on core.committees (institution_id, code) where code is not null;

create trigger trg_committees_updated_at
  before update on core.committees
  for each row execute function core.set_updated_at();

create table core.committee_users (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  committee_id uuid not null references core.committees(id) on delete cascade,
  account_id uuid not null references core.accounts(id) on delete cascade,
  role text not null default 'MEMBER',
  sort_order integer not null default 0,
  assigned_by uuid references core.accounts(id) on delete set null,
  assigned_at timestamptz not null default now(),
  unique (committee_id, account_id)
);

create index committee_users_account_idx on core.committee_users (account_id);

create table core.committee_department_counters (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  committee_id uuid not null references core.committees(id) on delete cascade,
  department_id uuid not null references core.departments(id) on delete cascade,
  meeting_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (committee_id, department_id)
);

create trigger trg_committee_department_counters_updated_at
  before update on core.committee_department_counters
  for each row execute function core.set_updated_at();

-- ---------- Membership (1 human, N institutions) ----------

create table core.institution_memberships (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  account_id uuid not null references core.accounts(id) on delete cascade,
  persona text not null
    check (persona in ('platform_admin', 'institution_owner', 'teaching_staff', 'non_teaching_staff', 'student')),
  -- legacy Edumind role retained for rollout compatibility
  legacy_role text
    check (legacy_role in ('super_admin', 'institution', 'admin', 'teacher', 'student')),
  designation_id uuid references core.designations(id) on delete set null,
  department_id uuid references core.departments(id) on delete set null,
  cohort_id uuid references core.cohorts(id) on delete set null,
  status text not null default 'pending'
    check (status in ('active', 'pending', 'rejected', 'suspended')),
  barcode_value text,
  register_number text,
  roll_number text,
  year_of_study smallint check (year_of_study between 1 and 10),
  prefix text not null default '',
  approved_at timestamptz,
  approved_by uuid references core.accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, account_id),
  constraint memberships_year_student_check
    check (persona = 'student' or year_of_study is null)
);

create unique index memberships_barcode_key
  on core.institution_memberships (institution_id, barcode_value)
  where barcode_value is not null;
create index memberships_account_idx on core.institution_memberships (account_id);
create index memberships_institution_status_idx
  on core.institution_memberships (institution_id, status);

create trigger trg_institution_memberships_updated_at
  before update on core.institution_memberships
  for each row execute function core.set_updated_at();

-- PII lives here, isolated behind ops_payroll + payroll.* capabilities.
create table core.staff_hr_profiles (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  account_id uuid not null references core.accounts(id) on delete cascade,
  bank_account_no text,
  pan_number text,
  aadhaar_number text,
  address text,
  signature_s3_key text,
  scale_of_pay text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, account_id)
);

create trigger trg_staff_hr_profiles_updated_at
  before update on core.staff_hr_profiles
  for each row execute function core.set_updated_at();

-- ---------- Device/app sessions ----------

create table core.auth_sessions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references core.accounts(id) on delete cascade,
  institution_id uuid references core.institutions(id) on delete set null,
  app text check (app in ('selaura-student', 'selaura-staff', 'selaura-console')),
  device_id text,
  device_name text,
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz
);

create index auth_sessions_account_idx on core.auth_sessions (account_id);

-- ---------- Grant tables (additive overrides) ----------

create table core.creator_permissions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  account_id uuid not null references core.accounts(id) on delete cascade,
  granted_by uuid references core.accounts(id) on delete set null,
  department_id uuid references core.departments(id) on delete cascade,
  committee_id uuid references core.committees(id) on delete cascade,
  can_create_agenda boolean not null default false,
  can_edit_agenda boolean not null default false,
  can_scan_attendance boolean not null default false,
  can_view_department_staff boolean not null default false,
  can_view_department_events boolean not null default false,
  can_view_committee_events boolean not null default false,
  valid_from timestamptz not null default now(),
  valid_until timestamptz,
  is_active boolean not null default true,
  revoked_at timestamptz,
  revoked_by uuid references core.accounts(id) on delete set null,
  created_at timestamptz not null default now()
);

create index creator_permissions_account_idx on core.creator_permissions (account_id);

create table core.user_permission_grants (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  account_id uuid not null references core.accounts(id) on delete cascade,
  -- canonical capability key OR legacy SMCE permission name during transition
  permission_name text not null,
  granted_by uuid references core.accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  is_active boolean not null default true
);

create unique index user_permission_grants_active_key
  on core.user_permission_grants (institution_id, account_id, permission_name)
  where is_active;

create table core.designation_permission_grants (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  designation_id uuid not null references core.designations(id) on delete cascade,
  permission_name text not null,
  granted_by uuid references core.accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (designation_id, permission_name)
);

create table core.invitations (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  department_id uuid references core.departments(id) on delete set null,
  designation_id uuid not null references core.designations(id) on delete cascade,
  code text not null,
  email text,
  max_uses integer not null default 0 check (max_uses >= 0),
  used_count integer not null default 0 check (used_count >= 0),
  expires_at timestamptz,
  created_by uuid references core.accounts(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, code)
);

create trigger trg_invitations_updated_at
  before update on core.invitations
  for each row execute function core.set_updated_at();

-- ---------- SaaS entitlements & metering ----------

create table core.institution_entitlements (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  module_key text not null
    check (module_key in ('lms', 'prep', 'ops_events', 'ops_exam_duty', 'ops_payroll', 'ops_copilot')),
  is_enabled boolean not null default true,
  enabled_at timestamptz,
  disabled_at timestamptz,
  enabled_by uuid references core.accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, module_key)
);

create trigger trg_institution_entitlements_updated_at
  before update on core.institution_entitlements
  for each row execute function core.set_updated_at();

create table core.institution_usage_counters (
  institution_id uuid not null references core.institutions(id) on delete cascade,
  period_start date not null default (date_trunc('month', now()))::date,
  ai_tokens_used bigint not null default 0,
  storage_bytes_used bigint not null default 0,
  active_seats integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (institution_id, period_start)
);

commit;
