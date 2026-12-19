# Continuous quality roadmap

This is a living backlog, not a claim that every improvement has been shipped.
The repository is a testing version, not the official college website.

## Priorities

| Priority | Work | Success evidence |
|---|---|---|
| P0 | Prevent accidental private-data disclosure, offline logout failure, and lost updates | Synthetic role and conflict tests; no private data in public responses |
| P0 | Prevent invalid or stale generated releases | Fail-closed build; deterministic generated artifact and automated checks |
| P1 | Accessible navigation, keyboard focus, URL recovery and responsive layouts | Keyboard/mobile browser tests on Gujarati and English routes |
| P1 | Reliable install metadata and subdirectory hosting | Manifest resolves below both site root and repository subpath |
| P1 | Staff draft recovery and conflict UX | Synthetic stale and in-flight edit tests |
| P1 | Improve student and visitor journeys without changing institutional facts | Usability review and owner-approved content |
| P2 | Measure real-world rendering, accessibility and performance before splitting code or fonts | Repeatable baseline, post-change comparison and no regressions |
| P2 | Review authentication sessions, scoped throttling and storage concurrency | Owner-approved migration plan with rollback, synthetic tests and staged deployment |
| P2 | Private draft storage policy on shared devices | Owner-approved privacy and recovery tradeoff |
| Deferred | Camera/gallery upload and approved campus photography | Owner decides storage, privacy, image rights and hosting |

## Automated guardrails

- Daily reliability review: inspect GitHub changes, failed checks, privacy and
  security risks; report meaningful new findings and propose safe draft PRs.
- Weekly experience review: audit bilingual journeys, accessibility, visual
  quality and measured performance; prioritize a few useful improvements.
- Every proposed release: build and run credential-free checks; run additional
  synthetic browser/Worker tests where available. Review any automated PR
  before merging or deploying.

Automated reviews require a working GitHub connection and must never use live
staff records, create duplicate PRs, auto-merge, deploy the Worker or change
official/testing status.

## Phase 2 — public experience

The proposed editorial redesign keeps the existing SDS monogram and regional
teal, cream and saffron identity. The homepage gives prospective trainees
prominent admissions and contact actions, an at-a-glance facts band, key
college information, and separate notices and events populated from the
existing public data. The illustration is explicitly identified as symbolic;
it is not a real campus photograph.

All eleven navigation links remain accessible. Wide desktop navigation fits one row at standard text size; medium desktop and expanded text use balanced rows,
while narrower screens provide a scrollable strip and labeled previous/next
controls. The staff editor remains in its established compact layout.
No backend, schema, credentials, or institutional facts are changed.

The release gate is the credential-free build/security/data-integrity suite
plus mocked browser navigation at 360, 390, 768, 1024 and 1440 px in both languages
and both standard and large text sizes. CI produces short-lived synthetic
home previews; no real student or staff data is used. Review those previews
before approving this redesign. Lighthouse and real-user performance scores
remain unmeasured.

## Phase 3 — portal quality (review branch)

The first Phase 3 sprint extends the bilingual design from the homepage into
interior public pages, clarifies staff editor save scope and cross-area pending
changes, and adds credential-free privacy and regression checks. Eligibility
input and public date semantics are validated without inventing college facts.
The public site remains a testing version; page-title and accessibility work
is preparation for a possible official launch, not a change to indexing rules.

Performance guardrails record the Phase 2 document baseline (288,629 bytes raw,
84,548 gzip, 69,397 Brotli), plus static PWA asset bytes. The budget checks
local compressed estimates, not deployed transfer or real-user performance.
Mocked browser tests cover automatic low-data mode, retained explicit data
preferences and cached public data while a refresh is pending. CI also covers
responsive bilingual journeys and synthetic staff interactions.

Security follow-up: client-side delayed restore/history responses must not
update a logged-out or replacement editor session. Tests use synthetic data and
never change accounts or production records. Server-side session revocation,
scoped login throttling, atomic KV concurrency/versioning (including profiles),
and shared-device draft retention remain owner-reviewed design decisions. No
Worker deployment, auth policy or storage-schema migration is part of this sprint.

Before an official launch, the owner must approve college facts and imagery,
independent accessibility testing, deployment and the search-indexing status.
