# Changelog

## 1.0.0 - 2026-06-03

- Scaffolded a runnable Express and TypeScript API.
- Added a swappable mock rule classifier with documented heuristic confidence.
- Added a separate threshold policy using per-category thresholds and `BLOCK_SET`.
- Added `POST /classify` with validation, policy decisions, and confidence-based escalation.
- Added in-memory review and audit storage.
- Added `GET /review/queue` and `POST /review/:escalation_id`.
- Added `GET /metrics` for category counts, review rate, pending reviews, reviewed decision split, and average time-to-decision.
- Added endpoint tests for threshold behavior, review lifecycle, audit fields, and metrics.
- Upgraded the test runner to a patched version after audit review.
- Documented fail-safe design, calibration honesty, future classifier replacement, future service split, and handoff workflow.
