begin;

-- ============================================================
-- 0015_grants_rls_lms_prep.sql
-- Grants + RLS for the newly ported lms/prep tables.
-- Policies are added with the API integration layer.
-- ============================================================

grant usage on schema lms, prep to service_role, authenticated;
grant all on all tables in schema lms, prep to service_role;
grant select on all tables in schema lms, prep to authenticated;

alter default privileges in schema lms grant all on tables to service_role;
alter default privileges in schema prep grant all on tables to service_role;

do $$
declare
  r record;
begin
  for r in
    select schemaname, tablename
    from pg_tables
    where schemaname in ('lms', 'prep')
  loop
    execute format('alter table %I.%I enable row level security', r.schemaname, r.tablename);
  end loop;
end;
$$;

commit;
