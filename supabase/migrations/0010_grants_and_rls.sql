-- ============================================================
-- 0010_grants_and_rls.sql
-- Grants + defense-in-depth RLS enablement.
-- Policies are added with the API integration layer.
-- ============================================================

begin;

grant usage on schema core, lms, prep, ops to service_role, authenticated;
grant all on all tables in schema core, lms, prep, ops to service_role;
grant all on all sequences in schema core, lms, prep, ops to service_role;

alter default privileges in schema core grant all on tables to service_role;
alter default privileges in schema lms grant all on tables to service_role;
alter default privileges in schema prep grant all on tables to service_role;
alter default privileges in schema ops grant all on tables to service_role;

alter default privileges in schema core grant all on sequences to service_role;
alter default privileges in schema lms grant all on sequences to service_role;
alter default privileges in schema prep grant all on sequences to service_role;
alter default privileges in schema ops grant all on sequences to service_role;

-- Read-only surface for authenticated PostgREST users; RLS still applies.
grant select on all tables in schema core, lms, prep, ops to authenticated;

do $$
declare
  r record;
begin
  for r in
    select schemaname, tablename
    from pg_tables
    where schemaname in ('core', 'lms', 'prep', 'ops')
  loop
    execute format('alter table %I.%I enable row level security', r.schemaname, r.tablename);
  end loop;
end;
$$;

commit;
