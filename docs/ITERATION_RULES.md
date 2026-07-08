# Iteration Rules

These rules are for future Codex and agency-agent iterations. They are designed
to keep changes small, testable, and compatible with existing saved data.

## Change Boundary

- One iteration should solve one clear problem.
- Prefer local fixes over broad rewrites.
- Reuse current modules, props, helpers, styles, and data flow before adding new
  abstractions.
- Do not mix feature work, refactor, visual redesign, dependency upgrades, and
  data migration in one change.
- If a shared function or type changes, identify every caller first.

## Priority Order

1. Data loss, date/key mismatch, save/load bugs, task status errors.
2. Issues blocking annual/monthly/weekly/pomodoro/review core flows.
3. Runtime errors, build failures, page blanking, sync failures.
4. Critical UI usability: clipping, overlap, unreadable text, impossible clicks.
5. Polish: copy, visual details, minor responsiveness, cleanup.

## Data Contract Rules

- Default to preserving `AppPlannerData`.
- Add fields only with defaults and a real consumer.
- Do not delete or rename persisted fields without compatibility handling.
- Date/time fields must document format, timezone assumptions, and boundary
  behavior.
- Key rules must stay aligned across weekly plan, pomodoro, and analytics.
- Import/export, localStorage, Supabase JSON, and local file fallback must remain
  compatible with old data where practical.
- Prefer derived selectors over duplicating computed values in persistence.

## UI Rules

- UI changes must support a real user flow.
- Keep the current visual language: restrained dashboard layout, existing colors,
  spacing, typography scale, border radius, and card style.
- Avoid new top-level navigation unless the workflow truly needs it.
- Every core action needs visible states: loading, disabled, empty, success, and
  error where applicable.
- Dynamic text must not resize cards unexpectedly or break layout.
- Desktop and narrow viewport behavior must both be checked.

## Testing And Verification

- Always run `npm run lint` and `npm run build` after code changes.
- For bug fixes, add or record the smallest reproduction and verification path.
- For date, week, timer, completion, and analytics changes, test boundary cases.
- For persistence changes, test empty data, old data, and malformed data.
- For UI changes, inspect desktop and narrow widths.
- If automated tests do not exist for the area, update `docs/TEST_CHECKLIST.md`
  or record manual verification in the change summary.

## Documentation Rules

- Update docs when behavior, data shape, API contract, or workflow changes.
- Docs should describe current reality, not aspirational features.
- Keep `AGENTS.md` short and operational.
- Keep `docs/PROJECT_CONTEXT.md` as the compact technical map.
- Put product requirements in `docs/PRD.md`.
- Put user journeys in `docs/USER_FLOWS.md`.
- Put manual and future automated coverage expectations in
  `docs/TEST_CHECKLIST.md`.
- Put process constraints in this file.

## Prohibited Moves

- Do not commit `.env*`, `data_db/`, `dist/`, `node_modules/`, or generated backups.
- Do not expose Supabase service keys, auth tokens, or local user data in docs.
- Do not bypass `App.tsx` planner state for persisted planner changes.
- Do not silently change key formats.
- Do not add large dependencies for small UI or utility needs.
- Do not keep debug-only controls visible in production-facing flows.
- Do not fake analytics data as real user history.
