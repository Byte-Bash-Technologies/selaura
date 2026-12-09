-- ============================================================
-- 0001_init_schemas.sql
-- Selaura unified platform: bounded-context schemas.
-- Applies ONLY to the new Selaura target database.
-- ============================================================

begin;

create extension if not exists pgcrypto;

create schema if not exists core;
create schema if not exists lms;
create schema if not exists prep;
create schema if not exists ops;
create schema if not exists migration_tmp;

comment on schema core is 'Identity, tenancy, RBAC, notifications, audit (platform kernel)';
comment on schema lms is 'Academic workspace: subjects, enrollments, assessments, chat';
comment on schema prep is 'Self-paced skill building: DSA, aptitude, contests';
comment on schema ops is 'Campus operations: events, attendance, exam duty, payroll';
comment on schema migration_tmp is 'Scratch schema for id maps during SMCE -> Selaura migration';

-- Shared updated_at trigger function.
create or replace function core.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

commit;
