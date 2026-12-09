-- ============================================================
-- 0002_core_tenancy.sql
-- Institutions, SaaS plans, subscriptions.
-- ============================================================

begin;

create table core.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null,
  email text,
  status text not null default 'pending'
    check (status in ('verified', 'pending', 'rejected', 'suspended')),
  timezone text not null default 'Asia/Kolkata',
  -- branding, address, documentPrefix, allowedEmailDomains, etc.
  settings jsonb not null default '{}'::jsonb,
  invite_code text,
  invite_enabled boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index institutions_slug_key on core.institutions (slug);
create unique index institutions_invite_code_key on core.institutions (invite_code)
  where invite_code is not null;

create trigger trg_institutions_updated_at
  before update on core.institutions
  for each row execute function core.set_updated_at();

create table core.saas_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text not null,
  description text,
  monthly_price_inr numeric(12,2) not null default 0,
  yearly_price_inr numeric(12,2) not null default 0,
  max_students integer,
  max_staff integer,
  ai_tokens_monthly bigint,
  storage_bytes bigint,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index saas_plans_code_key on core.saas_plans (code);

create trigger trg_saas_plans_updated_at
  before update on core.saas_plans
  for each row execute function core.set_updated_at();

create table core.institution_subscriptions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references core.institutions(id) on delete cascade,
  plan_id uuid not null references core.saas_plans(id) on delete restrict,
  status text not null default 'active'
    check (status in ('trialing', 'active', 'past_due', 'cancelled', 'expired')),
  started_at timestamptz not null default now(),
  current_period_start timestamptz not null default now(),
  current_period_end timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index institution_subscriptions_institution_idx
  on core.institution_subscriptions (institution_id);
create unique index institution_subscriptions_one_active_key
  on core.institution_subscriptions (institution_id)
  where status in ('trialing', 'active', 'past_due');

create trigger trg_institution_subscriptions_updated_at
  before update on core.institution_subscriptions
  for each row execute function core.set_updated_at();

commit;
