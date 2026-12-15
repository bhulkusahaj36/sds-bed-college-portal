# CI cycle 01: make existing flows quicker (2026-12-15)

Audit method: Playwright, Pixel 7 (412x915, DPR 2.6) and 1440x900. Seeded data: 50 Gujarati trainees, 30 attendance days, 3 exams, 12 notices, a contact phone. Personas: (a) professor's daily routine, (b) admin, (c) public visitor on a phone. Slow 3G = 400 ms RTT, 50 KB/s, 4x CPU throttle. Screenshots: `qa/shots/ci01-*.png` (before on the left, after on the right).

Findings are ranked by impact per effort. "Done" = implemented this cycle and covered by `qa/qa-ci01.js`.

| # | Area | Problem | User impact | Fix | Effort | Status |
|---|------|---------|-------------|-----|--------|--------|
| 1 | Prof / Attendance | The first trainee row started 887 px down (screen is 839 px): heading, long staff-only note, help, date, month strip, filters, counts, button and legend came first. 50 rows = 5,174 px = 6 screens. | Every roll call starts with a scroll; first thing seen is not the names. | Visually hide the duplicate headings, move the staff-only note below the list, label-inside selects, tighter date block. First row now at 633 px (rows visible on screen 1). | S | Done |
| 2 | Prof / Attendance | Marking 5 absentees among 50 means scrolling and hunting for names (about 6 screens). | About 8 taps + 6 scrolls per day. | "# Roll no." box: type `7, 23 41` (Gujarati digits ok), Apply, and absentees are marked; if the day is empty everyone else becomes Present. Undo toast. | M | Done (new feature 1) |
| 3 | Prof / Attendance | No way to find what is still unmarked on a long list. | Hunting by eye, missed rows, wrong totals. | The "Not marked" tile is now a button that jumps to the next unmarked name and highlights it. | S | Done |
| 4 | Prof / Marks | First marks row at 938 px; stats took 2 screens-worth of tiles (4 tiles, 2x2); exam select, New exam button, details, filters and sort each on own row. | Nothing to type into on the first screen. | Exam select + New on one row, 3 selects on one row with in-box labels, stats in one row. First row now at 461 px (4 rows visible). | S | Done |
| 5 | Prof / Marks | Resuming a half-entered exam: no way to find the first empty mark. | Scrolling through 50 rows. | "Entered x/y" tile is a button: focuses the first blank mark and scrolls it into view. | S | Done |
| 6 | Visitor / Contact | Phone and email were 20 px-high text links (below the 44 px target); Contact is the last nav chip (swipe needed). To call: swipe nav + tap chip + find number + tap = about 4 actions. | Hard to hit with a thumb; slow on a phone in a hurry. | Call / WhatsApp / Email buttons (52 px) at the top of the Contact card, plus a Call button on the Home hero: 1 tap. Built only from the editor's phone/email; WhatsApp only for a mobile number (10 digits starting 6-9, or 91 + that). | S | Done (new feature 2) |
| 7 | Visitor / All public pages | Testing banner 88 px (4 lines) + header 116 px + nav 61 px = 265 px (32% of the screen) before any content. | Less content above the fold. | Banner font/padding smaller on phones (51 px, full text kept, official link kept); header 108 px. Chrome now 220 px. | S | Done |
| 8 | Visitor / Loading | While `/api/content` loads (or on a slow line) Notices, Faculty, Events say "Details will be added soon" and then jump to the real list. If the load fails, nothing is said. | Visitors think there are no notices. | Skeleton cards while loading; "Could not load... Try again" with a 52 px button on failure; public content cached in localStorage so a repeat visit paints instantly and refreshes in the background. | M | Done |
| 9 | Visitor / Notices | No sign of what is new. | Prospective trainees cannot spot fresh notices. | "New" chip on notices dated in the last 14 days (home list and Notices page). Notices were already sorted pinned-first, newest-first. | S | Done |
| 10 | Admin / Lists | "Add notice" was at the bottom, after every item: with 12 notices about 860 px of scrolling. Items in entry order, not by date. | Slow to add the daily notice. | With 3+ items the Add button is above the list (one button, same selector); notices and events are listed newest first, date shown in each row. Index-based editing is unchanged. | S | Done |
| 11 | Accessibility | Editor labels were not tied to their fields (`<label>` without `for`): screen readers announced "edit text" for every field; icon-only month/day arrows already had names. | Screen-reader users cannot tell fields apart. | `for`/`id` pairs for every editor field; bilingual fields announce "Gujarati - Field name". Selects in marks/attendance keep a label. Contrast check: no real failures found (the home-hero hits are false positives on gradient backgrounds). | S | Done |
| 12 | Performance / fonts | Serif font requested at weights 600 and 700 but only 700 is used. | One extra font file on every first visit. | Request `Noto Serif Gujarati` wght 700 only. | XS | Done |
| 13 | Performance / size | index.html 182 KB (54.8 KB gz). 112 KB of it is the staff/editor code every public visitor downloads and parses. First content at slow 3G is about 4.4 s (dev server is not gzipped, fonts stubbed). | Slower first visit on 3G. | Move staff code to a lazy `staff.js` loaded on `#/editor` (changes the single-file design and `file://` behaviour: decide together). This cycle added about 3.6 KB gz. | L | Open |
| 14 | Prof / Save bar | Save bar is 3 lines (Save, state, last saved) and about 70 px tall, hiding 1 row of the list. | One row fewer on screen. | Put state and last-saved on one line. | S | Open |
| 15 | Prof / Today | Today is wordy bilingual text; the 80% card says "Everyone is at 80%" in two languages on 2 lines. | Minor. | Shorter copy, single language line per card. | S | Open |
| 16 | Desktop 1440 | Editor is a 760 px column; 50 attendance rows need 5,000 px of scrolling. | Fine on a phone, wasteful on a laptop. | Two-column rows from 900 px. | M | Open |
| 17 | Prof / Marks | Each of 50 marks is type + Enter. Auto-advance when the typed number can no longer grow (for example max 20 and "3") would save one key per row. | Small but daily. | Auto-advance on unambiguous digits. | M | Open |
| 18 | Visitor / Admission | Eligibility checker result is below the fold on a phone (form 4 fields + button, result under it). | One scroll. | Scroll result into view after Check. | XS | Open |
| 19 | Gujarati | Date inputs show the device's locale (US month/day in some phones); trainee names with long surnames wrap to two lines on 360 px screens. | Cosmetic. | Show the date as a text under the field in the college format. | S | Open |

