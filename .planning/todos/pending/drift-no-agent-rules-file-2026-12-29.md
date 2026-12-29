---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 10)
repo: hectorchanht/openmirror
---

# Add a short CLAUDE.md

There is no `CLAUDE.md` or `AGENTS.md`. The rules an agent needs are spread out: iron rules in `BRIEF.md:11-16`, "push to `main` deploys" in the last README line, the hash in `mirror.js.sha256` and the page, the publish allowlist in `functions/_middleware.js:1-4`, vendored files in `.smoke/RESULTS.md` and `dawn-chrome.json`.

## Done when

A short `CLAUDE.md` states or links each of these.
