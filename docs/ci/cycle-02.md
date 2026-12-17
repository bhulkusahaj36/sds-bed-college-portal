# CI cycle 02: leftovers from cycle 01 (2026-12-17)

Skipped by decision: photo upload (backlog), lazy-loading staff code (#13, owner decides).

| # | Item | Change |
|---|------|--------|
| 14 | Save bar | State and last-saved on one status line (was 3 lines). |
| 15 | Today cards | Shorter single-language copy ("Below 80%", "All at 80%+", "2/4 present", "Edit", "3 to enter"). |
| 16 | Desktop attendance | Two columns from 900 px wide; editor widens to 1100 px on that tab only. |
| 17 | Marks entry | Whole number that cannot grow within max (3 when max 20) moves to the next row after 450 ms; typing "." cancels it, so 12.5 still works. A habit Enter right after the jump is ignored, so no row is skipped. |
| 18 | Eligibility | Result scrolls into view after Check. |

Tests: `qa/qa-ci01.js` (two columns, one-line bar, auto-advance), `qa/qa-prof.js` copy updates. qa-ci01, qa-prof, qa-lang, qa-mobile all pass.
Still open: #13 lazy staff.js, #19 date text under date inputs.
