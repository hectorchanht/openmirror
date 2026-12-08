# OpenMirror — founding brief

Public home: https://openmirror.dawnstudio.app/ (the page's STATUS is the public record; update it in the same change as the work).

## End goal
A mirror that serves the person: everyone who gives it their own records sees themselves clearer and acts better, and the AI learns how to help that specific person.

## Who it serves
One person at a time: the owner of the records. There is no audience for a reading other than its owner.

## Iron rules (enforced by `test.js`)
1. **Consent is the gate.** The owner names themself (`--me <email>`). Only records they authored pass; other people's records in the same source are dropped and only counted. Calendar events follow the calendar consent rule below; notes follow the notes consent rule; chat messages follow the messages consent rule; health records follow the health consent rule (step 16).
2. **Every claim cites the behaviour it rests on.** Each line carries evidence (project + commit id, calendar file + event uid, note file + line, or chat file + line (a Telegram message id; an mbox mail's `From ` line), or health export + line, with date). A cross-source line cites one record from each source.
3. **Interpretation is labelled.** A claim is either an *observation* (counted) or an *interpretation* that names the observations it rests on.
4. **Local-first, your own copy, never a cloud honeypot.** The reading is written to `~/.openmirror/readings/` (mode 600). `mirror.js` refuses to write inside any git working tree; `.gitignore` blocks reading files as a second fence.
5. **The public page shows form and method, never a reading.** `test.js` fails if the page or any tracked file carries reading output.

## The reading (v5)
In English, or in 繁中 with `--lang zh` (step 11, below). Eight facets (the eighth, **rest**, from a health export: step 16, below), then `## over 30 days` (step 9, below) and `## what moved` (step 7, below): **rhythm** (when you work, your timezone), **focus** (breadth, days spread across 3+ projects), **arc** (how the span rises or falls; feature vs fix), **blind spot** (projects started then left quiet 14+ days), **time** (from the calendar: meeting hours a week, when meetings start, days with 4+ meetings, organised vs accepted, solo blocks of 90+ min; cross-source: commits made while one of your meetings ran). **learn** (from notes: your #topics, which you came back to on 3+ days over 2+ weeks, questions asked vs answered) and **love** (from notes: how many people you write about, never who; entries carrying words of care (the built-in list, or your own: step 10); how that changes half against half; which of your topics share a line with care; and from the messages you sent: when you write, how fast you answer, whom you start conversations with vs only answer, care in your own messages, half against half). Interpretations fire only past stated thresholds (15+ meeting h/week; 30%+ crowded days with no solo block; 10%+ commits during meetings; 2+ returned topics and 30%+ of topics; 5+ questions under 30% answered; 4+ care entries with the second half under half the first; one person in 50%+ of 5+ entries about people; median answer time doubled half against half, 30+ min and 5+ answers in each half; you only ever answered in 50%+ of 3+ chats) and are phrased as questions ("Worth asking …").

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

Tentative, needs-action, declined, uninvited, cancelled and future events are not behaviour: dropped and only counted. Other people's names, emails and event titles never pass the gate; a kept event carries only a head-count of other people (rooms excluded). All-day events are day markers, not time, and are skipped. Daily, weekly, monthly and yearly repeats (INTERVAL, COUNT, UNTIL, BYDAY, BYMONTHDAY, BYMONTH, BYSETPOS, WKST, EXDATE, RDATE, moved instances) expand up to today in the event's own timezone (DST-safe), step 13 below; a rule part not expanded counts the event once and the CLI names the part.

## Third source: notes and journals (step 4)
Why third: notes are where a person writes what they study and who they care about, in their own words, already on their own disk; a folder of Markdown or text needs no new permission or account. Run:

```
node mirror.js --me <your email> --notes ~/notes ~/repos/project-a
```

A note file is split into dated entries: a heading carrying a date (`## 2026-11-03 …`) starts an entry; before any, the file's date is a date in its file name, else front matter `date:`, else the file's modified time. Hidden folders (`.obsidian`, `.git`) and non-note files are skipped. A missing or empty folder fails loudly.

**Notes consent rule** (decided 2026-12-07; `test.js` fails if it breaks):
- A note is the owner's when it sits in the folder they name with `--notes`.
- Inside it, other people's words never pass: blockquotes (`>`), fenced blocks, quoted spans (`"…"`, `“…”`, `「…」`, `『…』`) and pasted mail headers (`From:`, `To:`, `Subject:` …) are dropped and only counted; so are email addresses.
- A person is written `@name`. Every `@name` becomes an opaque id at the gate; a reading prints how many people, never who. A `#tag` that is also someone's `@name` counts as that person, not a topic; a file name carrying someone's name is cited with the name masked (`@…`).
- `#tags` are the owner's own labels and may be printed. No sentence of a note leaves the gate: only counts, tags, file + line + date.
- A question is a line ending in `?`; it counts as answered when it is a ticked task (`- [x] …?`) or the next line starts `A:` / `Answer:` / `答：` / `→`.

## Fourth source: the messages you sent (step 6)
Why WhatsApp "Export chat" (.txt) first (decided 2026-12-07), from base facts:
- It is the one export most people can make with no new account, sign-up or permission: on the phone they already carry, chat → ⋮ (or the contact name) → Export chat → Without media. One file per chat, plain text.
- Telegram's JSON export needs the desktop app installed and logged in; an mbox of sent mail needs Google Takeout (an account action that takes hours to days) or a mail client. Both are later formats, not first.
- The file is already on the owner's disk once exported; nothing is fetched.

Run:

```
node mirror.js --me <your email> --me "<your name as the export shows it>" --chat ~/Downloads/chats ~/repos/project-a
```

`--chat` takes one export or a folder of them (`.txt`, hidden folders skipped). Android (`31/12/2026, 21:41 - Name: text`) and iOS (`[31/12/26, 9:41:05 PM] Name: text`) lines are read, 12 or 24 h, day-first, month-first or year-first: decided per file from the dates themselves; a file mixing day-first and month-first fails loudly, and a file whose dates are all ambiguous (`03/04`) is read day-first and the CLI says so, unless the owner says the order with `--date-order` (step 12). Times are the phone's wall clock, read in `--tz`.

**Messages consent rule** (decided 2026-12-07; `test.js` fails if it breaks):
- A line passes only when its sender is the owner: a `--me` value (repeatable: name, handle, or phone number) matched exactly after trimming case, spaces, direction marks and WhatsApp's `~` prefix; a phone number matches on its digits. A partial name never matches.
- Everyone else's messages, names, numbers and media names are dropped and only counted (the owner's own media file names too). Each other sender becomes an opaque id and a reading prints how many people, never who; each chat is an opaque id. System lines ("… added …", encryption notices) are dropped and counted.
- No sentence of any message leaves the gate, the owner's included: only the time, whether the turn started or answered a conversation, how long the answer took, a word count and whether it carries a word of care.
- Other people's timestamps are used inside the gate only, to classify each of the owner's turns: after 12 h+ of silence (or first in the file) it **starts** a conversation; right after someone else's message it **answers** (answer time = gap to that message); after the owner's own message it continues.
- A chat file is cited by its file name with every other sender's name and any phone number masked (`@…`), plus 4 hex of the real file name's hash so two masked chats never share a label: `chat:WhatsApp Chat with @….txt~3fa1:120`.
- If chats are named but no line is the owner's (e.g. `--me` gave only an email), the run fails loudly and writes nothing.

## More of your own words (step 8)
`--chat` now also reads a **Telegram Desktop export** (`result.json`), **sent mail as mbox**, and **WhatsApp exports with 上午/下午 times** (zh-HK / zh-TW phones; 午前/午後 too). Decided 2026-12-07, from base facts:
- **All three fit in one step, so no format waits.** Each is a parser into the same record shape as a WhatsApp export; the one messages gate (`ownChat`) and the same love claims (`msg-*`) read them. No second gate, no second set of claims, and step 7's `## what moved` compares them with no new code (`test.js` checks a Telegram + mail + 上午/下午 reading compares with a WhatsApp one).
- **Order of cost, had one had to wait:** 上午/下午 first (a pattern fix; zh-HK / zh-TW phones failed loudly before, and this is the founder's own locale), Telegram second (one JSON file, the sender is named in every message), mail last (MIME decoding, quoted replies to cut, threads to rebuild, and a Takeout export takes hours to days).
- **The format is told from the file's first bytes, never its name:** `{` → Telegram JSON; a first line `From ` → mbox; anything else → WhatsApp text (which fails loudly if it is not one). A folder reads every `.txt`, `.mbox` and `result.json` in it (Telegram's photo folders and other JSON are skipped).

Run:

```
node mirror.js --me <your email> --me "<your name>" --me user<your Telegram id> --chat ~/Downloads/Telegram/result.json --chat ~/Downloads/Takeout/Mail/Sent.mbox
```

The messages consent rule holds for each, with these specifics (`test.js` fails if any breaks):
- **Telegram:** a message is the owner's when its `from_id` (e.g. `user123456789`, exact) or its `from` (exact, as for WhatsApp; a phone number on its digits) is a `--me` value. The id's digits alone never match. Service messages (joins, calls, pins) are system lines; photos, files, stickers, polls, locations and contacts are media, counted, never named. Times come from `date_unixtime`; without it, the wall-clock `date` is read in `--tz`. The chat's own name (someone else's name) never reaches a citation: each chat is `result.json~<4 hex of its chat id>`, and the number cited is the message `id` (JSON has no stable lines). A whole-account export (`chats.list`) is read chat by chat.
- **Sent mail (mbox):** a mail is the owner's only when its `From:` address is a `--me` address (case ignored); a display name never matches. Recipients (`To` / `Cc` / `Bcc`, the owner excluded) and other senders become opaque ids and a head-count. **Subject and body never leave the gate.** The body is decoded inside it (quoted-printable, base64, charset; the first `text/plain` part, else `text/html` with tags cut) only for a word count and words of care, after cutting quoted lines (`> …`), everything from an "On … wrote:" / 「…寫道：」 / original-message / forwarded block down, and the signature after `-- `: other people's words never count as the owner's. Attachments are counted as media, never named.
- **Mail turns come from the thread, not the file order:** a sent mail with no `In-Reply-To` **starts** a conversation; one answering a mail in the same file **answers** it (answer time = gap to that mail); one answering a mail not in the file is an answer with **no time** (the `msg-reply` line names how many, and never counts them as fast or in the median); one answering the owner's own mail continues. A thread (the `References` / `In-Reply-To` root) is one chat. A citation is `chat:Sent.mbox~3fa1:<line of the mail's From separator>`; the same mbox named twice counts once, and two accounts' `Sent.mbox` are never merged (the key holds the file's first `From ` line).
- **上午/下午:** `上午12:05` = 00:05, `下午12:10` = 12:10, `下午9:41` = 21:41, with or without a space before the time.

## More of your own words, from more apps (step 15)
`--chat` now also reads **Apple Messages (iMessage)** and **Signal**, each from the file an open-source exporter the owner runs writes. Decided 2026-12-07, from base facts:
- **Neither app exports chats itself.** Apple Messages keeps every chat in `~/Library/Messages/chat.db`, which macOS shows only to a program granted Full Disk Access; Messages has no export, on the Mac or the phone. Signal has no plain export on any device: Desktop's database is encrypted with a key held in the keychain, and phone backups are encrypted.
- **The mirror never opens either database.** Reading another app's database is not an export the person made: it needs a permission the mirror should never ask for (Full Disk Access for `node`, or Signal's key from the keychain), it would read every chat at once, and it would bind the mirror to each app's private, changing schema. A file the owner chose to write is the same kind of thing as a WhatsApp or Telegram export: on their disk, theirs, made on purpose.
- **What is read instead:** the text an exporter the owner runs writes. For Apple Messages, [imessage-exporter](https://github.com/ReagentX/imessage-exporter) (`imessage-exporter -f txt`; one `.txt` per chat; it needs Full Disk Access, which the owner grants to it, or a copy of `chat.db` passed with `-p`). For Signal, [signal-export](https://github.com/carderne/signal-export) (`sigexport <folder>`; one folder per chat, each with a `data.json` of one JSON object a line). Both are open source, widely used, and run on the owner's machine with no account. These are third-party tools: the page and the guide say so, and the owner decides whether to run them.
- **What is not read, and why:** Signal's `chat.md` and `index.html` (the same messages as `data.json`, with quotes and reactions folded into the text, so other people's words could not be cut reliably); either app's database, ever; Signal phone backups (encrypted, no reader without the passphrase); Apple Messages' HTML export (the same messages as the `.txt`, wrapped in markup); a Mac "Print to PDF" or copy-paste of a chat (no sender lines to tell who wrote what).
- **Told apart by the file's own bytes, never its name:** a first line `{"date": "…T…` is signal-export's `data.json`; a first line like `May 20, 2020  9:10:11 AM` is imessage-exporter's `.txt`; the earlier rules are unchanged. A folder reads every `data.json` whose first bytes are signal-export's; other JSON, `chat.md`, HTML and media are skipped.

Run:

```
imessage-exporter -f txt -o ~/imessage_export
sigexport ~/signal_export
node mirror.js --me <your email> --chat ~/imessage_export --chat ~/signal_export
```

The messages consent rule holds for each, with these specifics (`test.js` fails if any breaks):
- **"Me" is the owner, in these two formats only.** Both exporters write the owner's own messages as sender `Me`, from the database's own is-from-me flag, not from a name. So an Apple Messages or Signal export needs no `--me` name (`--me <email>` is still the gate); `imessage-exporter -m <name>` is matched by `--me <name>`. A contact merely named "Me" in a WhatsApp or Telegram export never matches.
- **Apple Messages:** the head line's read-receipt note is ignored; a head line followed by more text is an announcement ("… named the conversation …", "… left …") and a system line, as is a deleted message. Inside a message, tapbacks ("Loved by …"), replies (indented; each is also written in place as its own message), "unsent" notes, effects and the edit history are cut (an edited message counts its last version); attachment paths and transcriptions are media, counted, never named. The file name is other people's names or a group's name: each chat is cited as `@….txt~<4 hex>`, never the name.
- **Signal:** the `quote` (someone else's words) and `reactions` (other people's names) are never read; stickers and attachments are media; deleted messages and call records are system lines. The chat's folder is named after the other person, and every chat's file is `data.json`: the folder only feeds the chat's hash, so two chats never merge and the citation is `data.json~<4 hex>:<line>`.
- **Time:** both exporters write the exporting machine's wall clock with no UTC offset, so both are read in `--tz`, and a calendar journey moves them (step 14). A Signal date that does carry an offset is read at it, and the reading's "where you were" line counts it as a chat message read at its own offset, apart from sent mail.

## Change over time (step 7)
Each reading ends with `## what moved`: a comparison with the owner's previous reading. Decided 2026-12-07, from base facts:
- **Compare the numbers behind the claims, keyed by claim id (the same kind-of-line key the answers learn by), not the claims themselves.** A claim's text is prose for a person, and its stable key (step 3) includes the exact records it cites, so it changes whenever one record is added: comparing keys would say "everything changed", comparing text would mean parsing prose. The number behind a line (a share, hours a week, a median answer time, a count) is what can move or hold, and it can be checked.
- **No second store.** Each reading carries its own numbers in one comment line (`<!-- om:numbers {...} -->`): numbers only, under known claim ids. The previous reading is the newest `*-work.md` in the readings folder (or the file named with `--since`); it already sits there, mode 600, refused inside git trees. One owner per fact: the reading file; nothing is copied into an index.
- **Readings hold nobody else, and the comparison keeps it so.** The numbers line holds no name, tag, project, sentence, timezone or file name; `readingNumbers()` refuses any value that is not a number and any id it does not know (`test.js` fails if a string, a name or a tag gets in).

Rules (`test.js` fails if any breaks):
- One line per kind of line present in both readings, citing both readings' dates (and the earlier file) and the evidence of the new one. **Moved** past a stated threshold: 5+ points for a share, 1+ h a week, any change in a count, an answer time 25%+ and 5+ min apart. Otherwise **held**, and said so.
- **Interpretations** only past a higher threshold: 15+ points, 5+ h a week, an answer time doubled or halved (and 30+ min). Counts never raise one (they grow with what you give). Phrased as a question ("Worth asking what changed in that time, and whether you chose it."), labelled, resting on the moved line.
- Kinds in the last reading but not in this one (a source not given this time) and kinds new in this one are named, never silently dropped.
- First reading: says there is nothing to compare yet. A last reading from before step 7, or one whose numbers line is broken or tampered with, is named in the new reading and on stderr; nothing is compared, nothing is guessed. `--since` naming a missing file fails loudly and writes nothing.
- What-moved lines carry answer boxes and learn like any other line (step 3).
- Both readings cover the records given each time: if the sources differ, the numbers differ for that reason, and the section says so.

## Over a window (step 9)
Each reading also has `## over 30 days`: the last 30 days against the 30 days before, inside the one reading. Decided 2026-12-07, from base facts:
- **Whole history against whole history hides a drift.** A reading covers every record given, so a month of late nights moves a five-year share by a point or two; and two readings over different sources differ for that reason alone. Two equal windows of the same run share their sources, their code and their length: a difference between them is a difference in you.
- **The same numbers, the same code, the same thresholds.** Each window is read by the same `read()` (its time-based lines end at the window's own end; meeting hours a week divide by the window's 30 days, not by the span of its events) and compared under the same `MEASURES`, moved / held and question thresholds as step 7. No second rule set to drift apart.
- **Beside, not instead.** The window needs no earlier reading (a first run already shows it) and never mixes sources; the reading-to-reading comparison still says what changed since you last looked, over history older than 60 days and across the sources you gave then. They answer two questions, so both stay; neither copies the other's numbers.
- **No new store.** Window numbers are computed from the records each run; `om:numbers` stays the whole-history numbers only, so step 7 readings compare exactly as before.

Rules (`test.js` fails if any breaks):
- Windows end at the reading's time: the last 30 days are (now − 30 d, now], the 30 before are (now − 60 d, now − 30 d]. A record exactly 30 days old is in the earlier window; older records are in neither.
- A kind of line is compared only when each window holds **5+ records of its source** (commits, events, note entries or messages). The rest are named in the section, never silently dropped; so is a kind found in one window only.
- A kind a reading leaves out at zero (late commits, days on 3+ projects, quiet projects, solo blocks, care, crowded meeting days, commits during meetings) counts as **zero** in a window that has enough of its records, so 0% → 52% is a move. Its zero side cites that window's newest record of the source.
- Each line cites records from both windows (the last 30 days first, then the 30 before) and names both windows; a line citing a record outside them is refused. Moved / held, thresholds and questions exactly as in step 7.

**Two readings on one day are both kept.** A reading is written as `<date>-<HHMMSS>-work.md` (UTC), with `-2`, `-3` … if a run lands in the same second, and never over an earlier file (exclusive create). Before step 9 the second run of a day replaced the first, losing it and any ticks not yet stored with `answer`. The next reading compares with the newest: files sort by date, then time, then run number; an older version's `<date>-work.md` sorts before any timed file of its day.

## Care in your own words (step 10)
The love lines count entries and messages carrying words of care. Until step 10 that was a fixed English + 繁中 list inside `mirror.js`; a person writes care in their own words (粵語 colloquial, Japanese, pet names, emoji), so the owner may now keep their own list. Decided 2026-12-07, from base facts:
- **A file the owner keeps, not only a flag.** A list of care words is a standing fact about the person, not about one run: typing it into every command is a cost paid each time and an easy way to compare two readings made with different lists by accident. So the list lives in `~/.openmirror/care-words.txt` (next to readings and answers, the same private folder), read on every run if present; `--care <file>` names another. `node mirror.js care` writes a commented starter there, mode 600, and never overwrites one.
- **Adds to the built-in list; it does not replace it.** Most people's care still includes "thanks" or 愛, and an owner who adds three pet names should not lose the rest by surprise. Taking out is explicit and narrow: `-word` takes one built-in word out, `-word*` every built-in word starting with it (`-miss*` if you mostly miss buses); `!only` uses your words alone. One word or short phrase per line; `word*` also matches longer words; `#` starts a comment.
- **Words match the way the script is written.** Scripts written without spaces (Han, kana, Hangul, Thai …) and emoji match anywhere in a line (`錫晒你`, `大好き`, `❤️`, with or without the emoji variation selector); other words match whole words only (`bb` is not `bbq`). Case is ignored. The built-in list counts exactly what the old fixed list counted (`test.js` checks it against the old pattern), so a person without a list sees no change.
- **The list is the owner's own words: it never leaves the machine and never appears in a reading.** A care list inside a git working tree is refused (so it is never committed by accident), and the mirror says on stderr if other users of the machine can read it. A reading prints counts only: which list (the built-in one, or "your own list (path): N words of yours added to the built-in list, K built-in words taken out"), never a word.
- **A changed list is never reported as a move, nor as a change in you.** Each reading stores the list's **fingerprint** (12 hex of the sorted list) in `om:numbers`, beside the numbers, never the words (`readingNumbers()` refuses any `care` value that is not 12 hex, and any unknown field). A reading from before step 10 counted with the built-in list and is read so. When the fingerprint differs from the last reading's, `## what moved` does not compare `care` / `msg-care`, names them and says why ("a move there would be the list, not you"); everything else compares as before. `## over 30 days` reads both windows with the one list of this run, and says so: a move there is a move in what you wrote.
- A fingerprint of a one-word list could be confirmed by someone who guesses the word and already holds the reading file; the reading file is mode 600 on the owner's machine, so that reader already holds the owner's records. Accepted, stated here.

Run:

```
node mirror.js care                     # writes ~/.openmirror/care-words.txt (mode 600) with how-to comments
echo '錫晒你' >> ~/.openmirror/care-words.txt
node mirror.js --me <your email> --notes ~/notes [--care <another list>]
```

## Your reading in your own language (step 11)
Until step 11 every reading was English only; the page is EN + 繁中 and the founder thinks in 繁中 / 粵語. `--lang zh` now writes the whole reading in 繁中 (HK wording): every line, every section intro, held back, bridges. Decided 2026-12-07, from base facts:
- **A flag, not a config file.** The care list (step 10) lives in a file because a forgotten list silently changes what is counted, and two readings made with different lists by accident would compare different words. A language changes no number, no comparison and no answer: a reading in the wrong language costs one re-run and nothing else. So the cost a config file would save is small (a shell alias covers it), while the file itself is a second private fact to keep, explain, fence from git trees and order against the flag. `--lang en|zh`, default `en`; anything else fails loudly before a source is opened.
- **Only the words change. Claim ids, numbers (`om:numbers`), evidence, claim keys and the answer markers (`[ ] true · [ ] not-me`, `om:claim`) are language-free.** Every claim is built once with both texts (`text` and `zh`) from the same numbers; the renderer picks one. So a line answered in an English reading pre-ticks in a 繁中 one (the key is id + facet + evidence, never the text), ticks in a 繁中 reading store exactly what the same ticks store in English, and `## what moved` compares a 繁中 reading with an English one number by number (`test.js` checks all three, both ways). The numbers line never carries the language.
- **No silent English line.** A claim without its 繁中 text breaks the claim rules (`claimProblems`): the run fails, nothing is written. Section headings keep the facet name beside the 繁中 one (`## 節奏 (rhythm)`), so a reading in either language can be read against the brief and the code.
- **Register: concise written Chinese, HK wording, no Simplified characters or Mainland terms** (`test.js` checks every 繁中 string in `mirror.js` and a full rendered reading, like the page). Tech terms stay English where a translation would be less clear: commit, project, topic, chat, median, consent gate, fingerprint.
- Two languages, not a framework: the founder's two. A third language means a third text on every claim, the same test, and nothing else.

Run:

```
node mirror.js --lang zh --me <your email> --notes ~/notes ~/repos/project-a
```

## Your window and your dates (step 12)
Until step 12 the window was always 30 days, and a chat export whose dates were all ambiguous (`03/04`) was always read day-first. Both were the mirror's guess about the owner. Decided 2026-12-07, from base facts:
- **`--window <days>` is a flag, not a stored default.** A window length does change numbers (unlike a language), so the question is where a changed number could mislead. Window numbers are never stored: `om:numbers` stays the whole-history numbers, and `## what moved` compares only those. So a reading made at 7 days compares with one made at 30 exactly as two 30-day readings do (`test.js` checks), and a forgotten setting cannot corrupt a comparison. What a reader of one reading needs is that the reading says its own length: the heading (`## over 7 days` / `## 7 日之間 (over 7 days)`), the intro and every window line name it, and the window line's dates (`from → mid → to`) carry it. A stored default would be a second private fact to keep and fence, saving only typing (a shell alias covers it).
- **Bounds: 7 to 365 whole days, default 30.** Under 7 days a window holds less than a week, so a weekend share or meeting hours a week stand on part of a week. Over 365 the two windows reach back more than two years: that is whole history again, which `## what moved` already reads. Anything else (6, 366, 7.5, `abc`) fails before a source is opened.
- **The 5+ records rule is the same at every length.** It is about how many records a share stands on, not about time: 5 commits in a week are as many as 5 in a month. A short window simply names more kinds as not compared.
- **A kind that needs more days than the window has is named, never silently gone.** `quiet` (a project left 14+ days) and `note-return` (a topic returned to over 2+ weeks) cannot appear inside a window of 14 days or fewer; such a reading says "Not compared, a 7-day window cannot hold them (they need 14+ days to be seen): note-return, quiet." whenever their source has records there.
- **Claim ids, `om:numbers`, evidence, claim keys and answer markers are unchanged.** Window line ids carry no length (`win-moved-late` at 7 and at 30 days), so an answer about a kind of window line learns the same kind at any length; each line's key still holds the exact records it cites. At 30 days every line, text and key is what step 9 wrote (`test.js` checks).
- **`--date-order dmy|mdy|ymd` says how a chat export writes its dates.** Unsaid, a file whose dates are all ambiguous is read day-first as before, and stderr now names `--date-order mdy` as the way to say otherwise. Said, it is used for every all-ambiguous file, and stderr says it was. A file whose own dates contradict it (a `13/04` under `mdy`, a `04/13` under `dmy`, a year-first file under `dmy` / `mdy`, any file without a year first under `ymd`) fails loudly, names the file and a line, and nothing is written: never guessed, never half-read. Telegram and mail carry unambiguous times and ignore it.
- A different date order moves the dates of the messages it reads, so their citations and claim keys differ: the earlier keys were citing the wrong days.

Run:

```
node mirror.js --window 7 --me <your email> --notes ~/notes ~/repos/project-a
node mirror.js --date-order mdy --me "<your name>" --chat ~/Downloads/chats
```

## Where you were (step 14)
Until step 14 every record was read in one `--tz` (default: the machine's zone) for the whole history. Someone who travelled read a skewed `peak`, `late`, `weekend`, `meet-hours`, `msg-when`, and wrong day boundaries for `heavy-days` and `switching`. Decided 2026-12-07, from base facts: a record's zone can come only from what the record itself carries (no new permission, no lookup online, no guess).
- **A commit carries its zone.** `git log %aI` writes the author's own UTC offset: the clock of the machine the commit was made on. Each commit is now read at that offset. Known limit: a commit made on a machine set to UTC (a dev container, a server) reads at UTC; the reading names it, and `--one-tz` turns it off.
- **A sent mail carries its zone.** The `Date:` header ends in the sender's offset (`+0900`). `-0000` means "zone unknown" (RFC 5322 §3.3) and is never read as UTC.
- **A calendar event's TZID is whoever set it up, not where you were** (an invitation from New York carries New York). So a single TZID places no one. The one calendar signal of where you were is a **journey**: an event of yours (it passed the consent gate) that starts in one named zone and ends in another with a different offset, as Google, Outlook and Apple write a flight. From its end you are read in its end zone until the next journey; the journey itself starts where you were. Someone else's flight places no one.
- **What a journey moves:** your other calendar events and your chat messages (WhatsApp and Telegram carry no zone of their own: their times are converted with `--tz`, so the instant is right and a journey only changes the local hour and day). Commits and mail keep their own offset, which is direct evidence.
- **What stays in `--tz`:** everything with no journey before it; a floating calendar time (no TZID, no Z: a wall clock wherever you were, kept as written); notes (dated by day only, so they stay on their day).
- **Never silent.** A line whose records were read away from `--tz` says so (`(Asia/Hong_Kong; 10 of 20 read in the zone you were in)`), and the header counts records per source and each zone used. A reading where nothing moved is byte-for-byte what it was before step 14. `--one-tz` reads every record in `--tz`, as before; an unknown `--tz` now fails before anything is read.
- **Unchanged:** claim ids, `om:numbers`, evidence, claim keys and answer markers; record dates are not rewritten (only a zone is added after the consent gate). A reading made before step 14 still compares: a traveller's `peak` or `late` may show as moved the first time; that is the old one-zone reading being corrected, not a change in you.

## How you rest (step 16)
`--health` reads a fifth source: the owner's own **Apple Health export**, so sleep and steps are read beside when they work and write. Decided 2026-12-07, from base facts:
- **Which export, from what a person can make themselves.** Apple Health exports on the phone that already holds the data (Health app → your picture → Export All Health Data → `export.zip`), with no account action, no sign-up and no third-party tool, in one file whose every record carries its own UTC offset. That is the one health export most people can make today in a minute.
- **What is not read yet, and why.** Google Fit and Fitbit come through Google Takeout (an account action that takes hours to days, as mail did in step 8), in formats that differ between the two and are moving between accounts; Garmin's export is a request answered later by email; Oura's is a download from its web account; Samsung Health writes its own CSV set. Each is a parser into the same record shape, so each can come later without a second gate. They are named, not read.
- **What is never read.** Heart rate, HRV, blood oxygen, respiratory rate, ECGs, workouts and their routes (`workout-routes/*.gpx`: places), clinical records (`clinical-records/`, and `export_cda.xml`, which is never opened), the `<Me>` profile (date of birth, sex, blood type) and every other kind of record: counted as "never read", never parsed. In bed and awake spans are not sleep. A reading needs only hours asleep, when you fell asleep and woke, and steps per day.
- **A big file is streamed.** `export.xml` grows to hundreds of MB. It is read in 1 MB chunks, cut at newline bytes (never inside a UTF-8 character), one `<Record …>` line at a time; only sleep and step lines become records. `test.js` reads an 80 MB synthetic export with `fs.readFileSync` forbidden and checks the memory held stays small.

Run:

```
unzip ~/Downloads/export.zip -d ~/Downloads        # writes apple_health_export/export.xml
grep -o 'sourceName="[^"]*"' ~/Downloads/apple_health_export/export.xml | sort | uniq -c   # your devices and apps
node mirror.js --me <your email> --me "<Your Name>'s Apple Watch" --me "<Your Name>'s iPhone" --health ~/Downloads/apple_health_export ~/repos/project-a
```

**Health consent rule** (decided 2026-12-07; `test.js` fails if it breaks):
- An export is the owner's own: only the account holder can export it from their phone. Inside it, a record passes only when its **source** (the device or app the export names, `sourceName`) is a `--me` value, matched exactly as chat senders are (case, spaces and straight or curly apostrophe aside; a partial name never matches). Someone else's watch you wore, a family scale, an app syncing another person: dropped and only counted. An email alone names no device, so nothing passes, and the run fails loudly and says how to list the names.
- **No source name leaves the gate.** What leaves: nights (when you fell asleep, when you woke, minutes asleep) and days (a step count). A record in the future is not behaviour; a sleep under 3 h asleep is not read as a night. Both are counted.
- **Two of your devices never double-count.** Asleep spans from several of your devices are merged (spells less than 90 min apart are one sleep; overlaps count once). Steps: two of your devices count the same walk, so their steps are never summed; since step 19 each hour takes the higher device's count and the day adds the hours up (steps 16–18 took the higher day total; see step 19). Apple's own source priority is not in the export.
- **Times are where you were.** Each record carries its own offset (`2026-11-03 23:41:05 +0800`), so it is read at it (step 14): a night in London reads at London time, and the reading's "where you were" line counts health records apart. `--one-tz` reads them in `--tz`.
- **Cited by line.** A line cites `health:export.xml~<4 hex of the export's own date>:<line>` with the date: `sed -n '<line>p' export.xml` shows the record, so the owner can check every number.

The **rest** facet (an eighth, after love):
- `sleep`: nights read, median hours asleep, nights under 6 h, nights that began between 01:00 and 06:00, and the median time you fell asleep and woke.
- `steps`: days read, the median day, days under 5,000 steps.
- `rest-work` (cross-source): nights on which a commit or a message you sent came within the hour before you fell asleep, and median sleep on those nights against the others.
- `rest-meet` (cross-source): median sleep after days with four or more of your meetings against the other nights (the day a night belongs to turns at noon), when each side has 3+ nights.
- Interpretations, as questions, only past stated thresholds: `i-short` (10+ nights, 30%+ under 6 h), `i-still` (10+ days, 50%+ under 5,000 steps), `i-rest-work` (10+ nights, 5+ on each side, 30%+ of nights, and those nights 0.5 h+ shorter), `i-rest-meet` (0.75 h+ less sleep after crowded days).
- **Unchanged for every earlier kind:** claim ids, `om:numbers` shape, evidence, claim keys and answer markers. The new kinds are in `MEASURES`, so `## what moved` and `## over N days` compare them like any other: hours asleep moved at 0.5 h a night and raise a question at 1.5 h; shares as before. A window compares sleep kinds when each side has 5+ nights, `steps` when each has 5+ days.

## How you rest, from more devices (step 17)
`--health` now also reads a **Fitbit export** (Google Takeout) and a **Garmin export** (account data export), into the same nights and step days step 16 built, so a person without an iPhone sees the rest facet too. Decided 2026-12-07, from base facts:
- **Which first, from cost to the person, format stability and clock.** Fitbit's Takeout files (`Global Export Data/sleep-YYYY-MM-DD.json`, `steps-YYYY-MM-DD.json`, one file per 30 days) are the best-attested shape across years of public parsers, and Fitbit accounts are being moved into Google accounts (Fitbit sign-in ended 2026-05-19; unmigrated accounts are deleted from 2026-07-15), so people are making Takeouts now. Garmin's sleep file (`DI_CONNECT/DI-Connect-Wellness/*_sleepData.json`) has kept the same fields since at least 2019 and carries GMT timestamps. Both take time to arrive (Takeout hours to days; Garmin a link by email, 24 to 48 hours, up to 30 days), but that is a one-time cost and the export is the person's own.
- **What is not read yet, and why (step 17).** **Oura**: its web export is now a zip of CSVs whose headers Oura does not publish, and it can take up to 10 days; a parser written blind would guess. **Google Fit**: no sleep is confirmed in its Takeout, its APIs are being turned down and the app closes at the end of 2026, moving to Android's Health Connect. **Garmin steps**: the daily summaries (`DI-Connect-Aggregator/UDSFile_*.json`) have no documented step fields; Garmin publishes no data dictionary. These are named, not guessed; Oura and Health Connect are step 18.
- **What "source" means in an account export.** Apple's export names a device or app on every record, and an iPhone holds other people's synced devices, so step 16 asks the owner to name theirs. A Fitbit or Garmin export names no device: it is **one person's account**, exported by its holder. Passing it with `--health` is the owner saying it is theirs, as passing a notes folder is (step 4); its one source is the account, every sleep and step record in it passes, and your `--me` email is enough. Passing someone else's account export is the same act as passing someone else's notes folder: the mirror cannot tell, and the brief says so. Still one gate (`ownHealth`), no second one.
- **Each format's clock.** Fitbit sleep (`startTime: "2026-11-03T23:41:30.000"`) has no offset: it is wall clock in `--tz` (the night as the device showed it), moved by a calendar journey (step 14), as a chat export is. Fitbit per-minute steps (`"dateTime": "11/03/26 01:00:00"`) are UTC (the export writes per-minute steps and heart rate in UTC, sleep in local time); each minute is that instant, counted on its day in `--tz`. Garmin sleep (`sleepStartTimestampGMT`) is GMT: an instant, placed by `--tz` and journeys. None carries an offset of its own, so none is counted among records "read at the offset each carries"; a journey moves them and the reading's "where you were" line counts them with chat messages.
- **What is read.** Fitbit sleep: start, end, and `minutesAsleep` (not time in bed; a sleep under 3 h asleep is not a night). Fitbit steps: per-minute counts, summed per UTC hour inside the reader (a year is about 9,000 hourly sums, not 500,000 minutes); a minute with 0 steps is not a step. Garmin sleep: start, end, and minutes asleep = deep + light + REM seconds (awake and unmeasured are not sleep; an unconfirmed window carries none and is counted unreadable).
- **What is never opened.** Every other file in either export: heart rate, HRV, SpO2, calories, weight, exercise logs and their GPS, the profile (name, email, birth date), menstrual health, Garmin's UDSFile summaries and the rest. The folder is walked by file name only; those files are counted ("never opened") in the reading's header and never read. The sleep stages inside a Fitbit log (`levels`) are parsed with the file but never kept.
- **A big export, a file at a time.** A Takeout holds hundreds of these files. Each is read alone, reduced to its nights or hourly sums and let go before the next; a single file over 256 MB is refused. `test.js` reads a synthetic three-year Takeout (36 per-minute steps files, over 80 MB) and checks each file is read once, alone, and the memory held between files stays small.
- **Two exports of one night count once.** Every health export of one run is read together: an Apple Watch night and the same night on a Fitbit merge into one sleep (overlaps counted once, each at its own share asleep), and an hour both counted takes the higher count, never the sum, as two devices in one export do (step 19; the higher day total before it).
- **Cited by file and entry.** A line cites `health:sleep-2026-11-01.json~<4 hex>:<n>` with the date: `<n>` is the entry's 1-based place in the file's list (`jq '.[n-1]' sleep-2026-11-01.json` shows it). A Garmin file name carries the account's number (`…_123456789_sleepData.json`); in a citation any email and any run of 6+ digits that is not a date become `@…`.
- **No silent breakage.** A zip, a missing path, a folder with no export, a file that is not a list, or an account export with nothing readable stops the run and writes nothing; entries that cannot be read are counted on stderr.
- **Unchanged:** claim ids, `om:numbers`, evidence shape, claim keys, answer markers and `MEASURES`; the rest lines are the same lines.
- **Known rough edges.** No real Fitbit or Garmin export was at hand: the fixtures follow the shapes public parsers document; Fitbit steps being UTC rests on community reports, not a Fitbit statement (re-check against a real export with a known walk). Steps from two devices on one day still take the higher day count, never a per-hour maximum: changing it now would move `steps` numbers in `## what moved` for every earlier reading without the person's behaviour changing, so it waits for a stated method change. Fixed here: `--one-tz` now also resets the zone a Signal date with an offset carried (step 15).

Run:

```
unzip ~/Downloads/takeout-*.zip -d ~/Downloads        # writes Takeout/Fitbit/Global Export Data/
node mirror.js --me <your email> --health ~/Downloads/Takeout ~/repos/project-a
```

## How you rest, from Oura and Android (step 18)
`--health` now also reads an **Oura export** and Android's **Health Connect export**, into the same nights and step days, through the same one gate (`ownHealth`) and the same rest lines. Decided 2026-12-08, from base facts:
- **Headers found before any parser was written.** Oura does not publish its export's columns. A real Oura export published under CC BY 4.0 (Zenodo, doi 10.5281/zenodo.17411232; 2025-07-29 to 2025-10-13) shows them: `sleepmodel.csv` is `id;average_breath;…;bedtime_end;bedtime_start;day;…;time_in_bed;total_sleep_duration;type`, `;` between cells, JSON cells written unquoted, times like `2025-07-29T22:09:02.000-04:00`, durations in seconds, `type` one of `long_sleep`, `sleep`, `late_nap`. Its columns are Oura's API v2 sleep model, field for field. Open-source readers report older exports with `,` and quoted cells, and the name `sleep.csv` (sometimes with a date range); both are read. That dataset has no `dailyactivity.csv`: its `day` and `steps` columns rest on an open-source parser (Phibo) and on the API v2 daily_activity model that `sleepmodel.csv` follows, not on a real file. A file named like Oura's without these columns stops the run and names the missing column; nothing is guessed.
- **Oura: what is read, and each column's clock.** `sleepmodel.csv`: `bedtime_start` and `bedtime_end` carry the ring's own UTC offset, so each night is read at it (step 14), as an Apple record is; `total_sleep_duration` is seconds asleep (not `time_in_bed`). `type` `deleted` or `rest` is not sleep (counted with in-bed spans); a nap under 3 h is not a night, as before. `dailyactivity.csv`: `day` is a date with no clock, read as that day in `--tz` (at its noon, so a journey moves it as it moves a chat message), and `steps` its count. An Oura export is one person's account (step 17 rule): its one source is the account, and your `--me` email is enough. Every other file (heart rate, readiness, SpO2, temperature, stress, workouts, tags and the daily sleep scores) is never opened, only counted.
- **Health Connect: a database, and whether to read it.** Health Connect (Android 14 and later; Google Fit moves into it and closes at the end of 2026) exports itself: Settings → Health Connect → Backup and restore → Export, to a storage place the person chooses, as `Health Connect.zip` holding one SQLite file, `health_connect_export.db`, not encrypted. No CSV or JSON export exists. The rule "never read a database or call an API the person did not export from" draws its line at what the person exported, and step 15 drew the same line at `chat.db`: an app's live store, opened behind the person's back, is never read; a copy the person chose to take and hand over is their export. This file is the second kind, so it is **read**, read-only, through Node's own `node:sqlite` (built into Node 22.13 and later; still no dependency). On an older Node the run stops and says which Node it needs. Reading it means one more trust: the person is told, on the page and in the guide, that this one export is a database.
- **Health Connect: what is read.** Its schema is Health Connect's own and not published. The tables and columns read are the ones open-source readers query against real exports (Health Connect Studio, schema 26; recovery_tracker, schema 28): `sleep_session_record_table` (`start_time`, `end_time` in epoch ms; `start_zone_offset`, `end_zone_offset` in seconds; `app_info_id`), `sleep_stages_table` (`stage_type` 2 sleeping, 4 light, 5 deep, 6 REM are asleep; 1 awake, 3 out of bed, 7 awake in bed, 0 unknown are not), `steps_record_table` (`count`, `start_time`, `start_zone_offset`, `app_info_id`) and `application_info_table` (`app_name`, `package_name`). A database without them stops the run and names what is missing. A session with stages counts its asleep stages; one written with no stages is all asleep, as an Apple asleep span is; one whose stages hold no sleep is time in bed. Steps are summed per hour and per app inside the reader. Each record is read at the offset it carries; one with none is placed in `--tz`. Every other table (heart rate, weight, exercise and its route, medical records, read logs and the rest) is never read: only its row count is taken, so the header can say how much was left alone. No real export was at hand: the fixture follows those readers' queries.
- **Health Connect: whose records.** A phone gathers many apps, and some write another person's data (a family scale, a shared tablet's app), so the step 16 rule applies, not the account rule: a record passes only when the app that wrote it (`app_name`, else `package_name`) is a `--me` value. An email alone names no app, so nothing passes and the run says how to list them (`sqlite3 health_connect_export.db "select app_name, package_name from application_info_table"`). No app name leaves the gate. Two apps that counted the same walk take the higher count, never the sum, as two devices do (by the hour since step 19).
- **Cited by line or row.** An Oura line cites `health:sleepmodel.csv~<4 hex>:<line>` (`sed -n '<line>p' sleepmodel.csv`); a Health Connect line cites `health:health_connect_export.db~<4 hex>/sleep_session_record_table:<row>` (`sqlite3 health_connect_export.db "select * from sleep_session_record_table where rowid = <row>"`).
- **What is not read, and why (step 18).** **Google Fit**: its Takeout has no sleep file anyone can confirm, its APIs are turned down and its data moves into Health Connect, which is read instead. **Samsung Health**: its own export is a separate CSV set, but it can write into Health Connect (the person turns that on), so its sleep and steps arrive there and pass when the person names it.
- **Unchanged:** claim ids, `om:numbers`, evidence shape, claim keys, answer markers and `MEASURES`; the rest lines are the same lines; one gate, no second one. The CI now runs on Node 20 (a Health Connect export must stop the run loudly there), 22 and 24.
- **Known rough edges.** Oura's `dailyactivity.csv` header is not yet checked against a real file. Health Connect's schema can change with Android versions; the run then stops and names the missing table or column rather than guessing. Steps from two devices on one day took the higher day count, not a per-hour maximum: done in step 19.

Run:

```
unzip ~/Downloads/oura-export.zip -d ~/Downloads/oura        # Oura: Membership Hub, Export data
node mirror.js --me <your email> --health ~/Downloads/oura ~/repos/project-a
unzip ~/Downloads/"Health Connect.zip" -d ~/Downloads/hc       # Android: Health Connect, Backup and restore, Export
sqlite3 ~/Downloads/hc/health_connect_export.db "select app_name, package_name from application_info_table"   # your apps
node mirror.js --me <your email> --me "Samsung Health" --health ~/Downloads/hc ~/repos/project-a
```

## Steps counted once across devices (step 19)
Until step 19, when two of the owner's devices or apps counted one day, the day took the higher **day** total, never the sum. Step 19 merges them by the **hour**: each local hour takes the higher device's count, and the day adds the hours up. Decided 2026-12-08, from base facts:
- **How often two sources split a day.** Most often, not rarely. The commonest pair is a phone and a watch (Apple Health: iPhone + Apple Watch; Health Connect: a phone's own counter + a band's app). Both write their own step samples into the export, and each misses what the other was not carried for: the phone left on a desk through an afternoon walk, the watch on its charger in the morning. Apple itself merges them per interval by source priority, and that priority is not in the export. A day maximum then keeps only one device's share: a morning of 2,000 steps on the phone and an afternoon of 2,500 on the watch read as 2,500. The 5,000-step line (`steps`, `i-still`) sits exactly where that undercount bites, so the old method leaned toward "a low day" for anyone with two devices.
- **What an hour costs.** One number per source per local hour that holds steps. Ten years of a phone and a watch is under 200,000 numbers (a few MB), while a big Apple export already holds every step sample it read (millions); Fitbit and Health Connect are already summed per hour inside their readers. So the cost is small against what is held, and the export is still streamed.
- **Why an hour, not a minute.** An hour is the finest grain every hourly reader already gives (Fitbit and Health Connect sum per hour before the gate), so all sources merge at one grain. A sample is placed whole in the hour it starts in (Apple and Health Connect samples are minutes long). Finer would need re-reading minute files for little gain.
- **The bounds.** Hour-max is never below the old day maximum and never above the sum of the devices: it can only recover a walk one device missed, never count one walk twice. An hour both devices counted counts once.
- **Day-only sources.** Oura's `dailyactivity.csv` gives a total per day, no hours. It is not split into hours by guess: the day is the higher of the hour-merged count and each day-only total. An Oura ring and a phone on the same day: the ring's 8,000 wins over the phone's 5,700; the phone's 5,700 wins over a ring's 4,000.
- **A stated method change.** The same walking now gives a different (higher or equal) number, so a reading says how it counted: `om:numbers` carries `"steps-method":"hour-max"` whenever it has a `steps` line. A reading without the marker was made before step 19 and counted `day-max`. When the last reading counted by another method, `## what moved` does not compare `steps` and says so in both languages ("Method changed: not compared: steps and i-still" / 「方法已改，不作比較」); `i-still` rests on `steps` and is named with it. The run says it on stderr too. The next reading, made by the same method, compares again. An unknown method in a numbers line is refused, never guessed. The window section (step 9) compares two windows of one reading, one method, so it is unaffected.
- **Unchanged:** claim ids, the evidence shape, claim keys, answer markers and `MEASURES`. A day still cites the source that counted most that day, at its first record, so a day only one device counted cites exactly the record it cited before. Days whose count crosses 5,000 under the new method change which low days a line can cite; that is the behaviour the method describes, not a new key scheme.
- **Known rough edges.** Fitbit's hourly sums are UTC hours; in a zone with a half-hour offset (India, +05:30) one UTC hour spans two local hours and is placed in the one it starts in. An Apple sample that crosses an hour boundary is placed whole in its start hour.

## When you move (step 20)
Step 19 merged steps per local hour inside `ownHealth`, then kept only day totals. Step 20 lets the hours speak beside your meetings and commits: on a crowded meeting day, do you walk between meetings, or sit through it? Decided 2026-12-08, from base facts:
- **Is it worth it.** A day total cannot tell a day of 6,000 steps walked between meetings from a day of 6,000 steps walked before the first one and after the last. Meetings and commits already give each day a working span (step 2, step 1), and step 19 already holds the steps per local hour, so the line costs no new source, no new parser and no new gate: one more reading of what is already in memory. The question it raises ("is there room to stand up between meetings?") is one the owner can act on, which a low day total alone does not point at. So it ships.
- **What it measures.** For each day that has hours (below), its **working hours**: from the hour of your first meeting or commit that day to the hour your last meeting ends or your last commit falls (a one-hour meeting at 14:00 ends in the 14:00 hour), when that span is 3 hours or more (a lone commit says nothing about a working day). A **walked hour** is one with 250 steps or more, the hourly reminder line many trackers use (Fitbit's "250 steps an hour"): a convention, not a health claim, stated as such. Days with 4 or more of your meetings (the line `heavy-days` and `rest-meet` already use) are **crowded**; the rest are other working days. `move-meet` gives the share of working hours walked on each side, pooled (walked hours over working hours), when each side has 3+ days. Meetings are the ones `rest-meet` reads (with someone else, with a length).
- **What leaves the gate, and why it is still the owner's own.** A step day now leaves `ownHealth` with its 24 hour-merged counts beside its total (`hours`), the same numbers step 19 already added up, one per local hour. An hour profile is more behaviour than a day total: it says when you walked. It stays the owner's because it never leaves the run: `read` uses it to count walked hours and then drops it; it is never written to a reading, never put in `om:numbers` and never cited (a step day cites the same record it did). What a reading carries is two shares (`"move-meet":{"crowded":17,"other":50}`), numbers only, as every other kind. Nothing is sent: the mirror has no network code. `test.js` checks the rendered reading holds no hour profile and no hourly count.
- **Day-only days.** Oura's `dailyactivity.csv` gives a day total and no hours. A day whose count is a day-only total (Oura alone, or Oura higher than the hour-merged day) carries no `hours`: its walk is not placed in hours by guess, and the line says how many such days were left out ("1 day counted only as a day total (no hours, such as Oura's) is left out, never guessed" / 「1 日只有全日總數（無逐小時，如 Oura），不計入，從不推測。」). A day with no meeting or commit has no working hours and is left out too.
- **Interpretation, as a question.** `i-move-meet` only with 5+ days on each side and crowded days 15+ points below the others (the step 7 question threshold for shares): "On crowded meeting days you walk in fewer of your working hours than on other days. Worth asking whether those days leave room to stand up between meetings, and whether one of them could be held on foot."
- **Unchanged:** every earlier claim id, key, evidence shape and answer marker; `om:numbers` gains `move-meet` only; `steps-method` stays `hour-max` and is not touched (a day-max reading never had `move-meet`, so it is shown as in one reading only, never as a move). A window (step 9) counts `move-meet` from step days.
- **Known rough edges.** The hours carry step 19's placement: a sample crossing an hour is placed whole in its start hour, and Fitbit's UTC hours in a half-hour zone are placed in the local hour they start in. Splitting them would move walked hours for every earlier reading, so it waits for a stated method change: step 21. Working hours run from first to last record, so a long lunch inside them counts as working time.

## Your whole calendar (step 13)
Until step 13 only daily and weekly repeats expanded; any other rule counted once. A monthly 1:1, a quarterly review or a yearly offsite is time given each time it happened, so `meet-load`, `meet-hours`, `heavy-days`, `organised`, `focus-blocks` and `during` undercounted for anyone with such repeats. Decided 2026-12-07, from base facts:
- **Which rule parts, from how calendars really export them.** Google writes `FREQ=MONTHLY;BYDAY=2TU` or `BYMONTHDAY=15`, and `FREQ=YEARLY` with nothing else; Outlook writes `BYDAY=TU;BYSETPOS=2`, `BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1` (last weekday) and `FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=15`; Apple writes `BYDAY=-1FR` and `BYMONTH=3;BYDAY=2TU`; all three add `INTERVAL`, `COUNT`, `UNTIL` and sometimes `WKST`. So these expand: MONTHLY with BYMONTHDAY (negative too), BYDAY (plain or with an ordinal), BYSETPOS and BYMONTH; YEARLY with BYMONTH, BYMONTHDAY (no BYMONTH: that day of every month), BYDAY within BYMONTH and BYSETPOS; DAILY / WEEKLY as before, now with WKST (it decides which weeks an `INTERVAL=2` counts) and BYMONTH / BYMONTHDAY as filters. Each costs a few lines and is checked against the RFC 5545 examples in `test.js`.
- **Not expanded, and named:** BYWEEKNO, BYYEARDAY, BYHOUR / BYMINUTE / BYSECOND, HOURLY and finer, YEARLY BYDAY without BYMONTH ("the 20th Monday of the year"), RSCALE, EXRULE (deprecated), a malformed part, and an RDATE given as a date or a period on a timed event. None appears in what these calendars write for a person's own repeats; each would cost more than it counts. Such an event counts once (an RDATE: its readable dates are added) and stderr names the part and how many events used it: never guessed, never silently dropped. A rule part that used to be silently ignored on a daily / weekly rule (BYHOUR, BYSETPOS) is now named the same way.
- **Invalid dates are skipped, as RFC 5545 says.** The 31st in a 30-day month, Feb 30, Feb 29 in a common year, a 5th Friday in a month with four: that period has no instance; nothing moves to another day.
- **DTSTART is always the first instance** (RFC 5545), even when the rule would not pick its day; before step 13 a weekly rule whose BYDAY skipped DTSTART's day dropped it. Instances come at DTSTART's wall time in its own timezone (DST-safe), up to today; future instances are not behaviour. EXDATE and moved instances (RECURRENCE-ID) work as for weekly, and an EXDATE'd instance still counts toward COUNT.
- **A date-only UNTIL now ends the rule on that day.** Before step 13 it was ignored and the rule ran to today.
- **Unchanged:** the calendar consent rule (each instance passes or fails the gate as its event does; others' names, emails and titles never pass), claim ids, `om:numbers`, evidence, claim keys and answer markers. An expanded instance cites `cal:<file>#<uid>` and its own date, as weekly repeats do. A reading made before step 13 compares as before: its `meet-load` and other time numbers were the undercount, so `## what moved` may name a move there the first time; that is the old count being corrected, not a change in you.

## Open to everyone (step 5)
Decided 2026-12-07: **one downloadable file with a published SHA-256**, not an npm package. Base facts:
- The page already serves `mirror.js` (static Pages deploy from `main`), and `mirror.js` has no dependencies, so the file *is* the program: nothing to install.
- `npx openmirror` asks the npm registry on every run, executes code fetched at run time, and needs a published package (an outward-facing account action). A single file checked once against a hash does none of that.
- A checksum from the same site proves only that the download was not damaged, so the page also links the GitHub copy to compare against; the file is short enough to read before running.

Run:

```
curl -fsSLO https://openmirror.dawnstudio.app/mirror.js
curl -fsSLO https://openmirror.dawnstudio.app/mirror.js.sha256
shasum -a 256 -c mirror.js.sha256        # Linux: sha256sum -c mirror.js.sha256
node mirror.js                           # first run: prints the guide, reads nothing
node mirror.js --me <your email> [--ics <calendar.ics>] [--notes <folder>] [--chat <export.txt|result.json|sent.mbox>] [--since <reading>] [--care <file>] [--lang en|zh] [--health <export.xml|folder>] [--window <days>] [--date-order dmy|mdy|ymd] [--one-tz] [<repo> ...]
```

- **First run:** with no arguments (or `--help`) the mirror prints a short guide (sources, flags, where output goes, how to answer back) and reads nothing.
- **Consent gate first:** without `--me` it refuses before opening any source; an unknown option or a flag missing its value is an error, never guessed.
- **Shipped = tested:** `mirror.js.sha256` and the hash printed on the page must equal the SHA-256 of the `mirror.js` that `test.js` tests; `test.js` fails otherwise (after any change to `mirror.js`, update both).

## Owner feedback (step 3)
The owner answers the reading itself. Every line of a reading ends with `[ ] true · [ ] not-me`; tick one (or none, to skip) in any editor, then:

```
node mirror.js answer ~/.openmirror/readings/<date>-<time>-work.md
```

- **Stored locally only:** `~/.openmirror/answers/answers.json`, folder mode 700, file mode 600, refused inside any git tree (same fence as readings). `mirror.js` has no network code; `test.js` fails if any appears.
- **Stable identity:** an answer keys on the claim id + facet + the exact evidence it cites (sha256, 16 hex). A later reading with the same line shows "you answered … on <date>" and pre-ticks the box. Ticking both boxes on one line is refused; nothing is stored.
- **The mirror learns the person** (by claim kind = claim id):
  - marked `not-me` twice or more (and more often than `true`) → **held back**: moved to a `## held back` section at the end, each with "held back because you marked this kind of line (<id>) not-me on <dates>". Never dropped; answering `true` brings the kind back.
  - an interpretation marked `true` (at least as often as `not-me`) → its wording firms up ("You confirmed this kind of reading before.") and the line says why and when.
  - the reading's header counts answers stored, lines already judged, held back and confirmed. No silent filtering.
- Answers never add records, claims or people; the consent gate is unchanged. Learn and love lines carry the same boxes and learn the same way.

## Roadmap
1. Founding brief + first reading (how you work, from git). **Shipped 2026-12-06 — dogfooding.**
2. Second source: calendar export (ICS) → how you spend time. Same claim rules, readings merge. **Shipped 2026-12-07.**
3. Owner feedback: mark each line true / not-me; the mirror learns that person; feedback stays local. **Shipped 2026-12-07.**
4. Journals and notes → how you learn, how you love. Bridges: OpenAcademy (learning), OpenLove (love). **Shipped 2026-12-07.**
5. Open to everyone: one command, own machine, own copy. No account, no server holding records. **Shipped 2026-12-07** (one file + checksum).
6. Fourth source: the messages you sent (your own chat export). Only your own words pass; other people's messages, names and numbers are dropped and only counted. **Shipped 2026-12-07** (WhatsApp export → love facet).
7. Change over time: each reading compared with your last one (kept on your machine), saying what moved and what held. **Shipped 2026-12-07** (numbers behind each kind of line, compared against stated thresholds).
8. More of your own words: a Telegram desktop export (JSON) and your sent mail (mbox), plus chat exports with 上午/下午 times. Same messages consent rule. **Shipped 2026-12-07** (one gate, the same `msg-*` claims; mail answer times from the thread).
9. Your reading over a window: what moved in the last 30 days against the 30 before, not only whole history against whole history; two readings on one day kept apart. **Shipped 2026-12-07** (the same numbers on two equal windows inside one reading; every run kept as its own file).
10. Care in your own words: a list of care words you keep yourself (any language), so the love lines count what care sounds like when you write it, not a fixed English + 繁中 list. **Shipped 2026-12-07** (`~/.openmirror/care-words.txt` adds to the built-in list, never printed; a changed list is named by its fingerprint, never read as a move).
11. Your reading in your own language: the reading written in 繁中 as well as English (`--lang zh`), so the owner reads themself in the language they think in; claim ids, numbers and evidence unchanged, so answers and comparisons carry across languages. **Shipped 2026-12-07** (a flag, not a config file; every claim carries both texts; a line without its 繁中 text fails the run).
12. Your window and your dates: choose how long a window is (`--window`, not only 30 days), and say how a chat export with only ambiguous dates writes them (`--date-order`) instead of the mirror assuming day-first. **Shipped 2026-12-07** (a flag, not a stored default: window numbers are never stored or compared across readings; a file contradicting `--date-order` fails loudly).
13. Your whole calendar: monthly and yearly repeating events (`FREQ=MONTHLY` / `YEARLY`, `BYMONTHDAY`, `BYSETPOS` …) expanded up to today like daily and weekly ones, instead of counted once. **Shipped 2026-12-07** (the rule parts Google, Outlook and Apple write; anything else counts once and is named).
14. Where you were: when you travel, each record read in the timezone you were in, not one `--tz` for the whole history. **Shipped 2026-12-07** (a commit at its own offset, a sent mail at its Date header, a calendar journey moves events and chats; never looked up, always named; `--one-tz` for the old reading).
15. More of your own words, from more apps: Signal and Apple Messages (iMessage) exports through the same messages consent rule. **Shipped 2026-12-07** (what an open-source exporter the owner runs writes: imessage-exporter `.txt`, signal-export `data.json`; the mirror never opens either database; the exporter's "Me" is the owner).
16. How you rest: a fifth source, the owner's own health export, so sleep and activity are read beside when you work and write. Same gate: only the owner's own records, counted, never sent. **Shipped 2026-12-07** (Apple Health `export.xml`, streamed; only sleep and steps, only from the devices and apps you name; heart rate, routes and clinical records never read; a new rest facet, cross-read with commits, messages and meetings).
17. How you rest, from more devices: other health exports through the same health consent rule and the same rest lines, so a person without an iPhone sees how they rest too. **Shipped 2026-12-07** (Fitbit via Google Takeout and Garmin account exports, a file at a time; a whole account is the owner's; two exports of one night count once; Oura and Google Fit named, not read yet).
18. How you rest, from Oura and Android: Oura's export and Android's Health Connect through the same health consent rule and the same rest lines. **Shipped 2026-12-08** (Oura's sleepmodel.csv and dailyactivity.csv, headers checked against a real export; Health Connect's own exported database, read-only with Node's built-in node:sqlite, only from the apps you name; Google Fit not read, as it moves into Health Connect).
19. Steps counted once across devices: when two of your devices counted the same day, merge their steps by the hour, not the day, as a stated method change (a method marker in `om:numbers`), so a reading made before it still compares honestly. **Shipped 2026-12-08** (each local hour takes the higher device's count and the day adds them; a day-only total such as Oura's competes with the whole day; `steps-method: hour-max` in `om:numbers`; an older reading's steps named "method changed: not compared", in both languages).
20. When you move: the hours you walk, beside your meetings and commits, from the same hour-merged steps, so a day spent sitting through meetings is seen, not only a low day total. **Shipped 2026-12-08** (`move-meet`: the share of working hours, first meeting or commit to last, with 250+ steps, on days with 4+ meetings against other working days; the hours stay inside the run, only two shares reach a reading; day-only days left out and said).
21. Hours placed where they fell: a step sample that crosses an hour, and Fitbit's UTC hours in a half-hour timezone (India, +05:30), split across the local hours they cover, as a stated method change, so walked hours are right wherever you live.

## Dawn platform sync
- Shared layer: Dawn page design language and the shared Dawn Analytics module (anonymous pageviews only; nothing from a reading is ever sent).
- One owner per fact: the reading's only copy is the owner's file; the page STATUS is the only public status (README points to it).
- Bridges: OpenAcademy (how you learn: https://openacademy.dawnstudio.app/), OpenLove (how you love, now from notes and from the messages you sent: https://openlove.dawnstudio.app/), Dawn Studio shelf (dawnstudio.app). A bridge is a named hand-off of the owner's own reading, which the owner makes: every reading with learn or love lines ends with a `## bridges` section naming where each section can go. The mirror sends nothing; notes and messages are never copied to a server, Dawn's or anyone's.
- Rebuildable: no dependencies, one file (`mirror.js`), rules in `test.js`. Anyone runs it from the page with one download and a checksum (step 5); no Dawn account or server is involved.
- Over a window (step 9) keeps no copy at all: both windows are computed from the records of each run, and `om:numbers` is unchanged.
- Change over time (step 7) keeps no second copy: each reading carries its own numbers, and the next reading reads the last one where it already lies.
- The care list (step 10) has one owner: `~/.openmirror/care-words.txt` on the owner's machine; readings keep only its fingerprint, never a copy of its words.
- Language (step 11) keeps no state: a flag per run; both texts come from the same numbers in the same claim, so nothing is copied between languages.
- Window length and date order (step 12) keep no state either: flags per run. The window's numbers are never stored, and each reading names its own window length.
- Your whole calendar (step 13) keeps no state: repeats are expanded from the owner's own export each run; nothing new is stored.
- Where you were (step 14) keeps no state: each zone comes from the record itself (commit offset, mail Date header, calendar journey) each run; no place is stored, sent or looked up.
- More of your own words, from more apps (step 15) keeps no state: the owner's exporter writes the files, the mirror reads them each run through the one messages gate (`ownChat`) and the same `msg-*` claims; no second gate, no copy, and neither app's database is touched.
- How you rest (step 16) keeps no state: the owner's own export is streamed each run through one health gate (`ownHealth`); only nights and step days leave it, nothing is copied or stored, and no device name reaches a reading.
- How you rest, from more devices (step 17) keeps no state: the owner's own account exports are read each run, a file at a time, through the same one health gate (`ownHealth`) and the same rest lines; nothing is copied or stored, and an account number in a file name never reaches a reading.
- How you rest, from Oura and Android (step 18) keeps no state: the owner's own Oura and Health Connect exports are read each run, Health Connect's database read-only (nothing written beside it), through the same one health gate (`ownHealth`) and the same rest lines; no app name or account detail reaches a reading.
- Steps counted once across devices (step 19) keeps no state: hours are merged inside the one health gate (`ownHealth`) each run; a reading carries one fixed word about its method (`steps-method`), never a device's name or a count per device.
- When you move (step 20) keeps no state: the hour profile of each step day lives only inside the run, between the one health gate (`ownHealth`) and the reading; a reading carries two shares, never an hour or a count per hour.
- Answers (step 3) have one owner too: `~/.openmirror/answers/answers.json` on the owner's machine; each reading reads it, nothing copies it.
