# OpenMirror — founding brief

Public home: https://openmirror.dawnstudio.app/ (the page's STATUS is the public record; update it in the same change as the work).

## End goal
A mirror that serves the person: everyone who gives it their own records sees themselves clearer and acts better, and the AI learns how to help that specific person.

## Who it serves
One person at a time: the owner of the records. There is no audience for a reading other than its owner.

## Iron rules (enforced by `test.js`)
1. **Consent is the gate.** The owner names themself (`--me <email>`). Only records they authored pass; other people's records in the same source are dropped and only counted. Calendar events follow the calendar consent rule below.
2. **Every claim cites the behaviour it rests on.** Each line carries evidence (project + commit id, or calendar file + event uid, with date). A cross-source line cites one record from each source.
3. **Interpretation is labelled.** A claim is either an *observation* (counted) or an *interpretation* that names the observations it rests on.
4. **Local-first, your own copy, never a cloud honeypot.** The reading is written to `~/.openmirror/readings/` (mode 600). `mirror.js` refuses to write inside any git working tree; `.gitignore` blocks reading files as a second fence.
5. **The public page shows form and method, never a reading.** `test.js` fails if the page or any tracked file carries reading output.

## The reading (v2)
Five facets: **rhythm** (when you work, your timezone), **focus** (breadth, days spread across 3+ projects), **arc** (how the span rises or falls; feature vs fix), **blind spot** (projects started then left quiet 14+ days), **time** (from the calendar: meeting hours a week, when meetings start, days with 4+ meetings, organised vs accepted, solo blocks of 90+ min; cross-source: commits made while one of your meetings ran). Interpretations fire only past stated thresholds (15+ meeting h/week; 30%+ crowded days with no solo block; 10%+ commits during meetings) and are phrased as questions.

## First source: git history
Why first: it is the founder's own Dawn record, already on disk, timestamped, attributable to one author, and needs no new permission. Run:

```
node mirror.js --me <your commit email> ~/repos/project-a ~/repos/project-b
```

## Second source: calendar export (ICS)
Why second: a calendar is the other half of a working day (time given to others vs time kept), every major calendar exports `.ics`, and it needs no new permission or account. Run:

```
node mirror.js --me <your email> --ics ~/Downloads/calendar.ics ~/repos/project-a
```

**Calendar consent rule** (decided 2026-12-07; `test.js` fails if it breaks). An event is the owner's only when:
- the owner organised it and did not decline it, or
- it has no organiser and no attendees (a personal entry in the owner's own file), or
- the owner is listed as attendee with `PARTSTAT=ACCEPTED`.

Tentative, needs-action, declined, uninvited, cancelled and future events are not behaviour: dropped and only counted. Other people's names, emails and event titles never pass the gate; a kept event carries only a head-count of other people (rooms excluded). All-day events are day markers, not time, and are skipped. Daily and weekly repeats (INTERVAL, COUNT, UNTIL, BYDAY, EXDATE, moved instances) expand up to today in the event's own timezone (DST-safe); any other repeat rule counts once and the CLI says so.

## Owner feedback (step 3)
The owner answers the reading itself. Every line of a reading ends with `[ ] true · [ ] not-me`; tick one (or none, to skip) in any editor, then:

```
node mirror.js answer ~/.openmirror/readings/<date>-work.md
```

- **Stored locally only:** `~/.openmirror/answers/answers.json`, folder mode 700, file mode 600, refused inside any git tree (same fence as readings). `mirror.js` has no network code; `test.js` fails if any appears.
- **Stable identity:** an answer keys on the claim id + facet + the exact evidence it cites (sha256, 16 hex). A later reading with the same line shows "you answered … on <date>" and pre-ticks the box. Ticking both boxes on one line is refused; nothing is stored.
- **The mirror learns the person** (by claim kind = claim id):
  - marked `not-me` twice or more (and more often than `true`) → **held back**: moved to a `## held back` section at the end, each with "held back because you marked this kind of line (<id>) not-me on <dates>". Never dropped; answering `true` brings the kind back.
  - an interpretation marked `true` (at least as often as `not-me`) → its wording firms up ("You confirmed this kind of reading before.") and the line says why and when.
  - the reading's header counts answers stored, lines already judged, held back and confirmed. No silent filtering.
- Answers never add records, claims or people; the consent gate is unchanged.

## Roadmap
1. Founding brief + first reading (how you work, from git). **Shipped 2026-12-06 — dogfooding.**
2. Second source: calendar export (ICS) → how you spend time. Same claim rules, readings merge. **Shipped 2026-12-07.**
3. Owner feedback: mark each line true / not-me; the mirror learns that person; feedback stays local. **Shipped 2026-12-07.**
4. Journals and notes → how you learn, how you love. Bridges: OpenAcademy (learning), OpenLove (love).
5. Open to everyone: one command, own machine, own copy. No account, no server holding records.

## Dawn platform sync
- Shared layer: Dawn page design language and the shared Dawn Analytics module (anonymous pageviews only; nothing from a reading is ever sent).
- One owner per fact: the reading's only copy is the owner's file; the page STATUS is the only public status (README points to it).
- Bridges: OpenAcademy (how you learn), OpenLove (how you love), Dawn Studio shelf (dawnstudio.app).
- Rebuildable: no dependencies, one file (`mirror.js`), rules in `test.js`.
- Answers (step 3) have one owner too: `~/.openmirror/answers/answers.json` on the owner's machine; each reading reads it, nothing copies it.
