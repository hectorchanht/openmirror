# OpenMirror

See yourself clearly — through your own behaviour.

Live: https://openmirror.dawnstudio.app/ — its STATUS line is the public record.

Founding brief: [BRIEF.md](BRIEF.md).

## Files
- `index.html` — the public page (EN / 繁中, `?lang=zh`). Form and method only, never a reading.
- `mirror.js` — the mirror. `node mirror.js --me <your email> [--ics <calendar.ics> ...] [--notes <folder> ...] [--chat <WhatsApp export.txt, Telegram result.json, sent-mail .mbox, or folder> ...] [--health <Apple Health export.xml, Fitbit Takeout folder or Garmin export folder> ...] [<repo> ...]` writes a private reading to `~/.openmirror/readings/`. Tick `[x] true` / `[x] not-me` under any line, then `node mirror.js answer <reading file>` stores your answers in `~/.openmirror/answers/` (local only); the next reading learns from them and says how. Each reading has `## over 30 days` (your last 30 days against the 30 before, inside the one reading; `--window <days>` picks another length, 7–365) and ends with `## what moved`: its numbers compared with your last reading in the same folder (or `--since <reading>`), what moved and what held. Every run is kept as `<date>-<time>-work.md`. Words of care are counted with your own list if you keep one (`node mirror.js care` starts `~/.openmirror/care-words.txt`; `--care <file>` names another): added to the built-in list, never printed in a reading. `--lang zh` writes the reading in 繁中; claim ids, numbers, evidence and answer boxes are the same in both languages, so answers and `## what moved` carry across. A chat export whose dates are all like `03/04` is read day-first unless you say `--date-order mdy` (or `dmy`, `ymd`); a file whose own dates contradict it fails. When you travel, each record is read in the zone you were in: a commit at its own UTC offset, a sent mail at its Date header, and an event of yours that starts in one zone and ends in another (a flight) moves your later events and chat messages; the reading says what was read where, and `--one-tz` reads everything in `--tz`. `--health` reads only sleep and step counts (Apple: only from the devices you name with `--me`; Fitbit and Garmin: the whole account is yours), streamed or a file at a time; nothing else in the export is opened.
- `mirror.js.sha256` — SHA-256 of `mirror.js` (`shasum -a 256 -c mirror.js.sha256`); the page prints the same hash. `test.js` fails if either differs from the tested file.
- `test.js` — `node test.js`; CI runs it on every push. Must pass before deploy (push to `main` deploys).
