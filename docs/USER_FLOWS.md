# User Flows

## First Use

1. User opens the app.
2. App checks `integration_planner_auth_token_v1`.
3. If no token exists, login/register is shown.
4. After login, app calls `GET /api/auth/me`.
5. If valid, app calls `GET /api/planner`.
6. If server data exists, app loads `AppPlannerData`.
7. If no server data exists, app initializes defaults.
8. App writes browser backup to `integration_planner_app_data_v1`.

Fallbacks:

- Invalid token returns to login.
- Network/server failure should preserve local backup when possible.
- Corrupt local data should fall back to defaults.

## Annual Planning

1. User enters annual plan.
2. App shows `currentYear` and monthly goal cards.
3. User edits month goals or milestone state.
4. App updates planner state and saves.

Risk: milestone layout is local-only unless moved into `AppPlannerData`.

## Monthly Habits

1. User selects a year/month.
2. App resolves `month-${year}-${month}`.
3. User creates, renames, deletes, or checks habits.
4. Checks are stored as `${habitId}-day-${dayNumber}`.
5. App saves full planner data.

Deletion rule: remove the habit and its stale check keys together.

## Weekly Planning

1. User selects any date.
2. App aligns it to Monday.
3. App resolves `week-${mondayDate}`.
4. User edits time block text and status.
5. Slot keys use `day-${dayIdx}-slot-${slotId}`.
6. User can clear a whole day column from the weekday header.
7. App saves full planner data.

Critical rule: `dayIdx` is always `0-6`.

## Weekly Habits Sync

1. Weekly sidebar reads the monthly plan for each day in the current week.
2. User toggles a habit check for a day.
3. App writes the corresponding monthly habit `checks`.
4. App saves planner data.

Cross-month weeks must resolve each day to its own month plan.

## Pomodoro

1. App computes today's week key and today's `dayIdx`.
2. Pomodoro reads only today's filled weekly slots.
3. User selects one event.
4. User starts, pauses, resumes, or resets the timer.
5. On completion, app appends a `PomodoroSession` to `pomodoros`.
6. Analytics can count the completed session.

Risks:

- Non-today events should not be offered.
- A timer should not restart or disappear during tab switches.
- Completion should be recorded once.

## Data Analysis

1. User opens analysis.
2. App derives charts from `AppPlannerData`.
3. Weekly data is read using `day-0..day-6` and source slot ids.
4. Pomodoro data is read from completed `pomodoros`.
5. Empty data shows empty states, not fake totals.

## Password Change

1. User enters username, old password, and new password.
2. Frontend calls `POST /api/auth/change-password`.
3. Backend verifies old password.
4. Backend writes new salt/hash.
5. Backend revokes existing sessions for that user.
6. User logs in again with the new password.

## Import, Export, Reset

Export:

1. User exports current `AppPlannerData` to JSON.
2. Export should not include secrets.

Import:

1. User selects JSON.
2. App should validate core schema before replacing planner data.
3. App saves imported data.

Reset:

1. User confirms destructive reset.
2. App generates fresh defaults.
3. App saves the replacement data.

All full-replacement flows should encourage backup first.
