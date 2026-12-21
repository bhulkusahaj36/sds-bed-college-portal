# CI cycle 04 (2026-12-21)

Skipped by decision: photo upload (backlog), lazy-loading staff code (#13).

| # | Item | Change |
|---|------|--------|
| 24 | Attendance copy | "Same as last" button copies the latest earlier recorded day into names not yet marked (batch/sem filter respected). Undo toast. |
| 25 | Attendance date | "Today" button appears when another date is open and jumps back (unsaved-changes prompt still applies). |
| 26 | Marks empty only | "Show empty only" toggle lists only trainees without a mark; "Show all" returns. |
| 27 | Trainees filter | "Below 80% only" toggle on the Trainees list, using recorded attendance. |
| 28 | Today absentees | Today's attendance card lists the roll numbers marked absent (first 12, then "+n"). |

Tests: new `qa/qa-ci04.js`; qa-ci01, qa-ci03, qa-prof, qa-lang pass.
Still open: #13 lazy staff.js.
