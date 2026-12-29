---
created: 2026-12-29
class: drift
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 9)
repo: hectorchanht/openmirror
---

# Test Node 18 or stop promising it

The page says "Node.js 18 or newer" (`index.html:92`); CI runs 20, 22 and 24 (`.github/workflows/test.yml:9`). Whether 18 works was not checked.

## Done when

18 is in the CI matrix and green, or the page names the lowest tested version.
