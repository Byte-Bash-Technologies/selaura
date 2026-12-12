# Selaura Web Console

Web console for institution owners, HODs/admins and platform
(super-admin) accounts. Copied from `../edumind-pro/edumind-frontend`
(read-only source) and wired to the unified Selaura API in `apps/api`.

Teacher and student accounts are intentionally blocked on web by
`ProtectedRoute` in `src/App.tsx` ("App Access Only") — they use the
mobile apps.

## Run

The Selaura API must be running first (default `http://localhost:3000`,
routes under `/api/v1`):

```bash
# from repo root, once:
npm install --prefix apps/web-console

# start the console (http://localhost:5173):
npm run web:console

# production build + preview:
npm run web:console:build
npm run web:console:preview
```

Or directly inside this folder: `npm install && npm run dev`.

## Environment

Copy `.env.example` to `.env`:

- `VITE_API_URL` — **must include `/api/v1`**, e.g.
  `http://localhost:3000/api/v1`. The backend's CORS defaults allow
  `http://localhost:5173` (see `CORS_ORIGINS` in `apps/api/.env.example`).
- `VITE_FIREBASE_*` — optional; used only for web push (FCM). When unset
  the app loads normally and skips push registration.

## API contract notes

`src/api.ts` is the single adaptation point between this legacy UI
contract and the Selaura API:

- Responses: the backend camelizes keys; the client snake_cases them
  back (`institutionId` -> `institution_id`).
- Requests: both casings are sent (`institution_id` + `institutionId`);
  the backend whitelist strips whichever it does not declare.
- Auth: flat `accessToken`/`refreshToken` responses are given the legacy
  nested `session: { access_token, refresh_token }` shape;
  `GET /auth/me` bootstrap payloads are mapped to the legacy flat
  `user`; `user.status` mirrors the membership (approval) status.
- Registration: institution signup uses
  `POST /auth/register-organization`; HOD signup is
  `POST /auth/register` followed by
  `POST /institution/departments/hod/join` (activates immediately).

## Known gaps

- Routes with no Selaura backend equivalent yet will surface API errors
  in-page; compare `src/api.ts` call sites against `apps/api` controllers
  (`@selaura/api` Swagger UI at `http://localhost:3000/docs`).
- Firebase keys in a local `.env` (gitignored) point at the legacy
  Edumind Firebase project; web push delivery needs a Selaura-owned
  Firebase project + VAPID key before it can be relied on.
