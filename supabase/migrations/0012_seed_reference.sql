-- ============================================================
-- 0012_seed_reference.sql
-- SaaS plan catalog (docs/07 §4). Institution provisioning and
-- module entitlements are seeded per tenant, not here.
-- ============================================================

begin;

alter table core.saas_plans
  add column if not exists included_modules text[] not null default '{}'::text[],
  add column if not exists price_per_student_year_inr numeric(12,2),
  add column if not exists ai_tokens_yearly bigint,
  add column if not exists is_custom_pricing boolean not null default false;

insert into core.saas_plans (
  code,
  name,
  description,
  included_modules,
  price_per_student_year_inr,
  ai_tokens_yearly,
  storage_bytes,
  is_custom_pricing
)
values
  (
    'campus_ops',
    'Campus Ops',
    'Entry wedge: events & QR attendance, exam duty allocation, salary acquittance.',
    array['ops_events', 'ops_exam_duty', 'ops_payroll'],
    450,
    2000000,
    53687091200, -- 50 GB
    false
  ),
  (
    'selaura_core',
    'Selaura Core',
    'LMS + DSA/Aptitude prep without HR/Ops modules.',
    array['lms', 'prep'],
    1450,
    30000000,
    268435456000, -- 250 GB
    false
  ),
  (
    'campus_os',
    'Campus OS',
    'Flagship all-in: LMS + Prep + all Ops + AI Campus Copilot.',
    array['lms', 'prep', 'ops_events', 'ops_exam_duty', 'ops_payroll', 'ops_copilot'],
    1650,
    50000000,
    536870912000, -- 500 GB
    false
  ),
  (
    'enterprise',
    'Enterprise',
    'University/group: multi-campus rollup, custom domain, SSO, 99.9% SLA.',
    array['lms', 'prep', 'ops_events', 'ops_exam_duty', 'ops_payroll', 'ops_copilot'],
    null,
    null,
    null,
    true
  )
on conflict (code) do nothing;

commit;
