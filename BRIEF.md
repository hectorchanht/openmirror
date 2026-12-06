# OpenMirror — founding brief

Public home: https://openmirror.dawnstudio.app/ (the page's STATUS is the public record; update it in the same change as the work).

## End goal
A mirror that serves the person: everyone who gives it their own records sees themselves clearer and acts better, and the AI learns how to help that specific person.

## Who it serves
One person at a time: the owner of the records. There is no audience for a reading other than its owner.

## Iron rules (enforced by `test.js`)
1. **Consent is the gate.** The owner names themself (`--me <email>`). Only records they authored pass; other people's records in the same source are dropped and only counted.
2. **Every claim cites the behaviour it rests on.** Each line carries evidence (project, commit id, date).
3. **Interpretation is labelled.** A claim is either an *observation* (counted) or an *interpretation* that names the observations it rests on.
4. **Local-first, your own copy, never a cloud honeypot.** The reading is written to `~/.openmirror/readings/` (mode 600). `mirror.js` refuses to write inside any git working tree; `.gitignore` blocks reading files as a second fence.
5. **The public page shows form and method, never a reading.** `test.js` fails if the page or any tracked file carries reading output.

## The reading (v1)
Four facets: **rhythm** (when you work, your timezone), **focus** (breadth, days spread across 3+ projects), **arc** (how the span rises or falls; feature vs fix), **blind spot** (projects started then left quiet 14+ days). Interpretations fire only past stated thresholds and are phrased as questions.

## First source: git history
Why first: it is the founder's own Dawn record, already on disk, timestamped, attributable to one author, and needs no new permission. Run:

```
node mirror.js --me <your commit email> ~/repos/project-a ~/repos/project-b
```

## Roadmap
1. Founding brief + first reading (how you work, from git). **Shipped 2026-12-06 — dogfooding.**
2. Second source: calendar export (ICS) → how you spend time. Same claim rules, readings merge.
3. Owner feedback: mark each line true / not-me; the mirror learns that person; feedback stays local.
4. Journals and notes → how you learn, how you love. Bridges: OpenAcademy (learning), OpenLove (love).
5. Open to everyone: one command, own machine, own copy. No account, no server holding records.

## Dawn platform sync
- Shared layer: Dawn page design language and the shared Dawn Analytics module (anonymous pageviews only; nothing from a reading is ever sent).
- One owner per fact: the reading's only copy is the owner's file; the page STATUS is the only public status (README points to it).
- Bridges: OpenAcademy (how you learn), OpenLove (how you love), Dawn Studio shelf (dawnstudio.app).
- Rebuildable: no dependencies, one file (`mirror.js`), rules in `test.js`.
