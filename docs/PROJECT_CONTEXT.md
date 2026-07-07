# Project Context

This is the compact technical map for future development. Prefer updating this file over adding long scattered notes.

## Product Shape

The app is a single personal productivity workspace with five tabs:

- Annual plan: 12-month goals and milestone timeline.
- Monthly plan: habit list, daily check grid, progress labels, monthly summary.
- Weekly plan: editable weekly time blocks, weekly goals, monthly habit sync, floating focus timer.
- Pomodoro: standalone focus timer with event selection, synthesized ambient sounds, session history.
- Data analysis: recent activity, event breakdown, pomodoro stats, weekly report.

## Architecture

- `server.ts` is both API server and app server.
- In development, Express creates a Vite middleware server.
- In production, `npm run build` emits frontend assets and bundles `server.ts` to `dist/server.cjs`.
- `src/App.tsx` contains authentication state, planner state, save/load orchestration, tab routing, import/export, and reset logic.
- Components under `src/components/` are mostly controlled by props and callbacks from `App.tsx`.

## Source Map

- `src/App.tsx`: app shell, seed data, auth screen, navigation, planner mutations, sync status.
- `src/types.ts`: persisted data interfaces and annual goal text parser.
- `src/utils.ts`: date helpers, default habits/time slots, weekday labels, holiday lookup.
- `src/components/AnnualPlan.tsx`: yearly goal cards and local milestone layout.
- `src/components/MonthlyPlan.tsx`: month switcher, habit CRUD, check grid, summary.
- `src/components/WeeklyPlan.tsx`: weekly schedule grid, time slot CRUD/reorder, goals, habit sync, floating timer.
- `src/components/PomodoroTimer.tsx`: full pomodoro timer and session completion callback.
- `src/components/DataAnalysis.tsx`: derived charts/stat cards from saved planner data.
- `src/components/ConfirmModal.tsx`: reusable confirmation modal.
- `src/index.css`: Tailwind v4 import and font theme.

## Persisted Data Model

Top-level object: `AppPlannerData`.

```ts
{
  annualGoals: Record<number, string>;
  monthlyPlans: Record<`month-${year}-${month}`, MonthPlan>;
  weeklyPlans: Record<`week-${mondayDate}`, WeeklySchedule>;
  currentYear: number;
  currentMonth: number;
  selectedWeekStartDate: string;
  pomodoros?: PomodoroSession[];
}
```

Important keys:

- Month plan key: `month-2026-3`
- Week plan key: `week-2026-03-02`
- Month check key: `${habitId}-day-${dayNumber}`
- Weekly slot key: `day-${dayIndex}-slot-${slotId}`

Watch-out: some weekly code treats day indexes as 1-7 in rendered slot keys. Before changing analytics or weekly schedule behavior, verify exact key usage in `WeeklyPlan.tsx` and `DataAnalysis.tsx`.

## Storage Flow

- On boot, `App.tsx` reads auth token from localStorage.
- If token exists, `/api/auth/me` validates the in-memory backend session, then `/api/planner` loads server data.
- `triggerSave(updatedData)` updates React state and saves:
  - With token: `POST /api/planner`, then browser localStorage backup.
  - Without token or on network error: browser localStorage fallback.
- Backend storage:
  - Supabase tables `users` and `planners` when env vars and tables are valid.
  - Local JSON files under `data_db/` otherwise.

## Environment

`.env.example` documents:

- `GEMINI_API_KEY`: reserved for AI/Gemini features.
- `APP_URL`: hosted app URL.
- `SUPABASE_URL`: Supabase project URL.
- `SUPABASE_ANON_KEY`: Supabase anon key.
- `SUPABASE_SERVICE_ROLE_KEY`: backend-only database key. Required for the RLS-enabled Supabase schema.

Local file fallback works without Supabase, but production persistence should use Supabase or another durable database.

## Development Defaults

- Node.js 18+.
- Dev server default port is `3000`, but `server.ts` supports `PORT`, e.g. `PORT=3001 npm run dev`.
- Type check command is named `lint` and runs `tsc --noEmit`.
- Build command runs Vite, then bundles server with esbuild.

## Current Technical Debt

- No initialized Git repository in this folder.
- `package.json` package name is still `react-example`.
- Password hashing uses PBKDF2 with 1000 iterations; acceptable for MVP but should be strengthened before serious multi-user deployment.
- Sessions are in-memory, so login sessions are lost on server restart and do not work across multiple server instances.
- `data_db/` is runtime data and should be ignored by version control.
- Supabase schema is versioned at `supabase/migrations/0001_initial_schema.sql`.
- Several UI modules are large. If a feature grows further, extract logic after tests or after a concrete change creates duplication.
