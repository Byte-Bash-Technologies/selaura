-- Verification for the new Selaura target database.
-- Run with:
--   psql "$SELAURA_TARGET_DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/verify/verify_target.sql

\echo '== Schemas =='
select nspname
from pg_namespace
where nspname in ('core', 'lms', 'prep', 'ops', 'migration_tmp')
order by 1;

\echo '== Table counts by schema =='
select schemaname, count(*) as tables
from pg_tables
where schemaname in ('core', 'lms', 'prep', 'ops', 'migration_tmp')
group by 1
order by 1;

\echo '== RLS not enabled (must be empty) =='
select schemaname || '.' || tablename as missing_rls
from pg_tables
where schemaname in ('core', 'lms', 'prep', 'ops')
  and not rowsecurity;

\echo '== accounts -> auth.users FK =='
select conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'core.accounts'::regclass
  and contype = 'f';

\echo '== Core table presence =='
select expected.table_name,
       case when t.table_name is null then 'MISSING' else 'OK' end as status
from (values
  ('institutions'),
  ('saas_plans'),
  ('institution_subscriptions'),
  ('accounts'),
  ('institution_memberships'),
  ('departments'),
  ('cohorts'),
  ('designations'),
  ('designation_users'),
  ('committees'),
  ('committee_users'),
  ('creator_permissions'),
  ('user_permission_grants'),
  ('designation_permission_grants'),
  ('invitations'),
  ('staff_hr_profiles'),
  ('auth_sessions'),
  ('institution_entitlements'),
  ('institution_usage_counters'),
  ('notifications'),
  ('push_tokens'),
  ('audit_logs')
) as expected(table_name)
left join information_schema.tables t
  on t.table_schema = 'core' and t.table_name = expected.table_name
order by expected.table_name;

\echo '== Ops table presence =='
select expected.table_name,
       case when t.table_name is null then 'MISSING' else 'OK' end as status
from (values
  ('agendas'),
  ('agenda_targets'),
  ('agenda_documents'),
  ('agenda_reads'),
  ('agenda_scanner_grants'),
  ('attendance_sessions'),
  ('attendance_records'),
  ('exam_halls'),
  ('exam_schedules'),
  ('exam_duty_allotments'),
  ('salary_cycles'),
  ('salary_entries')
) as expected(table_name)
left join information_schema.tables t
  on t.table_schema = 'ops' and t.table_name = expected.table_name
order by expected.table_name;

\echo '== LMS / prep summary =='
select schemaname, count(*) as tables
from pg_tables
where schemaname in ('lms', 'prep')
group by 1
order by 1;

\echo '== Foreign keys in lms / prep =='
select count(*) as foreign_keys
from pg_constraint c
join pg_class t on t.oid = c.conrelid
join pg_namespace n on n.oid = t.relnamespace
where n.nspname in ('lms', 'prep') and c.contype = 'f';

\echo '== Seeded SaaS plans =='
select code, name, price_per_student_year_inr, included_modules
from core.saas_plans
order by price_per_student_year_inr nulls last;

\echo '== Applied migrations =='
select filename, applied_at
from public._selaura_migrations
order by filename;
