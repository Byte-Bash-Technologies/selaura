-- ============================================================
-- 0008_ops_payroll.sql
-- Salary cycles and entries (A4 acquittance register + slips).
-- ============================================================

begin;

create table ops.salary_cycles (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  department_id uuid references core.departments(id) on delete set null,
  month date not null check (extract(day from month) = 1),
  title text not null,
  status text not null default 'DRAFT'
    check (status in ('DRAFT', 'PUBLISHED', 'LOCKED')),
  created_by uuid references core.accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index salary_cycles_month_key on ops.salary_cycles (
  institution_id,
  month,
  coalesce(department_id, '00000000-0000-0000-0000-000000000000'::uuid)
);
create index salary_cycles_institution_idx on ops.salary_cycles (institution_id);

create trigger trg_salary_cycles_updated_at
  before update on ops.salary_cycles
  for each row execute function core.set_updated_at();

create table ops.salary_entries (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references ops.salary_cycles(id) on delete cascade,
  institution_id uuid not null references core.institutions(id) on delete cascade,
  account_id uuid not null references core.accounts(id) on delete cascade,
  designation_snapshot text,
  bank_account_no text,
  scale_of_pay text,
  basic_pay numeric(12,2) not null default 0,
  da numeric(12,2) not null default 0,
  hra numeric(12,2) not null default 0,
  ma numeric(12,2) not null default 0,
  total_salary numeric(12,2) not null default 0,
  pf numeric(12,2) not null default 0,
  other_deduction numeric(12,2) not null default 0,
  p_tax numeric(12,2) not null default 0,
  special_pay numeric(12,2) not null default 0,
  net_salary numeric(12,2) not null default 0,
  status text not null default 'PENDING'
    check (status in ('PENDING', 'APPROVED')),
  approved_at timestamptz,
  signature_s3_key_snapshot text,
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cycle_id, account_id)
);

create index salary_entries_account_idx on ops.salary_entries (account_id);
create index salary_entries_institution_idx on ops.salary_entries (institution_id);

create trigger trg_salary_entries_updated_at
  before update on ops.salary_entries
  for each row execute function core.set_updated_at();

commit;
