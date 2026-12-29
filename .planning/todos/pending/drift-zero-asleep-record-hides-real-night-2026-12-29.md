---
created: 2026-12-29
class: drift
severity: high
source: .planning/audits/drift-2026-12-29.md (finding 1)
repo: hectorchanht/openmirror
---

# A zero-asleep record must not hide another device's night

The Fitbit, Garmin and Oura readers keep a sleep record with 0 minutes asleep (`mirror.js:2343`, `mirror.js:2593-2597`, `mirror.js:1294`). `ownHealth` starts the merged sleep from the earliest record (`mirror.js:2840-2846`), so when the empty one starts first, only the other device's time past its end is added and a real 7 h night vanishes unsaid. Decide the fix at the gate or in the three readers; the other readers already count such a record as time in bed.

## Done when

The three `KNOWN BUG ownHealth` lines no longer print from `node test.js` and `test.js:6776` is a plain `ok()`.
