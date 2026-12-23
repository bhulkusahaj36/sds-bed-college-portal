# CI cycle 05 (2026-12-23)

Skipped by decision: photo upload (backlog), lazy-loading staff code (#13).

| # | Item | Change |
|---|------|--------|
| 29 | Marks "empty only" quirk | With "Show empty only" on and every mark filled, the list shows "All marks entered" (not a blank or "No active trainees"). |
| 30 | Today → marks | Tapping an exam in "Marks pending" opens Marks and jumps to the first empty mark (one tap fewer). |
| 31 | Trainees below 80% | When the "Below 80% only" filter finds nobody, it says "Nobody is below 80%" instead of "No match". |
| 32 | Trainee detail → exam | Each exam row in a trainee's detail is a button that opens that exam in Marks. |
| 33 | Attendance status | When every name is marked, the "Not marked" count turns into "✓ All marked". |

Tests: new `qa/qa-ci05.js`; qa-ci01, qa-ci03, qa-ci04, qa-prof, qa-lang pass.
Still open: #13 lazy staff.js.
