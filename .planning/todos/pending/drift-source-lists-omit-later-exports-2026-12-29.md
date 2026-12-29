---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 7)
repo: hectorchanht/openmirror
---

# Bring the source lists up to date

Google Fit has been read since step 34 (`mirror.js:2211`), but neither README names it; their last source edit was step 31. The READMEs' "whole account is yours" list also omits Mi Fitness and Whoop, which pass the same way. The page's "What it reads" item (`index.html:102`) stops at Apple Health, Fitbit, Garmin, Oura and Health Connect. The `GUIDE` in `mirror.js` is complete: use it as the source.

## Done when

Both READMEs and both languages of `index.html:102` name every export the `GUIDE` names.
