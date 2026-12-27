# Project Context

This is the compact technical map for future Codex sessions. Keep it factual,
short, and current. Prefer updating this file over adding scattered notes.

## Product

`一体化日程自律管理` is a personal planning workspace for long-cycle self
discipline: annual goals, monthly habits, weekly schedules, pomodoro focus, and
review analytics.

Primary user: an individual preparing for exams or managing long-term study and
execution routines.

Main tabs:

- Annual plan: 12-month goals and milestone timeline.
- Monthly plan: habits, daily check grid, progress marks, monthly summary.
- Weekly plan: weekly time blocks, weekly goals, monthly habit sync, day-column clearing, and focus entry points.
- Pomodoro: focus timer linked to today's weekly plan events.
- Data analysis: derived review charts and reports from saved planner data.

## Stack And Commands

- Frontend: React 19, TypeScript, Vite, Tailwind CSS v4.
- Backend: Express + Node in `server.ts`.
- Charts/icons/motion: Recharts, lucide-react, motion.
- Storage: Supabase first, local JSON fallback under `data_db/`.

```bash
npm install
npm run dev
npm run lint
npm run build
npm run start
```

`npm run dev` starts `server.ts` through `tsx`. Default port is `3000`; use
`PORT=3001 npm run dev` when needed. `npm run lint` is TypeScript checking.

## Read Map

- `AGENTS.md`: first context file and collaboration rules.
- `README.md`: human quickstart and doc index.
- `src/App.tsx`: app shell, auth state, planner state, save/load, tabs, import/export, reset, cross-module links.
- `src/types.ts`: persisted data contracts.
- `src/utils.ts`: date helpers, default habits/time slots, weekday labels, static holiday lookup.
- `src/components/AnnualPlan.tsx`: annual goals and local milestone layout.
- `src/components/MonthlyPlan.tsx`: month plan, habit CRUD, check grid, summary.
- `src/components/WeeklyPlan.tsx`: week grid, time slot CRUD/reorder, goals, habit sync, floating focus UI.
- `src/components/PomodoroTimer.tsx`: standalone pomodoro UI, today's event selection, completion callback.
- `src/components/DataAnalysis.tsx`: derived charts/stat cards from planner data.
- `server.ts`: auth, API routes, Supabase/local file storage.
- `supabase/migrations/0001_initial_schema.sql`: `users` and `planners` schema with RLS enabled.

## Persisted Data Contract

Top-level saved object: `AppPlannerData`.

```ts
{
  annualGoals: Record<number, string>;
  annualGoalsByYear?: Record<number, Record<number, string>>;
  monthlyPlans: Record<string, MonthPlan>;
  weeklyPlans: Record<string, WeeklySchedule>;
  currentYear: number;
  currentMonth: number;
  selectedWeekStartDate: string;
  pomodoros?: PomodoroSession[];
}
```

Important keys:

- Month plan: `month-${year}-${month}`, e.g. `month-2026-3`.
- Week plan: `week-${mondayDate}`, e.g. `week-2026-03-02`.
- Month check: `${habitId}-day-${dayNumber}`.
- Weekly slot: `day-${dayIdx}-slot-${slotId}`.
- Weekly day indexes are `0-6`, Monday through Sunday.
- `slotId` should be treated as the original string id, not guessed as a number.

Any persisted shape change must preserve old localStorage/server JSON where
possible. Change `src/types.ts` first when the data shape changes.

## API Contract

- `GET /api/db-status`
- `POST /api/auth/register`: `{ username, password }`, returns `{ token, user }` for automatic sign-in
- `POST /api/auth/login`: `{ username, password }`
- `POST /api/auth/change-password`: `{ username, oldPassword, newPassword }`
- `GET /api/auth/me`: bearer token required
- `POST /api/auth/logout`: optional bearer token
- `GET /api/planner`: authenticated planner data
- `POST /api/planner`: authenticated full `AppPlannerData` replacement

Auth facts:

- Username is trimmed and lowercased.
- Password hashing uses PBKDF2/SHA512 with salt and 1000 iterations.
- Sessions are signed and self-contained, default 7 days, so they work across Vercel Serverless Function instances.
- A session includes a password-derived version; changing password invalidates existing sessions for that user.

