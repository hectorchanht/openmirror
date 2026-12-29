---
created: 2026-12-29
class: drift
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 4)
repo: hectorchanht/openmirror
---

# Mask the Polar activity id in citations

`BRIEF.md` (Polar Flow, step 29) says a long id in a file name is masked when cited. The mask in `healthCiteName` (`mirror.js:1184`) skips digits that follow `-`, so `activity-<date>-<id>.json` is cited with its id. Readings stay on the owner's machine, which limits the harm.

## Done when

`activity-2026-01-01-1234567890.json` is cited without the id, dates stay readable, and `test.js:6505` is a plain `ok()`.
