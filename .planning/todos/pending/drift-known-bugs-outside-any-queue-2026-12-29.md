---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 6)
repo: hectorchanht/openmirror
---

# Keep known bugs where someone will see them

Seven `KNOWN BUG` lines (five bugs) print to stderr while `node test.js` ends `1161 passed, 0 failed`. The bugs were reported 2026-12-14, 12-21 and 12-28 in test comments only (`test.js:6501`, `6652`, `6664`, `6765`, `6779`); `.planning/todos/pending/` was empty. Now filed: findings 1-5.

## Done when

The summary line of `test.js` includes the known-bug count, and each `KNOWN BUG` comment names its todo.