## Storage Flow

- Auth token key: `integration_planner_auth_token_v1`.
- Browser backup key: `integration_planner_app_data_v1`.
- On boot, `App.tsx` validates token with `/api/auth/me`, then loads `/api/planner`.
- A successful registration stores the returned token immediately, signs the user in, and opens the annual-goal view; accounts without planner data also default to the annual-goal view.
- `triggerSave(updatedData)` updates React state and saves the full planner object.
- With token, the app posts to `/api/planner` and writes localStorage backup.
- Without token or on network error, the app writes localStorage fallback.
- Backend uses Supabase when env and tables are valid; otherwise it falls back to `data_db/`.

Supabase backend access should use `SUPABASE_SERVICE_ROLE_KEY`; the migration
enables RLS and does not create public anon policies.

## Current Behavior Notes

- 年目标按年和月读取。旧版月序号目标默认归 2026 年，保留旧字段以兼容已有备份。
- 近期时间轴按设备本地时间查看上个月到未来第五个月，去掉两端无内容的月份。所选年份不在此窗口内时，查看该年及上一年 12 月的已填计划。
- 年目标与月打卡的浏览年月独立。月打卡每次登录或刷新会话按设备本地日期初始化。

- Annual milestone layout uses a separate localStorage key and is not currently
  part of `AppPlannerData`; it does not sync through Supabase or JSON backup.
- Monthly habits start as empty rows. Empty habit names cannot be checked.
- Weekly plan aligns selected dates to Monday and uses `dayIdx: 0-6`.
- Weekly daily focus totals sum completed Pomodoro sessions by the device's local completion date, using the same date and duration rules as Data Analysis. Legacy date-only records keep the stored calendar date.
- Weekly weekday headers include a delete action that clears that day column.
- Pomodoro uses today's local week and column independently of the weekly page.
  Countdown records use the planned deadline (ISO); manual records add
  `source: 'manual'` and a user-selected local completion time converted to ISO.
  PATCH /api/planner accepts a manual session and IANA timeZone, returns today's
  manual records and caps them at three per account/local day. Normal POST edits
  preserve missing sessions by ID with X-Preserve-Pomodoros: 1; reset/import do not.
  App serializes writes. Supabase updates check updated_at before writing.
  FocusAlarm schedules a Web Audio bell independently of ambient audio. Screen
  wake lock requires browser support and visibility. Sleep may delay reminders.
  Manual sessions must fit within today and avoid all completed intervals
  [completedAt - durationMinutes, completedAt); date-only legacy rows lack time
  precision and are not considered occupied intervals.
- Weekly plan and pomodoro views may stay mounted while hidden so timers do not
  reset during tab switches.
- On authenticated load, the weekly view aligns to the computer's current week;
  the saved week selection is not reused as the initial view.
- The weekly floating timer is a live controller for the Pomodoro page timer;
  it must not maintain an independent countdown or duration setting.
- Timer logic should use end timestamps rather than interval counts so tab
  switches, throttling, or screen sleep can be corrected on resume.
- Changing a running or paused Pomodoro preset preserves elapsed focus time and
  the running/paused state. Presets at or below elapsed time are unavailable.
  Completion records the final preset once.
- Data analysis must derive from real saved data; fallback demo-like values can
  mislead users and should be avoided in production behavior.

## Known Risks

- `DataAnalysis.tsx` may mismatch weekly keys if it uses `dayIdx + 1` or numeric
  slot assumptions. Weekly source keys are `day-0..day-6` and string slot ids.
- Delete-habit behavior should clear related `checks`; verify before relying on
  analytics after habit deletion.
- Pomodoro debug acceleration is available only in Vite dev and the explicit `planner-test` build mode (`npm run build:test`). The production build excludes it.
- `package.json` still uses the default package name/version.
- Git is initialized on `main`; do not reintroduce docs saying there is no repo.
- Sessions are memory-only, so server restarts log users out.
- `data_db/`, `.env*`, `dist/`, `node_modules/`, and generated backups must not
  be committed.

## Verification Baseline

After user-facing or data changes, run:

```bash
npm run lint
npm run build
```

For timer, weekly plan, analytics, auth, import/export, or persistence changes,
also follow `docs/TEST_CHECKLIST.md`.
