# PRD

## Product Positioning

`一体化日程自律管理` helps one user manage a complete self-discipline loop:
annual direction, monthly habits, weekly execution, pomodoro focus, and review
analytics.

## Target Users

- Exam-prep and self-study users.
- Individuals who need long-cycle planning and daily execution tracking.
- Users who want weekly schedules and focus records in one workspace.

## Goals

1. Keep annual, monthly, and weekly planning connected.
2. Make habit tracking and task execution easy to record.
3. Let pomodoro sessions connect to real scheduled work.
4. Preserve data through cloud sync and local backup.
5. Show trustworthy analytics based on real saved data.

## Core Scope

### Annual Plan

Users can edit goals for each month and view milestone progress.

Constraint: milestone layout currently lives outside `AppPlannerData`; syncing it
requires a future data-contract change.

### Monthly Plan

Users can manage monthly habits, check daily progress, mark habit progress, clear
monthly checks, and write summaries.

Key rules:

- Month key: `month-${year}-${month}`.
- Check key: `${habitId}-day-${dayNumber}`.
- Empty habit names cannot be checked.
- Deleting a habit should remove stale checks for that habit.

### Weekly Plan

Users can select a week, edit time blocks, set task status, manage weekly goals,
clear a day column, and sync monthly habit checks for that week.

Key rules:

- Week key: `week-${mondayDate}`.
- Slot key: `day-${dayIdx}-slot-${slotId}`.
- `dayIdx` is `0-6`, Monday to Sunday.
- `slotId` should remain the source string id.

### Pomodoro

Users can select a task from today's weekly plan, start/pause/resume/reset a
timer, and record completed sessions.

Rules:

- Only today's weekly plan events should be selectable.
- Completed sessions append to `pomodoros`.
- Finished sessions must be available to analytics.
- Debug-only acceleration controls must not ship as public product behavior.

### Data Analysis

Users can review habit completion, weekly execution, event categories, pomodoro
counts, and weekly summaries.

Rules:

- No-data states should be explicit.
- Do not show fallback demo numbers as if they are real.
- Weekly statistics must use the same `dayIdx` and `slotId` rules as weekly plan.

### Account And Sync

Users can register, log in, log out, change password, and sync planner data.

Storage:

- Supabase first.
- Local JSON fallback on the backend.
- Browser localStorage backup on the frontend.

## Non-Goals For Current Stage

- Multi-user collaboration.
- Enterprise permissions.
- Native mobile app.
- Calendar provider sync.
- AI-generated planning.
- Payment or subscription flow.

## Acceptance Criteria

- A logged-in user can load and save planner data.
- The app remains usable with local fallback when cloud storage is unavailable.
- Annual, monthly, weekly, and pomodoro data survive refresh.
- Pomodoro only offers today's weekly tasks.
- Analytics are derived from real data and do not fake empty states.
- Password changes invalidate existing sessions.
- Docs match the actual data keys, API routes, and known risks.
