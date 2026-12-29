---
created: 2026-12-29
class: drift
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 5)
repo: hectorchanht/openmirror
---

# Refuse a date the calendar does not have

An Oura step day of 2026-02-30 is read as 2026-03-02 instead of being counted unreadable (`mirror.js:1301-1302`). `garminDay` (`mirror.js:1162-1168`) already checks the date by a round trip: reuse that check, and look at the other readers for the same gap (only Oura is proven).

## Done when

`test.js:6781` is a plain `ok()` and each reader that builds a date has the same check.
