---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 8)
repo: hectorchanht/openmirror
---

# Update the analytics copy and correct what is said about it

`index.html` inlines the shared Dawn Analytics module at 1.3.0; canonical is 1.5.0, and `node <dawn-analytics>/scripts/check-inline.mjs index.html` fails. `BRIEF.md:1043` says "anonymous pageviews only", but the page also sends `outbound` (`index.html:504`), and the module sends `session_start`, `return_visit` and `error` (`index.html:417`, `420`, `365`). The comment at `index.html:157` promises an opt-out in the footer or settings; nothing on the page calls `DA.setOptOut`. The `cta_click` handler (`index.html:495`) is dead: no element carries `data-cta`. No reading data is involved.

## Done when

`check-inline.mjs` passes, `BRIEF.md` lists the events really sent, and an opt-out control exists or the comment is corrected.
