---
created: 2026-12-29
class: drift
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 11)
repo: hectorchanht/openmirror
---

# Refresh or drop the smoke results file

`.smoke/RESULTS.md` records a run of 2026-12-10 (48,296 characters of text); the same check now reads 84,063. CI does not write the file, so it ages with each step.

## Done when

The file is regenerated, or keeps only the re-run instructions.
