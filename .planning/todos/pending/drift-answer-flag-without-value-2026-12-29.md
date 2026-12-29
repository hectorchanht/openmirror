---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 3)
repo: hectorchanht/openmirror
---

# Refuse `answer --answers` with no value

`answerMain` takes `argv[++i]` unchecked (`mirror.js:4108`), so a forgotten value writes answers to the default folder. The reading command refuses this through `VALUE_FLAGS` (`mirror.js:4381`): reuse that check.

## Done when

The command exits 1, writes nothing, and `test.js:6667` is a plain `ok()`.
