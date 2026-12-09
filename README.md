# Selaura Unified Platform

Greenfield workspace for the unified Selaura platform described in `../docs/`.

> **Rule:** all changes happen **inside this folder**.  
> The legacy codebases (`../edumind-pro`, `../edumind-apk`, `../att-app-smce`) and their
> live databases are **read-only sources** and are never modified.

## Layout

```text
selaura/
  apps/                  # api, web-console, mobile-student, mobile-staff
  packages/              # contracts, api-client, ui-tokens, pdf-templates
  supabase/migrations/   # new target DB schema (core, lms, prep, ops)
  scripts/               # migration ETL + verification
  docs/runbooks/         # operating runbooks
  runtime/               # dumps, inventories, scratch (gitignored)
  .env                   # real credentials (gitignored)
```

## New database

The target DB is a dedicated Supabase project (`rjweaipxpcobtvrecrqj`). It is initialized with:

- `core` — identity (`accounts.id = auth.users.id`), tenancy, RBAC, entitlements, notifications, audit. (23 tables)
- `lms` — academic workspace: subjects, enrollments, assignments, assessments, exams, quizzes, syllabus, chat/stream, feedback, progress. (56 tables)
- `prep` — DSA, Aptitude, coding contests, progression/achievements. (46 tables)
- `ops` — events, attendance, exam duty, payroll. (12 tables)
- `migration_tmp` — ID maps for the SMCE -> Selaura ETL. (7 tables)

Total: **144 tables**, generated/applied via `supabase/migrations/0001`–`0015`.

Apply migrations:

```bash
./scripts/db_apply_migrations.sh
```

Verify:

```bash
source .env
psql "$SELAURA_TARGET_DATABASE_URL" -f scripts/verify/verify_target.sql
```

See `docs/runbooks/01-database-bootstrap.md` for details and next steps.
