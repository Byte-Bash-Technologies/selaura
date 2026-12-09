-- ============================================================
-- 0005_lms_base.sql
-- Academic anchor tables in the lms schema. The remaining
-- Edumind LMS/prep tables are ported in later generated migrations.
-- ============================================================

begin;

create table lms.subjects (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  department_id uuid not null references core.departments(id) on delete restrict,
  cohort_id uuid references core.cohorts(id) on delete set null,
  name text not null,
  code text,
  class_name text,
  year text,
  semester integer,
  course_id text,
  description text,
  avatar_url text,
  class_code text not null,
  primary_teacher_account_id uuid references core.accounts(id) on delete set null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, class_code)
);

create index subjects_institution_idx on lms.subjects (institution_id);
create index subjects_department_idx on lms.subjects (department_id);

create trigger trg_subjects_updated_at
  before update on lms.subjects
  for each row execute function core.set_updated_at();

create table lms.student_enrollments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  student_account_id uuid not null references core.accounts(id) on delete cascade,
  subject_id uuid not null references lms.subjects(id) on delete cascade,
  section text,
  created_at timestamptz not null default now(),
  unique (subject_id, student_account_id)
);

create index student_enrollments_student_idx on lms.student_enrollments (student_account_id);

create table lms.teacher_subjects (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  teacher_account_id uuid not null references core.accounts(id) on delete cascade,
  subject_id uuid not null references lms.subjects(id) on delete cascade,
  section text,
  created_at timestamptz not null default now()
);

create unique index teacher_subjects_identity_key on lms.teacher_subjects (
  subject_id, teacher_account_id, coalesce(section, '')
);
create index teacher_subjects_teacher_idx on lms.teacher_subjects (teacher_account_id);

commit;
