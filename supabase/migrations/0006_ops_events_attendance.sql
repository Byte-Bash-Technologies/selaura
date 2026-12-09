-- ============================================================
-- 0006_ops_events_attendance.sql
-- Agendas / notices / minutes / read receipts / scanner grants,
-- plus unified attendance (EVENT + CLASS_SESSION).
-- ============================================================

begin;

create table ops.agendas (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  department_id uuid references core.departments(id) on delete set null,
  committee_id uuid references core.committees(id) on delete set null,
  committee_event_id text,
  title text not null,
  description text,
  agenda_date date not null,
  start_time time not null,
  end_time time not null,
  venue text,
  agenda_type text not null default 'GENERAL'
    check (agenda_type in ('GENERAL', 'DEPARTMENT', 'FACULTY', 'STUDENT', 'EMERGENCY', 'COMMITTEE_MEETING')),
  status text not null default 'DRAFT'
    check (status in ('DRAFT', 'PUBLISHED', 'CANCELLED', 'ARCHIVED')),
  pdf_object_key text,
  pdf_original_name text,
  pdf_size bigint,
  pdf_mime_type text,
  pdf_version integer not null default 1,
  created_by uuid references core.accounts(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index agendas_institution_date_idx on ops.agendas (institution_id, agenda_date desc);
create index agendas_status_idx on ops.agendas (status);

create trigger trg_agendas_updated_at
  before update on ops.agendas
  for each row execute function core.set_updated_at();

create table ops.agenda_targets (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  agenda_id uuid not null references ops.agendas(id) on delete cascade,
  target_type text not null
    check (target_type in ('ALL', 'DEPARTMENT', 'DESIGNATION', 'COMMITTEE', 'CLASS', 'INDIVIDUAL')),
  target_id uuid,
  year_of_study integer,
  created_at timestamptz not null default now()
);

create index agenda_targets_agenda_idx on ops.agenda_targets (agenda_id);
create index agenda_targets_target_idx on ops.agenda_targets (target_type, target_id);

create table ops.agenda_documents (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  agenda_id uuid not null references ops.agendas(id) on delete cascade,
  doc_type text not null check (doc_type in ('NOTICE', 'MINUTES', 'AGENDA')),
  content jsonb not null default '{}'::jsonb,
  created_by uuid references core.accounts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agenda_id, doc_type)
);

create trigger trg_agenda_documents_updated_at
  before update on ops.agenda_documents
  for each row execute function core.set_updated_at();

create table ops.agenda_reads (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  agenda_id uuid not null references ops.agendas(id) on delete cascade,
  account_id uuid not null references core.accounts(id) on delete cascade,
  read_at timestamptz not null default now(),
  unique (agenda_id, account_id)
);

create index agenda_reads_account_idx on ops.agenda_reads (account_id);

create table ops.agenda_scanner_grants (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  agenda_id uuid not null references ops.agendas(id) on delete cascade,
  account_id uuid not null references core.accounts(id) on delete cascade,
  granted_by uuid references core.accounts(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references core.accounts(id) on delete set null,
  unique (agenda_id, account_id)
);

create index agenda_scanner_grants_account_idx on ops.agenda_scanner_grants (account_id);

create table ops.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  session_type text not null check (session_type in ('EVENT', 'CLASS_SESSION')),
  agenda_id uuid references ops.agendas(id) on delete cascade,
  subject_id uuid references lms.subjects(id) on delete set null,
  session_date date not null,
  start_time time,
  end_time time,
  status text not null default 'OPEN'
    check (status in ('OPEN', 'CLOSED', 'CANCELLED')),
  created_by uuid references core.accounts(id) on delete set null,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_sessions_shape_check check (
    (session_type = 'EVENT' and agenda_id is not null and subject_id is null)
    or
    (session_type = 'CLASS_SESSION' and subject_id is not null and agenda_id is null)
  )
);

create unique index attendance_sessions_agenda_key
  on ops.attendance_sessions (agenda_id) where agenda_id is not null;
create index attendance_sessions_class_idx
  on ops.attendance_sessions (institution_id, subject_id, session_date);

create trigger trg_attendance_sessions_updated_at
  before update on ops.attendance_sessions
  for each row execute function core.set_updated_at();

create table ops.attendance_records (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  session_id uuid not null references ops.attendance_sessions(id) on delete cascade,
  account_id uuid not null references core.accounts(id) on delete cascade,
  marked_by uuid references core.accounts(id) on delete set null,
  marked_at timestamptz not null default now(),
  method text not null default 'BARCODE'
    check (method in ('BARCODE', 'QR', 'MANUAL')),
  barcode_value text not null,
  device_id text,
  notes text,
  created_at timestamptz not null default now(),
  unique (session_id, account_id)
);

create index attendance_records_session_idx on ops.attendance_records (session_id);
create index attendance_records_account_idx
  on ops.attendance_records (institution_id, account_id);

commit;
