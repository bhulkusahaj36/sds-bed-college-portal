# CI cycle 03 (2026-12-19)

Skipped by decision: photo upload (backlog), lazy-loading staff code (#13).

| # | Item | Change |
|---|------|--------|
| 19 | Date text | Every date input (attendance, new exam, admin notices/events) shows the date in words below it, in the chosen language, and updates as it changes. |
| 20 | First steps | A new user with no trainees sees a "First steps" card on Today (Add trainee, Import) instead of empty alert cards. |
| 21 | Marks keyboard | Last mark row shows the Done key (others keep Next). |
| 22 | Trainee form | Last field (method subjects) shows Done. |
| 23 | Today clutter | "Below 80%" and "Marks pending" cards hidden until there are trainees (part of #20). |

Trainee search by name/roll already exists (Trainees tab), so it was left alone.
Tests: new `qa/qa-ci03.js`; qa-ci01, qa-prof, qa-lang pass.
Still open: #13 lazy staff.js.
