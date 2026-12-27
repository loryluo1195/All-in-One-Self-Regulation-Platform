# Codex Project Notes

This file is the first context file for future Codex sessions. Keep it short and update it whenever architecture, scripts, data contracts, or deployment flow changes.

## Project

- Name: 一体化日程自律管理
- Purpose: personal self-discipline planner for yearly goals, monthly habits, weekly schedules, pomodoro focus, and review analytics.
- Stack: React 19 + TypeScript + Vite + Tailwind CSS v4 on the frontend; Express + Node on the backend.
- Main entry points:
  - Frontend shell and app state: `src/App.tsx`
  - Shared data contracts: `src/types.ts`
  - Date/default data helpers: `src/utils.ts`
  - Backend/API/storage: `server.ts`

## Read Order For Future Work

1. `AGENTS.md`
2. `README.md`
3. `docs/PROJECT_CONTEXT.md`
4. Only then read the specific component or server file needed for the task.

This order is meant to reduce token use. Do not reread every component unless the requested change touches that area.

## Commands

```bash
npm install
npm run dev
npm run lint
npm run build
npm run build:test
npm run start
npm run admin:reset-password -- <用户名> <新密码>
```

`npm run dev` starts `server.ts` through `tsx`. The default port is `3000`; use `PORT=3001 npm run dev` when `3000` is occupied. The Express server mounts Vite middleware in development and serves `dist/` in production.
`npm run build:test` builds a test-only frontend into `dist-test/`. Pomodoro acceleration is available in dev and test builds; production uses `npm run build`.
`npm run admin:reset-password -- <用户名> <新密码>` runs a local CLI admin tool that resets a user's password with the same PBKDF2/SHA512 hashing as the app login flow. It updates Supabase when configured and the local JSON backup when the user exists there.

## Data And Storage Rules

- `AppPlannerData` in `src/types.ts` is the top-level saved object.
- Annual goals use `annualGoalsByYear`; month-only `annualGoals` is the 2026 compatibility field.
- `src/App.tsx` owns top-level planner state and passes update callbacks to components.
- Local browser backup key: `integration_planner_app_data_v1`.
- Auth token key: `integration_planner_auth_token_v1`.
- Backend stores users and planner data in Supabase when configured and usable.
- If Supabase is missing or unavailable, backend falls back to local JSON files in `data_db/`.
- Supabase schema lives in `supabase/migrations/0001_initial_schema.sql`; backend access should use `SUPABASE_SERVICE_ROLE_KEY`.
- Auth uses signed 7-day sessions that work across serverless instances; password changes invalidate existing sessions.
- Do not commit `.env*`, `data_db/`, `dist/`, `dist-test/`, `node_modules/`, or generated backups.

## API Contract

- `GET /api/db-status`: returns storage mode and Supabase setup SQL.
- `POST /api/auth/register`: `{ username, password }`, returns `{ token, user }` and starts an authenticated session.
- `POST /api/auth/login`: `{ username, password }`, returns `{ token, user }`.
- `GET /api/auth/me`: requires `Authorization: Bearer <token>`.
- `POST /api/auth/logout`: optional bearer token.
- `GET /api/planner`: authenticated planner data.
- `POST /api/planner`: authenticated full `AppPlannerData` replacement.
- Normal edits send `X-Preserve-Pomodoros: 1` to merge missing focus records. `PATCH /api/planner` appends one manual session with device timeZone and a daily limit of three. Import/reset remain replacements.

## Change Discipline

- Change `src/types.ts` first when persisted data shape changes.
- Preserve compatibility with old localStorage/server JSON where possible.
- Keep feature state centralized in `src/App.tsx` unless a component state is purely transient UI state.
- Pomodoro duration and running state are shared through `App.tsx`; the weekly floating timer is only a controller/view of the main Pomodoro timer.
- After user-facing or data changes, run `npm run lint` and `npm run build`.
- Update `CHANGELOG.md` for completed product changes. Documentation-only updates can be logged briefly.

## Known Current Facts

- Git is initialized on `main`; baseline commit exists.
- `.env.example` documents the two production backend variables: `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- `package.json` still uses the default package name `react-example`.
