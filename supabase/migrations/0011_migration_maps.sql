-- ============================================================
-- 0011_migration_maps.sql
-- ID mapping tables used by the SMCE -> Selaura ETL.
-- These live in migration_tmp and are disposable.
-- ============================================================

begin;

create table migration_tmp.institution_id_map (
  old_smce_institution_id uuid primary key,
  canonical_institution_id uuid not null,
  created_at timestamptz not null default now()
);

create table migration_tmp.department_id_map (
  old_smce_department_id uuid primary key,
  canonical_department_id uuid not null,
  created_at timestamptz not null default now()
);

create table migration_tmp.user_id_map (
  old_smce_user_id uuid primary key,
  old_smce_auth_id uuid not null,
  canonical_user_id uuid not null, -- equals target auth.users.id
  email text not null,
  created_at timestamptz not null default now()
);

create index user_id_map_canonical_idx on migration_tmp.user_id_map (canonical_user_id);

create table migration_tmp.designation_id_map (
  old_smce_designation_id uuid primary key,
  canonical_designation_id uuid not null,
  created_at timestamptz not null default now()
);

create table migration_tmp.committee_id_map (
  old_smce_committee_id uuid primary key,
  canonical_committee_id uuid not null,
  created_at timestamptz not null default now()
);

create table migration_tmp.agenda_id_map (
  old_smce_agenda_id uuid primary key,
  canonical_agenda_id uuid not null,
  created_at timestamptz not null default now()
);

create table migration_tmp.runs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'started'
    check (status in ('started', 'succeeded', 'failed', 'rolled_back')),
  notes text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

commit;
