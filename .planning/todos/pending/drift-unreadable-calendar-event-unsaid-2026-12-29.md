---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 2)
repo: hectorchanht/openmirror
---

# Say how many calendar events could not be read

`parseICS` counts an event with no readable start or UID (`mirror.js:430`), but the command line prints only `stats.unexpanded` (`mirror.js:4408-4411`). Health exports do say their unreadable count (`mirror.js:4435`).

## Done when

stderr names the count per file and `test.js:6655` is a plain `ok()`.
