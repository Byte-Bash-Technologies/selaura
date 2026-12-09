-- ============================================================
-- 0004_core_platform.sql
-- Notifications, push tokens, audit logs.
-- ============================================================

begin;

create table core.notifications (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid references core.institutions(id) on delete cascade,
  account_id uuid not null references core.accounts(id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  data jsonb not null default '{}'::jsonb,
  reference_type text,
  reference_id uuid,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_account_unread_idx
  on core.notifications (account_id, is_read);
create index notifications_institution_created_idx
  on core.notifications (institution_id, created_at desc);

create table core.push_tokens (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references core.accounts(id) on delete cascade,
  token text not null,
  platform text not null check (platform in ('android', 'ios', 'web')),
  device_id text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (token)
);

create index push_tokens_account_idx on core.push_tokens (account_id);

create trigger trg_push_tokens_updated_at
  before update on core.push_tokens
  for each row execute function core.set_updated_at();

create table core.audit_logs (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid references core.institutions(id) on delete cascade,
  actor_account_id uuid references core.accounts(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  ip_address inet,
  user_agent text,
  created_at timestamptz not null default now()
);

create index audit_logs_institution_created_idx
  on core.audit_logs (institution_id, created_at desc);
create index audit_logs_actor_idx on core.audit_logs (actor_account_id);

commit;
