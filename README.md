# OpenMirror

See yourself clearly — through your own behaviour.

Live: https://openmirror.dawnstudio.app/ — its STATUS line is the public record.

Founding brief: [BRIEF.md](BRIEF.md).

## Files
- `index.html` — the public page (EN / 繁中, `?lang=zh`). Form and method only, never a reading.
- `mirror.js` — the mirror. `node mirror.js --me <your email> [--ics <calendar.ics> ...] [--notes <folder> ...] [<repo> ...]` writes a private reading to `~/.openmirror/readings/`. Tick `[x] true` / `[x] not-me` under any line, then `node mirror.js answer <reading file>` stores your answers in `~/.openmirror/answers/` (local only); the next reading learns from them and says how.
- `test.js` — `node test.js`; CI runs it on every push. Must pass before deploy (push to `main` deploys).
