-- ============================================================
-- 0007_ops_exam_duty.sql
-- Persistent exam halls, schedules and duty allotments
-- (replaces the ephemeral in-memory DutyAllocator output).
-- ============================================================

begin;

create table ops.exam_halls (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  block_name text,
  room_code text not null,
  capacity integer not null default 0 check (capacity >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, room_code)
);

create trigger trg_exam_halls_updated_at
  before update on ops.exam_halls
  for each row execute function core.set_updated_at();

create table ops.exam_schedules (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  department_id uuid references core.departments(id) on delete set null,
  title text not null,
  exam_date date not null,
  start_time time not null,
  end_time time not null,
  semester integer,
  is_published boolean not null default false,
  created_by uuid references core.accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index exam_schedules_institution_date_idx
  on ops.exam_schedules (institution_id, exam_date);

create trigger trg_exam_schedules_updated_at
  before update on ops.exam_schedules
  for each row execute function core.set_updated_at();

create table ops.exam_duty_allotments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  schedule_id uuid not null references ops.exam_schedules(id) on delete cascade,
  hall_id uuid not null references ops.exam_halls(id) on delete cascade,
  account_id uuid not null references core.accounts(id) on delete cascade,
  duty_role text not null default 'INVIGILATOR'
    check (duty_role in ('CHIEF', 'INVIGILATOR', 'RELIEF')),
  status text not null default 'ALLOTTED'
    check (status in ('ALLOTTED', 'CONFIRMED', 'DECLINED', 'CANCELLED')),
  allotted_by uuid references core.accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  published_at timestamptz,
  unique (schedule_id, hall_id, account_id)
);

create index exam_duty_allotments_account_idx
  on ops.exam_duty_allotments (account_id);
create index exam_duty_allotments_schedule_idx
  on ops.exam_duty_allotments (schedule_id);

commit;
