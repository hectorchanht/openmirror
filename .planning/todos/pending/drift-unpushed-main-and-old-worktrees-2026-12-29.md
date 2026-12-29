---
created: 2026-12-29
class: drift
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 12)
repo: hectorchanht/openmirror
---

# Push the test commits and clear merged worktrees

Local `main` was 5 commits ahead of `origin/main` at the audit (`7acf644`, `5270704`, `7a6a7fa` and two merges; tests only), so CI on `main` has not run them. A push to `main` deploys, so the audit did not push. 38 earlier worktrees (48 MB) remain under `.claude/worktrees/`; `git cherry` finds no commit in any local branch missing from `main`.

## Done when

`main` equals `origin/main`, and worktrees no live session uses are removed.
