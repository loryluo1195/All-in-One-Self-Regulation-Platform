# Test Checklist

Use this checklist after user-facing, persistence, timer, analytics, auth, import,
or data-contract changes.

## Build Baseline

- [ ] `npm run lint`
- [ ] `npm run build`
- [ ] App starts in dev mode.
- [ ] `GET /api/db-status` returns an understandable mode/status.

## Auth

- [ ] Register succeeds.
- [ ] Duplicate username fails.
- [ ] Username is trimmed and lowercased.
- [ ] Login succeeds with correct password.
- [ ] Login fails with wrong password.
- [ ] Auth token is stored as `integration_planner_auth_token_v1`.
- [ ] `GET /api/auth/me` returns current user with bearer token.
- [ ] Logout clears current session/token.
- [ ] Password change succeeds with old password.
- [ ] Old password no longer works after password change.
- [ ] Existing sessions are revoked after password change.

## Persistence

- [ ] `GET /api/planner` loads the user's planner data.
- [ ] `POST /api/planner` saves the full `AppPlannerData`.
- [ ] Refresh after save preserves data.
- [ ] Local backup key `integration_planner_app_data_v1` is updated.
- [ ] Supabase mode saves to Supabase when configured.
- [ ] Local JSON fallback works when Supabase is unavailable.
- [ ] Different users do not see each other's data.
- [ ] Browser backup contains no secrets.

## Annual Plan

- [ ] Month goal can be edited.
- [ ] Month goal persists after refresh.
- [ ] Month goal can be used by monthly plan display.
- [ ] Switching years isolates same-month goals, including when opening a month from an annual card.
- [ ] Old month-only goals appear in 2026; exporting and importing keeps goals for all years.
- [ ] The recent timeline shows December through March across years when those months have content, and remains readable on a narrow screen.
- [ ] Milestone layout behavior is understood and not mistaken for synced data.

## Monthly Plan

- [ ] Month key is `month-${year}-${month}`.
- [ ] Switching months loads the correct month.
- [ ] Login and refresh default to the device's current month, including on January 1. Manual selection stays active within the session.
- [ ] Habit can be created, renamed, and deleted.
- [ ] Empty habit cannot be checked.
- [ ] Check key is `${habitId}-day-${dayNumber}`.
- [ ] Check/uncheck persists after refresh.
- [ ] Clearing monthly checks clears all visible checks for that month.
- [ ] Deleting a habit also clears stale checks for that habit.

## Weekly Plan

- [ ] Selected date aligns to Monday.
- [ ] Week key is `week-${mondayDate}`.
- [ ] `dayIdx` is `0-6`.
- [ ] Slot key is `day-${dayIdx}-slot-${slotId}`.
- [ ] Slot text can be added, edited, and cleared.
- [ ] Slot status cycles correctly.
- [ ] Time slot add/delete/reorder does not corrupt saved slots.
- [ ] Day-column delete clears only that day.
- [ ] Right-side weekly goals add/delete/toggle correctly.
- [ ] Monthly habit sync handles cross-month weeks.
- [ ] Layout remains usable on desktop and narrower widths.
- [ ] Daily focus totals sum completed Pomodoros for the displayed week, including multiple sessions per day and local midnight boundaries. A day without sessions shows zero even when tasks are checked.

## Pomodoro

- [ ] Given a completed 10:00–10:25 session, reject partially overlapping, contained, containing and identical manual intervals across events. Allow 09:35–10:00 and 10:25–10:50. Check both UI and API, unchanged quota on refusal and midnight boundaries.

- [ ] Supplement today's plan while a different event runs. Check all four durations, completion hour, weekly minutes, analytics, legacy records and reload.
- [ ] Reject yesterday/future, repeated submissions and fourth entry. Try two tabs, a failed save and midnight rollover. Check empty plan and mobile layout.
- [ ] On Mac test foreground, background, display off and actual sleep/wake separately. Verify scheduled bell with no noise, optional notifications and wake lock release/reacquisition. Pause/reset/change preset must cancel the old alarm.
- [ ] Wake across midnight: count the original deadline once even if focus, visibility and pageshow fire together. Confirm manual quota is unchanged.

- [ ] Only today's weekly plan events appear.
- [ ] Yesterday, tomorrow, and other-week events do not appear.
- [ ] Timer starts, pauses, resumes, and resets.
- [ ] Changing presets while running or paused keeps elapsed time and updates the weekly widget. A preset at or below elapsed time cannot be selected, and completion saves only the final duration once.
- [ ] Timer keeps correct remaining time after tab switch.
- [ ] Timer completion writes exactly one `PomodoroSession`.
- [ ] Completed session persists after refresh.
- [ ] Weekly plan tomato entry and pomodoro page stay consistent.
- [ ] Public build does not expose debug acceleration behavior.
- [ ] Development and `npm run build:test` retain the three-second acceleration, and completing a test timer adds exactly one record to the weekly daily total.

## Data Analysis

- [ ] Empty data shows empty state instead of fake totals.
- [ ] Weekly stats use `day-0..day-6`.
- [ ] Weekly stats use source string `slotId`.
- [ ] Habit completion ignores deleted habit checks.
- [ ] Pomodoro totals count completed `pomodoros`.
- [ ] Event category chart comes from real completed weekly events.
- [ ] Date-based stats are correct around local day boundaries.

## Import, Export, Reset

- [ ] Export downloads valid JSON.
- [ ] Export contains no secrets.
- [ ] Import validates the basic planner schema.
- [ ] Import warns before full replacement.
- [ ] Imported old data still loads.
- [ ] Reset requires confirmation.
- [ ] Reset creates fresh default planner data for current user only.
