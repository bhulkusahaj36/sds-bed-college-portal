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
