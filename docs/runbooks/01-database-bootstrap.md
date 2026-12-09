# Runbook 01 — Selaura Target Database Bootstrap

> Applies **only** to the new Selaura Supabase project. Source databases (Edumind, SMCE)
> are read-only and were not modified.

## Target

| Item | Value |
|---|---|
| Supabase project ref | `rjweaipxpcobtvrecrqj` |
| URL | `https://rjweaipxpcobtvrecrqj.supabase.co` |
| Postgres | 17.12 |
| Schemas created | `core`, `lms`, `prep`, `ops`, `migration_tmp` |

Credentials live in `selaura/.env` (gitignored). Template: `selaura/.env.example`.

## What was created

| Schema | Tables | Purpose |
|---|---|---|
| `core` | 23 | Institutions, SaaS plans/subscriptions/entitlements/usage, accounts (`id = auth.users.id`), memberships, departments, cohorts, designations, committees, grants, HR profiles, auth sessions, notifications, push tokens, audit logs |
| `lms` | 56 | Academic workspace: subjects/enrollments/teachers + 53 ported Edumind tables (assignments, assessments, exams, quizzes, syllabus, chat/stream, feedback, progress) |
| `prep` | 46 | 22 aptitude + 14 DSA + 4 coding-contest + 6 progression/achievement tables |
| `ops` | 12 | Agendas/targets/documents/reads/scanner grants, attendance sessions/records (EVENT + CLASS_SESSION), exam halls/schedules/duty allotments, salary cycles/entries |
| `migration_tmp` | 7 | `user_id_map`, `institution_id_map`, `department_id_map`, `designation_id_map`, `committee_id_map`, `agenda_id_map`, `runs` |

**Total: 144 tables** across the five schemas.

Key invariants enforced:

- `core.accounts.id` is a `uuid` **FK to `auth.users(id)`** (`ON DELETE CASCADE`).
- Every tenant-owned table carries `institution_id NOT NULL` (except global catalog tables).
- SMCE permission names are accepted as free-form `permission_name` during transition (no enum lock-in).
- `ops.attendance_sessions` supports both `EVENT` (linked 1:1 to `ops.agendas`) and `CLASS_SESSION` (linked to `lms.subjects`).
- RLS is enabled on all `core`, `lms`, `prep`, `ops` tables (policies land with the API layer).
- 4 SaaS plans seeded in `core.saas_plans` (`campus_ops`, `selaura_core`, `campus_os`, `enterprise`).

## Migrations

```
supabase/migrations/
  0001_init_schemas.sql
  0002_core_tenancy.sql
  0003_core_identity_rbac.sql
  0004_core_platform.sql
  0005_lms_base.sql
  0006_ops_events_attendance.sql
  0007_ops_exam_duty.sql
  0008_ops_payroll.sql
  0009_prep_base.sql
  0010_grants_and_rls.sql
  0011_migration_maps.sql
  0012_seed_reference.sql
  0013_lms_prep_tables.sql              # generated: 99 tables
  0014_lms_prep_constraints_indexes.sql # generated: 348 constraints, 138 indexes, 34 triggers
  0015_grants_rls_lms_prep.sql
```

Generation (only needed if the schema dump changes):

```bash
python3 scripts/migration/generate_lms_prep_migrations.py
```

Apply pending migrations (idempotent, tracked in `public._selaura_migrations`):

```bash
cd selaura
./scripts/db_apply_migrations.sh
```

Verify:

```bash
cd selaura
source .env
psql "$SELAURA_TARGET_DATABASE_URL" -f scripts/verify/verify_target.sql
```

## Verified

- 5 schemas present; **144 tables** total (23 core + 56 lms + 46 prep + 12 ops + 7 migration_tmp).
- **99/99** ported Edumind tables exist in `lms`/`prep`; **896/896 column signatures** match the source exactly.
- RLS enabled on every table in `core`, `lms`, `prep`, `ops`.
- `core.accounts.id -> auth.users.id` FK present.
- `lms`/`prep`: 212 FKs, 102 PKs, 294 indexes, 35 triggers (34 generated `updated_at` + `lms.subjects`).
- 4 SaaS plans seeded.

### Intentionally not ported (mapped at ETL time)

- `activity_logs` -> `core.audit_logs`
- `staff_invite_codes`, `staff_invite_code_redemptions`, `staff_invite_code_refunds` -> `core.invitations`
- `pending_storage_deletes` -> BullMQ storage queue
- `cron_heartbeat` -> scheduler

### Intentionally regenerated in the app layer

- **26 legacy PL/pgSQL business triggers** (assignment status transitions, score checks, chat touch,
  storage-delete enqueue) -> NestJS services.
- **~54 stored functions/RPCs** -> NestJS modules where still needed.
- **117 Edumind RLS policies** (referencing `public.users.role` / `auth.uid()`) -> new
  `core.institution_memberships` + capabilities model with tenant-isolation policies.

## Source inventory (read-only)

Generated under `selaura/runtime/` (gitignored):

- `edumind_schema.sql` — full Edumind `public` schema dump.
- `smce_schema.sql` — full SMCE `public` schema dump.
- `source_inventory_EDUMIND.txt` — per-table row counts.
- `source_inventory_SMCE.txt` — per-table row counts.

## Next steps

1. **Write the SMCE ETL** using `migration_tmp.*_id_map` (read-only source -> target):
   auth/users -> accounts/memberships -> org/RBAC -> agendas/attendance -> payroll -> audit.
2. **Write the Edumind ETL** for LMS/prep data (users -> `core.accounts`, institutions ->
   `core.institutions`, departments -> `core.departments`, subjects -> `lms.subjects`).
3. **Staging dry run** + verification gate (row parity, salary checksums, orphan-FK checks,
   auth/PDF smoke tests) before any production cutover.
4. **Rotate the secrets** shared during setup (DB passwords + service-role keys) once the
   migration is complete.
