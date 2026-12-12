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

## Run Student and Staff on web

From `selaura`, run `npm install` once. Start each app in its own terminal.

- `npm run expo:student` serves Student at `http://localhost:8081`.
- `npm run expo:staff` serves Staff at `http://localhost:8082` for teacher, admin, and institution accounts.

Student runs from the Selaura checkout. Copy `apps/mobile-student/.env.example` to `apps/mobile-student/.env` and set `EXPO_PUBLIC_API_URL` to a backend that serves the Edumind student API. The unified API needs its LMS and prep routes before it can serve this app. Optional Google Sign-In and push settings are in the same template.

Run `npm run typecheck --workspace=selaura-mobile-student` to check Student, or `npm run build:web --workspace=selaura-mobile-student` to export its PWA to `apps/mobile-student/dist`.

Staff currently reuses screens, services, and public API configuration from the sibling `edumind-apk` checkout. Set its own `EXPO_PUBLIC_API_URL` to override that endpoint.

## Run Web Console on web

The web console (institution, HOD/admin and super-admin accounts) lives in `apps/web-console`, copied from the sibling `edumind-pro` frontend and wired to the unified API (`apps/api`, routes under `/api/v1`). Start the API first, then:

```bash
npm install --prefix apps/web-console   # once
npm run web:console                     # http://localhost:5173
```

Copy `apps/web-console/.env.example` to `apps/web-console/.env` and set `VITE_API_URL` (must include `/api/v1`, e.g. `http://localhost:3000/api/v1`). See `apps/web-console/README.md` for the API-contract adapter notes. Teacher/student accounts remain mobile-only by design.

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