## Measured (before -> after)

| Task | Before | After |
|------|--------|-------|
| Attendance: first trainee row, Pixel 7 | 887 px (below the fold) | 633 px (on screen 1) |
| Marks: first trainee row | 938 px | 461 px |
| Marks: stats block height | 2 x 2 tiles (about 128 px) | one row (about 64 px) |
| Attendance, 5 absentees of 50 | tab, All present, scroll x6, 5 taps, Save = 8 taps + 6 scrolls | tab, Roll no., type, Apply, Save = 4 taps + typing, 0 scrolls |
| Find the next unmarked / empty row | manual scroll | 1 tap |
| Admin: add a notice with 12 existing | about 860 px scroll then tap | 1 tap |
| Visitor: call the office from Home | swipe nav, tap Contact, tap 20 px number = 3 actions | 1 tap |
| Public chrome above content (banner + header + nav) | 265 px | 220 px |
| Testing banner height (phone) | 88 px | 51 px |
| Public notices on a slow line | "Details will be added soon", then jump | skeleton, then list; cached paint on repeat visits |
| index.html | 182,327 B (54.8 KB gz) | 195,918 B (58.5 KB gz) |

## Checked and fine
No horizontal scroll, inputs 16 px+, buttons 44 px+ on all new screens; no console errors; the empty state (no content) shows "Details will be added soon"; English mode reads correctly (admission, notices, contact); all new text goes through `esc()`; hostile phone text produces no buttons and no injected markup.
