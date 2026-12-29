#!/usr/bin/env node
/* OpenMirror — a private reading of how you work, spend time, learn and love, from the owner's own
 * records: git history (source 1), calendar exports, ICS (source 2), notes and journals (source 3),
 * the messages you sent, from your own chat export (source 4).
 *
 * Iron rules (from the founding page; test.js fails if any breaks):
 *  - Consent is the gate: only records authored by the owner are read. Anyone else's
 *    commits in the same repos are dropped before analysis and only counted.
 *  - Every claim cites the behaviour it rests on (evidence with commit ids and dates).
 *  - Interpretation is labelled as interpretation and names the observations it rests on.
 *  - Local-first, your own copy: the reading is written only to the owner's machine
 *    (default ~/.openmirror/readings, mode 600), never inside a repo, never uploaded.
 *
 * Calendar consent rule (decided 2026-12-07, tested in test.js): an event counts as the
 * owner's only when (a) the owner organised it and did not decline it, (b) it has no
 * organiser and no attendees (a personal entry in the owner's own file), or (c) the owner
 * is listed as an attendee with PARTSTAT=ACCEPTED. Tentative, needs-action, declined,
 * cancelled and future events are not behaviour: they are dropped and only counted.
 * Other people's emails never leave the gate; a kept event carries only a head-count.
 *
 * Owner feedback (step 3): each rendered line carries `[ ] true · [ ] not-me` boxes. Tick, then
 * `node mirror.js answer <reading file>` stores the answers in ~/.openmirror/answers (mode 600,
 * refused inside git trees, never sent). The next reading shows which lines were judged, holds back
 * (lists last, with the reason) any claim kind marked not-me twice, and raises the wording of
 * interpretations marked true. Every adjustment is printed on the line it changes.
 *
 * Notes and journals (step 4): `--notes <folder>` reads .md / .markdown / .txt files in the folder
 * the owner names (hidden folders skipped). Notes consent rule (tested in test.js): a note is the
 * owner's when it sits in that folder; inside it, quoted or pasted text (blockquotes, fenced blocks,
 * "…" / “…” / 「…」 spans, mail headers), email addresses and every @name are dropped at the gate and
 * only counted. A person is kept as an opaque id; no sentence of a note leaves the gate. The learn
 * facet counts #topics, returns to a topic, questions asked vs answered; love counts people (never
 * named) and words of care, and how they change. Each line cites note file + line + date.
 *
 * Messages you sent (step 6): `--chat <file|folder>` reads WhatsApp "Export chat" .txt files. Messages consent rule
 * (tested in test.js): only lines whose sender is the owner (a --me name / handle / number) pass; everyone else's
 * messages, names, numbers and media names are dropped and only counted, and a chat is an opaque id. Other people's
 * timestamps are used inside the gate only, to mark each of the owner's turns as starting or answering a
 * conversation (and how fast). The love facet reads: when you write, how fast you answer, whom you start with vs only
 * answer, half against half. Each line cites chat file (names masked) + line + date.
 *
 * More of your own words (step 8): `--chat` also reads a Telegram Desktop export (result.json; the owner's `from_id` or
 * `from` matches --me; cited by message id) and sent mail as mbox (a mail is the owner's when From: is a --me address;
 * recipients become a head-count; subject and body never leave the gate; quoted replies and signatures are cut before
 * words are counted; answer time from In-Reply-To / References against mail in the same file; a thread is one chat),
 * plus WhatsApp exports with 上午/下午 (午前/午後) times. Same messages consent rule, same gate, same msg-* claims.
 *
 * More of your own words, from more apps (step 15): `--chat` also reads Apple Messages as written by imessage-exporter
 * (`-f txt`) and Signal as written by signal-export (data.json). Neither app exports chats itself; the mirror never
 * opens chat.db or Signal's database. In these two formats the exporter's "Me" (from the is-from-me flag) is the owner;
 * replies, tapbacks, quotes, reactions and attachment names never count; the file or folder name (someone else's name)
 * never reaches a citation. Both are wall clock in --tz (a Signal date with an offset is read at it).
 *
 * How you rest (step 16): `--health <export.xml|folder>` streams the owner's own Apple Health export (never read whole). Only
 * sleep (asleep spans) and step counts are read, and only from sources (devices / apps, sourceName) the owner names with
 * --me; other sources are dropped and counted, no source name leaves the gate, and heart rate, workouts, routes, clinical
 * records and export_cda.xml are never read. Each record is read at its own UTC offset. The rest facet: sleep, steps, and
 * beside your work (rest-work) and meetings (rest-meet).
 *
 * How you rest, from more devices (step 17): `--health` also reads a Fitbit export (Google Takeout: sleep-*.json, steps-*.json)
 * and a Garmin export (*_sleepData.json), a file at a time; every other file is never opened. A whole account export is one
 * person's, so its records pass as the owner's (no device names). Fitbit sleep is wall clock in --tz; Fitbit steps and
 * Garmin sleep are UTC instants; all are placed by --tz and journeys. Exports of one night from two devices count once.
 * Fitbit after the move to Google accounts (step 43): a migrated account's Takeout writes no Global Export Data/; its
 * Health Fitness Data_GoogleData/UserSleeps_*.csv (a night per row, UTC instants and the wearer's offset) and Physical
 * Activity_GoogleData/steps_*.csv (UTC instants, a lane per data source) are read through the same gate instead.
 * How you rest, from Oura and Android (step 18): `--health` also reads an Oura export (sleepmodel.csv: sleep periods at the
 * ring's own offset; dailyactivity.csv: steps per day; a whole account is one person's) and Android's Health Connect export
 * (health_connect_export.db: the database the person exported, read-only through node:sqlite, Node 22.13+; only sleep and
 * steps from the apps named with --me pass). Every other file or table is never read.
 * Steps counted once across devices (step 19): two of the owner's devices on one day merge by the hour (each local hour
 * takes the higher device's count; the day adds them), not the day; a day-only total (Oura) competes with the whole day.
 * A stated method change: om:numbers carries `steps-method: hour-max`, and a reading without it (day-max, steps 16–18) is
 * named "method changed: not compared" for steps and i-still, in both languages.
 * When you move (step 20): a step day also carries its 24 hour-merged counts out of the gate, used inside the run only:
 * move-meet is the share of working hours (first meeting or commit to last) with 250+ steps on days with 4+ meetings
 * against other working days. Only the two shares reach a reading; a day-only day has no hours and is left out, said.
 * Hours placed where they fell (step 21): a step record with a span (Apple, Health Connect) is spread over the hours it
 * covers pro rata by time, and Fitbit's UTC minutes are summed per quarter hour, so each lands in its own local hour even
 * at +05:30. om:numbers says `steps-method: hour-split`; a reading counted hour-max (steps 19–20) is named "method
 * changed: not compared" for steps, i-still and move-meet, in both languages. Ids and keys are unchanged.
 * Your working day, with its breaks (step 22): working hours are first meeting or commit to last, less every hour wholly
 * inside a gap of 90+ minutes with neither (a lunch, an errand). om:numbers says `work-hours: breaks-90`; a reading
 * counted first-last (steps 20–21) is named "method changed: not compared" for move-meet. Ids and keys are unchanged.
 * Garmin's steps (step 23): a Garmin export's daily summaries (UDSFile_*.json: calendarDate, totalSteps) are read as
 * day totals, as Oura's are: a day total competes with the whole hour-merged day and has no hours (left out of
 * move-meet, said). Only a source is added: steps-method stays hour-split and no earlier reading is named "method changed".
 * Garmin's hours (step 24): the watch's monitoring FIT files (inside the export's UploadedFiles_*.zip, or loose *.fit)
 * are read with no dependency: the zip one entry at a time (Node's zlib), each FIT file's type first; only monitoring
 * files are decoded past it (activity files and their GPS routes never). Running counts per activity type become steps
 * per interval, spread over their hours (step 21) at the file's own offset, so a Garmin day has hours for move-meet. The
 * account stays one source; its own day total is the check (hours kept when they fall under it by less than 250).
 * Samsung Health (step 25): its own export (Download personal data: a folder of CSVs) is read for three files only:
 * pedometer_step_count (steps per interval, per device, at each row's own offset, spread over their hours), sleep
 * (sessions) and sleep_stage (awake stages taken off their session). A whole account is one person's (it passes), and
 * its devices stay separate sources inside it, so a phone and a watch merge by the hour, never summed. A night or a walk
 * that also came through Health Connect counts once. Only a source added: steps-method stays hour-split.
 * Withings (step 26): its own export (Health Mate web, Settings → Download my data: a zip of CSVs) is read for two
 * files only: raw_tracker_steps.csv (start, then lists of segment durations and their steps, at the row's own offset,
 * spread over each segment's hours) and sleep.csv (from, to; light + deep + REM asleep). The export names no device:
 * rows that overlap in time are two trackers, kept as two sources inside the account (merged by the hour, never summed).
 * Its day totals, workouts, stages, heart rate and weight are never opened. Only a source added: steps-method unchanged.
 * Zepp (step 27): its own export (Amazfit, Mi Band; Zepp or Zepp Life: Export data, a zip of CSVs, one folder per kind)
 * is read for three files only: ACTIVITY_MINUTE (steps per minute, wall time with no offset: placed by --tz and journeys),
 * ACTIVITY (Zepp's day total: it checks the minutes, as Garmin's does) and SLEEP (deep + light + REM asleep; start and
 * stop instants placed by --tz). The export names no device: a minute written twice is two trackers, kept as two sources
 * inside the account (merged by the hour, never summed). A SLEEP_<id>.csv is told from Oura's by its first line. Heart
 * rate, workouts, walks (ACTIVITY_STAGE), weight and the profile are never opened. Only a source added: steps-method unchanged.
 * Huawei Health (step 28): its own export (Huawei ID privacy centre → Request your data → Health; folders of JSON) is
 * read for two files only: sport per minute merged data.json (steps per minute, an instant placed by --tz; the same
 * minute twice is the phone and the watch, kept as two sources merged by the hour) and health detail data*.json,
 * streamed record by record, of which only PROFESSIONAL_SLEEP_* points are parsed (shallow, deep and REM asleep; wake
 * in the night; a nap never a night; a minute in a device's and the merged record kept once; a sub-user's never).
 * Heart rate, SpO2, stress, weight, workouts and routes are never parsed. Only a source added: steps-method unchanged.
 * Polar Flow (step 29): its own export (account.polar.com → Download your data; a flat zip of JSON) is read for two
 * kinds only: activity-<date>-<id>.json (steps per minute at wall time, placed by --tz and journeys; Polar's day total
 * checks them, as Garmin's does; a minute in two files is two trackers, kept as lanes merged by the hour) and
 * sleep_result*.json, streamed night by night (the hypnogram: NONREM1-3 and REM asleep, WAKE not; sleepStart and
 * sleepEnd at their own offset). Training sessions, routes, heart rate, PPI, recovery and scores are never opened.
 * Only a source added: steps-method unchanged.
 * Xiaomi Mi Fitness (step 30): its own export (account.xiaomi.com → Privacy → Manage your data → Mi Fitness; CSV files) is
 * read for one table only, hlth_center_fitness_data, streamed row by row: steps per minute (exact instants, at the row's
 * own timezone or --tz; each device kept apart and merged by the hour) and the night reports (deep, light and REM
 * asleep, awake not; a nap never a night). Heart rate and every other key are never parsed; day totals, workouts,
 * routes and device names are never opened. Only a source added: steps-method unchanged.
 * Whoop (step 31): its own export (the app → More → App Settings → Data Export; a link by email to CSV files) is read
 * for one file only, sleeps.csv (told by its first line), streamed row by row: each sleep's onset and wake, at the
 * cycle's own timezone or --tz, and its asleep minutes (or light + deep + REM). A row Whoop marks Nap is never a night.
 * The export holds no steps. physiological_cycles.csv (recovery, strain, heart rate, HRV, SpO2, skin temperature, and a
 * copy of each cycle's main sleep), workouts.csv and journal_entries.csv are never opened. Only a source added.
 * Step 47: a Spanish account's export (sueño.csv, Spanish columns: Inicio del sueño, Inicio de la vigilia, Duración del
 * sueño, Siesta …) is read by the same reader, through a table of the names seen per language (WH_LANGS), compared
 * without case or accents; any other language is not read, counted and said.
 * Step 48: French (sommeil.csv: Premiers signes de sommeil, Durée du sommeil, Sieste …) and Portuguese (sonos.csv:
 * Início do sono, Duração do sono, Sesta …) are read the same way, their names as an open reader prints them from real
 * exports (ryanbr/noop); German (Schlaf.csv, physiologische_zyklen.csv) was not: its headers were printed only folded.
 * Step 49: German (Schlaf.csv: Beginn des Schlafs, Schlafdauer (Min.), Dauer des REM-Schlafs (Min.), Nickerchen …) is
 * read the same way, its names as written by a reader of its owner's own real German export (DanielgFXch/DG-OS).
 * Google Fit (step 34): a Google Takeout of Fit is read for two kinds only: Daily activity metrics/<date>.csv (steps
 * per quarter hour, Google's own merge of the account's sources, at each row's own UTC offset or --tz) and All
 * Sessions/*_SLEEP.json (one sleep session a file: light, deep and REM asleep, awake not; no segments, the whole
 * session; Google Fit marks no nap, so under 3 hours is never a night). The day summary CSV, every other session,
 * All Data and Activities (workouts, routes) are never opened; calories, distance, heart rate and weight never read.
 * Only a source added: steps-method unchanged.
 * Google Fit's raw sleep (step 36): All Data/(raw|derived)_com.google.sleep.segment*.json, the stages a sleep app wrote
 * with no session, streamed a point at a time (stage 2, 4, 5, 6 asleep; 1 awake, 3 out of bed not), placed by --tz;
 * seen in a real export by an open reader (pottal-portal.com, 2024). A night also in a session or a second app counts
 * once in the one health gate; a nap never a night. Every other All Data file is still never opened. steps-method unchanged.
 * A Takeout in any language (step 35): Takeout names Fit's folders and columns in the account's language. Only names
 * seen in a real export are read, from a table (GF_LANGS), one entry per language, each with its source: English and
 * Spanish (Métricas de actividad diaria/<date>.csv, Hora de inicio, Recuento de pasos), matched without case or accents.
 * No other language has been seen: such a Takeout is not read, said. Only names widened: steps-method unchanged.
 * A Takeout in Japanese (step 38): its folder 日別のアクティビティ指標 is seen, its columns are not, so its <date>.csv is
 * told, not read (GF_UNSEEN): never opened, counted and said, with the way to a Takeout that is read. steps-method unchanged.
 * Google Fit's Japanese columns, looked for (step 51): a real Japanese day file's header is seen in part (開始時間 is Start
 * time, in a screenshot of the author's own 2025-01-22.csv, qiita.com/miler0528, 2025), its step column is not (the
 * header is cut off before it), so Japanese stays told, not read (GF_UNSEEN), now saying its step column is unseen.
 * Google Fit's sleep in activity segments (step 39): decided, not read. All Data's activity segments
 * (com.google.activity.segment, activity 72 sleep) are seen only by a file name in a real export (merge_activity_segments),
 * never a point of them nor a night held only there; Google writes a sleep as a session or as sleep stages, both read.
 * Never opened, counted. Nothing new read: steps-method unchanged.
 * Suunto reopened (step 40): decided, still not read. Suunto's data export (Account settings, Export data: a zip of
 * folders, workouts as FIT and GPX, the rest JSON) is reported by its owners, but no open reader, post or Suunto page
 * shows a file of its sleep, its names or its keys; Suunto's cloud API (not public) is no export. Nothing guessed:
 * its JSON, NDJSON and GPX are never opened, counted; a workout .fit by its type only. steps-method unchanged.
 *
 * Change over time (step 7): each reading ends with `## what moved`, comparing the numbers behind each kind of line
 * (claim id) with the owner's last reading in the same folder (or `--since <reading>`): moved past a stated threshold,
 * or held. Interpretations only past a higher threshold, as questions. A reading stores its own numbers in one
 * `<!-- om:numbers -->` line: numbers only, so the comparison keeps no names, tags, projects or sentences.
 *
 * Over a window (step 9): each reading also has `## over 30 days`: the same numbers (MEASURES) computed on the
 * records of the last 30 days and of the 30 before, inside this one reading, from the same sources, with the same
 * thresholds. It needs no earlier reading, and two windows of one run never differ because the sources differ. A kind
 * is compared only when each window holds 5+ of its source's records; the rest are named. Readings are written as
 * `<date>-<HHMMSS>-work.md` (UTC), never over an earlier one; the newest is the one the next reading compares with.
 *
 * Your window and your dates (step 12): `--window <days>` (7–365, default 30) sets how long each of the two windows
 * is; a flag, not a stored default, since window numbers are never stored or compared across readings (om:numbers
 * stays whole history), and every window line names its own windows. The 5+ records rule holds at every length; a
 * kind that cannot be seen inside a short window (quiet, note-return need 14+ days) is named, never "held" at zero.
 * `--date-order dmy|mdy|ymd` says how a chat export writes its dates; a file whose own dates contradict it fails.
 *
 * Care in your own words (step 10): the love lines count words of care from a list the owner may keep in
 * ~/.openmirror/care-words.txt (or `--care <file>`; `node mirror.js care` writes a starter, mode 600), added to the
 * built-in EN + 繁中 list (`-word` takes one out, `!only` uses yours alone). Refused inside a git tree; its words never
 * appear in a reading or in om:numbers (only a 12-hex fingerprint), so a changed list is named, never read as a move.
 *
 * Your reading in your own language (step 11): `--lang zh` writes the reading in 繁中 (HK wording); `en` is the default.
 * Every claim carries both texts; only the words change. Claim ids, om:numbers, evidence, claim keys and the answer
 * markers are language-free, so answers pre-tick and `## what moved` compares across a language switch.
 *
 * Open to everyone (step 5): one file, no dependencies, no install, no network code. Download it with its
 * SHA-256 (mirror.js.sha256, also printed on the public page), check it, run it. `node mirror.js` with no
 * arguments prints a short guide (sources, flags, where output goes); without --me nothing is opened.
 *
 * No dependencies. `node mirror.js --me <email|name> [--me ...] [--ics <file.ics> ...] [--notes <folder> ...] [--chat <export.txt|result.json|sent.mbox|data.json|folder> ...] [--health <export.xml|Takeout|Garmin, Oura, Samsung Health, Withings, Zepp, Huawei Health, Polar, Mi Fitness or Whoop folder|Google Fit Takeout|health_connect_export.db> ...] [--answers <dir>] [--since <reading>] [--care <file>] [--lang en|zh] [--window <days>] [--date-order dmy|mdy|ymd] [<repo> ...]`
 *                  `node mirror.js answer <reading file> [--answers <dir>]`   `node mirror.js care [--care <file>]`
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { execFileSync } = require('child_process');

const KINDS = ['observation', 'interpretation'];
const FACETS = ['rhythm', 'focus', 'arc', 'blind-spot', 'time', 'learn', 'love', 'rest', 'window', 'change'];  // window = '## over N days' (step 9; N = --window, step 12): the last N days vs the N before; change = '## what moved' (step 7): a comparison with your last reading, not a facet of you
const SEP = '\x1f';
const ANSWERS = ['true', 'not-me'];
const HOLD_AFTER = 2; // a claim kind marked not-me this many times (and more often than true) is held back

// ---- record source: git -------------------------------------------------------
function gitLog(repo) {
  const out = execFileSync('git', ['-C', repo, 'log', '--all', '--no-merges',
    '--format=%H' + SEP + '%aI' + SEP + '%ae' + SEP + '%s'], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] });
  const name = path.basename(path.resolve(repo));
  return out.split('\n').filter(Boolean).map(line => {
    const [sha, date, email, subject] = line.split(SEP);
    return { repo: name, sha, date, email: (email || '').toLowerCase(), subject: subject || '' };
  });
}

// ---- record source: calendar (ICS) -------------------------------------------
// Parses an RFC 5545 export into raw occurrences. Raw records still carry organiser and
// attendee emails; ownRecords() is the only place that sees them, and it strips them.
function validTz(tz) { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch (e) { return false; } }
// Outlook's Windows zone names → IANA: Unicode CLDR 49.1 windowsZones.xml, its world ("001") rows; `~` = ' Standard Time'.
// Copyright © Unicode, Inc., Unicode License v3 (https://www.unicode.org/license.txt).
const WINDOWS_ZONES = new Map((
  'Dateline~=Etc/GMT+12|UTC-11=Etc/GMT+11|Aleutian~=America/Adak|Hawaiian~=Pacific/Honolulu|Marquesas~=Pacific/Marquesas|Alaskan~=America/Anchorage|' +
  'UTC-09=Etc/GMT+9|Pacific Standard Time (Mexico)=America/Tijuana|UTC-08=Etc/GMT+8|Pacific~=America/Los_Angeles|US Mountain~=America/Phoenix|' +
  'Mountain Standard Time (Mexico)=America/Mazatlan|Mountain~=America/Denver|British Columbia~=America/Vancouver|Yukon~=America/Whitehorse|' +
  'Alberta~=America/Edmonton|Central America~=America/Guatemala|Central~=America/Chicago|Easter Island~=Pacific/Easter|' +
  'Central Standard Time (Mexico)=America/Mexico_City|Canada Central~=America/Regina|Manitoba~=America/Winnipeg|SA Pacific~=America/Bogota|' +
  'Eastern Standard Time (Mexico)=America/Cancun|Eastern~=America/New_York|Haiti~=America/Port-au-Prince|Cuba~=America/Havana|' +
  'US Eastern~=America/Indianapolis|Turks And Caicos~=America/Grand_Turk|Paraguay~=America/Asuncion|Atlantic~=America/Halifax|Venezuela~=America/Caracas|' +
  'Central Brazilian~=America/Cuiaba|SA Western~=America/La_Paz|Pacific SA~=America/Santiago|Newfoundland~=America/St_Johns|Tocantins~=America/Araguaina|' +
  'E. South America~=America/Sao_Paulo|SA Eastern~=America/Cayenne|Argentina~=America/Buenos_Aires|Greenland~=America/Godthab|' +
  'Montevideo~=America/Montevideo|Magallanes~=America/Punta_Arenas|Saint Pierre~=America/Miquelon|Bahia~=America/Bahia|UTC-02=Etc/GMT+2|' +
  'Azores~=Atlantic/Azores|Cape Verde~=Atlantic/Cape_Verde|GMT~=Europe/London|Greenwich~=Atlantic/Reykjavik|Sao Tome~=Africa/Sao_Tome|' +
  'Morocco~=Africa/Casablanca|W. Europe~=Europe/Berlin|Central Europe~=Europe/Budapest|Romance~=Europe/Paris|Central European~=Europe/Warsaw|' +
  'W. Central Africa~=Africa/Lagos|Jordan~=Asia/Amman|GTB~=Europe/Bucharest|Middle East~=Asia/Beirut|Egypt~=Africa/Cairo|E. Europe~=Europe/Chisinau|' +
  'Syria~=Asia/Damascus|West Bank~=Asia/Hebron|South Africa~=Africa/Johannesburg|FLE~=Europe/Kiev|Israel~=Asia/Jerusalem|South Sudan~=Africa/Juba|' +
  'Kaliningrad~=Europe/Kaliningrad|Sudan~=Africa/Khartoum|Libya~=Africa/Tripoli|Namibia~=Africa/Windhoek|Arabic~=Asia/Baghdad|Turkey~=Europe/Istanbul|' +
  'Arab~=Asia/Riyadh|Belarus~=Europe/Minsk|Russian~=Europe/Moscow|E. Africa~=Africa/Nairobi|Iran~=Asia/Tehran|Arabian~=Asia/Dubai|' +
  'Astrakhan~=Europe/Astrakhan|Azerbaijan~=Asia/Baku|Russia Time Zone 3=Europe/Samara|Mauritius~=Indian/Mauritius|Saratov~=Europe/Saratov|' +
  'Georgian~=Asia/Tbilisi|Volgograd~=Europe/Volgograd|Caucasus~=Asia/Yerevan|Afghanistan~=Asia/Kabul|West Asia~=Asia/Tashkent|' +
  'Ekaterinburg~=Asia/Yekaterinburg|Pakistan~=Asia/Karachi|Qyzylorda~=Asia/Qyzylorda|India~=Asia/Calcutta|Sri Lanka~=Asia/Colombo|Nepal~=Asia/Katmandu|' +
  'Central Asia~=Asia/Bishkek|Bangladesh~=Asia/Dhaka|Omsk~=Asia/Omsk|Myanmar~=Asia/Rangoon|SE Asia~=Asia/Bangkok|Altai~=Asia/Barnaul|' +
  'W. Mongolia~=Asia/Hovd|North Asia~=Asia/Krasnoyarsk|N. Central Asia~=Asia/Novosibirsk|Tomsk~=Asia/Tomsk|China~=Asia/Shanghai|' +
  'North Asia East~=Asia/Irkutsk|Singapore~=Asia/Singapore|W. Australia~=Australia/Perth|Taipei~=Asia/Taipei|Ulaanbaatar~=Asia/Ulaanbaatar|' +
  'Aus Central W.~=Australia/Eucla|Transbaikal~=Asia/Chita|Tokyo~=Asia/Tokyo|North Korea~=Asia/Pyongyang|Korea~=Asia/Seoul|Yakutsk~=Asia/Yakutsk|' +
  'Cen. Australia~=Australia/Adelaide|AUS Central~=Australia/Darwin|E. Australia~=Australia/Brisbane|AUS Eastern~=Australia/Sydney|' +
  'West Pacific~=Pacific/Port_Moresby|Tasmania~=Australia/Hobart|Vladivostok~=Asia/Vladivostok|Lord Howe~=Australia/Lord_Howe|' +
  'Bougainville~=Pacific/Bougainville|Russia Time Zone 10=Asia/Srednekolymsk|Magadan~=Asia/Magadan|Norfolk~=Pacific/Norfolk|Sakhalin~=Asia/Sakhalin|' +
  'Central Pacific~=Pacific/Guadalcanal|Russia Time Zone 11=Asia/Kamchatka|New Zealand~=Pacific/Auckland|UTC+12=Etc/GMT-12|Fiji~=Pacific/Fiji|' +
  'Chatham Islands~=Pacific/Chatham|UTC+13=Etc/GMT-13|Tonga~=Pacific/Tongatapu|Samoa~=Pacific/Apia|Line Islands~=Pacific/Kiritimati').split('|').map(x => x.replace('~', ' Standard Time').split('=')).map(([w, z]) => [w.toLowerCase(), z]));
// A TZID → the zone to read it in: a name this machine knows, a Windows name, or the rules the file itself gives in a
// VTIMEZONE (`zones`, from fileZones); null when none of them has it.
function zoneOf(id, zones) {
  if (validTz(id)) return id;
  const w = WINDOWS_ZONES.get(id.toLowerCase());
  return w && validTz(w) ? w : (zones && zones.get(id)) || null;
}
// tz: an IANA name, or a zone of its own rules, { offset: ms → offset in ms } (fileZones)
function tzOffset(ms, tz) {
  if (tz.offset) return tz.offset(ms);
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const p = {};
  for (const x of f.formatToParts(new Date(ms))) p[x.type] = x.value;
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
}
function wallToUtc(w, tz) { // wall clock in tz → epoch ms (DST-safe: re-check the offset once)
  const guess = Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi, w.s);
  if (tz === 'UTC') return guess;
  const o1 = tzOffset(guess, tz), t = guess - o1, o2 = tzOffset(t, tz);
  return o1 === o2 ? t : guess - o2;
}
function splitOutsideQuotes(str, ch, once) {
  const out = [];
  let cur = '', q = false;
  for (let i = 0; i < str.length; i++) {
    const c = str[i];
    if (c === '"') q = !q;
    if (c === ch && !q && !(once && out.length)) { out.push(cur); cur = ''; continue; }
    cur += c;
  }
  out.push(cur);
  return out;
}
function parseProp(line) {
  const [head, ...rest] = splitOutsideQuotes(line, ':', true);
  const [name, ...ps] = splitOutsideQuotes(head, ';');
  const params = {};
  ps.forEach(x => { const i = x.indexOf('='); if (i > 0) params[x.slice(0, i).toUpperCase()] = x.slice(i + 1).replace(/^"|"$/g, ''); });
  return { name: name.toUpperCase(), params, value: rest.join(':') };
}
function parseDT(value, params, defTz, zones) {
  if ((params && params.VALUE === 'DATE') || /^\d{8}$/.test(String(value).trim())) return { allDay: true };
  const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)(Z?)$/.exec(String(value).trim());
  if (!m) return null;
  const id = !m[7] && params && params.TZID, zone = id ? zoneOf(id, zones) : null;
  const tz = m[7] ? 'UTC' : zone || defTz; // a TZID nothing explains: read in the owner's timezone, and counted
  const w = { y: +m[1], mo: +m[2], d: +m[3], h: +m[4], mi: +m[5], s: +m[6] };
  // zoneFrom (step 14): 'utc' (…Z), 'tzid' (a TZID with a zone name this machine knows), 'file' (the file's own rules),
  // 'unknown' (a TZID nothing explains), or 'floating' (no zone: a wall clock wherever you are)
  const zoneFrom = m[7] ? 'utc' : !id ? 'floating' : !zone ? 'unknown' : zone.offset ? 'file' : 'tzid';
  return { w, tz, ms: wallToUtc(w, tz), zoneFrom };
}
function parseDuration(v) {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(String(v || '').trim());
  if (!m) return null;
  const ms = ((+m[2] || 0) * 7 * 864e5) + ((+m[3] || 0) * 864e5) + ((+m[4] || 0) * 36e5) + ((+m[5] || 0) * 6e4) + ((+m[6] || 0) * 1e3);
  return m[1] === '-' ? -ms : ms;
}
const DOW = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
// Which RRULE parts are expanded (step 13). Chosen from how calendars export repeats: Google, Outlook and Apple write
// DAILY / WEEKLY with BYDAY, MONTHLY with BYMONTHDAY (incl. -1), BYDAY with an ordinal (2TU, -1FR) or BYDAY + BYSETPOS,
// YEARLY with BYMONTH + BYMONTHDAY / BYDAY, and INTERVAL, COUNT, UNTIL, WKST anywhere. Anything else (BYWEEKNO,
// BYYEARDAY, BYHOUR, BYMINUTE, BYSECOND, HOURLY and finer, YEARLY BYDAY without BYMONTH, RSCALE) is rare in those
// exports: the event counts once and the part is named, never guessed.
const RR_PARTS = {
  DAILY: ['BYDAY', 'BYMONTH', 'BYMONTHDAY'],
  WEEKLY: ['BYDAY', 'BYMONTH'],
  MONTHLY: ['BYDAY', 'BYMONTHDAY', 'BYSETPOS', 'BYMONTH'],
  YEARLY: ['BYDAY', 'BYMONTHDAY', 'BYSETPOS', 'BYMONTH'],
};
const RR_COMMON = ['FREQ', 'INTERVAL', 'COUNT', 'UNTIL', 'WKST'];
function intList(v, hi) { // "1,-1,15" → [1, -1, 15]; null if any item is 0, out of ±hi, or not a number
  const xs = String(v).split(',').map(s => s.trim());
  if (!xs.every(s => /^[+-]?\d{1,3}$/.test(s))) return null;
  const n = xs.map(Number);
  return n.every(x => x !== 0 && Math.abs(x) <= hi) ? n : null;
}
// Reads an RRULE into what occurrences() expands; `gap` names the first part it does not expand.
function parseRule(rr) {
  const freq = rr.FREQ;
  if (!RR_PARTS[freq]) return { gap: 'FREQ=' + (freq || '(none)') };
  for (const k of Object.keys(rr)) if (RR_COMMON.indexOf(k) === -1 && RR_PARTS[freq].indexOf(k) === -1) return { gap: k + ' in ' + freq };
  const r = { freq, interval: 1, count: Infinity, wkst: 1 };
  if (rr.INTERVAL !== undefined) { if (!/^\d+$/.test(rr.INTERVAL) || +rr.INTERVAL < 1) return { gap: 'INTERVAL=' + rr.INTERVAL }; r.interval = +rr.INTERVAL; }
  if (rr.COUNT !== undefined) { if (!/^\d+$/.test(rr.COUNT)) return { gap: 'COUNT=' + rr.COUNT }; r.count = +rr.COUNT; }
  if (rr.WKST !== undefined && (r.wkst = DOW.indexOf(String(rr.WKST).toUpperCase())) < 0) return { gap: 'WKST=' + rr.WKST };
  if (rr.BYDAY !== undefined) {
    r.byday = [];
    for (const x of String(rr.BYDAY).split(',')) {
      const m = /^([+-]?\d{1,2})?(SU|MO|TU|WE|TH|FR|SA)$/i.exec(x.trim());
      if (!m || (m[1] && (+m[1] === 0 || Math.abs(+m[1]) > 5))) return { gap: 'BYDAY=' + rr.BYDAY };
      if (m[1] && freq !== 'MONTHLY' && freq !== 'YEARLY') return { gap: 'BYDAY=' + rr.BYDAY + ' in ' + freq };
      r.byday.push({ ord: m[1] ? +m[1] : 0, dow: DOW.indexOf(m[2].toUpperCase()) });
    }
    if (freq === 'YEARLY' && rr.BYMONTH === undefined) return { gap: 'BYDAY without BYMONTH in YEARLY' };
  }
  if (rr.BYMONTHDAY !== undefined && !(r.bymonthday = intList(rr.BYMONTHDAY, 31))) return { gap: 'BYMONTHDAY=' + rr.BYMONTHDAY };
  if (rr.BYMONTH !== undefined && (!(r.bymonth = intList(rr.BYMONTH, 12)) || r.bymonth.some(x => x < 0))) return { gap: 'BYMONTH=' + rr.BYMONTH };
  if (rr.BYSETPOS !== undefined && !(r.bysetpos = intList(rr.BYSETPOS, 366))) return { gap: 'BYSETPOS=' + rr.BYSETPOS };
  r.until = rr.UNTIL;
  return { rule: r };
}
const daysIn = (y, mo) => new Date(Date.UTC(y, mo, 0)).getUTCDate(); // mo 1-12
// The days of one month a MONTHLY / YEARLY rule picks (RFC 5545: BYMONTHDAY and BYDAY each expand; both → only the
// days in both; neither → DTSTART's day). An invalid date (the 31st in a 30-day month, Feb 30, Feb 29 in a common
// year) is skipped, as RFC 5545 says: never moved to another day.
function monthDays(y, mo, r, startDay) {
  const n = daysIn(y, mo);
  let md = null, bd = null;
  if (r.bymonthday) md = r.bymonthday.map(x => x > 0 ? x : n + 1 + x).filter(d => d >= 1 && d <= n);
  if (r.byday) {
    bd = [];
    const first = new Date(Date.UTC(y, mo - 1, 1)).getUTCDay();
    for (const { ord, dow } of r.byday) {
      const all = [];
      for (let d = 1 + (dow - first + 7) % 7; d <= n; d += 7) all.push(d);
      if (!ord) bd.push(...all);
      else { const d = ord > 0 ? all[ord - 1] : all[all.length + ord]; if (d) bd.push(d); } // no 5th Friday → none
    }
  }
  return (md && bd ? md.filter(d => bd.indexOf(d) !== -1) : md || bd || (startDay <= n ? [startDay] : [])).sort((a, b) => a - b);
}
// Expands a repeat up to `untilMs`, each instance at DTSTART's wall time in DTSTART's own timezone (DST-safe).
// DTSTART is the first instance and none comes before it; EXDATE'd and moved instances (`skip`) still count toward
// COUNT (RFC 5545).
// A rule with a part this does not expand → its first instance only, and `gap` names the part.
function occurrences(start, rr, untilMs, skip) {
  if (!rr) return { list: skip.has(start.ms) ? [] : [start.ms], expanded: true };
  const { rule: r, gap } = parseRule(rr);
  if (!r) return { list: [start.ms], expanded: false, gap };
  let ruleEnd = Infinity;
  if (r.until !== undefined) {
    const u = parseDT(r.until, {}, start.tz), m = /^(\d{4})(\d\d)(\d\d)$/.exec(String(r.until).trim());
    if (u && u.ms !== undefined) ruleEnd = u.ms;
    else if (m) ruleEnd = wallToUtc({ y: +m[1], mo: +m[2], d: +m[3], h: 23, mi: 59, s: 59 }, start.tz); // a date UNTIL: through that day
    else return { list: [start.ms], expanded: false, gap: 'UNTIL=' + r.until };
  }
  // RFC 5545: DTSTART always counts as the first instance, even when the rule would not pick its day.
  const list = skip.has(start.ms) ? [] : [start.ms];
  let n = 1, done = false;
  const emit = (y, mo, d) => { // one candidate day, in order; marks done once the rule, its COUNT or today is past
    const ms = wallToUtc({ y, mo, d, h: start.w.h, mi: start.w.mi, s: start.w.s }, start.tz);
    if (ms <= start.ms) return;
    if (ms > ruleEnd || ms > untilMs || n >= r.count) { done = true; return; }
    n++;
    if (!skip.has(ms)) list.push(ms);
  };
  const base = Date.UTC(start.w.y, start.w.mo - 1, start.w.d), startDow = new Date(base).getUTCDay();
  if (r.freq === 'DAILY' || r.freq === 'WEEKLY') {
    const days = r.byday ? r.byday.map(x => x.dow) : null;
    for (let i = 0; !done && i < 40000; i++) {
      const day = new Date(base + i * 864e5), dow = day.getUTCDay(), y = day.getUTCFullYear(), mo = day.getUTCMonth() + 1, d = day.getUTCDate();
      let hit;
      if (r.freq === 'DAILY') hit = i % r.interval === 0 && (!days || days.indexOf(dow) !== -1);
      else hit = Math.floor((i + (startDow - r.wkst + 7) % 7) / 7) % r.interval === 0 && (days ? days.indexOf(dow) !== -1 : dow === startDow);
      if (hit && r.bymonth) hit = r.bymonth.indexOf(mo) !== -1;
      if (hit && r.bymonthday) hit = r.bymonthday.some(x => (x > 0 ? x : daysIn(y, mo) + 1 + x) === d);
      if (hit) emit(y, mo, d);
    }
    return { list, expanded: true };
  }
  for (let p = 0; !done && p < 2400; p += r.interval) { // p: months (MONTHLY) or years (YEARLY) after DTSTART's
    const set = [];
    let y;
    if (r.freq === 'MONTHLY') {
      const t = start.w.mo - 1 + p, mo = t % 12 + 1;
      y = start.w.y + Math.floor(t / 12);
      if (!r.bymonth || r.bymonth.indexOf(mo) !== -1) monthDays(y, mo, r, start.w.d).forEach(d => set.push({ y, mo, d }));
    } else {
      y = start.w.y + p;
      const months = r.bymonth ? r.bymonth.slice().sort((a, b) => a - b) : r.bymonthday ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] : [start.w.mo];
      months.forEach(mo => monthDays(y, mo, r, start.w.d).forEach(d => set.push({ y, mo, d })));
    }
    const uniq = set.filter((x, i) => !i || x.mo !== set[i - 1].mo || x.d !== set[i - 1].d);
    const picked = r.bysetpos ? [...new Set(r.bysetpos.map(q => uniq[q > 0 ? q - 1 : uniq.length + q]).filter(Boolean))]
      .sort((a, b) => a.mo * 100 + a.d - (b.mo * 100 + b.d)) : uniq;
    for (const x of picked) { emit(x.y, x.mo, x.d); if (done) break; }
    if (Date.UTC(y, 0, 1) > untilMs) break; // a rule that picks no day at all (Feb 30) stops at today, not at the cap
  }
  return { list, expanded: true };
}

// The zones a file defines itself (VTIMEZONE, RFC 5545 §3.6.5): TZID → { offset }. Each STANDARD / DAYLIGHT part says when
// its offset starts, in the wall clock of the offset before it. A zone with any part not read whole is left out, never
// half-applied: its events are then counted as having an unknown zone.
function fileZones(lines, untilMs) {
  const zones = new Map();
  let id = null, parts = null, part = null;
  for (const line of lines) {
    if (/^BEGIN:VTIMEZONE$/i.test(line)) { id = null; parts = []; part = null; }
    else if (!parts) continue;
    else if (/^END:VTIMEZONE$/i.test(line)) {
      const z = id && !zones.has(id) && zoneRules(parts, untilMs);
      if (z) zones.set(id, z);
      parts = null;
    } else if (/^BEGIN:(STANDARD|DAYLIGHT)$/i.test(line)) parts.push(part = []);
    else if (/^END:/i.test(line)) part = null;
    else if (part) part.push(parseProp(line));
    else { const p = parseProp(line); if (p.name === 'TZID') id = p.value; }
  }
  return zones;
}
function zoneRules(parts, untilMs) {
  const starts = []; // [instant, offset from then on, offset before]
  for (const props of parts) {
    const one = n => (props.find(p => p.name === n) || {}).value;
    const off = v => { const m = /^([+-])(\d\d)(\d\d)(\d\d)?$/.exec(String(v).trim()); return m ? (m[1] === '-' ? -1e3 : 1e3) * (+m[2] * 3600 + +m[3] * 60 + +(m[4] || 0)) : null; };
    const from = off(one('TZOFFSETFROM')), to = off(one('TZOFFSETTO'));
    if (from === null || to === null) return null;
    const before = { offset: () => from }, start = parseDT(one('DTSTART'), {}, before);
    if (!start || start.allDay) return null;
    const occ = occurrences(start, parseRR(one('RRULE')), untilMs, new Set());
    if (!occ.expanded) return null;
    for (const p of props.filter(x => x.name === 'RDATE')) for (const v of p.value.split(',')) {
      const x = parseDT(v, {}, before);
      if (!x || x.allDay) return null;
      occ.list.push(x.ms);
    }
    for (const ms of occ.list) starts.push([ms, to, from]);
  }
  if (!starts.length) return null;
  starts.sort((a, b) => a[0] - b[0]);
  return { offset: ms => {
    let lo = 0, hi = starts.length; // the last start at or before ms
    while (lo < hi) { const mid = (lo + hi) >> 1; if (starts[mid][0] <= ms) lo = mid + 1; else hi = mid; }
    return lo ? starts[lo - 1][1] : starts[0][2];
  } };
}
function parseRR(v) {
  return v ? Object.fromEntries(v.split(';').filter(Boolean).map(kv => kv.split('=')).map(([k, x]) => [String(k).toUpperCase(), x])) : null;
}

function parseICS(text, name, opts) {
  opts = opts || {};
  const tz = opts.tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const nowMs = opts.now ? Date.parse(opts.now) : Date.now();
  const lines = String(text).replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const zones = fileZones(lines, nowMs + 366 * 864e5); // a year past now: an event that ends after today is placed too
  const vevents = [];
  let cur = null, depth = 0;
  for (const line of lines) {
    if (/^BEGIN:VEVENT$/i.test(line)) { cur = []; depth = 0; continue; }
    if (/^END:VEVENT$/i.test(line)) { if (cur) vevents.push(cur); cur = null; continue; }
    if (!cur || !line) continue;
    if (/^BEGIN:/i.test(line)) { depth++; continue; } // VALARM etc. inside the event
    if (/^END:/i.test(line)) { depth--; continue; }
    if (depth === 0) cur.push(parseProp(line));
  }
  const stats = { allDay: 0, future: 0, unexpanded: 0, unreadable: 0, gaps: {}, zoneUnknown: 0, zoneNames: {} };
  const overrides = new Set();
  const evs = vevents.map(props => {
    const one = n => props.find(p => p.name === n);
    const e = { uid: (one('UID') || {}).value || '', props, one };
    const rid = one('RECURRENCE-ID');
    if (rid && e.uid) { const r = parseDT(rid.value, rid.params, tz, zones); if (r && r.ms !== undefined) overrides.add(e.uid + '|' + r.ms); e.isOverride = true; }
    return e;
  });
  const records = [];
  for (const e of evs) {
    const ds = e.one('DTSTART');
    const start = ds && parseDT(ds.value, ds.params, tz, zones);
    if (!start || !e.uid) { stats.unreadable++; continue; }
    if (start.allDay) { stats.allDay++; continue; } // a day marker, not a block of time
    const de = e.one('DTEND'), du = e.one('DURATION');
    const endP = de && parseDT(de.value, de.params, tz, zones);
    const lost = start.zoneFrom === 'unknown' ? ds : endP && endP.zoneFrom === 'unknown' ? de : null; // read in --tz, and said
    if (lost) { stats.zoneUnknown++; stats.zoneNames[lost.params.TZID] = (stats.zoneNames[lost.params.TZID] || 0) + 1; }
    const len = endP && endP.ms !== undefined ? endP.ms - start.ms : (du ? parseDuration(du.value) || 0 : 0);
    const org = e.one('ORGANIZER');
    const organizer = org ? org.value.replace(/^mailto:/i, '').toLowerCase() : null;
    const attendees = e.props.filter(p => p.name === 'ATTENDEE').map(p => ({
      email: p.value.replace(/^mailto:/i, '').toLowerCase(), partstat: (p.params.PARTSTAT || 'NEEDS-ACTION').toUpperCase(),
      cutype: (p.params.CUTYPE || 'INDIVIDUAL').toUpperCase() }));
    const status = ((e.one('STATUS') || {}).value || '').toUpperCase();
    const rrP = e.isOverride ? null : e.one('RRULE');
    const rr = rrP ? parseRR(rrP.value) : null;
    const rdates = e.isOverride ? [] : e.props.filter(p => p.name === 'RDATE');
    const skip = new Set();
    e.props.filter(p => p.name === 'EXDATE').forEach(p => p.value.split(',').forEach(v => { const x = parseDT(v, p.params, start.tz, zones); if (x && x.ms !== undefined) skip.add(x.ms); }));
    if (rr || rdates.length) for (const k of overrides) if (k.startsWith(e.uid + '|')) skip.add(+k.split('|')[1]);
    const gap = g => { stats.unexpanded++; stats.gaps[g] = (stats.gaps[g] || 0) + 1; };
    const exrule = !e.isOverride && e.one('EXRULE'); // deprecated in RFC 5545: removing dates by a rule is not guessed
    const occ = exrule ? { list: [start.ms], expanded: false, gap: 'EXRULE' } : occurrences(start, rr, nowMs, skip);
    if (!occ.expanded) gap(occ.gap);
    else { // RDATE: extra dates, added as written (date-times only; a date or a period on a timed event is named, not guessed)
      let bad = null;
      rdates.forEach(p => p.value.split(',').forEach(v => {
        const x = /\//.test(v) ? null : parseDT(v, p.params, start.tz, zones);
        if (x && x.ms !== undefined) { if (!skip.has(x.ms) && occ.list.indexOf(x.ms) === -1) occ.list.push(x.ms); }
        else bad = 'RDATE ' + (/\//.test(v) || p.params.VALUE === 'PERIOD' ? 'period' : 'date');
      }));
      if (bad) gap(bad);
      occ.list.sort((a, b) => a - b);
    }
    // A journey (step 14): an event that starts in one named zone and ends in another, as Google, Outlook and Apple
    // write a flight. It is the only calendar signal of where you were; any other event's TZID is whoever set it up.
    const move = start.zoneFrom === 'tzid' && endP && endP.zoneFrom === 'tzid' && endP.ms !== undefined && tzOffset(start.ms, start.tz) !== tzOffset(endP.ms, endP.tz) && start.tz !== endP.tz
      ? { from: start.tz, to: endP.tz } : null;
    for (const ms of occ.list) {
      if (ms > nowMs) { stats.future++; continue; } // not behaviour yet
      records.push(Object.assign({ source: 'calendar', cal: name, uid: e.uid, date: new Date(ms).toISOString(),
        end: new Date(ms + Math.max(0, len)).toISOString(), mins: Math.max(0, Math.round(len / 6e4)),
        status, organizer, attendees }, move ? { move } : {}, start.zoneFrom === 'floating' ? { floating: true } : {}));
    }
  }
  return { records, stats };
}
function icsEvents(file, opts) {
  return parseICS(fs.readFileSync(file, 'utf8'), path.basename(file), opts);
}

// Calendar side of the consent gate: true only when the event is the owner's (rule in the header).
function ownsEvent(r, me) {
  if (r.status === 'CANCELLED') return false;
  const mine = r.attendees.find(a => me.has(a.email));
  if (r.organizer && me.has(r.organizer)) return !(mine && mine.partstat === 'DECLINED');
  if (!r.organizer && !r.attendees.length) return true;
  return !!(mine && mine.partstat === 'ACCEPTED');
}

// ---- record source: notes and journals (step 4) --------------------------------
// A note is the owner's when it sits in the folder they name (`--notes <dir>`). Raw entries still
// carry the note text; ownRecords() is the only place that sees it, and only counts leave the gate.
const NOTE_EXT = /\.(md|markdown|txt)$/i;
const DATE_RE = /(\d{4})-(\d\d)-(\d\d)/;
function noteFiles(dir) {
  const out = [];
  (function walk(d) {
    for (const ent of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
      if (ent.name.startsWith('.') || ent.name === 'node_modules') continue;
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (ent.isFile() && NOTE_EXT.test(ent.name)) out.push(p);
    }
  })(dir);
  return out;
}
function noonOf(ymd, tz) { // a note dated by day only sits at noon in the owner's timezone (never shifts a day)
  const m = DATE_RE.exec(ymd);
  if (!m || isNaN(Date.UTC(+m[1], +m[2] - 1, +m[3]))) return null;
  return new Date(wallToUtc({ y: +m[1], mo: +m[2], d: +m[3], h: 12, mi: 0, s: 0 }, tz)).toISOString();
}
// Splits one note file into dated entries. Date order: a heading that starts with a date (`## 2026-11-03 …`) starts a
// new entry; before any, the file's date = a date in its file name, else front matter `date:`, else mtime.
function parseNotes(text, rel, opts) {
  opts = opts || {};
  const tz = opts.tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const lines = String(text).split(/\r?\n/);
  let i = 0, fmDate = null;
  if (/^---\s*$/.test(lines[0] || '')) {
    for (i = 1; i < lines.length && !/^---\s*$/.test(lines[i]); i++) { const m = /^date:\s*['"]?(\d{4}-\d\d-\d\d)/i.exec(lines[i]); if (m) fmDate = m[1]; }
    i++;
  }
  const fileDate = noonOf(path.basename(rel), tz) || (fmDate && noonOf(fmDate, tz)) || opts.fallbackDate || null;
  const entries = [];
  let cur = { source: 'notes', note: rel, line: i + 1, date: fileDate, lines: [] }, fence = false;
  for (; i < lines.length; i++) {
    const t = lines[i];
    if (/^\s*(```|~~~)/.test(t)) fence = !fence;
    const hm = !fence && /^#{1,6}\s+(?:\[\[)?(\d{4}-\d\d-\d\d)/.exec(t); // a heading that starts with a date opens an entry
    const h = hm && noonOf(hm[1], tz);
    if (h) { if (cur.lines.some(l => l.text.trim())) entries.push(cur); cur = { source: 'notes', note: rel, line: i + 1, date: h, lines: [] }; }
    cur.lines.push({ n: i + 1, text: t });
  }
  if (cur.lines.some(l => l.text.trim())) entries.push(cur);
  return entries.filter(e => e.date);
}
function readNotes(dir, opts) {
  opts = opts || {};
  const st = fs.statSync(dir); // throws if missing: never a silent empty source
  if (!st.isDirectory()) throw new Error('--notes needs a folder: ' + dir);
  const files = noteFiles(dir);
  if (!files.length) throw new Error('no notes (.md, .markdown, .txt) found in ' + dir);
  const base = path.basename(path.resolve(dir)), out = [];
  for (const f of files) {
    const rel = path.join(base, path.relative(dir, f)).split(path.sep).join('/');
    out.push(...parseNotes(fs.readFileSync(f, 'utf8'), rel, { tz: opts.tz, fallbackDate: fs.statSync(f).mtime.toISOString() }));
  }
  return out;
}

// Notes side of the consent gate. Dropped, only counted: quoted or pasted text (blockquotes, fenced
// blocks, "…" / “…” / 「…」 spans, mail headers), email addresses, and every @name: a person is
// kept as an opaque id, never a name. Tags (#topic) are the owner's own labels and pass, unless a
// tag is also someone's @name. No sentence of the note leaves the gate.
// ---- words of care (step 10): the owner's own list ----------------------------------------------------------
// Care sounds different in each person's mouth (粵語 colloquial, Japanese, pet names, emoji), so the owner may keep
// their own list in ~/.openmirror/care-words.txt (or name one with --care <file>): one word or phrase per line,
// added to the built-in list; `-word` takes a built-in word out (`-miss*` takes miss, missed … out); `!only`
// uses your words alone; `word*` also matches longer words that start with it; `#` starts a comment.
// The list stays on the owner's machine: refused inside a git tree, never printed in a reading, never in om:numbers.
// A reading names which list it used and stores only its fingerprint, so a change of list is never reported as a
// change in you.
const CARE_BUILTIN = ['love', 'loved', 'loves', 'loving', 'miss', 'missed', 'misses', 'missing', 'grateful', 'thank', 'thanks', 'thankful', 'thanked',
  'proud', 'worry', 'worried', 'worries', 'cherish', 'cherished', 'hug', 'hugs', 'hugged', 'tender',
  '愛', '想念', '掛念', '感謝', '感恩', '擔心', '心疼', '珍惜', '驕傲'];
const CARE_MAX = 2000, CARE_WORD_MAX = 64;
function careNorm(s) { return String(s).normalize('NFC').replace(/[︎️]/g, '').toLowerCase(); }
// Scripts written without spaces between words (and emoji) match anywhere; other words match whole words only.
function careSubstring(w) { return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u.test(w) || !/[\p{L}\p{N}]/u.test(w); }
function careMatcher(words) {
  const esc = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const sub = [], whole = [];
  words.forEach(w0 => {
    const pre = /\*$/.test(w0), w = careNorm(w0.replace(/\*$/, ''));
    if (!w) return;
    if (careSubstring(w)) sub.push(esc(w));
    else whole.push(esc(w) + (pre ? '[\\p{L}\\p{N}_\\p{M}]*' : ''));
  });
  const alts = [];
  if (whole.length) alts.push('(?<![\\p{L}\\p{N}_\\p{M}])(?:' + whole.join('|') + ')(?![\\p{L}\\p{N}_\\p{M}])');
  if (sub.length) alts.push('(?:' + sub.join('|') + ')');
  if (!alts.length) return () => false;
  const re = new RegExp(alts.join('|'), 'iu');
  return t => re.test(careNorm(t));
}
// Parses a care list file. Throws on anything it cannot read as a word, never guesses.
function parseCareList(text) {
  const add = [], remove = [];
  let only = false;
  String(text).replace(/^﻿/, '').split(/\r?\n/).forEach((raw, i) => {
    const l = raw.trim();
    if (!l || /^#/.test(l)) return;
    if (/^!/.test(l)) { if (l.toLowerCase() === '!only') { only = true; return; } throw new Error('care list line ' + (i + 1) + ': unknown directive (only "!only" is known)'); }
    const neg = /^-/.test(l), w = careNorm(neg ? l.slice(1).trim() : l).replace(/\s+/g, ' ');
    if (!w || w === '*') throw new Error('care list line ' + (i + 1) + ': empty word');
    if (w.length > CARE_WORD_MAX) throw new Error('care list line ' + (i + 1) + ': longer than ' + CARE_WORD_MAX + ' characters (one word or short phrase per line)');
    (neg ? remove : add).push(w);
  });
  return { add, remove, only };
}
// The list a run reads with. file = null → the built-in list. Fingerprint: 12 hex of the effective list, never the words.
function careList(spec, file) {
  spec = spec || { add: [], remove: [], only: false };
  const base = CARE_BUILTIN.map(careNorm);
  const gone = w => spec.remove.some(x => /\*$/.test(x) ? w.startsWith(x.slice(0, -1)) : w === x); // -miss* takes out miss, missed, misses, missing
  const builtin = spec.only ? [] : base.filter(w => !gone(w));
  const removed = spec.only ? 0 : base.length - builtin.length;
  const words = Array.from(new Set(builtin.concat(spec.add))).sort();
  if (!words.length) throw new Error('care list' + (file ? ' ' + file : '') + ' leaves no word of care: add a word, or drop "!only"');
  if (words.length > CARE_MAX) throw new Error('care list has more than ' + CARE_MAX + ' words');
  const own = Array.from(new Set(spec.add)).filter(w => base.indexOf(w) === -1).length;
  const desc = !file ? 'the built-in list (English + 繁中, ' + CARE_BUILTIN.length + ' words)' :
    spec.only ? 'your own list only (' + words.length + ' word' + (words.length === 1 ? '' : 's') + ', from ' + file + ')' :
    'your own list (' + file + '): ' + own + ' word' + (own === 1 ? '' : 's') + ' of yours added to the built-in list' + (removed ? ', ' + removed + ' built-in word' + (removed === 1 ? '' : 's') + ' taken out' : '');
  const descZh = !file ? '內置字詞表（English + 繁中，' + CARE_BUILTIN.length + ' 個字詞）' :
    spec.only ? '只用你自己的字詞表（' + words.length + ' 個字詞，出自 ' + file + '）' :
    '你自己的字詞表（' + file + '）：於內置字詞表外加入你的字詞 ' + own + ' 個' + (removed ? '，剔走內置字詞 ' + removed + ' 個' : '');
  return { words, test: careMatcher(words), fp: careFingerprint(words), builtin: !file, desc, descZh };
}
function careFingerprint(words) { return crypto.createHash('sha256').update('care|' + words.join('\n')).digest('hex').slice(0, 12); }
const CARE_DEFAULT = careList(null, null);
const CARE_FILE = () => path.join(os.homedir(), '.openmirror', 'care-words.txt');
// Loads the owner's list: --care <file> (must exist), else ~/.openmirror/care-words.txt if present, else built-in.
// Refused inside a git tree (the list is yours, never a repo's). Returns { list, warn }.
function loadCare(file) {
  const named = !!file, f = path.resolve(file || CARE_FILE());
  if (!fs.existsSync(f)) { if (named) throw new Error('--care: no such file: ' + f + '. Nothing was written.'); return { list: CARE_DEFAULT, warn: null }; }
  if (insideGitTree(path.dirname(f))) throw new Error('refusing to read a care list inside a git repo (it is yours, keep it out of any repo): ' + f);
  const st = fs.statSync(f);
  if (!st.isFile()) throw new Error('care list is not a file: ' + f);
  const list = careList(parseCareList(fs.readFileSync(f, 'utf8')), f);
  return { list, warn: (st.mode & 0o077) ? 'care list ' + f + ' can be read by other users of this machine: chmod 600 ' + f : null };
}
const CARE_TEMPLATE = ['# OpenMirror: your words of care, one word or short phrase per line. Any language, emoji too.',
  '# Added to the built-in list (love, miss, thanks, worry, proud … 愛, 想念, 掛念 …).',
  '# -word   takes a built-in word out; -word* takes out every built-in word starting with it (e.g. -miss*, if you mostly miss buses)',
  '# !only   uses only your words below, not the built-in list',
  '# word*   also matches longer words starting with it (e.g. sweet* → sweetie)',
  '# This file never leaves this machine and no reading prints its words; a reading names the list and counts.',
  '# Changing it changes your care numbers: the next reading says so and does not report it as a move.',
  ''].join('\n');
const MENTION = /(^|[^\p{L}\p{N}_@.\/])@(\p{L}[\p{L}\p{N}_.-]*)/gu;
const TAG = /(^|[^\p{L}\p{N}_&#/])#([\p{L}_][\p{L}\p{N}_/-]*)/gu;
const ANSWERED_NEXT = /^\s*(?:[-*]\s+)?(?:A|Ans|Answer|答)\s*[:：]|^\s*(?:=>|→)/i;
function mentionName(n) { return n.replace(/[.-]+$/, '').toLowerCase(); }
function tagName(n) { const x = n.replace(/[-/]+$/, '').toLowerCase(); return x && !/^[0-9a-f]{3,8}$/.test(x) ? x : null; } // #fff is a colour, not a topic
function personId(name) { return crypto.createHash('sha256').update('person|' + name).digest('hex').slice(0, 12); }
function maskNames(rel, names) {
  let out = rel;
  for (const n of names) if (n.length >= 2) out = out.replace(new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '@…');
  return out;
}
function ownNote(r, names, drop, care) {
  care = care || CARE_DEFAULT;
  let fence = false, inQuote = false, words = 0;
  const tags = new Set(), people = new Set(), questions = [], cared = [], careTags = new Set();
  const L = r.lines;
  for (let k = 0; k < L.length; k++) {
    const raw = L[k].text;
    if (/^\s*(```|~~~)/.test(raw)) { if (!fence) drop.passages++; fence = !fence; continue; }
    if (fence) continue;
    if (/^\s*>/.test(raw)) { if (!inQuote) drop.passages++; inQuote = true; continue; }
    inQuote = false;
    if (/^\s*(from|to|cc|bcc|sent|subject|寄件者|收件者|主旨)\s*[:：]/i.test(raw)) { drop.passages++; continue; }
    let t = raw.replace(/`[^`]*`/g, ' ').replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, () => { drop.emails++; return ' '; });
    t = t.replace(/"[^"\n]*"|“[^”\n]*”|「[^」\n]*」|『[^』\n]*』/g, () => { drop.passages++; return ' '; });
    t = t.replace(MENTION, (m, a, n) => { people.add(personId(mentionName(n))); return a + ' '; });
    const lineTags = [];
    t.replace(TAG, (m, a, n) => { const x = tagName(n); if (!x) return m; if (names.has(x)) people.add(personId(x)); else { tags.add(x); lineTags.push(x); } return m; });
    if (/[?？]\s*$/.test(t)) {
      let next = '';
      for (let j = k + 1; j < L.length; j++) if (L[j].text.trim()) { next = L[j].text; break; }
      questions.push({ line: L[k].n, answered: /^\s*[-*]\s+\[[xX]\]/.test(raw) || ANSWERED_NEXT.test(next) });
    }
    if (care.test(t)) { cared.push(L[k].n); lineTags.forEach(x => careTags.add(x)); }
    words += (t.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).filter(w => !/\p{Script=Han}/u.test(w)).length + (t.match(/\p{Script=Han}/gu) || []).length;
  }
  return { source: 'notes', note: maskNames(r.note, names), line: r.line, date: r.date, words,
    tags: Array.from(tags).sort(), careTags: Array.from(careTags).sort(), people: Array.from(people).sort(), questions, care: cared };
}

// ---- record source: messages you sent (step 6) ---------------------------------
// First format: WhatsApp "Export chat" (.txt). Any phone makes it with no new account, sign-up or permission
// (chat → ⋮ / contact name → Export chat → Without media). Raw chats still carry every sender's name and words;
// ownRecords() is the only place that sees them, and only the owner's timing and counts leave the gate.
// Android: `31/12/2023, 21:41 - Name: text`  iOS: `[31/12/2023, 9:41:05 PM] Name: text`  (also Y-M-D, 12/24 h).
// zh-HK / zh-TW / ja exports put the half-day before the time: `[2026/12/31 下午9:41:05]`, `2026/12/31 上午 9:41 - `.
const CHAT_HEAD = /^\[?(\d{1,4})[./-](\d{1,2})[./-](\d{1,4}),?\s+(上午|下午|午前|午後)?\s*(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*([AaPp]\.?\s?[Mm]\.?)?\s*(?:\]\s*|[-–]\s+)(.*)$/;
const CHAT_MEDIA = /^<?\s*(media omitted|image omitted|video omitted|audio omitted|sticker omitted|gif omitted|document omitted|contact card omitted|附件：|已略去媒體|圖片已略去|影片已略去)|\(file attached\)\s*$|^<attached:|^<附件/i;
const CHAT_GAP = 12 * 36e5; // a turn after 12 h+ of silence starts a conversation; within 12 h it answers or continues
const BIDI = /[‎‏‪-‮⁦-⁩﻿]/g;
function chatNorm(s) { return String(s || '').replace(BIDI, '').replace(/[  ]/g, ' ').replace(/^~\s*/, '').replace(/\s+/g, ' ').trim().toLowerCase(); }
function chatDigits(s) { const d = String(s || '').replace(/\D/g, ''); return d.length >= 7 ? d : null; }
const DATE_ORDERS = ['dmy', 'mdy', 'ymd'];
const DATE_ORDER_SAY = { dmy: 'day first (31/12)', mdy: 'month first (12/31)', ymd: 'year first (2026/12/31)' };
function parseChat(text, rel, opts) {
  opts = opts || {};
  const tz = opts.tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const lines = String(text).split(/\r?\n/), heads = [];
  for (let i = 0; i < lines.length; i++) {
    const m = CHAT_HEAD.exec(lines[i].replace(BIDI, '').replace(/[  ]/g, ' '));
    if (m) heads.push({ i, m });
  }
  if (!heads.length) throw new Error(rel + ': not a chat export (no "date, time - name: message" lines found)');
  const ymd = heads.some(h => h.m[1].length === 4);
  const dayFirst = heads.some(h => +h.m[1] > 12), monthFirst = heads.some(h => +h.m[2] > 12);
  if (!ymd && dayFirst && monthFirst) throw new Error(rel + ': dates mix day-first and month-first; cannot read them safely');
  const seen = ymd ? 'ymd' : monthFirst ? 'mdy' : dayFirst ? 'dmy' : null; // null: every date is ambiguous (03/04)
  // Step 12: the owner may say the order (--date-order). A file whose own dates contradict it fails, never guessed.
  const told = opts.dateOrder || null;
  if (told && DATE_ORDERS.indexOf(told) === -1) throw new Error('--date-order must be one of ' + DATE_ORDERS.join(', ') + ' (got ' + told + ')');
  if (told && (told === 'ymd' ? !ymd : seen && seen !== told)) throw new Error(rel + ': its dates are written ' +
    (seen ? DATE_ORDER_SAY[seen] + ' (e.g. line ' + (heads.find(h => seen === 'ymd' ? h.m[1].length === 4 : +h.m[seen === 'mdy' ? 2 : 1] > 12).i + 1) + ')' : 'without a year first') +
    ', but --date-order ' + told + ' says ' + DATE_ORDER_SAY[told] + '. Nothing was read; fix --date-order or name this file in a separate run.');
  const order = seen || told || 'dmy';
  const messages = [];
  let system = 0;
  heads.forEach((h, k) => {
    const m = h.m, a = +m[1], b = +m[2], c = +m[3];
    const y = order === 'ymd' ? a : (c < 100 ? 2000 + c : c), mo = order === 'mdy' ? a : b, d = order === 'ymd' ? c : order === 'mdy' ? b : a;
    let hr = +m[5];
    const half = m[4] || m[8]; // 上午 / 午前 / AM = before noon; 下午 / 午後 / PM = after. 上午12 = 00:xx, 下午12 = 12:xx
    if (half) hr = hr % 12 + (/^(下午|午後)$|p/i.test(half) ? 12 : 0);
    const ms = wallToUtc({ y, mo, d, h: hr, mi: +m[6], s: +(m[7] || 0) }, tz);
    const end = k + 1 < heads.length ? heads[k + 1].i : lines.length;
    const rest = m[9], colon = rest.indexOf(': ');
    if (colon <= 0 || isNaN(ms)) { system++; return; } // "Messages are end-to-end encrypted", "X added Y", …
    const body = [rest.slice(colon + 2)].concat(lines.slice(h.i + 1, end)).join('\n');
    messages.push({ line: h.i + 1, ms, sender: rest.slice(0, colon), text: body });
  });
  return { source: 'chat', chat: rel, messages, system, ambiguousDates: !seen, dateOrder: order, dateOrderTold: !seen && !!told };
}
// ---- more of your own words (step 8): Telegram Desktop JSON and sent mail (mbox) -------------------------------
// Both parse into the same shape as a WhatsApp export ({ source: 'chat', chat, messages, system }), so the one
// messages gate (ownChat) and the same love claims (msg-*) read them: no second gate, no second set of claims.
//
// Telegram Desktop → Export chat history → JSON gives result.json: one chat ({ name, id, messages }) or a whole
// account ({ chats: { list: [...] } }). The owner is a message whose `from_id` (user123…) or `from` matches --me.
// A citation's number is the message `id` in result.json (JSON has no stable lines). Service messages are system.
function tgText(t) { return Array.isArray(t) ? t.map(x => typeof x === 'string' ? x : (x && typeof x.text === 'string' ? x.text : '')).join('') : typeof t === 'string' ? t : ''; }
function parseTelegram(json, rel, opts) {
  opts = opts || {};
  const tz = opts.tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
  let doc;
  try { doc = JSON.parse(json); } catch (e) { throw new Error(rel + ': not a Telegram export (not valid JSON)'); }
  const list = doc && Array.isArray(doc.messages) ? [doc] : doc && doc.chats && Array.isArray(doc.chats.list) ? doc.chats.list.concat(doc.left_chats && Array.isArray(doc.left_chats.list) ? doc.left_chats.list : []) : null;
  if (!list) throw new Error(rel + ': not a Telegram export (no "messages" or "chats.list")');
  return list.filter(ch => ch && Array.isArray(ch.messages)).map((ch, k) => {
    const messages = [];
    let system = 0;
    for (const m of ch.messages) {
      if (!m || m.type !== 'message' || !Number.isInteger(m.id) || m.id < 1) { system++; continue; } // joins, calls, pins, …
      const wall = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/.exec(m.date || '');
      const ms = m.date_unixtime ? 1000 * +m.date_unixtime : wall ? wallToUtc({ y: +wall[1], mo: +wall[2], d: +wall[3], h: +wall[4], mi: +wall[5], s: +wall[6] }, tz) : NaN;
      if (isNaN(ms) || (m.from == null && m.from_id == null)) { system++; continue; }
      const media = !!(m.photo || m.file || m.media_type || m.sticker_emoji || m.location_information || m.contact_information || m.poll);
      messages.push({ line: m.id, ms, sender: String(m.from == null ? '' : m.from), senderId: String(m.from_id == null ? '' : m.from_id), text: tgText(m.text), media });
    }
    messages.sort((x, y) => x.ms - y.ms);
    // The chat's own name is someone else's name: it never reaches the label. Telegram's chat id tells chats apart and
    // stays the same when the export is made again, so answers to a line keep matching it (step 3).
    return { source: 'chat', format: 'telegram', chat: rel, key: rel + '|' + (ch.id != null ? ch.id : 'n' + k), messages, system, ambiguousDates: false };
  });
}

// Sent mail as mbox (Google Takeout "Sent" label, Thunderbird, Apple Mail export). A mail is the owner's only when its
// From: address is a --me value. Recipients (To / Cc / Bcc) become a head-count and opaque ids. Subject and body never
// leave the gate; the body is read inside it only for a word count and words of care, after quoted replies ("> …",
// "On … wrote:", forwarded blocks) and the signature are cut, so other people's words never count as the owner's.
// A mail "chat" is one thread (References / In-Reply-To root). A sent mail with no In-Reply-To starts a conversation;
// one answering a mail in the same file answers it (answer time = gap to that mail); one answering a mail not in the
// file is an answer with no time (counted, never timed); one answering the owner's own mail continues the thread.
// A citation's number is the line of the mail's `From ` separator in the mbox.
function mailHeaders(block) {
  const h = {}, lines = block.split('\n');
  let i = 0, cur = null;
  for (; i < lines.length; i++) {
    const l = lines[i];
    if (l === '') { i++; break; }
    if (/^[ \t]/.test(l) && cur) { h[cur] += ' ' + l.trim(); continue; }
    const c = l.indexOf(':');
    if (c <= 0) continue;
    cur = l.slice(0, c).trim().toLowerCase();
    h[cur] = h[cur] !== undefined ? h[cur] + ', ' + l.slice(c + 1).trim() : l.slice(c + 1).trim();
  }
  return { h, body: lines.slice(i).join('\n') };
}
function mailAddrs(v) { return (String(v || '').match(/[^\s<>(),;:"']+@[^\s<>(),;:"']+\.[^\s<>(),;:"']+/g) || []).map(a => a.toLowerCase()); }
function mailIds(v) { return String(v || '').match(/<[^<>\s]+>/g) || []; }
function mailDecode(body, enc, charset) {
  let buf;
  enc = String(enc || '').trim().toLowerCase();
  if (enc === 'base64') buf = Buffer.from(body.replace(/[^A-Za-z0-9+/=]/g, ''), 'base64');
  else if (enc === 'quoted-printable') {
    const s = body.replace(/=\n/g, ''), bytes = [];
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(s.slice(i + 1, i + 3))) { bytes.push(parseInt(s.slice(i + 1, i + 3), 16)); i += 2; }
      else bytes.push(s.charCodeAt(i) & 0xff);
    }
    buf = Buffer.from(bytes);
  } else buf = Buffer.from(body, 'latin1'); // the file was read as latin1: these are its bytes, unchanged
  try { return new TextDecoder(charset || 'utf-8').decode(buf); } catch (e) { return new TextDecoder('utf-8').decode(buf); }
}
function mailText(h, body, depth) { // the first text/plain part (else text/html with tags cut); attachments are counted, never read
  const ct = String(h['content-type'] || 'text/plain'), type = ct.split(';')[0].trim().toLowerCase();
  const charset = (/charset="?([^";\s]+)/i.exec(ct) || [])[1];
  if (/^multipart\//.test(type)) {
    const b = (/boundary="?([^";]+)"?/i.exec(ct) || [])[1];
    if (!b || depth > 5) return { text: '', media: 0 };
    const parts = body.split('--' + b).slice(1).filter(p => !/^--/.test(p)).map(p => mailHeaders(p.replace(/^[ \t]*\n/, '')));
    let plain = null, html = null, media = 0;
    for (const p of parts) {
      const pt = String(p.h['content-type'] || 'text/plain').split(';')[0].trim().toLowerCase();
      if (/attachment/i.test(p.h['content-disposition'] || '') || !/^(text\/(plain|html)|multipart\/)/.test(pt)) { media++; continue; }
      const r = mailText(p.h, p.body, depth + 1);
      media += r.media;
      if (pt === 'text/html') { if (html === null) html = r.text; }
      else if (plain === null && (pt === 'text/plain' || r.text)) plain = r.text;
    }
    return { text: plain !== null ? plain : html || '', media };
  }
  const t = mailDecode(body, h['content-transfer-encoding'], charset);
  return { text: type !== 'text/html' ? t : t.replace(/<(style|script|blockquote)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/p>|<\/div>/gi, '\n')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&[a-z]+;|&#\d+;/gi, ' '), media: 0 };
}
// Only the owner's own new words: quoted lines are skipped; the quoted reply under "On … wrote:" / 「…寫道：」,
// forwarded and original-message blocks, and the signature after "-- " end the reading of the body.
const MAIL_QUOTE_HEAD = /^(On .+wrote:?|.+ wrote:|-{2,}\s*(Original Message|Forwarded message)\s*-{2,}|Begin forwarded message:?|.*寫道[:：]?|-{2,}\s*原始郵件\s*-{2,}|From: .+|寄件者[:：].+)$/i;
function mailOwnWords(text) {
  const out = [];
  for (const l of String(text).replace(/\r/g, '').split('\n')) {
    if (/^--\s*$/.test(l) || MAIL_QUOTE_HEAD.test(l.trim())) break;
    if (!/^\s*>/.test(l)) out.push(l);
  }
  return out.join('\n');
}
function parseMbox(text, rel, opts) {
  opts = opts || {};
  const lines = String(text).replace(/\r\n/g, '\n').split('\n'), starts = [];
  for (let i = 0; i < lines.length; i++) if (/^From /.test(lines[i]) && (i === 0 || lines[i - 1] === '')) starts.push(i);
  if (!starts.length || starts[0] !== 0) throw new Error(rel + ': not an mbox (it must start with a "From " line)');
  const messages = [];
  let system = 0;
  starts.forEach((s, k) => {
    const block = lines.slice(s + 1, k + 1 < starts.length ? starts[k + 1] : lines.length).map(l => l.replace(/^>(>*From )/, '$1')).join('\n');
    const { h, body } = mailHeaders(block);
    const dateH = String(h.date || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
    const from = mailAddrs(h.from)[0], ms = Date.parse(dateH);
    const off = /([+-])(\d\d)(\d\d)$/.exec(dateH); // -0000 means "zone unknown" (RFC 5322 3.3): never read as UTC
    const zone = off && dateH.slice(-5) !== '-0000' ? off[1] + off[2] + ':' + off[3] : null;
    if (!from || isNaN(ms)) { system++; return; } // no sender or no date: not a message anyone can be credited with
    const refs = mailIds(h.references), irt = mailIds(h['in-reply-to']);
    const t = mailText(h, body, 0);
    messages.push({ line: s + 1, ms, zone, sender: from, mail: { id: mailIds(h['message-id'])[0] || null, parent: irt[0] || refs[refs.length - 1] || null,
      root: refs[0] || irt[0] || null, to: mailAddrs([h.to, h.cc, h.bcc].join(', ')) }, text: mailOwnWords(t.text), media: t.media > 0 });
  });
  messages.sort((x, y) => x.ms - y.ms);
  // Key: file name + its first `From ` line. Two accounts' "Sent.mbox" never collapse into one; mail added later
  // to the same mbox keeps the same key, so answers keep matching (step 3).
  return { source: 'chat', format: 'mail', chat: rel, key: rel + '|' + lines[0], messages, system, ambiguousDates: false };
}

// ---- more of your own words, from more apps (step 15): Apple Messages and Signal ------------------------------
// Neither app exports chats itself (decided 2026-12-07, from base facts):
// - Apple Messages keeps every chat in ~/Library/Messages/chat.db, readable only with Full Disk Access. The mirror
//   never opens it: reading another app's database is not an export the person made. The open-source
//   imessage-exporter (`imessage-exporter -f txt`), which the person runs and grants access to themself, writes one
//   .txt per chat; that file is what --chat reads.
// - Signal has no plain export on any device (Desktop's database is encrypted with a key in the keychain; phone
//   backups are encrypted). The open-source signal-export (`sigexport <folder>`), run by the person, writes one folder
//   per chat with a data.json (one JSON object a line); that file is what --chat reads. Never Signal's database.
// Both tools write the owner's own messages as sender "Me" (from the database's is-from-me flag, not from a name), so
// in these two formats only, "Me" is the owner; a --me value also matches (for `imessage-exporter -m <name>`).
// Neither carries a UTC offset (both write the exporting machine's wall clock), so both are read in --tz and a calendar
// journey moves them (step 14). A Signal date that does carry an offset is read at it.
//
// imessage-exporter txt: `May 20, 2020  9:10:11 AM (Read by you after 1 hour)` / sender / body lines / blank line.
// A head line followed by more text is an announcement ("… named the conversation …", "… left …"): a system line.
// Inside a body: tapbacks ("Loved by …"), replies (indented 4 spaces, also written in place), edit history,
// "unsent" notes and effects are someone else's words or not words: cut. Attachment paths are media, never named.
const IMSG_TS = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{2}), (\d{4}) +(\d{1,2}):(\d{2}):(\d{2}) ([AP]M)(?: (.*))?$/;
const IMSG_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const IMSG_CUT = /^(Tapbacks:?|(Loved|Liked|Disliked|Laughed at|Emphasized|Questioned|Reacted .+|Removed .+|.+ sticker|Sticker) (by|from) .+|Sticker from .+ not found!|.+ unsent this message part.*!|This message responded to an earlier message\.|Sent with .+|Translated from:)$/;
const IMSG_MEDIA = /^(Attachment missing!|Transcription: .*|[^\s/]*\/.*\.[A-Za-z0-9]{2,5})$/;
function imsgBody(lines) { // only the owner's own words of one message; media lines counted, never kept
  let media = false, edited = null;
  const out = [];
  for (const l of lines) {
    if (/^\s/.test(l)) continue; // a reply, already written in place as its own message
    const t = l.trim();
    if (!t || IMSG_TS.test(t) || IMSG_CUT.test(t)) continue;
    const e = /^Edited .+ later: (.*)$/.exec(t);
    if (e) { edited = e[1]; continue; }
    if (IMSG_MEDIA.test(t)) { media = true; continue; }
    out.push(t);
  }
  return { text: edited !== null ? edited : out.join('\n'), media };
}
function parseIMessage(text, rel, opts) {
  opts = opts || {};
  const tz = opts.tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const lines = String(text).replace(/^﻿/, '').split(/\r?\n/), heads = [];
  for (let i = 0; i < lines.length; i++) { const m = IMSG_TS.exec(lines[i]); if (m && (i === 0 || lines[i - 1].trim() === '')) heads.push({ i, m }); }
  if (!heads.length) throw new Error(rel + ': not an Apple Messages export (no "May 20, 2020  9:10:11 AM" lines)');
  const messages = [];
  let system = 0;
  heads.forEach((h, k) => {
    const m = h.m, end = k + 1 < heads.length ? heads[k + 1].i : lines.length;
    const ms = wallToUtc({ y: +m[3], mo: IMSG_MONTHS.indexOf(m[1]) + 1, d: +m[2], h: +m[4] % 12 + (m[7] === 'PM' ? 12 : 0), mi: +m[5], s: +m[6] }, tz);
    const sender = (lines[h.i + 1] || '').trim();
    if ((m[8] && !/^\(Read by .+\)$/.test(m[8])) || !sender || isNaN(ms)) { system++; return; } // announcements
    const body = lines.slice(h.i + 2, end);
    if ((body[0] || '').trim() === 'This message was deleted from the conversation!') { system++; return; }
    const b = imsgBody(body);
    messages.push({ line: h.i + 1, ms, sender, text: b.text, media: b.media });
  });
  // The file name is the other people's names or the group's name: it never reaches a citation, only its hash.
  return { source: 'chat', format: 'imessage', chat: '@…' + path.extname(rel), key: 'imessage|' + rel, ownerMark: 'me', messages, system, ambiguousDates: false };
}
// signal-export data.json: `{"date": "2019-05-29T15:04:05", "sender": "Me", "body": …, "quote": …, "sticker": …,
// "reactions": […], "attachments": […], "deleted": false, "call": false}` a line. The quote (someone else's words) and
// reactions (others' names) are never read; stickers and attachments are media; deleted messages and calls are system.
// The chat's folder is named after the other person: only its hash keys the chat. Cited by line of data.json.
const SIGNAL_HEAD = /^\s*\{\s*"date"\s*:\s*"\d{4}-\d{2}-\d{2}T/;
function parseSignal(text, rel, opts) {
  opts = opts || {};
  const tz = opts.tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const lines = String(text).replace(/^﻿/, '').split(/\r?\n/);
  if (!SIGNAL_HEAD.test(lines[0] || '')) throw new Error(rel + ': not a Signal export (signal-export data.json: one {"date": …, "sender": …} a line)');
  const messages = [];
  let system = 0;
  lines.forEach((l, i) => {
    if (!l.trim()) return;
    let o;
    try { o = JSON.parse(l); } catch (e) { throw new Error(rel + ': line ' + (i + 1) + ' is not JSON; not a Signal export'); }
    const d = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2})?$/.exec(String(o && o.date || ''));
    if (!o || typeof o !== 'object' || typeof o.sender !== 'string' || !o.sender.trim() || !d || o.deleted || o.call) { system++; return; }
    const zone = d[7] ? (d[7] === 'Z' ? '+00:00' : d[7]) : null;
    const ms = zone ? Date.parse(o.date.replace(/\.\d+/, '')) : wallToUtc({ y: +d[1], mo: +d[2], d: +d[3], h: +d[4], mi: +d[5], s: +d[6] }, tz);
    if (isNaN(ms)) { system++; return; }
    const media = !!o.sticker || (Array.isArray(o.attachments) && o.attachments.length > 0);
    messages.push({ line: i + 1, ms, ...(zone ? { zone } : {}), sender: o.sender, text: typeof o.body === 'string' ? o.body : '', media });
  });
  messages.sort((x, y) => x.ms - y.ms);
  return { source: 'chat', format: 'signal', chat: rel, key: 'signal|' + (opts.folder || '') + '|' + rel, ownerMark: 'me', messages, system, ambiguousDates: false };
}

// --chat takes all five, told apart by the file's own first bytes, never by its name:
// `{"date": "…T…` on the first line → Signal (signal-export); another `{` → Telegram JSON; a first line `From ` →
// mbox; a first line `May 20, 2020  9:10:11 AM` → Apple Messages (imessage-exporter txt); otherwise a WhatsApp .txt
// (which fails loudly if it is not one).
function chatFiles(p) {
  const st = fs.statSync(p); // throws if missing: never a silent empty source
  if (st.isFile()) return [p];
  const out = [];
  (function walk(d) {
    for (const ent of fs.readdirSync(d, { withFileTypes: true }).sort((x, y) => x.name < y.name ? -1 : 1)) {
      if (ent.name.startsWith('.')) continue;
      const q = path.join(d, ent.name);
      if (ent.isDirectory()) walk(q); else if (ent.isFile() && (/\.(txt|mbox)$/i.test(ent.name) || /^result\.json$/i.test(ent.name) || (/^data\.json$/i.test(ent.name) && isSignalFile(q)))) out.push(q);
    }
  })(p);
  if (!out.length) throw new Error('no chat exports (.txt, result.json, Signal data.json or .mbox) found in ' + p);
  return out;
}
// A folder's data.json is read only when its first bytes are signal-export's: other JSON is skipped, never guessed.
function isSignalFile(f) { const fd = fs.openSync(f, 'r'), b = Buffer.alloc(64); try { fs.readSync(fd, b, 0, 64, 0); } finally { fs.closeSync(fd); } return SIGNAL_HEAD.test(b.toString('utf8').replace(/^﻿/, '')); }
function parseAny(buf, rel, opts) {
  const head = buf.slice(0, 64).toString('utf8').replace(/^﻿/, '');
  if (SIGNAL_HEAD.test(head)) return [parseSignal(buf.toString('utf8'), rel, opts)];
  if (/^\s*\{/.test(head)) return parseTelegram(buf.toString('utf8').replace(/^﻿/, ''), rel, opts);
  if (/^From /.test(head)) return [parseMbox(buf.toString('latin1'), rel, opts)]; // bytes kept; each part is decoded by its own charset
  const first = (/^\s*([^\r\n]*)/.exec(buf.slice(0, 256).toString('utf8').replace(/^﻿/, '')) || [])[1] || '';
  if (IMSG_TS.test(first)) return [parseIMessage(buf.toString('utf8'), rel, opts)];
  return [parseChat(buf.toString('utf8'), rel, opts)];
}
function readChats(p, opts) {
  const out = [];
  // The folder holding a file keys a Signal chat (signal-export names each chat's folder after the person, and
  // data.json is the same name in every one); it only feeds the chat's hash, never a citation.
  for (const f of chatFiles(p)) out.push(...parseAny(fs.readFileSync(f), path.basename(f), Object.assign({}, opts, { folder: path.basename(path.dirname(path.resolve(f))) })));
  return out;
}

// Messages side of the consent gate. Only lines the owner sent pass (sender = a --me name / handle / number,
// exact after trimming case, spaces and direction marks). Everyone else's messages, names, numbers and media
// names are dropped and only counted; their timestamps are used inside the gate only, to tell whether each of
// the owner's turns started a conversation or answered one, and how fast. A chat is an opaque id; its file name
// is cited with every other sender's name and any phone number masked (`@…`). No message text leaves the gate.
function ownChat(r, me, drop, care) {
  care = care || CARE_DEFAULT;
  const meNames = new Set(Array.from(me).map(chatNorm)), meDigits = new Set(Array.from(me).map(chatDigits).filter(Boolean));
  // A Telegram sender is also matched on its exact account id (`from_id`, e.g. user123456789), never on the id's digits.
  // Step 15: in an Apple Messages or Signal export (only), the exporter writes the owner as "Me" from the database's
  // own is-from-me flag (r.ownerMark); a contact merely named "Me" in a WhatsApp or Telegram export never matches it.
  const isMe = m => meNames.has(chatNorm(m.sender)) || (!!m.senderId && meNames.has(chatNorm(m.senderId))) ||
    !!(chatDigits(m.sender) && meDigits.has(chatDigits(m.sender))) || (!!r.ownerMark && chatNorm(m.sender) === r.ownerMark);
  const key = r.key || r.chat, hash = s => crypto.createHash('sha256').update(s).digest('hex');
  const others = new Set();
  r.messages.forEach(m => {
    if (!isMe(m)) others.add(m.senderId ? 'id:' + chatNorm(m.senderId) : chatNorm(m.sender));
    else if (m.mail) m.mail.to.forEach(a => { if (!meNames.has(a)) others.add(a); }); // recipients: a head-count, never a name
  });
  others.forEach(n => drop.peopleIds.add(personId('chat|' + n)));
  drop.system += r.system;
  let label = r.chat.replace(/\+?\d[\d\s()-]{6,}\d/g, '@…');
  const tokens = new Set();
  r.messages.forEach(m => { if (!isMe(m)) tokens.add(chatNorm(m.sender)); });
  others.forEach(n => tokens.add(n.replace(/^id:/, '')));
  Array.from(tokens).forEach(n => n.split(/[\s@.]+/).forEach(t => { if (t.length >= 3) tokens.add(t); }));
  Array.from(tokens).filter(t => t.length >= 3).sort((x, y) => y.length - x.length).forEach(t => { label = label.replace(new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '@…'); });
  label += '~' + hash('chat|' + key).slice(0, 4);
  const chatId = hash('chatid|' + key).slice(0, 12);
  const byId = new Map();
  r.messages.forEach(m => { if (m.mail && m.mail.id) byId.set(m.mail.id, m); });
  const out = [];
  let prev = null; // the message before: whose (owner or not) and when
  for (const m of r.messages) {
    const media = !!m.media || CHAT_MEDIA.test(m.text.trim());
    if (media) drop.media++; // media file names never pass, the owner's included: counted, never named
    const mine = isMe(m);
    if (!mine) { drop.messages++; prev = { me: false, ms: m.ms }; continue; }
    let turn = 'more', replyMins = null, id = chatId, group = others.size > 1;
    if (m.mail) { // a mail's conversation is its thread; its turn comes from In-Reply-To / References, not from file order
      const parent = m.mail.parent ? byId.get(m.mail.parent) : null;
      id = hash('chatid|' + key + '|' + (m.mail.root || m.mail.id || 'line' + m.line)).slice(0, 12);
      group = m.mail.to.filter(a => !meNames.has(a)).length > 1;
      if (!m.mail.parent) turn = 'start';
      else if (!parent) turn = 'answer'; // answers a mail not in this file: an answer, with no time to measure
      else if (!isMe(parent)) { turn = 'answer'; replyMins = Math.max(0, Math.round((m.ms - parent.ms) / 6e4)); }
    } else if (!prev || m.ms - prev.ms >= CHAT_GAP) turn = 'start';
    else if (!prev.me) { turn = 'answer'; replyMins = Math.max(0, Math.round((m.ms - prev.ms) / 6e4)); }
    const t = media && !m.mail ? '' : m.text;
    out.push({ source: 'chat', chat: label, chatId: id, group, line: m.line, date: new Date(m.ms).toISOString(), turn, replyMins, mail: !!m.mail, ...(m.zone ? { zone: m.zone } : {}),
      care: care.test(t), words: (t.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).filter(w => !/\p{Script=Han}/u.test(w)).length + (t.match(/\p{Script=Han}/gu) || []).length });
    prev = { me: true, ms: m.ms };
  }
  if (!out.length) drop.chatsWithoutYou++;
  return out;
}

// ---- record source: how you rest (step 16): your own Apple Health export ------------------------------------
// Apple Health (Health app → your picture → Export All Health Data) writes export.zip; unzipped, `export.xml` holds every
// record as one `<Record …>` start tag per line, each with its own UTC offset (`2026-11-03 23:41:05 +0800`). It can be
// hundreds of MB, so it is streamed in chunks, line by line, and never held whole. Only two kinds are read: sleep
// (HKCategoryTypeIdentifierSleepAnalysis, the asleep values only; in bed and awake are not sleep) and step counts.
// Everything else (heart rate, HRV, blood oxygen, workouts and their routes, ECGs, clinical records, the <Me> profile)
// is counted and never parsed; export_cda.xml (a clinical document) is never opened. Sources stay inside the gate.
const HEALTH_SLEEP = 'HKCategoryTypeIdentifierSleepAnalysis', HEALTH_STEPS = 'HKQuantityTypeIdentifierStepCount';
const HEALTH_ASLEEP = /^HKCategoryValueSleepAnalysis(Asleep|AsleepUnspecified|AsleepCore|AsleepDeep|AsleepREM)$/;
const HEALTH_OTHER = /^\s*<(Record|Workout|ActivitySummary|ClinicalRecord|Correlation|Audiogram|VisionPrescription)\b/;
const HEALTH_DATE = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d) ([+-])(\d\d)(\d\d)$/;
const NIGHT_GAP = 90 * 6e4, NIGHT_MIN = 180; // asleep spells less than 90 min apart are one sleep; 3 h+ asleep is a night
function xmlUnescape(s) {
  return String(s).replace(/&(lt|gt|quot|apos|amp|#x[0-9a-f]+|#\d+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1))
    : { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' }[e.toLowerCase()]);
}
function healthNorm(s) { return chatNorm(String(s || '').replace(/[’‘ʼ`´]/g, "'")); }
// Streams a file line by line: fixed-size chunks, never the whole file in memory. onLine(text, lineNo) → false stops.
function eachLine(file, onLine) {
  // A newline byte never occurs inside a multi-byte UTF-8 character, so each chunk is cut at its last newline and
  // only whole lines are decoded; the tail waits for the next chunk.
  const fd = fs.openSync(file, 'r'), buf = Buffer.alloc(1 << 20);
  let rest = Buffer.alloc(0), n = 0, stop = false;
  try {
    for (let got; !stop && (got = fs.readSync(fd, buf, 0, buf.length, null)) > 0;) {
      const chunk = rest.length ? Buffer.concat([rest, buf.subarray(0, got)]) : buf.subarray(0, got), cut = chunk.lastIndexOf(10);
      if (cut < 0) { rest = Buffer.from(chunk); continue; }
      rest = Buffer.from(chunk.subarray(cut + 1));
      for (const p of chunk.toString('utf8', 0, cut).split('\n')) if (onLine(p.replace(/\r$/, ''), ++n) === false) { stop = true; break; }
    }
    if (!stop && rest.length) onLine(rest.toString('utf8').replace(/\r$/, ''), ++n);
  } finally { fs.closeSync(fd); }
  return n;
}
function healthTime(v) { // "2026-11-03 23:41:05 +0800" → { ms, off: '+08:00' }; null if unreadable
  const m = HEALTH_DATE.exec(String(v || '').trim());
  if (!m) return null;
  const off = m[3] + m[4] + ':' + m[5], ms = Date.parse(m[1] + 'T' + m[2] + off);
  return isNaN(ms) ? null : { ms, off };
}
function isoAt(ms, off) { return new Date(ms + offsetAt(0, off) * 6e4).toISOString().slice(0, 19) + off; }
// Reads one export.xml into raw samples. Raw samples still carry an index into the export's source names;
// ownHealth() is the only place that sees those names, and it drops them.
function parseHealth(file) {
  const raw = { source: 'health', key: 'health|' + fs.realpathSync(file), samples: [], sources: [], notRead: 0, inBed: 0, unreadable: 0, exportDate: null };
  const srcIx = new Map();
  let isHealth = false;
  eachLine(file, (line, n) => {
    if (!isHealth) {
      if (/<!DOCTYPE HealthData\b|<HealthData\b/.test(line)) isHealth = true;
      else if (/<Record\b/.test(line) || n > 5000) return false; // a Record before HealthData, or no HealthData in the head: not an Apple Health export
      return;
    }
    if (!raw.exportDate) { const e = /<ExportDate value="([^"]*)"/.exec(line); if (e) raw.exportDate = e[1]; }
    const t = /^\s*<Record type="(HKCategoryTypeIdentifierSleepAnalysis|HKQuantityTypeIdentifierStepCount)"/.exec(line);
    if (!t) { if (HEALTH_OTHER.test(line)) raw.notRead++; return; }
    const a = {};
    line.replace(/(\w+)="([^"]*)"/g, (m, k, v) => { a[k] = v; return m; });
    const s = healthTime(a.startDate), e = healthTime(a.endDate);
    if (!s || !e || e.ms < s.ms) { raw.unreadable++; return; }
    let v;
    if (t[1] === HEALTH_SLEEP) { if (!HEALTH_ASLEEP.test(a.value || '')) { raw.inBed++; return; } v = (e.ms - s.ms) / 6e4; } // an asleep span: all of it asleep
    else { v = Number(a.value); if (!(v >= 0) || !isFinite(v)) { raw.unreadable++; return; } }
    const name = xmlUnescape(a.sourceName || '');
    if (!srcIx.has(name)) { srcIx.set(name, raw.sources.length); raw.sources.push(name); }
    raw.samples.push({ k: t[1] === HEALTH_SLEEP ? 'sleep' : 'steps', src: srcIx.get(name), a: s.ms, b: e.ms, off: s.off, offEnd: e.off, v, line: n });
  });
  if (!isHealth) throw new Error(file + ': not an Apple Health export.xml (no <HealthData> in its head). Export it from the Health app (your picture → Export All Health Data), unzip export.zip, and pass --health the export.xml or its folder.');
  // Cited as export.xml~<4 hex of the export's own date>: the same export cites the same way wherever it sits.
  raw.file = path.basename(file) + '~' + crypto.createHash('sha256').update('health|' + (raw.exportDate || raw.key)).digest('hex').slice(0, 4);
  return raw;
}
// ---- how you rest, from more devices (step 17): Fitbit (Google Takeout) and Garmin (account data export) ---------------
// Both are a whole account's export: no record names a device, so the account is the one source (see ownHealth). Each is
// many JSON files (Fitbit: one file per 30 days per kind; Garmin: one per date range); a folder is walked by file NAME
// only, and only the files below are opened, one at a time, parsed, reduced and let go: a folder is never held at once.
// - Fitbit `sleep-YYYY-MM-DD.json`: [{ startTime, endTime, minutesAsleep, ... }]. startTime has no offset: it is the
//   wall clock of the night, read in --tz and moved by a calendar journey (step 14), as a chat export is.
// - Fitbit `steps-YYYY-MM-DD.json`: [{ dateTime: "MM/DD/YY HH:MM:SS", value: "12" }], one per minute, in UTC (the
//   export writes per-minute steps and heart rate in UTC, sleep in local time). Summed per UTC quarter hour inside the
//   parser (step 21; per UTC hour before), so a year is about 36,000 samples, not 500,000 minutes, and each sum lies
//   whole in one local hour even at +05:30 or +05:45; a minute with 0 steps is not a step.
// - Garmin `…_sleepData.json` (DI_CONNECT/DI-Connect-Wellness): [{ sleepStartTimestampGMT, sleepEndTimestampGMT,
//   deepSleepSeconds, lightSleepSeconds, remSleepSeconds, awakeSleepSeconds, ... }]. GMT: an instant with no zone of
//   its own, placed by --tz and journeys. Minutes asleep = deep + light + REM (awake and unmeasured are not sleep).
// - Garmin `UDSFile_<from>_<to>[_<account no.>].json` (DI_CONNECT/DI-Connect-Aggregator; step 23): the daily summaries,
//   [{ calendarDate, totalSteps, ... }], one record per day, about three months per file. Read: calendarDate (a date,
//   "YYYY-MM-DD", or in older exports { date: "YYYY-MM-DD…" | "Mon D, YYYY …" }) and totalSteps (that day's count):
//   a day total only, read as that day in --tz, as Oura's is. Its other fields (heart rate, stress, Body Battery,
//   calories, SpO2) stay unread in the parsed record. A day with no totalSteps (null; a `{ "retro": false }` stub) is no
//   step day. Fields per community readers of real exports (no Garmin document); a file without them reads as
//   unreadable, counted. Garmin's finer steps are its monitoring FIT files (step 24, below).
// - Garmin `UploadedFiles_*.zip` (DI-Connect-Uploaded-Files; step 24), or `*.fit` files already unzipped: see fitFile.
// - Fitbit after the move to Google accounts (step 43): a migrated account's Takeout (Takeout/Fitbit/ or Takeout/Google
//   Health/) no longer writes Global Export Data/ (seen in a real export of 2026-11-11: jflynn99/joeflynnpm.com issue 80);
//   sleep and steps are CSVs in two folders, both read:
//   `Health Fitness Data_GoogleData/UserSleeps_*.csv`: one sleep per row; read: sleep_start, sleep_end (UTC instants with
//   their zone, '2025-12-03 21:12:30+0000'), minutes_asleep (not minutes_in_sleep_period, the time in bed), and
//   start_utc_offset, end_utc_offset (the wearer's own offset: the night is read at it, as an Apple record is; none,
//   placed by --tz). Columns per two independent readers (armixlabs/FitbitToGarminConverter, digital-wellbeing/
//   universal-data-donor, Oct 2026) and two more that read the same names; no real row is printed anywhere seen.
//   `Physical Activity_GoogleData/steps_<date>.csv` (or in a Steps/ folder below it): timestamp (a UTC instant, 'Z'),
//   steps, and maybe `data source` (the same walk once per source: phone, band, Health Connect). Each source, and a
//   timestamp written twice for one, is its own lane: an hour two lanes counted takes the higher, never the sum (step
//   19), and so does an hour the legacy steps-*.json (lane 0) holds too. A time with no zone of its own is unreadable,
//   counted: never guessed. A file named like these without the columns stops the run and names the column.
//   Never opened: UserSleepStages, UserSleepScores, UserExercises, heart rate, calories and every other CSV and readme.
// Never opened: every other file (heart rate, HRV, SpO2, calories, weight, exercise and its GPS, profile, menstrual
// health, and the rest): counted.
const FB_SLEEP_CSV = /^UserSleeps(_[\w.-]*)?\.csv$/i, FB_STEPS_CSV = /^steps(_\d{4}-\d\d-\d\d|_all)?\.csv$/i, FB_ACTIVITY_DIR = /(^|[\/\\])Physical Activity_GoogleData([\/\\]|$)/i;
const FB_CSV_TIME = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d)(\.\d+)?\s*(Z|[+-]\d\d:?\d\d)$/;
function fitbitCsvTime(v) { // a UTC instant with its own zone ('2025-12-03 21:12:30+0000', '…T…Z'); null with none: never guessed
  const m = FB_CSV_TIME.exec(String(v || '').trim());
  if (!m) return null;
  const z = m[4] === 'Z' ? 'Z' : m[4].length === 5 ? m[4].slice(0, 3) + ':' + m[4].slice(3) : m[4], ms = Date.parse(m[1] + 'T' + m[2] + (m[3] || '') + z);
  return isNaN(ms) ? null : ms;
}
const fitbitStepsCsv = f => FB_STEPS_CSV.test(path.basename(f)) && FB_ACTIVITY_DIR.test(path.dirname(f)); // only in Physical Activity_GoogleData/
const FITBIT_SLEEP = /^sleep-\d{4}-\d\d-\d\d\.json$/i, FITBIT_STEPS = /^steps-\d{4}-\d\d-\d\d\.json$/i, GARMIN_SLEEP = /(^|_)sleepData\.json$/i;
const GARMIN_UPLOADS = /^UploadedFiles_[\w.-]*\.zip$/i, GARMIN_FIT = /\.fit$/i;
const GARMIN_STEPS = /^UDSFile_[\w.-]*\.json$/i, GARMIN_DAY = /^(\d{4})-(\d\d)-(\d\d)(?![\d])/, GARMIN_DAY_US = /^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})\b/;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// A Garmin calendarDate → { y, mo, d } or null: "2024-01-31", { date: "2024-01-31" }, { date: "Jan 31, 2024 12:00:00 AM" }.
function garminDay(v) {
  const t = String(v && typeof v === 'object' ? v.date || '' : v || '').trim();
  let m = GARMIN_DAY.exec(t), y, mo, d;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; } else if ((m = GARMIN_DAY_US.exec(t)) && MONTHS.includes(m[1])) { y = +m[3]; mo = MONTHS.indexOf(m[1]) + 1; d = +m[2]; } else return null;
  const ms = Date.UTC(y, mo - 1, d), c = new Date(ms);
  return c.getUTCFullYear() === y && c.getUTCMonth() === mo - 1 && c.getUTCDate() === d ? { y, mo, d } : null;
}
const FITBIT_TIME = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(\.\d+)?$/, FITBIT_MINUTE = /^(\d\d)\/(\d\d)\/(\d\d) (\d\d):(\d\d):(\d\d)$/;
const GARMIN_GMT = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(\.\d+)?$/;
// - Oura `sleepmodel.csv` (or `sleep.csv`; a date range may follow the name) from the web export (Membership Hub → Export
//   data): one row per sleep period, `;` or `,` between cells, JSON inside some cells written as is. Read: bedtime_start,
//   bedtime_end (ISO 8601 with the ring's own UTC offset: read at it, as an Apple record is) and total_sleep_duration
//   (seconds asleep, not time in bed). type `deleted` or `rest` is not sleep (counted). Headers checked against a real
//   export (Zenodo 10.5281/zenodo.17411232, CC BY 4.0); a file without these columns stops the run.
// - Oura `dailyactivity.csv`: `day` (a date, no clock: read as that day in --tz) and `steps`. Its header is attested by an
//   open-source parser and Oura's API v2 daily_activity model, which sleepmodel.csv follows column for column.
const OURA_SLEEP = /^(sleepmodel|sleep)(_[\d_-]+)?\.csv$/i, OURA_STEPS = /^daily_?activity(_[\d_-]+)?\.csv$/i;
const OURA_TIME = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(\.\d+)?(Z|[+-]\d\d:\d\d)$/, OURA_DAY = /^(\d{4})-(\d\d)-(\d\d)$/;
const HEALTH_FILE_MAX = 256 * 1024 * 1024; // one account-export file; a bigger one is not what these exports write
// A cited file name keeps its kind and dates; an email, and any run of 6+ digits that is not a date (Garmin puts the
// account's number in its file names), become @…. Then ~4 hex of the name and size: the same file cites the same way.
function healthCiteName(f) {
  const b = path.basename(f), m = b.replace(/[^\s_@\/]+@[^\s_\/]+/g, '@…').replace(/(^|[^\d-])\d{6,}(?![\d-])/g, '$1@…');
  return m + '~' + crypto.createHash('sha256').update('health|' + b + '|' + fs.statSync(f).size).digest('hex').slice(0, 4);
}
// Walks a folder by name, never following a link; returns the files each reader takes. No file is opened here but a
// bare sleep.csv or a SLEEP_<id>.csv, whose first line alone is read to tell Withings' (from, to) and Zepp's (date,
// deepSleepTime, step 27) from Oura's (step 26).
function accountFiles(dir) {
  const found = { fitbitSleep: [], fitbitSteps: [], fitbitSleepCsv: [], fitbitStepsCsv: [], garminSleep: [], garminSteps: [], garminFit: [], ouraSleep: [], ouraSteps: [], samsungSteps: [], samsungSleep: [], samsungStage: [], withingsSteps: [], withingsSleep: [], zeppSleep: [], zeppMinute: [], zeppDay: [], zeppSleepMin: [], huaweiSteps: [], huaweiDetail: [], polarActivity: [], polarSleep: [], miFitness: [], whoopSleep: [], googleFitDay: [], googleFitSleep: [], googleFitSeg: [], hc: [], gfUnseen: [], whUnseen: 0, other: 0 };
  const walk = (d, depth) => {
    if (depth > 8) return;
    const whoopBefore = found.whoopSleep.length;
    let whoopCycles = false;
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((x, y) => x.name < y.name ? -1 : 1)) {
      if (e.isFile() && WH_CYCLES.test(e.name)) whoopCycles = true; // step 47: Whoop's cycles file (never opened, counted below)
      const f = path.join(d, e.name);
      if (e.isFile() && gfUnseenLang(f)) found.gfUnseen.push(gfUnseenLang(f)); // step 38: counted and said, still never opened (counted with the rest below)
      if (e.isDirectory()) walk(f, depth + 1);
      else if (!e.isFile()) continue;
      else if (gfDayFile(f)) found.googleFitDay.push(f); // step 34: Google Fit's <date>.csv, only in Daily activity metrics/ (or a seen localised name: step 35)
      else if (GF_SLEEP.test(e.name)) found.googleFitSleep.push(f); // step 34: a Google Fit sleep session (<start>_SLEEP.json: no other reader's)
      else if (GF_SEG.test(e.name)) found.googleFitSeg.push(f); // step 36: Google Fit's raw sleep stages (All Data/…sleep.segment…json: no other reader's)
      else if (FITBIT_SLEEP.test(e.name)) found.fitbitSleep.push(f);
      else if (FITBIT_STEPS.test(e.name)) found.fitbitSteps.push(f);
      else if (FB_SLEEP_CSV.test(e.name)) found.fitbitSleepCsv.push(f); // step 43: a migrated account's Takeout
      else if (fitbitStepsCsv(f)) found.fitbitStepsCsv.push(f);
      else if (GARMIN_SLEEP.test(e.name)) found.garminSleep.push(f);
      else if (GARMIN_STEPS.test(e.name)) found.garminSteps.push(f);
      else if (GARMIN_UPLOADS.test(e.name) || GARMIN_FIT.test(e.name)) found.garminFit.push(f);
      else if (WI_STEPS.test(e.name)) found.withingsSteps.push(f);
      else if (WI_SLEEP.test(e.name) && withingsSleepFile(f)) found.withingsSleep.push(f); // step 26: a bare sleep.csv is Withings' or Oura's: its first line says
      else if (HW_STEPS.test(e.name)) found.huaweiSteps.push(f); // step 28: Huawei Health's two files (names with spaces: no other reader's)
      else if (HW_DETAIL.test(e.name)) found.huaweiDetail.push(f);
      else if (PL_ACTIVITY.test(e.name)) found.polarActivity.push(f); // step 29: Polar's two kinds (activity-<date>-<id>.json, sleep_result*.json: no other reader's)
      else if (PL_SLEEP.test(e.name)) found.polarSleep.push(f);
      else if (WH_SLEEP.test(e.name) && whoopSleepFile(f)) found.whoopSleep.push(f); // step 31: Whoop's sleeps.csv, told by its first line (Oura's sleep*.csv never matches sleeps.csv)
      else if (MI_FITNESS.test(e.name)) found.miFitness.push(f); // step 30: Mi Fitness' one table read (<date>_<id>_MiFitness_hlth_center_fitness_data.csv: no other reader's)
      else if (ZP_MINUTE.test(e.name)) found.zeppMinute.push(f); // step 27: Zepp's files, before Oura's: SLEEP_<id>.csv is also Oura's name
      else if (ZP_DAY.test(e.name)) found.zeppDay.push(f);
      else if (ZP_SLEEP.test(e.name) && zeppSleepFile(f)) found.zeppSleep.push(f); // its first line says Zepp's or Oura's
      else if (ZP_SLEEP_MIN.test(e.name)) found.zeppSleepMin.push(f); // step 54: Zepp's sleep minutes, read beside SLEEP (step 42: never opened)
      else if (OURA_SLEEP.test(e.name)) found.ouraSleep.push(f);
      else if (OURA_STEPS.test(e.name)) found.ouraSteps.push(f);
      else if (HC_DB.test(e.name)) found.hc.push(f);
      else if (SH_STEPS.test(e.name)) found.samsungSteps.push(f);
      else if (SH_SLEEP.test(e.name)) found.samsungSleep.push(f);
      else if (SH_STAGE.test(e.name)) found.samsungStage.push(f);
      else found.other++;
    }
    if (whoopCycles && found.whoopSleep.length === whoopBefore) found.whUnseen++; // step 47: a Whoop export whose sleep file is in no language read: said, never silent
  };
  walk(dir, 0);
  return found;
}
function healthJson(f, what) { // one file, whole: these are an account's 30-day slices, never the whole export
  const size = fs.statSync(f).size;
  if (size > HEALTH_FILE_MAX) throw new Error('--health: ' + path.basename(f) + ' is ' + Math.round(size / 1e6) + ' MB, larger than any ' + what + ' file. Nothing was written.');
  let a;
  try { a = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error('--health: ' + path.basename(f) + ' is not readable JSON (' + e.message + '). Nothing was written.'); }
  if (!Array.isArray(a)) throw new Error('--health: ' + path.basename(f) + ' is not ' + what + ' file (no list of records). Nothing was written.');
  return a;
}
function accountRaw(kind, dir, other) {
  return { source: 'health', format: kind, account: true, key: 'health|' + kind + '|' + fs.realpathSync(dir), samples: [], sources: [{ fitbit: 'Fitbit account', garmin: 'Garmin account', oura: 'Oura account', samsung: 'Samsung Health account', withings: 'Withings account', zepp: 'Zepp account', huawei: 'Huawei Health account', polar: 'Polar account', mifitness: 'Mi Fitness account', whoop: 'Whoop account', googlefit: 'Google Fit account' }[kind]],
    notRead: 0, inBed: 0, unreadable: 0, offUnseen: 0, filesNotRead: other || 0, file: kind, fitRead: 0, fitOther: 0, fitRefused: 0 };
}
// One CSV row: cells split at the delimiter; a quote opens a quoted cell only at the cell's start ("" is a quote), so a
// JSON cell Oura writes unquoted (`{"score": 87}`) stays whole.
function csvCells(line, d, bs) { // bs: a quote escaped with a backslash inside a quoted cell (Zepp's, step 41) is a quote
  const out = [];
  let i = 0;
  for (;;) {
    let cell = '';
    if (line[i] === '"') {
      for (i++; i < line.length; i++) { if (bs && line[i] === '\\' && line[i + 1] === '"') { cell += '"'; i++; } else if (line[i] === '"') { if (line[i + 1] === '"') { cell += '"'; i++; } else { i++; break; } } else cell += line[i]; }
      const j = line.indexOf(d, i); cell += j < 0 ? line.slice(i) : line.slice(i, j); i = j < 0 ? line.length + 1 : j + 1;
    } else { const j = line.indexOf(d, i); cell = j < 0 ? line.slice(i) : line.slice(i, j); i = j < 0 ? line.length + 1 : j + 1; }
    out.push(cell);
    if (i > line.length) return out;
  }
}
// Streams one Oura CSV (never whole), header first; onRow(cells by column name, lineNo). Needs every column in need.
function ouraRows(f, need, onRow) {
  const size = fs.statSync(f).size;
  if (size > HEALTH_FILE_MAX) throw new Error('--health: ' + path.basename(f) + ' is ' + Math.round(size / 1e6) + ' MB, larger than any Oura export file. Nothing was written.');
  let cols = null, d = ';';
  eachLine(f, (line, n) => {
    if (!cols) {
      line = line.replace(/^\uFEFF/, '');
      d = (line.split(';').length >= line.split(',').length) ? ';' : ',';
      cols = csvCells(line, d).map(c => c.trim().toLowerCase());
      const miss = need.filter(c => !cols.includes(c));
      if (miss.length) throw new Error('--health: ' + path.basename(f) + ' is not an Oura export file (no ' + miss.join(', ') + ' column). Nothing was written.');
      return;
    }
    if (!line.trim()) return;
    const cells = csvCells(line, d), row = {};
    if (cells.length !== cols.length) { onRow(null, n); return; }
    cols.forEach((c, i) => { row[c] = cells[i]; });
    onRow(row, n);
  });
}
function parseOura(dir, files, tz, other) {
  const raw = accountRaw('oura', dir, other);
  const at = v => { const m = OURA_TIME.exec(String(v || '').trim()); if (!m) return null; const off = m[3] === 'Z' ? '+00:00' : m[3], ms = Date.parse(m[1] + off); return isNaN(ms) ? null : { ms, off }; };
  for (const f of files.ouraSleep) {
    const cite = healthCiteName(f);
    ouraRows(f, ['bedtime_start', 'bedtime_end', 'total_sleep_duration', 'type'], (x, n) => {
      if (!x) { raw.unreadable++; return; }
      if (/^(deleted|rest)$/i.test(x.type.trim())) { raw.inBed++; return; } // a deleted or rest-mode period is not sleep
      const s = at(x.bedtime_start), e = at(x.bedtime_end), v = x.total_sleep_duration.trim() === '' ? NaN : Number(x.total_sleep_duration) / 60;
      if (!s || !e || !(e.ms >= s.ms) || !(v >= 0) || !isFinite(v) || v > (e.ms - s.ms) / 6e4 + 1) { raw.unreadable++; return; }
      raw.samples.push({ k: 'sleep', src: 0, a: s.ms, b: e.ms, off: s.off, offEnd: e.off, v, line: n, file: cite });
    });
  }
  for (const f of files.ouraSteps) {
    const cite = healthCiteName(f);
    ouraRows(f, ['day', 'steps'], (x, n) => {
      const m = x && OURA_DAY.exec(x.day.trim()), v = x && x.steps.trim() !== '' ? Number(x.steps) : NaN;
      if (!m || !(v >= 0) || !isFinite(v)) { raw.unreadable++; return; }
      if (!v) return;
      const a = wallToUtc({ y: +m[1], mo: +m[2], d: +m[3], h: 12, mi: 0, s: 0 }, tz); // a date with no clock: that day, at noon in --tz
      raw.samples.push({ k: 'steps', src: 0, a, b: a, v, line: n, file: cite, day: true }); // a day total: no hour to merge by (step 19)
    });
  }
  return raw;
}
// ---- Samsung Health (step 25): its own export, Settings → Download personal data ----------------------------------------
// Samsung Health writes a folder (samsunghealth_<name>_<time>/) of CSV files, one per data type, named
// <type>.<time>.csv; each starts with a metadata line (`<type>,<schema no.>,<version>`), then the header. Column names
// may carry the type's prefix (com.samsung.health.step_count.start_time) or not; a column is matched by the name after
// its last dot. A row may end in a trailing comma. Samsung publishes no data dictionary for the export: the files and
// columns below are the ones open-source readers of real exports read (samsung-health-mcp, TX-Method-App, a 2022 pandas
// walkthrough, nostalgia), with Samsung's SDK names (HealthConstants.StepCount, Sleep, SleepStage) for their meaning.
// - com.samsung.shealth.tracker.pedometer_step_count.<time>.csv: start_time, end_time (UTC, "YYYY-MM-DD HH:MM:SS.sss"),
//   time_offset ("UTC+0800": the phone's or watch's own offset: read at it, as an Apple record is), count, deviceuuid
//   (which of the account's devices counted it). Spread over its span pro rata and summed per device per UTC quarter
//   hour inside the reader (step 21), as Health Connect's are, so years of minute rows are held as quarter sums.
// - com.samsung.shealth.sleep.<time>.csv (or com.samsung.health.sleep): start_time, end_time, time_offset, deviceuuid,
//   datauuid. A session is all asleep less its awake stages in sleep_stage, when that file has any for it.
// - com.samsung.health.sleep_stage.<time>.csv (or com.samsung.shealth.sleep_stage): start_time, end_time, stage
//   (40001 awake, 40002 light, 40003 deep, 40004 REM), sleep_id (the session's datauuid). Only awake minutes are kept,
//   per session id, to take them off that session; read before the sessions.
// Never opened: step_daily_trend and pedometer_day_summary (Samsung's own day totals: the rows above already hold every
// device's steps, and the hour-merged day is counted from them), heart rate, stress, exercise and its GPS (`jsons/`,
// `files/`), weight, the profile and the rest: counted. Two of the account's devices (a phone and a Galaxy Watch) are two
// sources inside the one account: both pass (the account rule), an hour both counted takes the higher count, never the
// sum (step 19), and their nights merge (overlaps counted once).
const SH_STEPS = /^com\.samsung\.shealth\.tracker\.pedometer_step_count(\.[\w-]+)?\.csv$/i;
const SH_SLEEP = /^com\.samsung\.s?health\.sleep(\.\d[\w-]*)?\.csv$/i, SH_STAGE = /^com\.samsung\.s?health\.sleep_stage(\.\d[\w-]*)?\.csv$/i;
const SH_TIME = /^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d:\d\d)(\.\d+)?(Z|[+-]\d\d:?\d\d)?$/, SH_OFF = /^(?:UTC|GMT)?\s*([+-])(\d\d):?(\d\d)$/i, SH_AWAKE = 40001;
function samsungOffset(v) { // "UTC+0800" → '+08:00'; null when the row carries none
  const m = SH_OFF.exec(String(v || '').trim());
  return m && +m[2] <= 18 && +m[3] < 60 ? m[1] + m[2] + ':' + m[3] : null;
}
function samsungTime(v) { // a UTC instant: "2026-11-03 15:41:05.000" (no zone: UTC), an ISO time with its own zone, or epoch ms
  v = String(v || '').trim();
  if (/^\d{12,14}$/.test(v)) return Number(v);
  const m = SH_TIME.exec(v);
  if (!m) return null;
  const z = !m[4] || m[4] === 'Z' ? 'Z' : m[4].length === 5 ? m[4].slice(0, 3) + ':' + m[4].slice(3) : m[4], ms = Date.parse(m[1] + 'T' + m[2] + (m[3] || '') + z);
  return isNaN(ms) ? null : ms;
}
// Streams one Samsung Health CSV (never whole): the metadata line, then the header; onRow(cells by column name, lineNo).
function samsungRows(f, need, onRow) {
  const size = fs.statSync(f).size;
  if (size > HEALTH_FILE_MAX) throw new Error('--health: ' + path.basename(f) + ' is ' + Math.round(size / 1e6) + ' MB, larger than any Samsung Health export file. Nothing was written.');
  let cols = null;
  eachLine(f, (line, n) => {
    if (!cols) {
      const c = csvCells(line.replace(/^\uFEFF/, ''), ',').map(x => x.trim().toLowerCase().replace(/^.*\./, ''));
      const miss = need.filter(x => !c.includes(x));
      if (!miss.length) { cols = c; return; }
      if (n === 1) return; // the metadata line (`<type>,<schema no.>,<version>`): the header is the next line
      throw new Error('--health: ' + path.basename(f) + ' is not a Samsung Health export file this mirror can read (no ' + miss.join(', ') + ' column). Nothing was written.');
    }
    if (!line.trim()) return;
    const cells = csvCells(line, ',');
    if (cells.length === cols.length + 1 && cells[cells.length - 1].trim() === '') cells.pop(); // a trailing comma
    if (cells.length !== cols.length) { onRow(null, n); return; }
    const row = {};
    cols.forEach((x, i) => { if (x && !(x in row)) row[x] = cells[i].trim(); });
    onRow(row, n);
  });
  if (!cols) throw new Error('--health: ' + path.basename(f) + ' is not a Samsung Health export file this mirror can read (no header with ' + need.join(', ') + '). Nothing was written.');
}
function parseSamsung(dir, files, tz, other) {
  const raw = accountRaw('samsung', dir, other), devIx = new Map();
  raw.sources = []; // one per device of the account (deviceuuid), each the owner's (the account rule): merged by the hour, never summed
  const dev = id => { id = id || ''; if (!devIx.has(id)) { devIx.set(id, raw.sources.length); raw.sources.push('Samsung Health account'); } return devIx.get(id); };
  const awake = new Map(); // sleep session id → awake minutes in it (only ids and minutes)
  for (const f of files.samsungStage || []) {
    samsungRows(f, ['start_time', 'end_time', 'stage', 'sleep_id'], x => {
      if (!x) { raw.unreadable++; return; }
      if (Number(x.stage) !== SH_AWAKE || !x.sleep_id) return;
      const a = samsungTime(x.start_time), b = samsungTime(x.end_time);
      if (a === null || b === null || !(b >= a)) { raw.unreadable++; return; }
      awake.set(x.sleep_id, (awake.get(x.sleep_id) || 0) + (b - a) / 6e4);
    });
  }
  for (const f of files.samsungSleep || []) {
    const cite = healthCiteName(f);
    samsungRows(f, ['start_time', 'end_time'], (x, n) => {
      if (!x) { raw.unreadable++; return; }
      const a = samsungTime(x.start_time), b = samsungTime(x.end_time);
      if (a === null || b === null || !(b >= a)) { raw.unreadable++; return; }
      const v = Math.max(0, (b - a) / 6e4 - (x.datauuid ? awake.get(x.datauuid) || 0 : 0));
      if (!v) { raw.inBed++; return; } // a session awake throughout is time in bed, not sleep
      const off = samsungOffset(x.time_offset);
      raw.samples.push(Object.assign({ k: 'sleep', src: dev(x.deviceuuid), a, b, v, line: n, file: cite }, off ? { off, offEnd: off } : {}));
    });
  }
  for (const f of files.samsungSteps || []) {
    const cite = healthCiteName(f), quarters = new Map();
    samsungRows(f, ['start_time', 'count'], (x, n) => {
      if (!x) { raw.unreadable++; return; }
      const a = samsungTime(x.start_time), e = x.end_time ? samsungTime(x.end_time) : a, v = x.count === '' ? NaN : Number(x.count);
      if (a === null || e === null || !(e >= a) || !(v >= 0) || !isFinite(v)) { raw.unreadable++; return; }
      if (!v) return;
      const s = dev(x.deviceuuid), off = samsungOffset(x.time_offset);
      for (const p of quarterPieces(a, e, v)) { // step 21: a row spanning quarters is spread over them pro rata
        const qk = s + '|' + (off || '') + '|' + p.q, t = quarters.get(qk);
        if (t) { t.v += p.v; if (p.a < t.a) { t.a = p.a; t.b = p.a; t.line = n; } } else quarters.set(qk, Object.assign({ k: 'steps', src: s, a: p.a, b: p.a, v: p.v, line: n, file: cite }, off ? { off, offEnd: off } : {}));
      }
    });
    quarters.forEach(t => raw.samples.push(t));
  }
  return raw;
}
// ---- Withings (step 26): its own export, Health Mate web → Settings → Download my data ---------------------------------
// Withings writes a zip of CSV files, one per kind, for one user of the account (the export asks which). Withings
// documents the categories (activity, sleep, weight, blood pressure, temperature) but not the columns: the files and
// columns below follow a real export's files published with an open-source reader (jorgenlt/withings-data-reader: its
// sleep.csv and raw_*.csv files) and a second open reader that reads raw_tracker_steps.csv (withings-to-influxdb).
// - sleep.csv: from, to (ISO times with the device's own offset: "2023-07-27T00:36:00+02:00"), light (s), deep (s),
//   rem (s), awake (s), and heart rate, snoring and events (never read). One row per night (a watch's, a ring's or a
//   Sleep Analyzer mat's); asleep is light + deep + rem. Two of the account's devices on one night merge (step 17).
// - raw_tracker_steps.csv: start (ISO, own offset), duration and value: two lists ("[60,120]", "[34,0]") of the same
//   length; the segments follow each other from start (a row's durations sum to the next row's start, as in the
//   published raw_tracker_sleep-state.csv), each value the steps in its segment. Spread over each segment (step 21) and
//   summed per UTC quarter hour inside the reader, as Samsung's and Health Connect's are.
// The export names no device. One device's rows follow each other; rows that overlap in time can only be two trackers
// (a watch and the phone app) counting the same walk, so each row joins the first lane whose last row ended by its
// start, and each lane is a source inside the account: an hour two lanes counted takes the higher, never the sum (step
// 19). One device is one lane, exactly. Never opened: aggregates_steps.csv and activities.csv (day totals and workouts:
// the segments already hold every step, and a day total would compete with them by a rule the export does not state),
// raw_tracker_sleep-state and raw_bed_* (stages: sleep.csv already says how much was asleep), heart rate, weight,
// blood pressure, the account and user files: counted.
const WI_STEPS = /^raw_tracker_steps\.csv$/i, WI_SLEEP = /^sleep\.csv$/i;
const WI_TIME = /^(\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d)?)(\.\d+)?(Z|[+-]\d\d:\d\d)$/;
function withingsTime(v) { // "2023-07-27T00:36:00+02:00" → { ms, off: '+02:00' }; null without its own offset
  const m = WI_TIME.exec(String(v || '').trim());
  if (!m) return null;
  const off = m[3] === 'Z' ? '+00:00' : m[3], ms = Date.parse(m[1] + (m[2] || '') + off);
  return isNaN(ms) ? null : { ms, off };
}
function withingsList(v) { // "[60,120]" → [60, 120]; null unless every item is a number
  const m = /^\[(.*)\]$/.exec(String(v || '').trim());
  if (!m) return null;
  const a = m[1].trim() === '' ? [] : m[1].split(',').map(x => x.trim() === '' ? NaN : Number(x));
  return a.every(x => isFinite(x)) ? a : null;
}
function csvFirstLine(f) { // a CSV's header alone, from at most its first 512 bytes, lower case: no row is read
  const fd = fs.openSync(f, 'r'), b = Buffer.alloc(512);
  let n;
  try { n = fs.readSync(fd, b, 0, 512, 0); } finally { fs.closeSync(fd); }
  return csvCells(b.toString('utf8', 0, n).replace(/^\uFEFF/, '').split(/\r?\n/)[0], ',').map(x => x.trim().toLowerCase());
}
function withingsSleepFile(f) { // a bare sleep.csv: Withings' when its first line starts from, to (Oura's has bedtime_start)
  const c = csvFirstLine(f);
  return c[0] === 'from' && c[1] === 'to';
}
// Streams one comma CSV (never whole), header first; onRow(cells by column name, lineNo). Needs every column in need;
// what names the export (Withings, Zepp) in the message when a column is missing.
function withingsRows(f, need, onRow) { return plainCsvRows(f, need, 'Withings', onRow); }
function plainCsvRows(f, need, what, onRow, bs, norm) { // norm: a header name's form compared and keyed (Whoop: no case or accents, step 47)
  const size = fs.statSync(f).size;
  if (size > HEALTH_FILE_MAX) throw new Error('--health: ' + path.basename(f) + ' is ' + Math.round(size / 1e6) + ' MB, larger than any ' + what + ' export file. Nothing was written.');
  let cols = null;
  eachLine(f, (line, n) => {
    if (!cols) {
      cols = csvCells(line.replace(/^\uFEFF/, ''), ',').map(c => norm ? norm(c) : c.trim().toLowerCase());
      const miss = need.filter(c => !cols.includes(c));
      if (miss.length) throw new Error('--health: ' + path.basename(f) + ' is not a ' + what + ' export file this mirror can read (no ' + miss.join(', ') + ' column). Nothing was written.');
      return;
    }
    if (!line.trim()) return;
    const cells = csvCells(line, ',', bs), row = {};
    if (cells.length !== cols.length) { onRow(null, n); return; }
    cols.forEach((c, i) => { row[c] = cells[i].trim(); });
    onRow(row, n);
  });
}
function parseWithings(dir, files, tz, other) {
  const raw = accountRaw('withings', dir, other);
  const secs = v => v === '' || v === undefined ? 0 : Number(v);
  for (const f of files.withingsSleep || []) {
    const cite = healthCiteName(f);
    withingsRows(f, ['from', 'to', 'light (s)', 'deep (s)'], (x, n) => {
      if (!x) { raw.unreadable++; return; }
      const s = withingsTime(x.from), e = withingsTime(x.to), v = (secs(x['light (s)']) + secs(x['deep (s)']) + secs(x['rem (s)'])) / 60;
      if (!s || !e || !(e.ms >= s.ms) || !(v >= 0) || !isFinite(v) || v > (e.ms - s.ms) / 6e4 + 1) { raw.unreadable++; return; }
      if (!v) { raw.inBed++; return; } // a night with no light, deep or REM time is time in bed, not sleep
      raw.samples.push({ k: 'sleep', src: 0, a: s.ms, b: e.ms, off: s.off, offEnd: e.off, v, line: n, file: cite });
    });
  }
  for (const f of files.withingsSteps || []) {
    const cite = healthCiteName(f), rows = [];
    withingsRows(f, ['start', 'duration', 'value'], (x, n) => {
      if (!x) { raw.unreadable++; return; }
      const s = withingsTime(x.start), d = withingsList(x.duration), v = withingsList(x.value);
      if (!s || !d || !v || d.length !== v.length || d.some(t => !(t >= 0)) || v.some(t => !(t >= 0))) { raw.unreadable++; return; }
      const segs = [];
      let t = s.ms;
      d.forEach((sec, i) => { segs.push([t, t + sec * 1e3, v[i]]); t += sec * 1e3; }); // the segments follow each other from start
      if (v.some(c => c > 0)) rows.push({ a: s.ms, b: t, off: s.off, line: n, segs });
    });
    rows.sort((p, q) => p.a - q.a || p.line - q.line);
    const laneEnd = [], quarters = new Map(); // lane → its last row's end; rows that overlap in time are two trackers
    for (const r of rows) {
      let lane = laneEnd.findIndex(end => end <= r.a);
      if (lane < 0) { lane = laneEnd.length; if (lane) raw.sources.push('Withings account'); }
      laneEnd[lane] = r.b;
      for (const [a, b, c] of r.segs) {
        if (!c) continue;
        for (const p of quarterPieces(a, b, c)) { // step 21: a segment spanning quarters is spread over them pro rata
          const qk = lane + '|' + r.off + '|' + p.q, q = quarters.get(qk);
          if (q) { q.v += p.v; if (p.a < q.a) { q.a = p.a; q.b = p.a; q.line = r.line; } } else quarters.set(qk, { k: 'steps', src: lane, a: p.a, b: p.a, v: p.v, off: r.off, offEnd: r.off, line: r.line, file: cite });
        }
      }
    }
    quarters.forEach(q => raw.samples.push(q));
  }
  return raw;
}
// ---- Zepp (step 27): its own export, Zepp app → Profile → Settings → Account → Export data -----------------------------
// Zepp (Amazfit watches; Zepp Life, once Mi Fit, for the Xiaomi Mi Band) writes a zip of CSV files, one folder per kind
// (ACTIVITY/ACTIVITY_<id>.csv, ACTIVITY_MINUTE/…, ACTIVITY_STAGE/…, SLEEP/…, HEARTRATE/…, HEARTRATE_AUTO/…, SPORT/…,
// BODY/…, USER/…), for one account. Newer exports are an AES-encrypted zip whose password comes in the email: the
// owner unzips it. Zepp documents none of it; the headers below are the ones open readers of real exports read
// (zoilomora/xiaomi-mi-fit-data-export, Dolnor/mifit-data-export, stephaneseng/mi-band-sleep-data-plotter, a 2026 export
// listed in ZhannaM85/turtle-steps-to-the-goal #365). Columns are matched by name, so older files with lastSyncTime pass.
// - ACTIVITY_MINUTE: date, time ("2018-03-24", "18:26"), steps: the band's steps in that minute. Wall time with no
//   offset: placed by --tz (and journeys, step 14), as Fitbit's sleep is. Summed per lane per UTC quarter hour (step 21).
// - ACTIVITY: date, steps: Zepp's own day total, read as Garmin's is (step 24): it competes with the whole day and checks
//   the minutes (hours kept when they fall short of it by less than 250). An export from before minutes (2019) has only it.
// - SLEEP: date, deepSleepTime, shallowSleepTime, wakeTime, start, stop, REMTime, naps: minutes deep, light, awake and
//   REM; start and stop as epoch seconds (a UTC instant) or a time with its own zone. Asleep is deep + light + REM.
//   The zone a time carries is Zepp's server's (+0000), not where the band was: each night is placed by --tz.
// The export names no device. A minute (or a day) that appears twice can only be two trackers (a band and the phone)
// counting the same walk, so the n-th row for one minute joins lane n, each lane a source inside the account: an hour
// two lanes counted takes the higher, never the sum (step 19). One device is exactly one lane. Never opened:
// ACTIVITY_STAGE (walks and runs: the minutes already hold their steps), naps, HEARTRATE*, SPORT (workouts and routes),
// BODY (weight) and USER (the profile): counted. A bare SLEEP.csv is told from Oura's and Withings' by its first line.
// Step 41 looked for a real export again: still none shown raw, but a second reader (jimliddle/Zeitgeber, 2026, which
// says it was checked against real exports) needs the same columns, reads ACTIVITY_MINUTE as local wall time and SLEEP's
// start and stop as UTC (+0000), as here, and says a quote inside a quoted cell is escaped with a backslash (\"): Zepp's
// rows are split with that rule, so a naps cell holding quotes no longer makes its night unreadable. A clock past 23:59
// (63:54, in a 2022 Zepp Life export posted in zepp-health/rest-api #4) is unreadable, counted, never a later day.
// Step 42 left SLEEP_MINUTE unopened: no row of it was printed anywhere seen. Step 54 saw one: aaryaman1211/HealthAnalysis
// (88ddb4a, 2026-10-16) holds its owner's own two Zepp exports of 2026 (a Mi Band, worn in India), raw as exported.
// SLEEP_MINUTE_<id>.csv, in a SLEEP_MINUTE folder, begins with a BOM; its header is date,time,stage,hr,respiratory_rate;
// a row reads 2026-05-13,02:29,LIGHT,44, (respiratory_rate empty in every row); the stages written are LIGHT, DEEP, REM
// and WAKE, nothing else. Its date is a day ahead: every one of SLEEP's 141 nights begins at the very minute a run of
// minutes begins one day later (none at the same day, none a day earlier), as jimliddle/Zeitgeber says. Its runs hold
// what SLEEP lacks: SLEEP keeps one sleep per date, and 89 runs lie outside every SLEEP night; 84 are under 3 hours
// asleep (naps), 5 are afternoon sleeps of 183 to 234 minutes asleep on days whose night SLEEP holds. Here 3 h+ asleep
// is a night whatever the hour (step 16), so those are read. How:
// - read only beside SLEEP: the shift (a day back, none or a day on) is measured per file against SLEEP's nights in its
//   span, a night matching where its first minute is a minute of the file; one shift must match 3 or more nights and
//   4 in 5 of them, four times any other; else no shift is measured and the file's rows are counted unreadable;
// - wall time with no zone, placed by --tz as ACTIVITY_MINUTE is; asleep is LIGHT, DEEP or REM, WAKE is not; any other
//   stage word, clock or date is unreadable, counted; a minute written twice (the real export repeats 126) counts once;
// - minutes a minute apart make one run; a run that meets a SLEEP night is SLEEP's (never a second copy, never longer);
//   every other run is a sleep, and the one gate makes it a night (3 h+ asleep) or a nap (counted), as for any device.
// Named alone with --health, it stops the run and says so: it has no SLEEP to measure its shift against.
const ZP_SLEEP_MIN = /^sleep_minute(_\d+)?\.csv$/i;
const ZP_SLEEP = /^sleep(_\d+)?\.csv$/i, ZP_MINUTE = /^activity_minute(_\d+)?\.csv$/i, ZP_DAY = /^activity_\d+\.csv$/i;
const ZP_DATE = /^(\d{4})-(\d\d)-(\d\d)$/, ZP_CLOCK = /^(\d\d?):(\d\d)(?::(\d\d))?$/;
const ZP_WHEN = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?(?:\.\d+)?(Z|[+-]\d\d:?\d\d)?$/;
function zeppTime(v, tz) { // epoch seconds (or ms), a time with its own zone, or wall time in --tz → epoch ms; null if none
  v = String(v || '').trim();
  if (/^\d{9,10}$/.test(v)) return Number(v) * 1e3;
  if (/^\d{12,13}$/.test(v)) return Number(v);
  const m = ZP_WHEN.exec(v);
  if (!m) return null;
  if (!m[7]) return wallToUtc({ y: +m[1], mo: +m[2], d: +m[3], h: +m[4], mi: +m[5], s: +(m[6] || 0) }, tz);
  const z = m[7] === 'Z' ? '+00:00' : m[7].replace(/^([+-]\d\d)(\d\d)$/, '$1:$2'), ms = Date.parse(m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':' + (m[6] || '00') + z);
  return isNaN(ms) ? null : ms;
}
function zeppSleepFile(f) { // a SLEEP csv: Zepp's when its first line starts date and holds deepSleepTime (Oura's has bedtime_start)
  const c = csvFirstLine(f);
  return c[0] === 'date' && c.includes('deepsleeptime');
}
const ZP_STAGE = { LIGHT: true, DEEP: true, REM: true, WAKE: false }; // the stage words seen (step 54): asleep or not
function zeppSleepMinutes(f, nights, raw, tz) { // step 54: the runs of SLEEP_MINUTE that no SLEEP night holds
  const cite = healthCiteName(f), rows = [];
  plainCsvRows(f, ['date', 'time', 'stage'], 'Zepp', (x, n) => {
    if (!x) { raw.unreadable++; return; }
    const d = ZP_DATE.exec(x.date), c = ZP_CLOCK.exec(x.time), st = ZP_STAGE[x.stage];
    if (!d || !c || +c[1] > 23 || c[3] || st === undefined) { raw.unreadable++; return; }
    rows.push({ y: +d[1], mo: +d[2], d: +d[3], h: +c[1], mi: +c[2], asleep: st, line: n });
  }, true);
  if (!rows.length) return;
  const place = s => { const m = new Map(); for (const r of rows) { const t = wallToUtc({ y: r.y, mo: r.mo, d: r.d - s, h: r.h, mi: r.mi, s: 0 }, tz); if (!m.has(t)) m.set(t, r); } return m; };
  const tried = [-1, 0, 1].map(s => { // s: how many days ahead the file's date is
    const m = place(s), ts = Array.from(m.keys()), lo = Math.min(...ts), hi = Math.max(...ts);
    const inSpan = nights.filter(([a]) => a >= lo && a <= hi), hit = inSpan.filter(([a]) => { const t = a - a % 6e4; return m.has(t) && !m.has(t - 6e4); }).length; // a run begins there
    return { s, m, hit, n: inSpan.length };
  }).sort((p, q) => q.hit - p.hit);
  const best = tried[0];
  if (!(best.hit >= 3 && best.hit * 5 >= best.n * 4 && best.hit >= 4 * tried[1].hit)) { raw.unreadable += rows.length; return; } // no shift measured: never placed
  const ts = Array.from(best.m.keys()).sort((p, q) => p - q);
  let run = null;
  const close = () => {
    if (!run) return;
    const b = run.last + 6e4;
    if (run.v && !nights.some(([na, nb]) => run.a <= nb && b >= na)) raw.samples.push({ k: 'sleep', src: 0, a: run.a, b, v: run.v, line: run.line, file: cite });
    else if (!run.v) raw.inBed++; // a run of WAKE alone: awake, not sleep
  };
  for (const t of ts) {
    const r = best.m.get(t);
    if (!run || t - run.last > 6e4) { close(); run = { a: t, last: t, v: 0, line: r.line }; }
    run.last = t; if (r.asleep) run.v++; if (r.line < run.line) run.line = r.line;
  }
  close();
}
function parseZepp(dir, files, tz, other) {
  const raw = accountRaw('zepp', dir, other), laneOf = new Map();
  const lane = key => { const n = laneOf.get(key) || 0; laneOf.set(key, n + 1); if (n >= raw.sources.length) raw.sources.push('Zepp account'); return n; };
  const mins = v => v === '' || v === undefined ? 0 : Number(v), nights = [];
  for (const f of files.zeppSleep || []) {
    const cite = healthCiteName(f);
    plainCsvRows(f, ['start', 'stop', 'deepsleeptime', 'shallowsleeptime'], 'Zepp', (x, n) => {
      if (!x) { raw.unreadable++; return; }
      const a = zeppTime(x.start, tz), b = zeppTime(x.stop, tz), v = mins(x.deepsleeptime) + mins(x.shallowsleeptime) + mins(x.remtime);
      if (a === null || b === null || !(b >= a) || !(v >= 0) || !isFinite(v) || v > (b - a) / 6e4 + 1) { raw.unreadable++; return; }
      if (!v) { if (b > a) raw.inBed++; return; } // a day with no sleep writes zeros (no record); a span with none is time in bed
      raw.samples.push({ k: 'sleep', src: 0, a, b, v, line: n, file: cite });
      nights.push([a, b]);
    }, true);
  }
  for (const f of files.zeppSleepMin || []) zeppSleepMinutes(f, nights, raw, tz); // step 54
  for (const f of files.zeppMinute || []) {
    const cite = healthCiteName(f), quarters = new Map();
    plainCsvRows(f, ['date', 'time', 'steps'], 'Zepp', (x, n) => {
      if (!x) { raw.unreadable++; return; }
      const d = ZP_DATE.exec(x.date), c = ZP_CLOCK.exec(x.time), v = x.steps === '' ? NaN : Number(x.steps);
      if (!d || !c || !(v >= 0) || !isFinite(v) || +c[1] > 23) { raw.unreadable++; return; }
      if (!v) return;
      const s = lane('m|' + x.date + '|' + c[1].padStart(2, '0') + ':' + c[2]); // the same minute twice: a second tracker
      const ms = wallToUtc({ y: +d[1], mo: +d[2], d: +d[3], h: +c[1], mi: +c[2], s: 0 }, tz), qk = s + '|' + (ms - ms % QUARTER), q = quarters.get(qk);
      if (q) { q.v += v; if (ms < q.a) { q.a = ms; q.b = ms; q.line = n; } } else quarters.set(qk, { k: 'steps', src: s, a: ms, b: ms, v, line: n, file: cite });
    }, true);
    quarters.forEach(q => raw.samples.push(q));
  }
  for (const f of files.zeppDay || []) {
    const cite = healthCiteName(f);
    plainCsvRows(f, ['date', 'steps'], 'Zepp', (x, n) => {
      const d = x && ZP_DATE.exec(x.date), v = x && x.steps !== '' ? Number(x.steps) : NaN;
      if (!d || !(v >= 0) || !isFinite(v)) { raw.unreadable++; return; }
      if (!v) return;
      const a = wallToUtc({ y: +d[1], mo: +d[2], d: +d[3], h: 12, mi: 0, s: 0 }, tz); // a date with no clock: that day, at noon in --tz
      raw.samples.push({ k: 'steps', src: lane('d|' + x.date), a, b: a, v, line: n, file: cite, day: true }); // Zepp's day total: checks the minutes (step 24)
    }, true);
  }
  return raw;
}
// ---- Huawei Health (step 28): its own export, Huawei ID privacy centre → Request your data → Health ------------------
// Huawei Health (华为运动健康: Huawei watches and bands, Huawei phones) exports one Huawei ID's data as a zip of folders,
// each "<kind> & description" with a JSON file and an xlsx describing its fields; the owner unzips it (a zip with a
// password is opened with the password Huawei gives: the mirror decrypts nothing). Huawei documents the fields only in
// that xlsx; the shapes below are the ones open readers of real exports read: Mori-17/huami-health-bridge (both files,
// with its own test fixture), leytpapas/huawei-health-viewer and suqinghuai/Huawei-Health-Sleep-Data-Extraction-Tool
// (the sleep keys), christianeirich/huawei-health-to-health-connect (subUser).
// - "Sport per minute merged data & description/sport per minute merged data.json": a list of days, each
//   { recordDay, sportDataUserData: [{ startTime (epoch ms), sportBasicInfos: [{ steps, distance, calorie }] }] }: the
//   steps of each minute. A minute's instant is exact; the file gives no zone for it, so it is placed by --tz (and
//   journeys, step 14), unless the minute or its day carries a timeZone ("+0800"), which is then read. Summed per lane
//   per UTC quarter hour (step 21). The same minute twice is the phone and the watch counting one walk (the bridge's
//   own words): the n-th entry for one minute joins lane n, each lane a source inside the account: an hour both counted
//   takes the higher, never the sum (step 19). There is no day total in it, so every step day has its hours.
// - "Health detail data & description/health detail data*.json": a list of records { type, timeZone ("+0800"),
//   deviceCode, mergedFlag, samplePoints: [{ key, startTime, endTime (epoch ms), value }] } of every kind (heart rate,
//   SpO2, stress, weight…). Only points keyed PROFESSIONAL_SLEEP_* are read: a minute each of SHALLOW, DEEP or DREAM
//   (REM: asleep) or WAKE (in the night, not asleep). NOON is a nap, never a night. The same minute appears in a
//   device's record and in the merged one (mergedFlag): kept once. Minutes that follow each other make one sample,
//   read at the record's own timeZone. A record for a sub-user (subUser: a family member on a Huawei scale) is never
//   the owner's. The file is streamed record by record (it holds years of heart rate): a record whose text holds no
//   PROFESSIONAL_SLEEP_ is never parsed, only counted.
// Never opened: motion path detail data (workouts and GPS routes), sample sequence data, the xlsx and xls files,
// and every other folder: counted.
const HW_STEPS = /^sport per minute merged data.*\.json$/i, HW_DETAIL = /^health detail data.*\.json$/i;
const HW_ASLEEP = new Set(['SHALLOW', 'DEEP', 'DREAM']), HW_NIGHT = new Set(['SHALLOW', 'DEEP', 'DREAM', 'WAKE']);
const HUAWEI_FILE_MAX = 4 * 1024 * 1024 * 1024; // streamed, never whole: a bigger file is not what this export writes
function huaweiOffset(v) { // "+0800" or "+08:00" → '+08:00'; null when none
  const m = /^([+-])(\d\d):?(\d\d)$/.exec(String(v || '').trim());
  return m && +m[2] <= 14 && +m[3] < 60 ? m[1] + m[2] + ':' + m[3] : null;
}
// Streams a JSON file whose top level is a list, one element at a time: onItem(bytes of the element, index from 1).
// Only JSON's own brackets, braces and quotes are tracked, all ASCII bytes, which never occur inside a multi-byte UTF-8
// character, so a chunk may end anywhere. Nothing but the element in hand is held.
function jsonListItems(f, what, onItem) {
  const size = fs.statSync(f).size;
  if (size > HUAWEI_FILE_MAX) throw new Error('--health: ' + path.basename(f) + ' is ' + Math.round(size / 1e6) + ' MB, larger than any ' + what + ' file. Nothing was written.');
  const fd = fs.openSync(f, 'r'), buf = Buffer.alloc(1 << 20);
  const notList = () => new Error('--health: ' + path.basename(f) + ' is not ' + what + ' file (no list of records). Nothing was written.');
  const ws = c => c === 0x20 || c === 0x0a || c === 0x0d || c === 0x09;
  let started = false, ended = false, depth = 0, str = false, esc = false, tok = false, parts = [], from = -1, n = 0, pos = 0;
  const emit = end => { parts.push(Buffer.from(buf.subarray(from, end))); onItem(Buffer.concat(parts), ++n); parts = []; from = -1; };
  try {
    for (let got; (got = fs.readSync(fd, buf, 0, buf.length, null)) > 0; pos += got) {
      for (let i = 0; i < got; i++) {
        const c = buf[i];
        if (!started) {
          if (ws(c) || (pos + i < 3 && (c === 0xef || c === 0xbb || c === 0xbf))) continue; // a BOM
          if (c !== 0x5b) throw notList();
          started = true; continue;
        }
        if (ended) { if (ws(c)) continue; throw notList(); }
        if (str) { if (esc) esc = false; else if (c === 0x5c) esc = true; else if (c === 0x22) { str = false; if (!depth) emit(i + 1); } continue; }
        if (tok) { if (ws(c) || c === 0x2c || c === 0x5d) { tok = false; emit(i); if (c === 0x5d) ended = true; } continue; } // a bare number or word
        if (c === 0x22) { str = true; if (!depth) from = i; continue; }
        if (c === 0x7b || c === 0x5b) { if (!depth) from = i; depth++; continue; }
        if (c === 0x7d || c === 0x5d) {
          if (!depth) { if (c === 0x5d) { ended = true; continue; } throw notList(); }
          if (!--depth) emit(i + 1);
          continue;
        }
        if (!depth && !ws(c) && c !== 0x2c) { tok = true; from = i; }
      }
      if (from >= 0) { parts.push(Buffer.from(buf.subarray(from, got))); from = 0; } // an element runs on into the next chunk
    }
  } finally { fs.closeSync(fd); }
  if (!started || !ended) throw notList();
  return n;
}
function huaweiItem(bytes) { try { return JSON.parse(bytes.toString('utf8')); } catch (e) { return undefined; } }
function parseHuawei(dir, files, tz, other) {
  const raw = accountRaw('huawei', dir, other), laneOf = new Map();
  const lane = key => { const n = laneOf.get(key) || 0; laneOf.set(key, n + 1); if (n >= raw.sources.length) raw.sources.push('Huawei Health account'); return n; };
  const ms = v => typeof v === 'number' ? v : typeof v === 'string' && /^\d{12,13}$/.test(v) ? Number(v) : NaN;
  for (const f of files.huaweiSteps || []) {
    const cite = healthCiteName(f), quarters = new Map();
    jsonListItems(f, 'a Huawei Health sport per minute', (bytes, n) => {
      const day = huaweiItem(bytes);
      if (!day || typeof day !== 'object' || !Array.isArray(day.sportDataUserData)) { raw.unreadable++; return; }
      for (const x of day.sportDataUserData) {
        const a = x && ms(x.startTime), infos = x && Array.isArray(x.sportBasicInfos) ? x.sportBasicInfos : null;
        const v = infos ? infos.reduce((s, i) => s + (i && i.steps !== undefined && i.steps !== null ? Number(i.steps) : 0), 0) : NaN;
        if (!(a > 0) || !(v >= 0) || !isFinite(v)) { raw.unreadable++; continue; }
        if (!v) continue;
        const s = lane('m|' + a), off = huaweiOffset(x.timeZone) || huaweiOffset(day.timeZone), qk = s + '|' + (off || '') + '|' + (a - a % QUARTER), q = quarters.get(qk);
        if (q) { q.v += v; if (a < q.a) { q.a = a; q.b = a; q.line = n; } } else quarters.set(qk, Object.assign({ k: 'steps', src: s, a, b: a, v, line: n, file: cite }, off ? { off, offEnd: off } : {}));
      }
    });
    quarters.forEach(q => raw.samples.push(q));
  }
  const mins = new Map(); // a sleep point's start → { b, asleep, merged, off, line, file }: one per minute, the merged record's first
  for (const f of files.huaweiDetail || []) {
    const cite = healthCiteName(f);
    jsonListItems(f, 'a Huawei Health detail', (bytes, n) => {
      if (bytes.indexOf('PROFESSIONAL_SLEEP_') < 0) { raw.notRead++; return; } // heart rate, SpO2, stress, weight…: never parsed
      const r = huaweiItem(bytes);
      if (!r || typeof r !== 'object' || !Array.isArray(r.samplePoints)) { raw.unreadable++; return; }
      if (r.subUser !== undefined && r.subUser !== null && r.subUser !== '' && r.subUser !== 0) { raw.notRead++; return; } // a family member's, never the owner's
      const off = huaweiOffset(r.timeZone), merged = r.mergedFlag === 1;
      for (const p of r.samplePoints) {
        const st = p && typeof p.key === 'string' && p.key.startsWith('PROFESSIONAL_SLEEP_') ? p.key.slice(19) : null;
        if (!st || !HW_NIGHT.has(st)) continue; // NOON (a nap) and any other key: not a night
        const a = ms(p.startTime), b = ms(p.endTime);
        if (!(a > 0) || !(b > a) || b - a > 864e5) { raw.unreadable++; continue; }
        const was = mins.get(a);
        if (was && (was.merged || !merged)) continue; // the same minute again: kept once, the merged record's if any
        mins.set(a, { b, asleep: HW_ASLEEP.has(st), merged, off, line: n, file: cite });
      }
    });
  }
  let cur = null;
  const close = () => { if (cur && cur.v > 0) raw.samples.push(cur); else if (cur) raw.inBed++; };
  for (const a of [...mins.keys()].sort((p, q) => p - q)) { // minutes that follow each other are one sample
    const m = mins.get(a);
    if (cur && a <= cur.b) { if (m.b > cur.b) { if (m.asleep) cur.v += (m.b - cur.b) / 6e4; cur.b = m.b; cur.offEnd = m.off || cur.offEnd; } continue; }
    close();
    cur = Object.assign({ k: 'sleep', src: 0, a, b: m.b, v: m.asleep ? (m.b - a) / 6e4 : 0, line: m.line, file: m.file }, m.off ? { off: m.off, offEnd: m.off } : {});
  }
  close();
  return raw;
}
// ---- Polar Flow (step 29): its own export, account.polar.com → Download your data -------------------------------------
// Polar (Polar watches; the Polar Flow app and flow.polar.com) exports one Polar account as a flat zip of JSON files:
// one per training session (training-session_<start>_<id>.json), one per day of activity, the nights of sleep in
// sleep_result*.json, and calendar items, fitness tests, continuous heart rate (247ohr_*), PPI samples, the account and
// its products. Polar documents none of it; the shapes below are the ones open readers of real exports read:
// fiddur/aurboda (apps/backend/src/services/archive-imports/polar-export.ts, with its tests) and amrte/health (js/polar.js).
// - activity-<date>-<id>.json: { date, summary: { stepCount, … }, samples: { steps: [{ localTime: "08:15:00.000",
//   value }] } }: the steps of each minute at local wall time with no zone, placed by --tz (and journeys, step 14), as
//   Zepp's are. A localTime earlier than the one before it is past midnight (the next day). A day whose samples carry no
//   localTime but hold a day of minutes (1439–1441) holds them by position: sample i is minute i from midnight. Summed
//   per lane per UTC quarter hour (step 21). summary.stepCount is Polar's own day total, read as Garmin's is (step 24):
//   it checks the minutes (hours kept when they fall short of it by less than 250) and stands alone on a day without them.
// - sleep_result*.json: a list of nights { night, evaluation: { sleepType, asleepDuration: "PT7H30M" }, sleepResult:
//   { hypnogram: { sleepStart, sleepEnd (with their own offset, read at it; without one, in --tz), deviceId,
//   sleepStateChanges: [{ offsetFromStart: "PT5M", state }] } } }: each state lasts until the next change, the last
//   until sleepEnd. NONREM1, NONREM2, NONREM3 and REM are asleep (Sleep Plus, older watches, calls all asleep NONREM3);
//   WAKE and any other state are not. A night with no state changes reads evaluation.asleepDuration. Streamed night by
//   night (step 28's jsonListItems); a file holding one night, not a list, is read whole.
// The account is one person's: a whole export passes, as Oura's and Garmin's do. Activity files name no device: a minute
// (or a day) written twice, by two files for one date, is two trackers, kept as lanes merged by the hour, never summed
// (step 19). Two nights that overlap (two watches) count once where they overlap, as any two sleep records do. Never
// opened: training sessions (their routes and heart rate), 247ohr, ppi_samples, sleep_score, nightly_recovery, calendar
// items, fitness tests, account and product files: counted.
const PL_ACTIVITY = /^activity-\d{4}-\d\d-\d\d(-[\w-]+)?\.json$/i, PL_SLEEP = /^sleep_result[\w-]*\.json$/i;
const PL_CLOCK = /^(\d\d):(\d\d)(?::(\d\d)(?:\.\d+)?)?$/, PL_ASLEEP = new Set(['NONREM1', 'NONREM2', 'NONREM3', 'REM']);
const PL_DUR = /^PT(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?$/;
function polarDuration(v) { // "PT7H30M", "PT5M", "PT0S", "PT1.5S" → ms; null if not one
  const m = PL_DUR.exec(String(v || '').trim());
  if (!m || (m[1] === undefined && m[2] === undefined && m[3] === undefined)) return null;
  return ((+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + (+(m[3] || 0))) * 1e3;
}
function polarTime(v, tz) { // "2021-06-02T00:00:00.000+02:00" → { ms, off }; without an offset, wall time in --tz → { ms }
  const s = String(v || '').trim(), w = withingsTime(s);
  if (w) return w;
  if (!/^\d{4}-\d\d-\d\dT/.test(s)) return null;
  const ms = zeppTime(s, tz);
  return ms === null ? null : { ms };
}
function polarFile(f, what) { // a whole small file (a day of activity, or one night): its JSON, or undefined
  const size = fs.statSync(f).size;
  if (size > HEALTH_FILE_MAX) throw new Error('--health: ' + path.basename(f) + ' is ' + Math.round(size / 1e6) + ' MB, larger than any ' + what + ' file. Nothing was written.');
  try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')); } catch (e) { return undefined; }
}
function polarFirstByte(f) { // the first byte that is not white space or a BOM: '[' for a list, '{' for one object
  const fd = fs.openSync(f, 'r'), buf = Buffer.alloc(64);
  try { const got = fs.readSync(fd, buf, 0, 64, 0); const t = buf.subarray(0, got).toString('utf8').replace(/^﻿/, '').trim(); return t[0] || ''; } finally { fs.closeSync(fd); }
}
function parsePolar(dir, files, tz, other) {
  const raw = accountRaw('polar', dir, other), laneOf = new Map();
  const lane = key => { const n = laneOf.get(key) || 0; laneOf.set(key, n + 1); if (n >= raw.sources.length) raw.sources.push('Polar account'); return n; };
  for (const f of files.polarActivity || []) {
    const cite = healthCiteName(f), day = polarFile(f, 'a Polar activity'), quarters = new Map();
    const d = day && typeof day === 'object' && typeof day.date === 'string' ? ZP_DATE.exec(day.date) : null;
    if (!d) { raw.unreadable++; continue; }
    const steps = day.samples && Array.isArray(day.samples.steps) ? day.samples.steps : [];
    const clocks = steps.map(x => x && typeof x.localTime === 'string' ? PL_CLOCK.exec(x.localTime) : null);
    const byPosition = clocks.every(c => !c) && steps.length >= 1439 && steps.length <= 1441;
    let plus = 0, prev = -1, had = false;
    steps.forEach((x, i) => {
      const v = x && x.value !== undefined && x.value !== null ? Number(x.value) : NaN;
      let minute;
      if (byPosition) minute = i;
      else if (clocks[i] && +clocks[i][1] < 24 && +clocks[i][2] < 60) {
        const m = +clocks[i][1] * 60 + +clocks[i][2];
        if (m < prev) plus++; // earlier than the one before: past midnight
        prev = m; minute = plus * 1440 + m;
      } else { raw.unreadable++; return; }
      if (!(v >= 0) || !isFinite(v)) { raw.unreadable++; return; }
      if (!v) return;
      had = true;
      const md = Math.floor(minute / 1440), mm = minute % 1440, c = new Date(Date.UTC(+d[1], +d[2] - 1, +d[3] + md));
      const s = lane('m|' + c.toISOString().slice(0, 10) + '|' + mm); // the same minute twice: a second tracker
      const ms = wallToUtc({ y: c.getUTCFullYear(), mo: c.getUTCMonth() + 1, d: c.getUTCDate(), h: Math.floor(mm / 60), mi: mm % 60, s: 0 }, tz), qk = s + '|' + (ms - ms % QUARTER), q = quarters.get(qk);
      if (q) { q.v += v; if (ms < q.a) { q.a = ms; q.b = ms; } } else quarters.set(qk, { k: 'steps', src: s, a: ms, b: ms, v, line: i + 1, file: cite });
    });
    quarters.forEach(q => raw.samples.push(q));
    const total = day.summary && day.summary.stepCount !== undefined && day.summary.stepCount !== null ? Number(day.summary.stepCount) : null;
    if (total !== null && !(total >= 0 && isFinite(total))) raw.unreadable++;
    else if (total) { // Polar's own day total: checks the minutes (step 24), at noon of that day in --tz
      const a = wallToUtc({ y: +d[1], mo: +d[2], d: +d[3], h: 12, mi: 0, s: 0 }, tz);
      raw.samples.push({ k: 'steps', src: lane('d|' + day.date), a, b: a, v: total, line: 1, file: cite, day: true });
    } else if (!had && !steps.length && total === null) raw.unreadable++; // neither minutes nor a total: not a day of activity
  }
  const night = (r, n, cite) => {
    const h = r && typeof r === 'object' && r.sleepResult && typeof r.sleepResult === 'object' ? r.sleepResult.hypnogram : null;
    const s = h && polarTime(h.sleepStart, tz), e = h && polarTime(h.sleepEnd, tz);
    if (!s || !e || !(e.ms > s.ms) || e.ms - s.ms > 864e5) { raw.unreadable++; return; }
    const changes = Array.isArray(h.sleepStateChanges) ? h.sleepStateChanges : [];
    let v = 0;
    if (changes.length) {
      const at = changes.map(c => ({ t: c ? polarDuration(c.offsetFromStart) : null, st: c && typeof c.state === 'string' ? c.state : '' }));
      if (at.some(c => c.t === null)) { raw.unreadable++; return; }
      at.sort((p, q) => p.t - q.t);
      at.forEach((c, i) => { const to = i + 1 < at.length ? at[i + 1].t : e.ms - s.ms; if (PL_ASLEEP.has(c.st) && to > c.t) v += (Math.min(to, e.ms - s.ms) - c.t) / 6e4; });
    } else {
      const ev = r.evaluation && polarDuration(r.evaluation.asleepDuration);
      if (ev === null || ev === undefined) { raw.unreadable++; return; }
      v = ev / 6e4;
    }
    if (!(v >= 0) || v > (e.ms - s.ms) / 6e4 + 1) { raw.unreadable++; return; }
    if (!v) { raw.inBed++; return; }
    raw.samples.push(Object.assign({ k: 'sleep', src: 0, a: s.ms, b: e.ms, v, line: n, file: cite }, s.off ? { off: s.off, offEnd: e.off || s.off } : {}));
  };
  for (const f of files.polarSleep || []) {
    const cite = healthCiteName(f);
    if (polarFirstByte(f) === '{') { night(polarFile(f, 'a Polar sleep'), 1, cite); continue; } // one night, not a list
    jsonListItems(f, 'a Polar sleep result', (bytes, n) => night(huaweiItem(bytes), n, cite));
  }
  return raw;
}
// ---- Xiaomi Mi Fitness (step 30): its own export, account.xiaomi.com → Privacy → Manage your data → Mi Fitness -------
// Mi Fitness (小米運動健康, once Xiaomi Wear: the Xiaomi Smart Band 7 and later, Redmi and Xiaomi watches; older Mi Bands
// are Zepp Life's, step 27) exports one Xiaomi account as CSV files named <date>_<account id>_MiFitness_<table>.csv and a
// PDF. Xiaomi documents none of it; the shapes below are the ones two open readers read: soma-intelligence/open-health-sync
// (connectors/xiaomi: its export reader, mapper and test copy) and mauroemartinez/personal-health-pipeline
// (scripts/import_mifitness.py). Only one table is read:
// - hlth_center_fitness_data: Uid, Sid, Key, Time, Value, UpdateTime. Sid is the device (data source) that wrote the
//   row; Time is a UTC instant in epoch seconds; Value is JSON in a quoted cell. Some copies wrap every line, header
//   too, in one more pair of quotes: such a line is unwrapped. Only rows keyed steps and sleep / watch_night_sleep have
//   their Value parsed; heart rate, SpO2, stress, weight and every other key are never parsed, only counted.
//   - steps: { time, steps, distance, calories, timezone }: the steps of one minute (deltas: a day's minutes add up to
//     its total), at an exact instant; timezone is the offset in quarter hours (4 is +01:00), read when present, else
//     placed by --tz. One device's minute written twice (two copies of the export, or a revised row) is kept once, the
//     latest UpdateTime's. Summed per device per UTC quarter hour (step 21).
//   - sleep (Mi Fitness' night report) and watch_night_sleep: one sleep at the top level, or several in segment_details,
//     each { bedtime, wake_up_time (epoch seconds), timezone, items: [{ start_time, end_time, state }], sleep_deep_duration,
//     sleep_light_duration, sleep_rem_duration (minutes) }. Asleep is the items in states 2, 3 and 4 (deep, light, REM;
//     the two readers disagree which of 2 and 3 is deep, which asleep does not need); 5 is awake. Without items, deep +
//     light + REM minutes. Each sleep at its own timezone. watch_daytime_sleep is a nap: never a night, never parsed.
// The export is one Xiaomi account's: a whole export passes, as Garmin's and Samsung's do. Each Sid is a source inside
// the account (a phone and a band count one walk): an hour two devices counted takes the higher, never the sum (step 19).
// The night report and the watch's own record of one night overlap in time and count once, as any two sleep records do.
// No Sid, account id or device name leaves the reader. Never opened: hlth_center_aggregated_fitness_data (Mi Fitness'
// day totals: the minutes already add up to them), sport_record and sport_track_data (workouts and routes),
// data_source (device names), user_member_profile and the PDF: counted.
const MI_FITNESS = /(^|_)hlth_center_fitness_data\.csv$/i, MI_SLEEP = new Set(['sleep', 'watch_night_sleep']), MI_ASLEEP = new Set([2, 3, 4]);
function miEpoch(v) { // epoch seconds (or ms), a number or a string of digits → epoch ms; null if not one
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d{9,13}$/.test(v.trim()) ? Number(v) : NaN;
  if (!(n > 0) || !isFinite(n)) return null;
  return n < 1e11 ? Math.round(n * 1e3) : n < 1e14 ? n : null;
}
function miOffset(v) { // quarter hours east of UTC (4 → '+01:00'); null when none
  const q = typeof v === 'number' ? v : typeof v === 'string' && /^-?\d+$/.test(v.trim()) ? Number(v) : NaN;
  if (!Number.isInteger(q) || Math.abs(q) > 56) return null;
  const m = Math.abs(q) * 15;
  return (q < 0 ? '-' : '+') + String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}
function miCells(line) { // one row's cells; a line wrapped whole in one more pair of quotes is unwrapped
  const c = csvCells(line, ',');
  if (c.length === 1 && c[0].indexOf(',') >= 0) return csvCells(c[0], ','); // wrapped, its quotes doubled
  if (c[0].indexOf(',') >= 0 && line.length > 1 && line[0] === '"' && line[line.length - 1] === '"') return csvCells(line.slice(1, -1), ','); // wrapped as it stood (a first cell, Uid, never holds a comma)
  return c;
}
// Streams one Mi Fitness table (never whole), header first; onRow(cells by column name, lineNo), or null for a bad row.
function miRows(f, need, onRow) {
  const size = fs.statSync(f).size;
  if (size > HUAWEI_FILE_MAX) throw new Error('--health: ' + path.basename(f) + ' is ' + Math.round(size / 1e6) + ' MB, larger than any Mi Fitness export file. Nothing was written.');
  let cols = null;
  eachLine(f, (line, n) => {
    if (!cols) {
      cols = miCells(line.replace(/^﻿/, '')).map(c => c.trim().toLowerCase());
      const miss = need.filter(c => !cols.includes(c));
      if (miss.length) throw new Error('--health: ' + path.basename(f) + ' is not a Mi Fitness export file this mirror can read (no ' + miss.join(', ') + ' column). Nothing was written.');
      return;
    }
    if (!line.trim()) return;
    const cells = miCells(line), row = {};
    if (cells.length !== cols.length) { onRow(null, n); return; }
    cols.forEach((c, i) => { row[c] = cells[i].trim(); });
    onRow(row, n);
  });
}
function parseMiFitness(dir, files, tz, other) {
  const raw = accountRaw('mifitness', dir, other), devIx = new Map(), minutes = new Map();
  raw.sources = []; // one per device of the account (Sid), each the owner's (the account rule): merged by the hour, never summed
  const dev = id => { id = id || ''; if (!devIx.has(id)) { devIx.set(id, raw.sources.length); raw.sources.push('Mi Fitness account'); } return devIx.get(id); };
  const json = v => { try { const o = JSON.parse(v); return o && typeof o === 'object' ? o : undefined; } catch (e) { return undefined; } };
  const sleep = (sg, sid, n, cite) => {
    const a = sg && miEpoch(sg.bedtime), b = sg && miEpoch(sg.wake_up_time);
    if (a === null || b === null || !(b > a) || b - a > 864e5) { raw.unreadable++; return; }
    const items = Array.isArray(sg.items) ? sg.items : [];
    let v = 0;
    if (items.length) {
      for (const it of items) {
        const s = it && miEpoch(it.start_time), e = it && miEpoch(it.end_time), st = it ? Number(it.state) : NaN;
        if (s === null || e === null || !(e >= s)) { raw.unreadable++; return; }
        if (MI_ASLEEP.has(st)) v += Math.max(0, Math.min(e, b) - Math.max(s, a)) / 6e4;
      }
    } else {
      const m = k => sg[k] === undefined || sg[k] === null || sg[k] === '' ? 0 : Number(sg[k]);
      v = m('sleep_deep_duration') + m('sleep_light_duration') + m('sleep_rem_duration');
    }
    if (!(v >= 0) || !isFinite(v) || v > (b - a) / 6e4 + 1) { raw.unreadable++; return; }
    if (!v) { raw.inBed++; return; }
    const off = miOffset(sg.timezone);
    raw.samples.push(Object.assign({ k: 'sleep', src: dev(sid), a, b, v, line: n, file: cite }, off ? { off, offEnd: off } : {}));
  };
  for (const f of files.miFitness || []) {
    const cite = healthCiteName(f);
    miRows(f, ['sid', 'key', 'time', 'value'], (x, n) => {
      if (!x) { raw.unreadable++; return; }
      if (x.key === 'steps') {
        const o = json(x.value), at = o ? miEpoch(o.time !== undefined ? o.time : x.time) : null, v = o && o.steps !== undefined && o.steps !== null ? Number(o.steps) : NaN;
        if (at === null || !(v >= 0) || !isFinite(v)) { raw.unreadable++; return; }
        if (!v) return; // the export's placeholder zeros
        const mk = x.sid + '|' + at, upd = Number(x.updatetime) || 0, was = minutes.get(mk);
        if (!was || upd >= was.upd) minutes.set(mk, { sid: x.sid, a: at, v, upd, off: miOffset(o.timezone), line: n, file: cite }); // one device's minute twice: the latest row
      } else if (MI_SLEEP.has(x.key)) {
        const o = json(x.value);
        if (!o) { raw.unreadable++; return; }
        const segs = Array.isArray(o.segment_details) && o.segment_details.length ? o.segment_details : [o];
        for (const sg of segs) sleep(sg, x.sid, n, cite);
      } else raw.notRead++; // heart rate, SpO2, stress, weight, a nap (watch_daytime_sleep)…: never parsed
    });
  }
  const quarters = new Map();
  minutes.forEach(m => {
    const s = dev(m.sid), qk = s + '|' + (m.off || '') + '|' + (m.a - m.a % QUARTER), q = quarters.get(qk);
    if (q) { q.v += m.v; if (m.a < q.a) { q.a = m.a; q.b = m.a; q.line = m.line; q.file = m.file; } } else quarters.set(qk, Object.assign({ k: 'steps', src: s, a: m.a, b: m.a, v: m.v, line: m.line, file: m.file }, m.off ? { off: m.off, offEnd: m.off } : {}));
  });
  quarters.forEach(q => raw.samples.push(q));
  return raw;
}
// ---- Whoop (step 31): its own export, the app → More → App Settings → Data Export ----------------------------------
// Whoop (the strap: 3.0, 4.0, 5.0 and MG) exports one Whoop account as CSV files: physiological_cycles.csv, sleeps.csv,
// workouts.csv and journal_entries.csv (a link by email). Whoop documents no header; the columns below are the ones an
// open reader of sleeps.csv reads in this order (mimoo's gist "whoop_rem.py", 2025), and the developer API's Sleep model
// (developer.whoop.com: start, end, timezone_offset, nap, stage_summary) names the same facts. Step 46: a real export
// confirms them, byte for byte (Taylor-C-Powell/whoop-n-of-1 data/whoop/sleeps.csv, an owner's own export of 2026-05/06,
// commit 36bf171): the same 18 columns in this order, onset and wake "2026-06-02 22:04:00", Cycle timezone "UTC-04:00"
// on every row, an empty Cycle end time on the cycle still open, an empty Sleep consistency % on a nap. A Spanish account
// gets sueño.csv with Spanish columns (Stebandido77/whoop-lab's anonymised copy of a real export): read since step 47;
// French (sommeil.csv) and Portuguese (sonos.csv) since step 48.
// - sleeps.csv: Cycle start time, Cycle end time, Cycle timezone, Sleep onset, Wake onset, Sleep performance %,
//   Respiratory rate (rpm), Asleep duration (min), In bed duration (min), Light sleep duration (min), Deep (SWS)
//   duration (min), REM duration (min), Awake duration (min), Sleep need (min), Sleep debt (min), Sleep efficiency %,
//   Sleep consistency %, Nap. One row per sleep. Onset and wake are wall times ("2026-11-01 23:00:00") with no zone:
//   read at the cycle's timezone ("UTC+08:00", "+08:00", "UTC"), else placed by --tz. Asleep is Asleep duration (min),
//   else light + deep + REM. Nap true is a nap: never a night, never read past that cell.
// Headers are matched with their units and % dropped ("Deep (SWS) duration (min)" is deep duration). A bare
// sleeps.csv is Whoop's only when its first line holds Sleep onset and Wake onset; a Whoop sleeps.csv without an
// asleep or stage column stops the run. The export holds no steps (the strap counted none in its CSVs).
// The export is one Whoop account's, downloaded by its owner: a whole export passes, as Garmin's and Polar's do. The
// same sleep in two copies of the export overlaps itself and counts once, as any two sleep records do. Never opened:
// physiological_cycles.csv (recovery, strain, heart rate, HRV, SpO2, skin temperature, energy, and a second copy of
// each cycle's main sleep: sleeps.csv already holds it, naps too), workouts.csv and journal_entries.csv: counted.
// Sleep performance, need, debt, efficiency, consistency and respiratory rate are never read.
// Step 47: a Whoop account set to Spanish gets its export translated, the sleep file's name and every header (the
// cycles and journal files keep their English names). Only names seen in a real export are read, one entry per
// language, each with its source; a file name and a header are compared without case or accents (gfNorm: NFD, marks
// dropped), as sueño.csv may come back decomposed (macOS) or composed, then units and % dropped (whoopCol). Spanish:
// Stebandido77/whoop-lab src/test/fixtures/sueño.csv (commit e050057; an anonymised copy of a real export, names and
// headers kept, 64 rows: UTC-05:00, wall times "1987-03-01 00:46:56", Siesta true/false in English), and the same
// repo's reader (src/lib/whoop/languages.ts) maps the same headers to the same facts. Tiempo en la cama (in bed) is
// never read as asleep. A nap cell is read only as the words seen (true/false, 1/0, yes/no): any other is unreadable,
// counted. A Whoop sleep file in any other language is not read, never guessed: a folder holding Whoop's
// physiological_cycles.csv (its name kept in English in the Spanish export) but no sleep file read is counted and said.
// Step 48: French and Portuguese, from ryanbr/noop (an open reader of the export, Swift; commit 0158a8d German,
// ab85699 French, then Brazilian Portuguese), whose tests print "the EXACT physiological_cycles.csv header from a real
// French export" and "the exact ciclos_fisiológicos.csv header from a real pt-BR export", and whose file table names
// sommeil.csv and sonos.csv as each export's sleep file. The sleep file's columns are the cycles file's sleep columns
// under the same names (seen in English: whoop-n-of-1's two files; in Spanish: whoop-lab's sueño.csv and noop's printed
// Spanish cycles header, name for name); the nap column (Sieste, Sesta) is named by noop's tests. French REM is
// "sommeil paradoxal"; "Temps passé au lit" and "Duração na cama" (in bed) are never read as asleep. Portuguese
// translates the cycles file's name too (ciclos_fisiológicos.csv), as German does (physiologische_zyklen.csv): both
// are cycles files for the count below. German is not read: noop prints its sleep headers only folded
// ("beginn_des_schlafs", "schlafdauer_min", "nickerchen"), never as the export writes them; a German folder (Schlaf.csv
// beside physiologische_zyklen.csv) is counted and said. Nap cells in French and Portuguese have not been seen: only
// the words seen (true/false …) are read; any other ("vrai", "sim") is unreadable, counted and said.
// Step 49: German, its names as written, from DanielgFXch/DG-OS whoop-sleep-analytics.js (PR #126, head 87880aa, merged
// 2026-10-10; its PR: a reader built on its owner's own real German export, 481 nights and 22 naps, the export itself
// kept private), which reads Schlaf.csv by these exact column names: "Beginn des Schlafs", "Beginn des Aufwachens",
// "Zeitzone des Zyklus", "Schlafdauer (Min.)", "Dauer im Bett (Min.)", "Dauer des Leichtschlafs (Min.)", "Dauer des
// Tiefschlafs (Min.)", "Dauer des REM-Schlafs (Min.)", "Nickerchen" (a nap is "true"). Each folds to the key ryanbr/noop
// holds from another real German export (0158a8d: beginn_des_schlafs, schlafdauer_min, dauer_des_rem_schlafs_min,
// nickerchen …): two readers, two exports, the same names. The unit is "(Min.)", with a stop: whoopCol drops it. The
// hyphen in "REM-Schlafs" is kept (compared as written). "Dauer im Bett" (in bed) and "Dauer des Aufwachens" (awake) are
// never read as asleep. The full header row and a real row have not been printed; the reader still asks the first line
// for onset and wake, so a Schlaf.csv with other columns is never read as Whoop's.
const WH_LANGS = [
  { lang: 'en', file: 'sleeps.csv', onset: 'sleep onset', wake: 'wake onset', nap: 'nap', tz: 'cycle timezone', asleep: 'asleep duration', light: 'light sleep duration', deep: 'deep duration', rem: 'rem duration', seen: 'mimoo gist whoop_rem.py (2025); Taylor-C-Powell/whoop-n-of-1 data/whoop/sleeps.csv (36bf171, a real export)' },
  { lang: 'es', file: 'sueno.csv', onset: 'inicio del sueno', wake: 'inicio de la vigilia', nap: 'siesta', tz: 'zona horaria del ciclo', asleep: 'duracion del sueno', light: 'duracion de sueno ligero', deep: 'duracion de sueno profundo', rem: 'duracion de sueno rem', seen: 'Stebandido77/whoop-lab src/test/fixtures/sueño.csv (e050057, an anonymised copy of a real export) and src/lib/whoop/languages.ts' },
  { lang: 'fr', file: 'sommeil.csv', onset: 'premiers signes de sommeil', wake: 'premiers signes de reveil', nap: 'sieste', tz: 'fuseau horaire du cycle', asleep: 'duree du sommeil', light: 'duree du sommeil leger', deep: 'duree du sommeil profond', rem: 'duree du sommeil paradoxal', seen: 'ryanbr/noop (ab85699): the exact physiological_cycles.csv header of a real French export, Sieste, and sommeil.csv as its sleep file' },
  { lang: 'pt', file: 'sonos.csv', onset: 'inicio do sono', wake: 'inicio da vigilia', nap: 'sesta', tz: 'fuso horario do ciclo', asleep: 'duracao do sono', light: 'duracao do sono leve', deep: 'duracao profundo', rem: 'duracao rem', seen: 'ryanbr/noop: the exact ciclos_fisiológicos.csv header of a real pt-BR export, Sesta, and sonos.csv as its sleep file' },
  { lang: 'de', file: 'schlaf.csv', onset: 'beginn des schlafs', wake: 'beginn des aufwachens', nap: 'nickerchen', tz: 'zeitzone des zyklus', asleep: 'schlafdauer', light: 'dauer des leichtschlafs', deep: 'dauer des tiefschlafs', rem: 'dauer des rem-schlafs', seen: 'DanielgFXch/DG-OS whoop-sleep-analytics.js (PR #126, 87880aa): a reader of its owner\'s own real German Schlaf.csv, each column as written; ryanbr/noop (0158a8d) folds the same names from another real export' },
];
// Whoop's cycles file, by the names seen (step 48: German and Portuguese translate it; English, Spanish and French keep it).
const WH_CYCLE_NAMES = ['physiological_cycles.csv', 'physiologische_zyklen.csv', 'ciclos_fisiologicos.csv'];
const WH_SLEEP = { test: n => WH_LANGS.some(l => l.file === gfNorm(n)) }, WH_CYCLES = { test: n => WH_CYCLE_NAMES.includes(gfNorm(n)) };
const WH_WALL = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?(?:\.\d+)?$/;
function whoopSleepFile(f) { // sleeps.csv, sueño.csv, sommeil.csv, sonos.csv or Schlaf.csv: Whoop's (its language entry) when its first line holds that language's onset and wake
  const l = WH_LANGS.find(x => x.file === gfNorm(path.basename(f)));
  if (!l) return null;
  const c = csvFirstLine(f).map(gfNorm);
  return c.includes(l.onset) && c.includes(l.wake) ? l : null;
}
function whoopUnseenSay(n) { return n + ' Whoop export folder(s) hold Whoop\'s cycles file (physiological_cycles.csv or a translation of it) but no sleep file in a language read (sleeps.csv in English, sueño.csv in Spanish, sommeil.csv in French, sonos.csv in Portuguese, Schlaf.csv in German): the sleep file was never opened, its column names are not read, never guessed. Set the Whoop app to English, Spanish, French, Portuguese or German, export again and pass that folder'; }
// The wearer's offset beside a UTC instant (Whoop's cycle timezone, Fitbit's new start_utc_offset/end_utc_offset),
// read only in the forms seen (step 45), each with where it was seen:
//   ±hh:mm   "+01:00" (digital-wellbeing/universal-data-donor's UserSleeps fixture; armixlabs/FitbitToGarminConverter's
//            default), "-05:00" (Whoop's developer API, timezone_offset);
//   ±hhmm    "+0000" (armixlabs' sleep times), "UTC+0900" (Samsung Health's time_offset), "UTC-0400" (universal-data-
//            donor's parseOffset test);
//   UTC±…    either form above after "UTC" (Samsung Health; universal-data-donor; Whoop's "UTC+08:00", step 31, and
//            "UTC-04:00" in a real Whoop export, step 46);
//   UTC, Z   zero (Whoop's "UTC", step 31; Z is ISO 8601's own UTC, the zone of the same files' times).
// Any other form ("-300", "+530", "+8", "+5:3", "GMT+8", a zone name) is not an offset this mirror reads: wearerOffset
// says so (unseen), the night is placed by --tz and counted, and the run says so. Before step 45 "-300" read as -03:00.
const WEARER_OFF = /^(?:UTC)?([+-])(\d\d):?(\d\d)$/i;
function whoopOffset(v) { // "UTC+08:00", "+08:00", "+0800", "UTC", "Z" → '+08:00'; null if none or not a form seen
  v = String(v || '').trim();
  if (/^(utc|z)$/i.test(v)) return '+00:00';
  const m = WEARER_OFF.exec(v);
  if (!m || +m[2] > 14 || +m[3] > 59) return null;
  return m[1] + m[2] + ':' + m[3];
}
function wearerOffset(v) { // { off } read, { off: null } when the cell is empty, { off: null, unseen: true } otherwise
  const off = whoopOffset(v);
  return off || String(v === undefined || v === null ? '' : v).trim() === '' ? { off } : { off: null, unseen: true };
}
function whoopTime(v, off, tz) { // a wall time at the cycle's offset, else zeppTime's (own zone, epoch, or wall in --tz)
  const m = WH_WALL.exec(String(v || '').trim());
  if (!m || !off) return zeppTime(v, tz);
  const ms = Date.parse(m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':' + (m[6] || '00') + off);
  return isNaN(ms) ? null : ms;
}
const whoopCol = c => c.replace(/\([^)]*\)|%/g, ' ').replace(/\s+/g, ' ').trim(); // "deep (sws) duration (min)" → "deep duration"
function parseWhoop(dir, files, tz, other) {
  const raw = accountRaw('whoop', dir, other);
  for (const f of files.whoopSleep || []) {
    const cite = healthCiteName(f), l = whoopSleepFile(f);
    if (!l) throw new Error('--health: ' + path.basename(f) + ' is not a Whoop sleep file this mirror can read (no sleep onset and wake onset in a language read). Nothing was written.');
    let col = null;
    plainCsvRows(f, [l.onset, l.wake, l.nap], 'Whoop', (x, n) => {
      if (!x) { raw.unreadable++; return; }
      if (!col) {
        col = {};
        Object.keys(x).forEach(k => { col[whoopCol(k)] = k; });
        if (!col[l.asleep] && !(col[l.light] && col[l.deep])) throw new Error('--health: ' + path.basename(f) + ' is not a Whoop export file this mirror can read (no asleep duration column, nor light and deep). Nothing was written.');
      }
      const nap = x[l.nap].toLowerCase();
      if (nap === 'true' || nap === '1' || nap === 'yes') { raw.notRead++; return; } // a nap: never a night
      if (!(nap === 'false' || nap === '0' || nap === 'no' || nap === '')) { raw.unreadable++; return; }
      const wo = col[l.tz] ? wearerOffset(x[col[l.tz]]) : { off: null }, off = wo.off;
      const a = whoopTime(x[l.onset], off, tz), b = whoopTime(x[l.wake], off, tz);
      if (a === null || b === null || !(b > a) || b - a > 864e5) { raw.unreadable++; return; }
      const m = k => { const c = col[k]; return !c || x[c] === '' ? 0 : Number(x[c]); };
      const v = col[l.asleep] && x[col[l.asleep]] !== '' ? m(l.asleep) : m(l.light) + m(l.deep) + m(l.rem);
      if (!(v >= 0) || !isFinite(v) || v > (b - a) / 6e4 + 1) { raw.unreadable++; return; }
      if (!v) { raw.inBed++; return; }
      if (wo.unseen) raw.offUnseen++; // step 45: an offset in a form not seen: placed by --tz, counted, said
      raw.samples.push(Object.assign({ k: 'sleep', src: 0, a, b, v, line: n, file: cite }, off ? { off, offEnd: off } : {}));
    }, undefined, gfNorm);
  }
  return raw;
}
// ---- Google Fit (step 34): Google Takeout, product "Fit" (takeout.google.com) ---------------------------------------
// A Takeout of Fit is one Google account's, downloaded by its owner: Takeout/Fit/ holds Daily activity metrics/, All
// Sessions/, All Data/ and Activities/. Google documents no file of it; the shapes below are the ones seen in real
// exports by open readers (DavidMetcalfe/Google-Fit-consolidate-data-export, 2021; james.cridland.net, 2023; aurboda
// issue 2084, 2026) and they follow Fit's own documented names (FitnessActivities.SLEEP "sleep", sleep.light/deep/rem/awake):
// - Daily activity metrics/<YYYY-MM-DD>.csv: one file per day, one row per quarter hour: Start time, End time, then the
//   figures, Step count among them (a column is left out of a day that has none of it). Start time is a clock with its
//   own UTC offset ("08:15:00.000+08:00"): read at it, on the date the file is named for; a clock with no offset is
//   placed by --tz. These counts are Google's own merge of every source the account had (phone, watch, apps), so one
//   walk is in them once. Only Start time and Step count are read: calories, distance, heart points and minutes, heart
//   rate, speed, the bounding box of where you were (latitude, longitude) and weight are never read.
// - Daily activity metrics.csv (the same days summed) is never opened: a second copy of the quarter hours.
// - All Sessions/<start>_SLEEP.json: one sleep session per file ({ fitnessActivity: "sleep", startTime, endTime,
//   segment: [{ fitnessActivity: "sleep.light" | "sleep.deep" | "sleep.rem" | "sleep.awake", startTime, endTime }] }).
//   startTime and endTime are ISO 8601, in UTC ("Z") or at an offset: a time's own offset is kept; a UTC time takes the
//   file name's offset when the name's clock is that same instant at it, else is placed by --tz. Asleep is the
//   segments that are sleep (light, deep, REM, or plain sleep); with no segments the whole session is asleep, as
//   Google Fit's sleep session means. Google Fit marks no nap: a sleep under 3 hours asleep is never a night.
//   Every other session (walking, running, biking …: a workout) is never opened.
// - All Data/ (each source's raw points, up to a gigabyte; the merge above already counts them once) and Activities/
//   (each workout as TCX, with its route) are never opened: counted.
// Step 37 (decided, not read): All Data's merged step stream (a file named …step_count.delta…merge_step_deltas….json,
//   one point per line, seen in a real export: jgomezsa/googlefitstatistics, 2026) is never opened. It and the
//   quarter-hour files are the same merge of the account's sources; no real export has been seen with a day in the stream
//   that Daily activity metrics lacks (that one export's daily files had "essentially no missing days" over ~3 years),
//   and no open reader or Google page says such a day exists. Reading it would stream hundreds of megabytes for a day no
//   one has seen. Reopen when a real Takeout shows one.
// Step 39 (decided, not read): All Data's activity segments (a file named …com.google.activity.segment….json, where
//   activity 72 is sleep) are never opened. Seen: only the merged stream's file name (activity.segment and
//   merge_activity_segments.json, jgomezsa/googlefitstatistics, 2026, whose export held no sleep at all). Not seen: any point
//   of it in a real export, any night held there that neither an All Sessions/*_SLEEP.json session nor com.google.sleep.segment
//   points hold, any raw_com.google.activity.segment_<app>.json. Google's "Write sleep data" guide has an app write a sleep as
//   a session of activity 72 with com.google.sleep.segment stages, both read; 109-112 as sleep stages appear only in an
//   unofficial 2017 list, and that same export's reader maps 109 to "other". An activity segment is Fit's guess at what the
//   wearer did, merged with every other source's: reading it would add a guess beside the record of the same night.
//   Reopen when a real Takeout shows a night held only in activity segments.
// Step 35: Takeout names the folders and the CSV columns in the account's language. Only names seen in a real export
// are read, one entry per language, each with its source; a name is compared without case or accents (NFD, marks
// dropped), as a folder name may come back decomposed (macOS) or composed. The folder rule holds for every entry: a
// <date>.csv is Google Fit's only inside one of these folders. The session file names (<start>_SLEEP.json) carry
// Fit's own activity constant, not a word of the account's language, in every export seen; a Spanish sleep session has
// not been seen (the one Spanish export read had no sleep), so a sleep file is still told by _SLEEP.json alone.
// Rejected: telling a Fit <date>.csv by its header shape (a clock with an offset and a step column) instead of its
// folder: any stranger's CSV of that shape would be read as the owner's steps, and the shape is no proof of Google Fit.
const GF_DAY = /^(\d{4})-(\d\d)-(\d\d)\.csv$/;
const GF_LANGS = [
  { lang: 'en', dir: 'daily activity metrics', start: 'start time', steps: 'step count', seen: 'DavidMetcalfe/Google-Fit-consolidate-data-export (2021); aurboda issue 2084 (2026)' },
  { lang: 'es', dir: 'metricas de actividad diaria', start: 'hora de inicio', steps: 'recuento de pasos', seen: 'jgomezsa/googlefitstatistics (2026, a real Spanish export: README, CLAUDE.md, COLMAP)' },
];
function gfNorm(v) { return String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase(); }
// Step 38: a language whose Daily activity metrics folder name is seen in a real export but whose column names are not.
// Its <date>.csv is never opened (the columns would be guessed), but never passed over in silence either: counted and
// said, with the way to a Takeout that is read. Japanese: the folder 日別のアクティビティ指標 (and すべてのデータ,
// すべてのセッション, アクティビティ) typed in two posts about the authors' own Takeouts (pankobo.me, 2022; hymd3a.hatenablog.com,
// 2024); neither shows a header row, and no Japanese open reader, Qiita/Zenn post or Google page shows 開始時間/歩数 or any
// other column of it. Move an entry to GF_LANGS once its Start time and Step count columns are seen.
// Step 51: a real Japanese day file's header is seen in part, in a screenshot of the author's own Takeout
// (qiita.com/miler0528/items/af41cda537a538734073, 2025-01-25: Takeout > Fit > 日別のアクティビティ指標 > 2025-01-22.csv):
// 開始時間,終了時間,通常の運動（分）のカウント,カロリー（kcal）,距離（m）,ハートポイント（強めの運動）,強めの運動（分）,
// 平均心拍数（拍 / 分）,最大心拍数（拍 / 分）, then cut off at the picture's edge (最小心拍数（拍 /…). So Start time is 開始時間
// (start, seen) and the clock is English's (12:45:00.000+09:00); the step column is not seen (steps: null), so the files
// are still never opened: 歩数 looks likely but is a guess, and the Move Minutes column beside it would be the wrong one.
const GF_UNSEEN = [
  { lang: 'ja', name: '日別のアクティビティ指標', dir: gfNorm('日別のアクティビティ指標'), start: gfNorm('開始時間'), steps: null, seen: 'pankobo.me (2022), hymd3a.hatenablog.com (2024): the folder; qiita.com/miler0528 (2025, a screenshot of its own 2025-01-22.csv): the header up to Max heart rate, cut off there: Start time 開始時間, no step column' },
];
function gfUnseenLang(f) { const dn = gfNorm(path.basename(path.dirname(f))); return GF_DAY.test(path.basename(f)) ? GF_UNSEEN.find(l => l.dir === dn) || null : null; }
function gfUnseenSay(n, l) { return n + ' Google Fit day file(s) in ' + l.name + '/ (a Takeout in ' + ({ ja: 'Japanese' })[l.lang] + ') were never opened: that language\'s step column has not been seen in a real export, so they are not read, never guessed. Set your Google account\'s language to English, ask Takeout for Fit again and pass that folder'; }
function gfDayLang(f) { const dn = gfNorm(path.basename(path.dirname(f))); return GF_DAY.test(path.basename(f)) ? GF_LANGS.find(l => l.dir === dn) || null : null; }
const GF_SLEEP = /^(\d{4})-(\d\d)-(\d\d)T(\d\d)_(\d\d)_(\d\d)(?:\.\d+)?(Z|[+-]\d\d_?\d\d)_SLEEP\.json$/i;
const GF_CLOCK = /^(\d\d):(\d\d):(\d\d)(?:\.\d+)?(Z|[+-]\d\d:?\d\d)?$/, GF_TIME = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(\.\d+)?(Z|[+-]\d\d:\d\d)$/;
const GF_ASLEEP = new Set(['sleep', 'sleep.light', 'sleep.deep', 'sleep.rem']);
function gfOffset(v) { // "+08:00", "+0800", "+08_00", "Z" → '+08:00' ('+00:00' for Z); null if none or out of range
  const m = /^([+-])(\d\d)[:_]?(\d\d)$/.exec(String(v || ''));
  if (v === 'Z') return '+00:00';
  return m && +m[2] <= 14 && +m[3] <= 59 ? m[1] + m[2] + ':' + m[3] : null;
}
function gfDayFile(f) { return !!gfDayLang(f); }
function gfTime(v) { // ISO 8601 with Z or an offset → { ms, off } (off null for Z); null if not one
  const m = GF_TIME.exec(String(v || '').trim());
  if (!m) return null;
  const ms = Date.parse(m[1] + (m[2] || '') + m[3]);
  return isNaN(ms) ? null : { ms, off: m[3] === 'Z' ? null : m[3] };
}
function parseGoogleFit(dir, files, tz, other) {
  const raw = accountRaw('googlefit', dir, other), laneOf = new Map();
  const lane = key => { const n = laneOf.get(key) || 0; laneOf.set(key, n + 1); if (n >= raw.sources.length) raw.sources.push('Google Fit account'); return n; };
  for (const f of files.googleFitDay || []) {
    const cite = healthCiteName(f), d = GF_DAY.exec(path.basename(f)), L = gfDayLang(f);
    if (!L) { raw.unreadable++; continue; }
    let steps = null;
    plainCsvRows(f, [L.start], 'Google Fit', (x, n) => {
      if (!x) { raw.unreadable++; return; }
      if (steps === null) steps = L.steps in x; // a day with no steps has no Step count column
      if (!steps || x[L.steps] === '') return;
      const c = GF_CLOCK.exec(x[L.start]), v = Number(x[L.steps]);
      if (!c || +c[1] > 23 || +c[2] > 59 || +c[3] > 59 || !(v >= 0) || !isFinite(v)) { raw.unreadable++; return; }
      if (!v) return;
      const off = c[4] ? gfOffset(c[4]) : null;
      if (c[4] && !off) { raw.unreadable++; return; }
      const a = off ? Date.parse(d[1] + '-' + d[2] + '-' + d[3] + 'T' + c[1] + ':' + c[2] + ':' + c[3] + off) : wallToUtc({ y: +d[1], mo: +d[2], d: +d[3], h: +c[1], mi: +c[2], s: +c[3] }, tz);
      if (isNaN(a)) { raw.unreadable++; return; }
      const s = lane('q|' + a); // the same quarter twice (an older Takeout passed too): a second copy, merged by the hour
      raw.samples.push(Object.assign({ k: 'steps', src: s, a, b: a, v, line: n, file: cite }, off ? { off, offEnd: off } : {}));
    });
  }
  for (const f of files.googleFitSleep || []) {
    const cite = healthCiteName(f), x = polarFile(f, 'a Google Fit session'), name = GF_SLEEP.exec(path.basename(f));
    if (!x || typeof x !== 'object' || Array.isArray(x)) { raw.unreadable++; continue; }
    if (String(x.fitnessActivity || '').toLowerCase() !== 'sleep') { raw.notRead++; continue; } // not a sleep session
    const s = gfTime(x.startTime), e = gfTime(x.endTime);
    if (!s || !e || !(e.ms > s.ms) || e.ms - s.ms > 864e5) { raw.unreadable++; continue; }
    let off = s.off, offEnd = e.off;
    if (!off && name && name[7] !== 'Z') { // a UTC time: the file name's offset, when the name's clock is that same instant at it
      const no = gfOffset(name[7]);
      if (no && Date.parse(name[1] + '-' + name[2] + '-' + name[3] + 'T' + name[4] + ':' + name[5] + ':' + name[6] + no) === Math.floor(s.ms / 1000) * 1000) { off = no; if (!offEnd) offEnd = no; }
    }
    if (!off !== !offEnd) { offEnd = offEnd || off; off = off || offEnd; }
    const seg = Array.isArray(x.segment) ? x.segment : [];
    let v = 0;
    if (seg.length) {
      for (const g of seg) {
        const ga = g && gfTime(g.startTime), gb = g && gfTime(g.endTime);
        if (!ga || !gb || !(gb.ms >= ga.ms)) { v = NaN; break; }
        if (GF_ASLEEP.has(String(g.fitnessActivity || '').toLowerCase())) v += Math.max(0, Math.min(gb.ms, e.ms) - Math.max(ga.ms, s.ms)) / 6e4;
      }
    } else v = (e.ms - s.ms) / 6e4;
    if (!(v >= 0) || !isFinite(v) || v > (e.ms - s.ms) / 6e4 + 1) { raw.unreadable++; continue; }
    if (!v) { raw.inBed++; continue; }
    raw.samples.push(Object.assign({ k: 'sleep', src: 0, a: s.ms, b: e.ms, v, line: 1, file: cite }, off ? { off, offEnd } : {}));
  }
  for (const f of files.googleFitSeg || []) { // step 36: a sleep app's raw stages, streamed a point at a time
    const cite = healthCiteName(f).replace(/^((?:raw|derived)_com\.google\.sleep\.segment)[^~]*~/i, '$1.json~'); // the app's package in the name never cited
    gfDataPoints(f, 'a Google Fit sleep segment', (bytes, n) => {
      const x = huaweiItem(bytes);
      if (!x || typeof x !== 'object' || Array.isArray(x)) { raw.unreadable++; return; }
      if (x.dataTypeName !== undefined && x.dataTypeName !== GF_SEG_TYPE) { raw.notRead++; return; } // not a sleep stage
      const a = gfNanos(x.startTimeNanos), b = gfNanos(x.endTimeNanos), st = gfStage(x);
      if (a === null || b === null || !(b > a) || b - a > 864e5 || st === null) { raw.unreadable++; return; }
      if (!GF_SEG_ASLEEP.has(st)) return; // awake (1), out of bed (3), unspecified (0): part of a night, not asleep
      raw.samples.push({ k: 'sleep', src: 0, a, b, v: (b - a) / 6e4, line: n, file: cite });
    });
  }
  return raw;
}
// Step 36: Google Fit's raw sleep, All Data/(raw|derived)_com.google.sleep.segment_<app>.json. A sleep app that wrote
// only stages (no sleep session) leaves its nights only here. Seen, not guessed: the file name and the point shape in a
// real export read by an open reader (pottal-portal.com, "Sleep Analyze Jupyter Notebook", 2024: Takeout > Fit >
// すべてのデータ (All Data, in Japanese) > raw_com.google.sleep.segment…json, { "Data Source", "Data Points": [{ fitValue:
// [{ value: { intVal } }], startTimeNanos, endTimeNanos, dataTypeName: "com.google.sleep.segment", … }] }); the same
// point keys in a real export's other streams (aurboda's parseFitDataFile, 2026) and one point per line (jgomezsa, 2026,
// whose sleep stream was empty). The stage ints are Fit's documented sleep_segment_type: 0 unspecified, 1 awake, 2
// sleep, 3 out of bed, 4 light, 5 deep, 6 REM; asleep is 2, 4, 5 and 6. Times are UTC nanoseconds (a number, or a string
// of digits read exactly), with no offset: a stage is placed by --tz. The file name is Fit's own constant, never a word
// of the account's language, so it is told by its name in any folder. Each asleep stage is a sample; the one health gate
// joins stages less than 90 minutes apart into one sleep, and a session or a second app's copy of the same night counts
// once (merged, never summed). Only the stage, start and end of each point are read; the app's package and the device in
// a point's originDataSourceId never leave this reader. Every other All Data file is never opened.
const GF_SEG = /^(raw|derived)_com\.google\.sleep\.segment(_[^\/]*)?\.json$/i, GF_SEG_TYPE = 'com.google.sleep.segment';
const GF_SEG_ASLEEP = new Set([2, 4, 5, 6]), GF_SEG_KNOWN = new Set([0, 1, 2, 3, 4, 5, 6]);
function gfNanos(v) { // nanoseconds since 1970 (a number, or a string of digits) → ms; null if not one, or before 2000
  const ms = typeof v === 'number' && isFinite(v) ? Math.round(v / 1e6) : typeof v === 'string' && /^\d{1,22}$/.test(v) ? Number(BigInt(v) / 1000000n) : NaN;
  return ms >= 946684800000 ? ms : null;
}
function gfStage(x) { // fitValue[0].value.intVal → a known sleep_segment_type, or null
  const fv = Array.isArray(x.fitValue) ? x.fitValue[0] : null, v = fv && fv.value && fv.value.intVal;
  return Number.isInteger(v) && GF_SEG_KNOWN.has(v) ? v : null;
}
// Streams a Fit All Data file, { "Data Source": …, "Data Points": [ {point}, … ] }, a point at a time: onItem(bytes of the
// point, index from 1). Only JSON's own ASCII brackets, braces and quotes are tracked (as jsonListItems does), so a chunk
// may end anywhere; nothing but the point in hand is held. Keys of the top object are matched as written.
function gfDataPoints(f, what, onItem) {
  const size = fs.statSync(f).size;
  if (size > HUAWEI_FILE_MAX) throw new Error('--health: ' + path.basename(f) + ' is ' + Math.round(size / 1e6) + ' MB, larger than any ' + what + ' file. Nothing was written.');
  const fd = fs.openSync(f, 'r'), buf = Buffer.alloc(1 << 20);
  const notFit = () => new Error('--health: ' + path.basename(f) + ' is not ' + what + ' file (no "Data Points" list). Nothing was written.');
  let depth = 0, str = false, esc = false, key = [], keyAt = -1, last = '', colon = false, inList = false, seen = false, parts = [], from = -1, n = 0;
  const emit = end => { parts.push(Buffer.from(buf.subarray(from, end))); onItem(Buffer.concat(parts), ++n); parts = []; from = -1; };
  try {
    for (let got; (got = fs.readSync(fd, buf, 0, buf.length, null)) > 0;) {
      for (let i = 0; i < got; i++) {
        const c = buf[i];
        if (str) {
          if (depth === 1 && keyAt >= 0 && !esc && c !== 0x22 && key.length < 64) key.push(c);
          if (esc) esc = false; else if (c === 0x5c) esc = true; else if (c === 0x22) { str = false; if (depth === 1 && keyAt >= 0) { last = Buffer.from(key).toString('utf8'); keyAt = -1; colon = false; } }
          continue;
        }
        if (c === 0x22) { str = true; if (depth === 1) { key = []; keyAt = i; } continue; }
        if (depth === 1 && c === 0x3a) { colon = true; continue; }
        if (c === 0x7b || c === 0x5b) {
          if (depth === 0 && c !== 0x7b) throw notFit();
          if (depth === 1 && c === 0x5b && colon && last === 'Data Points') { inList = true; seen = true; }
          else if (depth === 2 && inList) from = i;
          depth++; continue;
        }
        if (c === 0x7d || c === 0x5d) {
          depth--;
          if (depth === 2 && inList && from >= 0) emit(i + 1);
          else if (depth === 1 && inList) inList = false;
          if (depth < 0) throw notFit();
          continue;
        }
        if (depth === 1 && c === 0x2c) { colon = false; last = ''; }
      }
      if (from >= 0) { parts.push(Buffer.from(buf.subarray(from, got))); from = 0; } // a point runs on into the next chunk
    }
  } finally { fs.closeSync(fd); }
  if (!seen || depth !== 0) throw notFit();
  return n;
}
function parseFitbit(dir, files, tz, other) {
  const raw = accountRaw('fitbit', dir, other);
  for (const f of files.fitbitSleep) {
    const cite = healthCiteName(f);
    healthJson(f, 'a Fitbit sleep').forEach((x, i) => {
      const s = x && FITBIT_TIME.exec(x.startTime || ''), e = x && FITBIT_TIME.exec(x.endTime || ''), v = x && Number(x.minutesAsleep);
      if (!s || !e || !(v >= 0) || !isFinite(v)) { raw.unreadable++; return; }
      const wall = m => wallToUtc({ y: +m[1], mo: +m[2], d: +m[3], h: +m[4], mi: +m[5], s: +m[6] }, tz), a = wall(s), b = wall(e);
      if (!(b >= a) || v > (b - a) / 6e4 + 1) { raw.unreadable++; return; }
      raw.samples.push({ k: 'sleep', src: 0, a, b, v, line: i + 1, file: cite });
    });
  }
  for (const f of files.fitbitSteps) {
    const cite = healthCiteName(f), hours = new Map();
    healthJson(f, 'a Fitbit steps').forEach((x, i) => {
      const m = x && FITBIT_MINUTE.exec(x.dateTime || ''), v = x && Number(x.value);
      if (!m || !(v >= 0) || !isFinite(v)) { raw.unreadable++; return; }
      if (!v) return;
      const ms = Date.UTC(2000 + +m[3], +m[1] - 1, +m[2], +m[4], +m[5], +m[6]), h = ms - ms % QUARTER; // step 21: per UTC quarter hour
      const t = hours.get(h);
      if (t) { t.v += v; if (ms < t.a) { t.a = ms; t.b = ms; t.line = i + 1; } } else hours.set(h, { k: 'steps', src: 0, a: ms, b: ms, v, line: i + 1, file: cite });
    });
    hours.forEach(t => raw.samples.push(t));
  }
  // Step 43: a migrated account's CSVs. A night also in sleep-*.json merges in the gate (overlaps counted once).
  for (const f of files.fitbitSleepCsv || []) {
    const cite = healthCiteName(f);
    plainCsvRows(f, ['sleep_start', 'sleep_end', 'minutes_asleep'], 'Fitbit (Google Takeout) UserSleeps', (x, n) => {
      if (!x) { raw.unreadable++; return; }
      const a = fitbitCsvTime(x.sleep_start), b = fitbitCsvTime(x.sleep_end), v = x.minutes_asleep === '' ? NaN : Number(x.minutes_asleep);
      if (a === null || b === null || !(b > a) || b - a > 864e5 || !(v >= 0) || !isFinite(v) || v > (b - a) / 6e4 + 1) { raw.unreadable++; return; }
      const so = wearerOffset(x.start_utc_offset), eo = wearerOffset(x.end_utc_offset), off = so.off, offEnd = eo.off || off;
      if (so.unseen || eo.unseen) raw.offUnseen++; // step 45: an offset in a form not seen: that end placed by --tz, counted, said
      raw.samples.push(Object.assign({ k: 'sleep', src: 0, a, b, v, line: n, file: cite }, off ? { off, offEnd } : {}));
    });
  }
  const laneOf = new Map(), seen = new Map(); // lane 0 is steps-*.json's; a source, and a timestamp twice in one, opens another
  const lane = (ds, ms) => {
    const at = seen.get(ds) || new Map(), n = at.get(ms) || 0; seen.set(ds, at); at.set(ms, n + 1);
    const k = ds + '#' + n;
    if (!laneOf.has(k)) { laneOf.set(k, raw.sources.length); raw.sources.push('Fitbit account'); }
    return laneOf.get(k);
  };
  const quarters = new Map();
  for (const f of files.fitbitStepsCsv || []) {
    const cite = healthCiteName(f);
    plainCsvRows(f, ['timestamp', 'steps'], 'Fitbit (Google Takeout) steps', (x, n) => {
      const ms = x && fitbitCsvTime(x.timestamp), v = x && x.steps !== '' ? Number(x.steps) : NaN;
      if (!x || ms === null || !(v >= 0) || !isFinite(v)) { raw.unreadable++; return; }
      if (!v) return;
      const s = lane(x['data source'] || x.data_source || '', ms), qk = s + '|' + (ms - ms % QUARTER), q = quarters.get(qk); // step 21: per lane per UTC quarter hour
      if (q) { q.v += v; if (ms < q.a) { q.a = ms; q.b = ms; q.line = n; q.file = cite; } } else quarters.set(qk, { k: 'steps', src: s, a: ms, b: ms, v, line: n, file: cite });
    });
  }
  quarters.forEach(q => raw.samples.push(q));
  return raw;
}
// ---- Garmin's hours (step 24): the watch's monitoring FIT files ----------------------------------------------------------
// Garmin's export keeps the files the watch uploaded, as they synced, inside a second zip
// (DI_CONNECT/DI-Connect-Uploaded-Files/UploadedFiles_*.zip). They are FIT files: Garmin's binary format, published in its
// FIT SDK (protocol and profile). Read here with no dependency:
// - The zip: its central directory is read from the end of the file, then one entry at a time, by offset: stored or
//   deflated (Node's own zlib); never the whole zip in memory. An encrypted entry, another compression method, or an
//   entry over 64 MB is refused, counted.
// - Each FIT file's type first (file_id, message 0, field 0; the first message of every FIT file), from at most its first
//   4 KB. Only monitoring files (monitoring_a 15, monitoring_daily 28, monitoring_b 32) are decoded past it. Every other
//   FIT file (an activity, with its GPS route, a course, settings) stops at its type: never decoded. Counted.
// - A monitoring file is decoded whole, its CRC checked (FIT's CRC-16), and only these are taken: monitoring (55):
//   timestamp (253) or timestamp_16 (26), cycles (3), activity_type (5) or current_activity_type_intensity (24, low 5
//   bits); monitoring_info (103): timestamp and local_timestamp (0), whose difference is the watch's own UTC offset.
//   Heart rate, stress, calories, distance and every other field are skipped by size, never used. A file that breaks
//   the format (bad header or CRC, a message with no definition, a relative timestamp) is refused whole, counted.
// - cycles is a running count per activity type; for walking (6) and running (1) it is steps (the SDK's `steps`
//   subfield). The count starts again each local day: a record's steps are the rise since the last record of its type
//   on the same local day (a fall, or a new day, starts again from 0 at midnight). The watch writes a record at the end
//   of each interval, labelled with that interval's activity, so the rise is spread (step 21) over the time since the
//   record before it, of any type (none earlier that day: since midnight), and summed per UTC quarter hour at the
//   file's offset (none: --tz). Field numbers per Garmin's FIT SDK
//   profile; the daily restart and timestamp_16 rule per open readers (fitparse, GarminDB), not a Garmin sentence.
const FIT_EPOCH = 631065600000, FIT_ENTRY_MAX = 64 * 1024 * 1024, FIT_HEAD = 4096, FIT_MONITORING = new Set([15, 28, 32]), FIT_STEP_TYPES = new Set([1, 6]);
const FIT_CRC = [0x0000, 0xCC01, 0xD801, 0x1400, 0xF001, 0x3C00, 0x2800, 0xE401, 0xA001, 0x6C00, 0x7800, 0xB401, 0x5000, 0x9C01, 0x8801, 0x4400];
function fitCrc(b, end) {
  let c = 0;
  for (let i = 0; i < end; i++) {
    let t = FIT_CRC[c & 0xF]; c = ((c >> 4) & 0x0FFF) ^ t ^ FIT_CRC[b[i] & 0xF];
    t = FIT_CRC[c & 0xF]; c = ((c >> 4) & 0x0FFF) ^ t ^ FIT_CRC[(b[i] >> 4) & 0xF];
  }
  return c;
}
// Decodes one FIT file (a Buffer). onMsg(global message number, fields Map(number → unsigned value), resolved FIT
// seconds or null, record index) may return true to stop. whole: false for a file's head only (no CRC, may end early).
// Throws on anything it cannot read; the caller counts the file refused.
function fitDecode(buf, whole, onMsg) {
  if (buf.length < 12 || (buf[0] !== 12 && buf[0] !== 14) || buf.toString('latin1', 8, 12) !== '.FIT') throw new Error('not a FIT file (no .FIT header)');
  const hs = buf[0], end = hs + buf.readUInt32LE(4);
  if (whole) {
    if (buf.length < end + 2) throw new Error('FIT file shorter than its header says');
    if (fitCrc(buf, end) !== buf.readUInt16LE(end)) throw new Error('FIT CRC does not match');
  }
  const defs = new Map(), lim = Math.min(end, buf.length);
  let i = hs, last = null, rec = 0;
  while (i < lim) {
    const h = buf[i++];
    if (h & 0x40 && !(h & 0x80)) { // a definition message
      if (i + 5 > lim) { if (whole) throw new Error('FIT definition cut short'); return; }
      if (buf[i + 1] > 1) throw new Error('FIT architecture byte ' + buf[i + 1]);
      const le = buf[i + 1] === 0, num = le ? buf.readUInt16LE(i + 2) : buf.readUInt16BE(i + 2), n = buf[i + 4];
      i += 5;
      const fields = [];
      for (let k = 0; k < n; k++, i += 3) fields.push([buf[i], buf[i + 1]]);
      let size = fields.reduce((a, f) => a + f[1], 0);
      if (h & 0x20) { const dn = buf[i++]; for (let k = 0; k < dn; k++, i += 3) size += buf[i + 1]; } // developer fields: skipped by size
      if (i > lim) { if (whole) throw new Error('FIT definition cut short'); return; }
      defs.set(h & 0x0F, { le, num, fields, size });
      continue;
    }
    const d = defs.get(h & 0x80 ? (h >> 5) & 0x03 : h & 0x0F);
    if (!d) throw new Error('FIT message with no definition');
    if (i + d.size > lim) { if (whole) throw new Error('FIT message cut short'); return; }
    const vals = new Map();
    let j = i;
    for (const [fn, sz] of d.fields) {
      const v = sz === 1 ? buf[j] : sz === 2 ? (d.le ? buf.readUInt16LE(j) : buf.readUInt16BE(j)) : sz === 4 ? (d.le ? buf.readUInt32LE(j) : buf.readUInt32BE(j)) : null;
      if (v !== null && v !== (sz === 1 ? 0xFF : sz === 2 ? 0xFFFF : 0xFFFFFFFF)) vals.set(fn, v); // FIT's invalid value is no value
      j += sz;
    }
    i += d.size; rec++;
    let ts = null;
    if (vals.has(253)) { ts = vals.get(253); if (ts < 0x10000000) throw new Error('FIT time relative to power-on, not a date'); last = ts; }
    else if (h & 0x80) { if (last === null) throw new Error('FIT compressed time with no earlier time'); ts = last + (((h & 0x1F) - (last & 0x1F)) & 0x1F); last = ts; }
    else if (d.num === 55 && vals.has(26)) { if (last === null) throw new Error('FIT timestamp_16 with no earlier time'); ts = last + ((vals.get(26) - (last & 0xFFFF)) & 0xFFFF); last = ts; }
    if (onMsg(d.num, vals, ts, rec)) return;
  }
}
// One FIT file's type (file_id.type) from its head, or null when it has none.
function fitType(head) {
  let type = null;
  fitDecode(head, false, (num, v) => { if (num !== 0) return false; type = v.has(0) ? v.get(0) : null; return true; });
  return type;
}
// A monitoring file → { off: seconds east of UTC or null, points: [{ t: ms, act, cum, rec }] }: every record with a
// count (cycles), of any activity type: walking and running give steps, the others mark when an interval began.
function fitMonitoring(buf) {
  const points = [];
  let off = null;
  fitDecode(buf, true, (num, v, ts, rec) => {
    if (num === 103 && ts !== null && v.has(0)) { const o = v.get(0) - ts; if (Math.abs(o) <= 14 * 3600 && o % 900 === 0) off = o; }
    if (num !== 55 || ts === null || !v.has(3)) return false;
    const act = v.has(5) ? v.get(5) : v.has(24) ? v.get(24) & 0x1F : null;
    points.push({ t: FIT_EPOCH + ts * 1000, act, cum: v.get(3), rec });
    return false;
  });
  return { off, points };
}
// The zip's entries, from its central directory (zip64 too), read from the end of the file by offset.
function zipEntries(fd, size) {
  const tail = Buffer.alloc(Math.min(size, 65557));
  fs.readSync(fd, tail, 0, tail.length, size - tail.length);
  let e = -1;
  for (let k = tail.length - 22; k >= 0; k--) if (tail.readUInt32LE(k) === 0x06054b50) { e = k; break; }
  if (e < 0) throw new Error('not a zip (no central directory)');
  let count = tail.readUInt16LE(e + 10), cdSize = tail.readUInt32LE(e + 12), cdOff = tail.readUInt32LE(e + 16);
  if ((count === 0xFFFF || cdSize === 0xFFFFFFFF || cdOff === 0xFFFFFFFF) && e >= 20 && tail.readUInt32LE(e - 20) === 0x07064b50) {
    const z = Buffer.alloc(56);
    fs.readSync(fd, z, 0, 56, Number(tail.readBigUInt64LE(e - 12)));
    if (z.readUInt32LE(0) !== 0x06064b50) throw new Error('zip64 directory not found');
    count = Number(z.readBigUInt64LE(32)); cdSize = Number(z.readBigUInt64LE(40)); cdOff = Number(z.readBigUInt64LE(48));
  }
  if (cdOff + cdSize > size || cdSize > FIT_ENTRY_MAX) throw new Error('zip central directory out of bounds');
  const cd = Buffer.alloc(cdSize), out = [];
  fs.readSync(fd, cd, 0, cdSize, cdOff);
  for (let k = 0, n = 0; n < count && k + 46 <= cd.length; n++) {
    if (cd.readUInt32LE(k) !== 0x02014b50) throw new Error('zip central directory broken');
    const nl = cd.readUInt16LE(k + 28), xl = cd.readUInt16LE(k + 30), cl = cd.readUInt16LE(k + 32);
    const x = { name: cd.toString('utf8', k + 46, k + 46 + nl), flags: cd.readUInt16LE(k + 8), method: cd.readUInt16LE(k + 10), csize: cd.readUInt32LE(k + 20), usize: cd.readUInt32LE(k + 24), off: cd.readUInt32LE(k + 42) };
    for (let p = k + 46 + nl, q = p + xl; p + 4 <= q;) { // zip64 extra: the 0xFFFFFFFF fields, in order
      const id = cd.readUInt16LE(p), len = cd.readUInt16LE(p + 2);
      if (id === 1) { let r = p + 4; for (const f of ['usize', 'csize', 'off']) if (x[f] === 0xFFFFFFFF && r + 8 <= p + 4 + len) { x[f] = Number(cd.readBigUInt64LE(r)); r += 8; } }
      p += 4 + len;
    }
    out.push(x);
    k += 46 + nl + xl + cl;
  }
  return out;
}
// One entry's bytes: whole, or (head) its first FIT_HEAD compressed bytes inflated as far as they go.
function zipRead(fd, x, head) {
  if (x.flags & 1) throw new Error('encrypted zip entry');
  if (x.method !== 0 && x.method !== 8) throw new Error('zip compression method ' + x.method);
  if (!head && (x.csize > FIT_ENTRY_MAX || x.usize > FIT_ENTRY_MAX)) throw new Error('zip entry over 64 MB');
  const lh = Buffer.alloc(30);
  fs.readSync(fd, lh, 0, 30, x.off);
  if (lh.readUInt32LE(0) !== 0x04034b50) throw new Error('zip local header not found');
  const n = head ? Math.min(x.csize, FIT_HEAD) : x.csize, b = Buffer.alloc(n);
  fs.readSync(fd, b, 0, n, x.off + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28));
  if (x.method === 0) return b;
  return zlib.inflateRawSync(b, head ? { finishFlush: zlib.constants.Z_SYNC_FLUSH, maxOutputLength: FIT_ENTRY_MAX } : { maxOutputLength: FIT_ENTRY_MAX }); // never past 64 MB, whatever the entry claims
}
// Every FIT file among the Garmin files given (UploadedFiles zips and loose .fit): its type first, then, for a monitoring
// file only, its points. Adds per-quarter step samples to raw; counts the files read, other and refused.
function garminFitHours(fitFiles, raw, tz) {
  const all = []; // every record with a count, each carrying its file's offset and cite
  const take = (cite, head, whole) => {
    let type;
    try { type = fitType(head()); } catch (e) { raw.fitRefused++; return; }
    if (!FIT_MONITORING.has(type)) { raw.fitOther++; return; } // an activity (and its GPS route) or any other file: its type only
    let m;
    try { m = fitMonitoring(whole()); } catch (e) { raw.fitRefused++; return; }
    raw.fitRead++;
    for (const p of m.points) { p.off = m.off; p.file = cite; all.push(p); }
  };
  for (const f of fitFiles) {
    const size = fs.statSync(f).size, cite = healthCiteName(f), fd = fs.openSync(f, 'r');
    try {
      if (GARMIN_FIT.test(f)) { // already unzipped
        if (size > FIT_ENTRY_MAX) { raw.fitRefused++; continue; }
        const head = Buffer.alloc(Math.min(size, FIT_HEAD));
        fs.readSync(fd, head, 0, head.length, 0);
        take(cite, () => head, () => { const b = Buffer.alloc(size); fs.readSync(fd, b, 0, size, 0); return b; });
        continue;
      }
      let entries;
      try { entries = zipEntries(fd, size); } catch (e) { raw.fitRefused++; continue; } // a zip it cannot read: refused, counted
      for (const x of entries) {
        if (x.name.endsWith('/')) continue;
        if (!GARMIN_FIT.test(x.name)) { raw.filesNotRead++; continue; }
        const ec = cite + '/' + path.basename(x.name).replace(/[^\s_@\/]+@[^\s_\/]+/g, '@…').replace(/(^|[^\d-])\d{6,}(?![\d-])/g, '$1@…');
        take(ec, () => zipRead(fd, x, true), () => zipRead(fd, x, false));
      }
    } finally { fs.closeSync(fd); }
  }
  const quarters = new Map(), last = new Map(); // activity type → its last record
  all.sort((p, q) => p.t - q.t || p.act - q.act);
  let prevT = null, seenT = null; // the same record uploaded twice rises by 0 the second time: counted once
  for (const p of all) {
    if (p.t !== seenT) { prevT = seenT; seenT = p.t; } // the latest earlier time of any record
    const sh = (p.off !== null ? p.off / 60 : offsetAt(p.t, tz)) * 6e4, midnight = Math.floor((p.t + sh) / 864e5) * 864e5 - sh;
    const before = last.get(p.act), same = before && before.t >= midnight; // the count runs within one local day
    last.set(p.act, p);
    if (!FIT_STEP_TYPES.has(p.act)) continue;
    const v = same && p.cum >= before.cum ? p.cum - before.cum : p.cum, a = prevT !== null && prevT >= midnight ? prevT : midnight;
    if (!(v > 0)) continue;
    const off = p.off !== null ? hcOffset(p.off) : null;
    for (const q of quarterPieces(a, p.t, v)) { // step 21: an interval is spread over its span pro rata
      const k = (off || '') + '|' + q.q, t = quarters.get(k);
      if (t) t.v += q.v; else quarters.set(k, Object.assign({ k: 'steps', src: 0, a: q.a, b: q.a, v: q.v, line: p.rec, file: p.file }, off ? { off, offEnd: off } : {}));
    }
  }
  quarters.forEach(t => raw.samples.push(t));
}
function parseGarmin(dir, files, tz, other) {
  const raw = accountRaw('garmin', dir, other);
  for (const f of files.garminSleep) {
    const cite = healthCiteName(f);
    healthJson(f, 'a Garmin sleepData').forEach((x, i) => {
      const s = x && GARMIN_GMT.exec(x.sleepStartTimestampGMT || ''), e = x && GARMIN_GMT.exec(x.sleepEndTimestampGMT || '');
      const parts = x ? ['deepSleepSeconds', 'lightSleepSeconds', 'remSleepSeconds'].map(k => x[k]).filter(n => typeof n === 'number' && n >= 0) : [];
      if (!s || !e || !parts.length) { raw.unreadable++; return; } // an unconfirmed sleep window carries no asleep time
      const a = Date.parse(s[1] + 'Z'), b = Date.parse(e[1] + 'Z'), v = parts.reduce((p, q) => p + q, 0) / 60;
      if (!(b >= a) || v > (b - a) / 6e4 + 1) { raw.unreadable++; return; }
      raw.samples.push({ k: 'sleep', src: 0, a, b, v, line: i + 1, file: cite });
    });
  }
  for (const f of files.garminSteps || []) { // step 23: daily summaries, a day total each
    const cite = healthCiteName(f);
    healthJson(f, 'a Garmin UDSFile').forEach((x, i) => {
      if (!x || typeof x !== 'object' || x.totalSteps === null || x.totalSteps === undefined) return; // no step day (a stub)
      const day = garminDay(x.calendarDate), v = typeof x.totalSteps === 'number' ? x.totalSteps : NaN;
      if (!day || !(v >= 0) || !isFinite(v)) { raw.unreadable++; return; }
      if (!v) return;
      const a = wallToUtc({ y: day.y, mo: day.mo, d: day.d, h: 12, mi: 0, s: 0 }, tz); // a date with no clock: that day, at noon in --tz
      raw.samples.push({ k: 'steps', src: 0, a, b: a, v, line: i + 1, file: cite, day: true }); // a day total: no hour to merge by (step 19)
    });
  }
  if ((files.garminFit || []).length) garminFitHours(files.garminFit, raw, tz); // step 24: the watch's hours
  return raw;
}
// ---- how you rest, from Android (step 18): Health Connect's own export --------------------------------------------------
// Health Connect (Android's health store, which replaces Google Fit) exports itself: Settings → Health Connect → Backup
// and restore → Export, to a storage place you choose, as `Health Connect.zip` holding one SQLite database
// (`health_connect_export.db`), not encrypted. It is a database, but it is the export the person made: a copy they chose
// to take, not an app's live store (the line step 15 drew at chat.db). So it is read, read-only, through Node's own
// node:sqlite (Node 22.13 or later; no dependency); on an older Node the run stops and says so. Its schema is Health
// Connect's own and not published: the tables and columns below are the ones open-source readers query against real
// exports (schema versions 26 and 28); a database without them stops the run and names what is missing.
// - sleep_session_record_table: start_time, end_time (epoch ms), start_zone_offset, end_zone_offset (seconds; the
//   phone's own offset: read at it, as an Apple record is), app_info_id. Minutes asleep: the session's stages in
//   sleep_stages_table (stage_type 2 sleeping, 4 light, 5 deep, 6 REM; 1 awake, 3 out of bed, 7 awake in bed and
//   0 unknown are not sleep); a session written with no stages is all asleep, as an Apple asleep span is.
// - steps_record_table: count, start_time, end_time, start_zone_offset, app_info_id. Spread over its span pro rata and
//   summed per app per quarter hour of UTC in the reader (step 21), so each sum lies in one local hour in any zone.
// - application_info_table: app_name, package_name: the record's source, which must be one the owner names with --me
//   (a phone gathers many apps, some of them another person's: the Apple rule, not the account rule). Stays in the gate.
// Every other table (heart rate, weight, exercise and its route, medical records, read logs) is never read: only its
// row count is taken, to say how much was left alone.
const HC_DB = /^health_connect_export\.db$/i, HC_ASLEEP = new Set([2, 4, 5, 6]);
const HC_NEED = { application_info_table: ['row_id', 'package_name', 'app_name'], sleep_session_record_table: ['start_time', 'end_time', 'start_zone_offset', 'end_zone_offset', 'app_info_id'],
  steps_record_table: ['count', 'start_time', 'end_time', 'start_zone_offset', 'app_info_id'], sleep_stages_table: ['parent_key', 'stage_start_time', 'stage_end_time', 'stage_type'] };
function hcOffset(sec) { // seconds east of UTC → '+08:00'; null when the record carries none
  if (sec === null || sec === undefined || !isFinite(Number(sec)) || Math.abs(Number(sec)) > 18 * 3600) return null;
  const m = Math.round(Number(sec) / 60), a = Math.abs(m);
  return (m < 0 ? '-' : '+') + String(Math.floor(a / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0');
}
function parseHealthConnect(f) {
  let sqlite;
  try { sqlite = require('node:sqlite'); } catch (e) { sqlite = null; }
  if (!sqlite || !sqlite.DatabaseSync) throw new Error('--health: ' + path.basename(f) + ' is a Health Connect export (a SQLite database): reading it needs Node 22.13 or later (node:sqlite is built in there; this is Node ' + process.versions.node + '). Nothing was written.');
  const head = Buffer.alloc(16), fd = fs.openSync(f, 'r');
  try { fs.readSync(fd, head, 0, 16, 0); } finally { fs.closeSync(fd); }
  if (head.toString('latin1') !== 'SQLite format 3\0') throw new Error('--health: ' + path.basename(f) + ' is not a SQLite database, so not a Health Connect export. Nothing was written.');
  const db = new sqlite.DatabaseSync(f, { readOnly: true });
  const cite = healthCiteName(f), raw = { source: 'health', format: 'health-connect', key: 'health|hc|' + fs.realpathSync(f), samples: [], sources: [], notRead: 0, inBed: 0, unreadable: 0, file: cite };
  try {
    const tables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map(r => r.name));
    const miss = [];
    for (const [t, cols] of Object.entries(HC_NEED)) {
      if (!tables.has(t)) { miss.push(t); continue; }
      const have = new Set(db.prepare('PRAGMA table_xinfo(' + t + ')').all().map(r => r.name));
      cols.filter(c => !have.has(c)).forEach(c => miss.push(t + '.' + c));
    }
    if (miss.length) throw new Error('--health: ' + path.basename(f) + ' is not a Health Connect export this mirror can read (missing ' + miss.join(', ') + '). Nothing was written.');
    for (const t of tables) if (/_record_table$/.test(t) && t !== 'sleep_session_record_table' && t !== 'steps_record_table') raw.notRead += Number(db.prepare('SELECT COUNT(*) AS n FROM "' + t.replace(/"/g, '""') + '"').get().n) || 0;
    const srcIx = new Map(), src = id => { // the app a record came from, by its name in the export; stays inside the gate
      if (!srcIx.has(id)) {
        const a = id === null || id === undefined ? null : db.prepare('SELECT app_name, package_name FROM application_info_table WHERE row_id = ?').get(id);
        srcIx.set(id, raw.sources.length); raw.sources.push(a ? String(a.app_name || a.package_name || '') : '');
      }
      return srcIx.get(id);
    };
    const stageQ = db.prepare('SELECT stage_start_time AS a, stage_end_time AS b, stage_type AS t FROM sleep_stages_table WHERE parent_key = ?');
    const sleepCite = cite + '/sleep_session_record_table', stepsCite = cite + '/steps_record_table';
    for (const x of db.prepare('SELECT rowid AS rid, row_id, start_time AS a, end_time AS b, start_zone_offset AS so, end_zone_offset AS eo, app_info_id AS app FROM sleep_session_record_table ORDER BY start_time').iterate()) {
      const a = Number(x.a), b = Number(x.b);
      if (!isFinite(a) || !isFinite(b) || !(b >= a) || !x.a) { raw.unreadable++; continue; }
      const stages = stageQ.all(x.row_id === null || x.row_id === undefined ? x.rid : x.row_id);
      let v = (b - a) / 6e4;
      if (stages.length) v = stages.filter(st => HC_ASLEEP.has(Number(st.t))).reduce((m, st) => m + Math.max(0, Math.min(b, Number(st.b)) - Math.max(a, Number(st.a))) / 6e4, 0);
      if (!v) { raw.inBed++; continue; } // a session whose stages hold no sleep is time in bed, not sleep
      const off = hcOffset(x.so), offEnd = hcOffset(x.eo) || off;
      raw.samples.push(Object.assign({ k: 'sleep', src: src(x.app), a, b, v, line: Number(x.rid), file: sleepCite }, off ? { off, offEnd } : {}));
    }
    const hours = new Map();
    for (const x of db.prepare('SELECT rowid AS rid, count AS n, start_time AS a, end_time AS b, start_zone_offset AS so, app_info_id AS app FROM steps_record_table ORDER BY start_time').iterate()) {
      const a = Number(x.a), b = x.b === null || x.b === undefined ? a : Number(x.b), v = Number(x.n);
      if (!x.a || !isFinite(a) || !isFinite(b) || !(v >= 0) || !isFinite(v)) { raw.unreadable++; continue; }
      if (!v) continue;
      const s = src(x.app), off = hcOffset(x.so);
      for (const p of quarterPieces(a, b >= a ? b : a, v)) { // step 21: a record spanning quarters is spread over them pro rata
        const h = s + '|' + (off || '') + '|' + p.q, t = hours.get(h);
        if (t) t.v += p.v; else hours.set(h, Object.assign({ k: 'steps', src: s, a: p.a, b: p.a, v: p.v, line: Number(x.rid), file: stepsCite }, off ? { off, offEnd: off } : {}));
      }
    }
    hours.forEach(t => raw.samples.push(t));
  } finally { db.close(); }
  return raw;
}
// --health <export.xml | folder | one account-export file>: an Apple Health folder is the unzipped export
// (apple_health_export/), read for export.xml only; export_cda.xml (a clinical document), workout routes and ECG files
// beside it are never opened. A folder may also hold a Fitbit Takeout or a Garmin export (step 17), read by file name.
function readHealth(p, opts) {
  const tz = (opts && opts.tz) || Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (!fs.existsSync(p)) throw new Error('--health: ' + p + ' does not exist. Nothing was written.');
  if (/\.(zip|tgz|tar|tar\.gz)$/i.test(p) && !GARMIN_UPLOADS.test(path.basename(p))) throw new Error('--health: unzip it first (unzip ' + path.basename(p) + '), then pass the folder it writes (apple_health_export, Takeout, your Garmin, Oura, Zepp, Huawei Health, Polar, Mi Fitness or Whoop export (a Zepp zip asks for the password its email gives), or the folder holding health_connect_export.db) or a file in it. Nothing was written.');
  if (!fs.statSync(p).isDirectory()) { // a single file named by the person
    const b = path.basename(p), files = { fitbitSleep: [], fitbitSteps: [], fitbitSleepCsv: [], fitbitStepsCsv: [], garminSleep: [], garminSteps: [], garminFit: [], ouraSleep: [], ouraSteps: [], samsungSteps: [], samsungSleep: [], samsungStage: [], withingsSteps: [], withingsSleep: [], zeppSleep: [], zeppMinute: [], zeppDay: [], zeppSleepMin: [], huaweiSteps: [], huaweiDetail: [], polarActivity: [], polarSleep: [], miFitness: [], whoopSleep: [], googleFitDay: [], googleFitSleep: [], googleFitSeg: [] };
    if (gfUnseenLang(p)) throw new Error('--health: ' + gfUnseenSay(1, gfUnseenLang(p)) + '. Nothing was written.'); // step 38
    if (gfDayFile(p)) files.googleFitDay.push(p); else if (GF_SLEEP.test(b)) files.googleFitSleep.push(p); // step 34
    else if (GF_SEG.test(b)) files.googleFitSeg.push(p); // step 36
    else if (FITBIT_SLEEP.test(b)) files.fitbitSleep.push(p); else if (FITBIT_STEPS.test(b)) files.fitbitSteps.push(p); else if (GARMIN_SLEEP.test(b)) files.garminSleep.push(p);
    else if (FB_SLEEP_CSV.test(b)) files.fitbitSleepCsv.push(p); else if (fitbitStepsCsv(p)) files.fitbitStepsCsv.push(p); // step 43
    else if (GARMIN_STEPS.test(b)) files.garminSteps.push(p);
    else if (GARMIN_UPLOADS.test(b) || GARMIN_FIT.test(b)) files.garminFit.push(p);
    else if (WI_STEPS.test(b)) files.withingsSteps.push(p); else if (WI_SLEEP.test(b) && withingsSleepFile(p)) files.withingsSleep.push(p); // step 26
    else if (HW_STEPS.test(b)) files.huaweiSteps.push(p); else if (HW_DETAIL.test(b)) files.huaweiDetail.push(p); // step 28
    else if (PL_ACTIVITY.test(b)) files.polarActivity.push(p); else if (PL_SLEEP.test(b)) files.polarSleep.push(p); // step 29
    else if (MI_FITNESS.test(b)) files.miFitness.push(p); // step 30
    else if (WH_SLEEP.test(b) && whoopSleepFile(p)) files.whoopSleep.push(p); // step 31
    else if (WH_CYCLES.test(b)) throw new Error('--health: ' + b + ' is Whoop\'s cycles file (recovery, strain, heart rate), which is never read. Pass the unzipped Whoop export folder (its sleeps.csv, or sueño.csv in Spanish, sommeil.csv in French, sonos.csv in Portuguese, Schlaf.csv in German, holds each sleep). Nothing was written.'); // step 47
    else if (ZP_SLEEP_MIN.test(b)) throw new Error('--health: ' + b + ' is Zepp\'s sleep minutes (SLEEP_MINUTE), which are read only beside Zepp\'s SLEEP file: their date is a day off, a shift measured against SLEEP\'s nights. Pass the unzipped Zepp export folder (its SLEEP file holds each night). Nothing was written.'); // step 42, step 54
    else if (ZP_MINUTE.test(b)) files.zeppMinute.push(p); else if (ZP_DAY.test(b)) files.zeppDay.push(p); else if (ZP_SLEEP.test(b) && zeppSleepFile(p)) files.zeppSleep.push(p); // step 27
    else if (OURA_SLEEP.test(b)) files.ouraSleep.push(p); else if (OURA_STEPS.test(b)) files.ouraSteps.push(p);
    else if (SH_STEPS.test(b)) files.samsungSteps.push(p); else if (SH_SLEEP.test(b)) files.samsungSleep.push(p); else if (SH_STAGE.test(b)) files.samsungStage.push(p);
    else if (HC_DB.test(b) || /\.db$/i.test(b)) return [parseHealthConnect(p)];
    else return [parseHealth(p)];
    if (files.samsungSteps.length + files.samsungSleep.length + files.samsungStage.length) return [parseSamsung(p, files, tz)];
    if (files.withingsSteps.length + files.withingsSleep.length) return [parseWithings(p, files, tz)];
    if (files.zeppSleep.length + files.zeppMinute.length + files.zeppDay.length) return [parseZepp(p, files, tz)];
    if (files.huaweiSteps.length + files.huaweiDetail.length) return [parseHuawei(p, files, tz)];
    if (files.polarActivity.length + files.polarSleep.length) return [parsePolar(p, files, tz)];
    if (files.miFitness.length) return [parseMiFitness(p, files, tz)];
    if (files.whoopSleep.length) return [parseWhoop(p, files, tz)];
    if (files.googleFitDay.length + files.googleFitSleep.length + files.googleFitSeg.length) return [parseGoogleFit(p, files, tz)];
    return files.garminSleep.length + files.garminSteps.length + files.garminFit.length ? [parseGarmin(p, files, tz)] : files.ouraSleep.length + files.ouraSteps.length ? [parseOura(p, files, tz)] : [parseFitbit(p, files, tz)];
  }
  const out = [];
  const apple = [path.join(p, 'export.xml'), path.join(p, 'apple_health_export', 'export.xml')].find(x => fs.existsSync(x));
  if (apple) out.push(parseHealth(apple));
  const files = accountFiles(p), fit = files.fitbitSleep.length + files.fitbitSteps.length + files.fitbitSleepCsv.length + files.fitbitStepsCsv.length;
  const other = () => out.length ? 0 : files.other; // the files never opened are counted once, on the first export read
  if (fit) out.push(parseFitbit(p, files, tz, other()));
  if (files.garminSleep.length + files.garminSteps.length + files.garminFit.length) out.push(parseGarmin(p, files, tz, other()));
  if (files.ouraSleep.length + files.ouraSteps.length) out.push(parseOura(p, files, tz, other()));
  if (files.samsungSteps.length + files.samsungSleep.length) out.push(parseSamsung(p, files, tz, other())); // step 25
  if (files.withingsSteps.length + files.withingsSleep.length) out.push(parseWithings(p, files, tz, other())); // step 26
  if (files.zeppSleep.length + files.zeppMinute.length + files.zeppDay.length + files.zeppSleepMin.length) out.push(parseZepp(p, files, tz, other())); // step 27
  if (files.huaweiSteps.length + files.huaweiDetail.length) out.push(parseHuawei(p, files, tz, other())); // step 28
  if (files.polarActivity.length + files.polarSleep.length) out.push(parsePolar(p, files, tz, other())); // step 29
  if (files.miFitness.length) out.push(parseMiFitness(p, files, tz, other())); // step 30
  if (files.whoopSleep.length) out.push(parseWhoop(p, files, tz, other())); // step 31
  if (files.googleFitDay.length + files.googleFitSleep.length + files.googleFitSeg.length) out.push(parseGoogleFit(p, files, tz, other())); // step 34, 36
  for (const f of files.hc) out.push(parseHealthConnect(f));
  if (files.gfUnseen.length) { // step 38: a Takeout in a language whose columns are unseen: said, never silent
    if (!out.length) throw new Error('--health: no health export read in ' + p + ': ' + gfUnseenSay(files.gfUnseen.length, files.gfUnseen[0]) + '. Nothing was written.');
    out[0].gfUnseen = { n: files.gfUnseen.length, l: files.gfUnseen[0] };
  }
  if (files.whUnseen) { // step 47: a Whoop export in a language not read: said, never silent
    if (!out.length) throw new Error('--health: no health export read in ' + p + ': ' + whoopUnseenSay(files.whUnseen) + '. Nothing was written.');
    out[0].whUnseen = (out[0].whUnseen || 0) + files.whUnseen;
  }
  if (!out.length) throw new Error('--health: no health export in ' + p + ': no Apple Health export.xml, no Fitbit sleep-*.json or steps-*.json, or UserSleeps_*.csv or Physical Activity_GoogleData/steps_*.csv (Google Takeout, before and after the move to Google accounts), no Garmin *_sleepData.json or UDSFile_*.json, no Oura sleepmodel.csv or dailyactivity.csv, no Samsung Health com.samsung.shealth.tracker.pedometer_step_count.*.csv or com.samsung.shealth.sleep.*.csv, no Withings raw_tracker_steps.csv or sleep.csv (from, to), no Zepp ACTIVITY_MINUTE_*.csv, ACTIVITY_*.csv or SLEEP_*.csv, no Huawei Health sport per minute merged data.json or health detail data.json, no Polar activity-<date>-<id>.json or sleep_result.json, no Mi Fitness *_MiFitness_hlth_center_fitness_data.csv, no Whoop sleeps.csv (or sueño.csv, sommeil.csv, sonos.csv, Schlaf.csv), no Google Fit Daily activity metrics/<date>.csv (or Métricas de actividad diaria/) or All Sessions/*_SLEEP.json or All Data/raw_com.google.sleep.segment*.json (Google Takeout; a Takeout in a language other than English or Spanish is not read yet; Japanese is told, not read), no Health Connect health_connect_export.db (export_cda.xml and other files are never read). Nothing was written.');
  return out;
}
// Consent gate for a health export. A record passes only when its source (the device or app the export names,
// sourceName) is one the owner names with --me, matched exactly as chat senders are (case, spaces and the kind of
// apostrophe aside). Any other source (someone else's watch you wore, a family scale, an app syncing another person)
// is dropped and counted; no source name leaves the gate. What leaves: nights (sleep start, wake, minutes asleep) and
// days (step count): nothing else. Sleep from two of your devices is merged (overlaps counted once).
// Steps (step 19, method `hour-max`): two of your devices count the same walk, so their steps are never summed. Each
// source's steps are bucketed by local hour (step 21, method `hour-split`: a sample is spread over the hours its span
// covers, pro rata by time; Fitbit's minutes are summed per UTC quarter hour by its reader), and a day is the sum,
// hour by hour, of the higher source's count in that hour: a phone counting the morning and a watch the afternoon add
// up, while an hour both counted counts once. That is never below the old day maximum (steps 16–18: the higher day
// total) and never above the sum. A source that only gives day totals (Oura dailyactivity.csv, Garmin UDSFile: x.day) has no hours:
// the day is the higher of the hour-merged count and each day-only total. The day still cites the source that counted
// most that day (its earliest record), so a day one source counted cites exactly the record it cited before.
// Memory: one number per source per local hour that holds steps: ten years of a phone and a watch is under 200,000
// numbers, far below the step samples an Apple export already holds. A reading says its method in om:numbers.
// Step 17: a whole account export (Fitbit, Garmin: r.account) is one person's account, and no record in it names a
// device; passing it is the owner saying it is theirs, as a notes folder is. Its one source is the account, and it passes.
// A sleep sample's v is its minutes asleep (an Apple span is all asleep; a Fitbit or Garmin sleep says how much of it was).
// A record with no UTC offset of its own (x.off absent) is counted on its day in tz, as a chat message is.
// Step 17: every health export of one run is read together (rs: one raw or a list), so an Apple Watch night and the
// same night on a Fitbit merge into one, and an hour both counted takes the higher count, as two devices in one export do.
// Hours placed where they fell (step 21). Every UTC offset in use is a whole number of quarter hours, so a span cut at
// UTC quarter-hour boundaries gives pieces that each lie in one local hour, in any zone. A sample's steps are spread
// over its span pro rata by time (the reader knows when the sample began and ended, not when each step fell: an even
// spread is the least it can assume). A sample with no span (b <= a) is one piece. q is the piece's quarter, a its start.
const QUARTER = 9e5;
function quarterPieces(a, b, v) {
  if (!(b > a)) return [{ q: a - (((a % QUARTER) + QUARTER) % QUARTER), a, v }];
  const out = [];
  for (let s = a; s < b;) {
    const q = s - (((s % QUARTER) + QUARTER) % QUARTER), e = Math.min(b, q + QUARTER);
    out.push({ q, a: s, v: v * (e - s) / (b - a) });
    s = e;
  }
  return out;
}
function ownHealth(rs, me, drop, nowMs, tz) {
  rs = Array.isArray(rs) ? rs : [rs];
  const meNames = new Set(Array.from(me).map(healthNorm));
  tz = tz || 'UTC';
  const at = (ms, off) => off ? isoAt(ms, off) : new Date(ms).toISOString();
  const sleep = [], days = new Map(), droppedSrc = new Set();
  let base = 0;
  for (const r of rs) {
    const mine = r.sources.map(s => !!r.account || meNames.has(healthNorm(s)));
    drop.exports++; drop.notRead += r.notRead; drop.inBed += r.inBed; drop.unreadable += r.unreadable; drop.filesNotRead += r.filesNotRead || 0; drop.offUnseen = (drop.offUnseen || 0) + (r.offUnseen || 0); // step 45
    drop.whUnseen = (drop.whUnseen || 0) + (r.whUnseen || 0); // step 47
    if (r.gfUnseen) { drop.gfUnseen = drop.gfUnseen || { n: 0, l: r.gfUnseen.l }; drop.gfUnseen.n += r.gfUnseen.n; } // step 38
    drop.fitRead += r.fitRead || 0; drop.fitOther += r.fitOther || 0; drop.fitRefused += r.fitRefused || 0; // step 24
    let passed = 0;
    for (const x of r.samples) {
      const src = base + x.src, file = x.file || r.file;
      if (!mine[x.src]) { drop.records++; droppedSrc.add(src); continue; }
      if (x.a > nowMs) { drop.future++; continue; }
      passed++;
      if (x.k === 'sleep') { sleep.push({ a: x.a, b: x.b, v: x.v, off: x.off, offEnd: x.offEnd, line: x.line, file }); continue; }
      // Step 21: a sample is spread over the local hours its span covers (quarterPieces); a day-only total is one piece.
      for (const p of x.day ? [{ a: x.a, v: x.v }] : quarterPieces(x.a, x.b, x.v)) {
        const lp = x.off ? isoAt(p.a, x.off) : null, lt = lp ? null : localParts(new Date(p.a).toISOString(), tz);
        const day = lp ? lp.slice(0, 10) : lt.day, hour = lp ? Number(lp.slice(11, 13)) : lt.hour;
        const d = days.get(day) || { srcs: new Map(), hours: new Map(), daily: new Map() }; days.set(day, d);
        const t = d.srcs.get(src) || { steps: 0, line: x.line, file, a: p.a, off: x.off }; d.srcs.set(src, t);
        t.steps += p.v;
        if (p.a < t.a) { t.a = p.a; t.line = x.line; t.file = file; t.off = x.off; }
        if (x.day) { d.daily.set(src, (d.daily.get(src) || 0) + p.v); continue; }
        const h = d.hours.get(hour) || new Map(); d.hours.set(hour, h);
        h.set(src, (h.get(src) || 0) + p.v);
      }
    }
    if (!passed) drop.exportsWithoutYou++;
    base += r.sources.length;
  }
  drop.sources += droppedSrc.size;
  const out = [];
  sleep.sort((p, q) => p.a - q.a);
  let cur = null;
  const close = () => {
    if (!cur) return;
    if (cur.mins >= NIGHT_MIN) out.push(Object.assign({ source: 'health', kind: 'night', health: cur.file, line: cur.line, date: at(cur.a, cur.off), end: at(cur.b, cur.offEnd), mins: Math.round(cur.mins) }, cur.off ? { off: cur.off } : {}));
    else drop.naps++;
  };
  for (const x of sleep) {
    if (cur && x.a - cur.b <= NIGHT_GAP) { // the same sleep: count only the time not already counted, at its own share asleep
      if (x.b > cur.b) { cur.mins += x.b > x.a ? x.v * (x.b - Math.max(x.a, cur.b)) / (x.b - x.a) : 0; cur.b = x.b; cur.offEnd = x.offEnd; }
      continue;
    }
    close();
    cur = { a: x.a, b: x.b, off: x.off, offEnd: x.offEnd, line: x.line, file: x.file, mins: x.v };
  }
  close();
  for (const [, d] of days) {
    let best = null, steps = 0;
    for (const [, t] of d.srcs) if (!best || t.steps > best.steps) best = t;
    for (const [, h] of d.hours) steps += Math.max(...h.values()); // the higher source in each hour, never the sum
    const hourMerged = steps;
    for (const [, v] of d.daily) steps = Math.max(steps, v);       // a day-only total competes with the whole day
    // Step 20: the day's hour profile (the same hour-merged counts, one per local hour) leaves the gate only when those
    // hours are the day's count. A day whose count is a day-only total (Oura, Garmin without its FIT hours) has no hours: none, never guessed.
    // Step 24: a source that gives both its own hours and its own day total (Garmin: FIT hours and UDSFile) checks its
    // hours against its total: they stand when they fall short of it by less than one walked hour's line (MOVE_STEPS),
    // so no walked hour can be wholly missing from them; a bigger gap (a FIT file not uploaded) leaves the day without.
    const selfChecked = [...d.daily].some(([s, v]) => v === steps && [...d.hours.values()].some(h => h.has(s))) && steps - hourMerged < MOVE_STEPS;
    let hours = null;
    if (d.hours.size && (steps === hourMerged || selfChecked)) { hours = new Array(24).fill(0); for (const [hr, h] of d.hours) hours[hr] = Math.round(Math.max(...h.values())); }
    out.push(Object.assign({ source: 'health', kind: 'steps', health: best.file, line: best.line, date: at(best.a, best.off), steps: Math.round(steps) }, best.off ? { off: best.off } : {}, hours ? { hours } : {}));
  }
  return out;
}

// Consent gate. Returns only the owner's records; others are counted, never kept.
function ownRecords(records, ownerEmails, opts) {
  const care = (opts && opts.care) || CARE_DEFAULT;
  const me = new Set((ownerEmails || []).map(e => String(e).toLowerCase()));
  if (!me.size) throw new Error('consent gate: name yourself with --me <email>; the mirror reads only your own records');
  const own = [], seen = new Set();
  let others = 0, eventsDropped = 0;
  const notesDropped = { passages: 0, emails: 0 };
  const chatDrop = { chats: 0, messages: 0, media: 0, system: 0, chatsWithoutYou: 0, ambiguous: 0, told: 0, peopleIds: new Set() };
  const healthDrop = { exports: 0, records: 0, sources: 0, notRead: 0, inBed: 0, unreadable: 0, future: 0, naps: 0, exportsWithoutYou: 0, filesNotRead: 0, fitRead: 0, fitOther: 0, fitRefused: 0 };
  const nowMs = opts && opts.now ? Date.parse(opts.now) : Date.now();
  const healthRaws = [];
  const names = new Set(); // every @name in the owner's notes: used only inside the gate, never returned
  records.forEach(r => { if (r.source === 'notes') r.lines.forEach(l => l.text.replace(MENTION, (m, a, n) => { names.add(mentionName(n)); return m; })); });
  for (const r of records) {
    if (r.source === 'notes') {
      const key = 'note|' + r.note + '|' + r.line;
      if (seen.has(key)) continue;
      seen.add(key);
      own.push(ownNote(r, names, notesDropped, care));
      continue;
    }
    if (r.source === 'chat') {
      if (seen.has('chat|' + (r.key || r.chat))) continue;
      seen.add('chat|' + (r.key || r.chat));
      chatDrop.chats++;
      if (r.ambiguousDates) chatDrop.ambiguous++;
      if (r.dateOrderTold) chatDrop.told++;
      own.push(...ownChat(r, me, chatDrop, care));
      continue;
    }
    if (r.source === 'health') { // step 16: only the sources the owner names pass; no source name leaves
      if (seen.has(r.key)) continue;
      seen.add(r.key);
      healthRaws.push(r); // step 17: read together after the loop, so two exports of one night never double-count
      continue;
    }
    if (r.source === 'calendar') {
      if (!ownsEvent(r, me)) { eventsDropped++; continue; }
      const key = 'cal|' + r.cal + '|' + r.uid + '|' + r.date;
      if (seen.has(key)) continue;
      seen.add(key);
      const people = new Set();
      if (r.organizer && !me.has(r.organizer)) people.add(r.organizer);
      r.attendees.forEach(a => { if (!me.has(a.email) && a.cutype === 'INDIVIDUAL' && a.partstat !== 'DECLINED') people.add(a.email); });
      // Only counts leave the gate: no names, no emails, no titles of anyone else.
      own.push(Object.assign({ source: 'calendar', cal: r.cal, uid: r.uid, date: r.date, end: r.end, mins: r.mins,
        others: people.size, organised: !r.organizer || me.has(r.organizer) }, r.move ? { move: r.move } : {}, r.floating ? { floating: true } : {}));
      continue;
    }
    if (!me.has(r.email)) { others++; continue; }
    if (seen.has(r.sha)) continue; // same commit reachable from several refs
    seen.add(r.sha);
    own.push(r);
  }
  if (healthRaws.length) own.push(...ownHealth(healthRaws, me, healthDrop, nowMs, opts && opts.tz));
  const people = new Set();
  own.forEach(r => r.source === 'notes' && r.people.forEach(x => people.add(x)));
  const chatsDropped = chatDrop.chats ? { chats: chatDrop.chats, messages: chatDrop.messages, media: chatDrop.media, system: chatDrop.system,
    chatsWithoutYou: chatDrop.chatsWithoutYou, ambiguous: chatDrop.ambiguous, told: chatDrop.told, people: chatDrop.peopleIds.size } : null;
  return { own, othersDropped: others, eventsDropped, notesDropped: Object.assign(notesDropped, { people: people.size }), chatsDropped, healthDropped: healthDrop.exports ? healthDrop : null };
}

// ---- reading ------------------------------------------------------------------
const FIXED = /^([+-])(\d\d):(\d\d)$/;
const WDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// A zone is an IANA name (Asia/Hong_Kong) or a fixed UTC offset (+08:00) that a record carries itself.
function offsetAt(ms, zone) { const f = FIXED.exec(zone); return f ? (f[1] === '-' ? -1 : 1) * (60 * +f[2] + +f[3]) : Math.round(tzOffset(ms, zone) / 6e4); }
function localParts(iso, tz) {
  const d = new Date(iso), fx = FIXED.exec(tz);
  if (fx) {
    const w = new Date(d.getTime() + offsetAt(0, tz) * 6e4), p2 = x => String(x).padStart(2, '0');
    return { day: w.getUTCFullYear() + '-' + p2(w.getUTCMonth() + 1) + '-' + p2(w.getUTCDate()), hour: w.getUTCHours(), minute: w.getUTCMinutes(), weekday: WDAY[w.getUTCDay()] };
  }
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' });
  const p = {};
  for (const x of f.formatToParts(d)) p[x.type] = x.value;
  return { day: p.year + '-' + p.month + '-' + p.day, hour: Number(p.hour), minute: Number(p.minute), weekday: p.weekday };
}

// Where you were (step 14). Each record is read at the zone its own source carries, else in --tz; never guessed:
// - a commit: its author date's own UTC offset (git writes the clock of the machine it was made on);
// - a sent mail: its Date header's own offset (-0000, "unknown", is not used);
// - a journey on your calendar (an event of yours starting in one named zone and ending in another, e.g. a flight):
//   from its end you are read in its end zone until the next journey; it moves your other events and chat messages,
//   which carry no zone of their own (a chat export is the phone's wall clock; --tz says which clock that was);
// - a floating calendar time (no TZID, no Z) is a wall clock wherever you were: it stays as written;
// - notes are dated by day only and stay on that day.
// oneTz (--one-tz) reads every record in --tz, as before step 14. Only `zone` is added: dates, ids and evidence are unchanged.
function placeRecords(own, tz, oneTz) {
  const places = { tz, oneTz: !!oneTz, journeys: 0, away: { commits: 0, mail: 0, chat: 0, journey: 0, health: 0 }, zones: {} };
  // --one-tz: every record in --tz, a zone its parser already set included (a Signal date with an offset, step 15).
  if (oneTz) return { own: own.some(r => r.zone) ? own.map(r => { if (!r.zone) return r; const x = Object.assign({}, r); delete x.zone; return x; }) : own, places };
  const journeys = own.filter(r => r.source === 'calendar' && r.move).map(r => ({ at: Date.parse(r.end), to: r.move.to, from: r.move.from, start: Date.parse(r.date) }))
    .sort((a, b) => a.at - b.at);
  places.journeys = journeys.length;
  const placed = own.map(r => {
    const ms = Date.parse(r.date);
    let zone = null, how = null;
    if (!r.source) { const o = /([+-]\d\d:\d\d|Z)$/.exec(r.date); if (o) { zone = o[1] === 'Z' ? '+00:00' : o[1]; how = 'commits'; } }
    else if (r.source === 'chat' && r.zone) { zone = r.zone; how = r.mail ? 'mail' : 'chat'; } // step 15: a chat export carrying its own offset
    else if (r.source === 'health' && r.off) { zone = r.off; how = 'health'; } // step 16: every Apple Health record carries its own offset
    else if (r.source === 'calendar' && r.floating) zone = null;
    else if (r.source === 'calendar' || r.source === 'chat' || r.source === 'health') { // step 17: a health record with no offset (Fitbit, Garmin) is placed as a chat message is
      if (r.move) { zone = r.move.from; how = 'journey'; } // a journey itself starts where you were when it began
      else { let j = null; for (const x of journeys) { if (x.at <= ms) j = x; else break; } if (j) { zone = j.to; how = 'journey'; } }
    }
    if (!zone) return r;
    if (offsetAt(ms, zone) !== offsetAt(ms, tz)) { places.away[how]++; places.zones[zone] = (places.zones[zone] || 0) + 1; }
    return Object.assign({}, r, { zone });
  });
  return { own: placed, places };
}
// The zone named in a line's text: --tz, plus how many of its records were read elsewhere (only when any was).
function zoneLabel(L, tz, zh) {
  const away = L.filter(r => r.zone && offsetAt(Date.parse(r.date), r.zone) !== offsetAt(Date.parse(r.date), tz)).length;
  if (!away) return tz;
  return zh ? tz + '；' + L.length + ' 項中 ' + away + ' 項按你當時所在時區' : tz + '; ' + away + ' of ' + L.length + ' read in the zone you were in';
}

function cite(r, line) {
  if (r.source === 'notes') return { note: r.note, line: line || r.line, date: r.date };
  if (r.source === 'chat') return { chat: r.chat, line: r.line, date: r.date };
  if (r.source === 'health') return { health: r.health, line: r.line, date: r.date };
  return r.source === 'calendar' ? { cal: r.cal, uid: r.uid, date: r.date } : { repo: r.repo, sha: r.sha.slice(0, 12), date: r.date }; }
function sample(rs, n) { // spread samples across the range, not just the newest
  if (rs.length <= n) return rs.map(r => cite(r));
  if (n === 1) return [cite(rs[rs.length - 1])]; // n - 1 = 0 below: one sample is the newest record
  const out = [];
  for (let i = 0; i < n; i++) out.push(cite(rs[Math.floor(i * (rs.length - 1) / (n - 1))]));
  return out;
}
function pct(a, b) { return b ? Math.round(100 * a / b) : 0; }

function read(own, opts) {
  opts = opts || {};
  const tz = opts.tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const now = opts.now ? new Date(opts.now) : new Date();
  const byDate = (a, b) => Date.parse(a.date) - Date.parse(b.date);
  const commits = own.filter(r => !r.source).sort(byDate);
  const events = own.filter(r => r.source === 'calendar').sort(byDate);
  const notes = own.filter(r => r.source === 'notes' && r.words > 0).sort(byDate);
  const sent = own.filter(r => r.source === 'chat').sort(byDate);
  const nights = own.filter(r => r.source === 'health' && r.kind === 'night').sort(byDate);
  const stepDays = own.filter(r => r.source === 'health' && r.kind === 'steps').sort(byDate);
  const claims = [];
  if (commits.length) gitClaims(commits, tz, now, claims);
  if (events.length) timeClaims(events, tz, claims, opts.weeks);
  if (commits.length && events.length) crossClaims(commits, events, claims);
  const care = opts.care || CARE_DEFAULT;
  if (notes.length) { learnClaims(notes, claims); loveClaims(notes, claims, care); }
  if (sent.length) messageClaims(sent, tz, claims, care);
  if (nights.length || stepDays.length) restClaims({ nights, stepDays, commits, sent, events }, tz, claims);
  const o = { care: { fp: care.fp, desc: care.desc, descZh: care.descZh, builtin: care.builtin }, tz, records: own.length, commits: commits.length, events: events.length, notes: notes.length, messages: sent.length, claims, generated: now.toISOString() };
  if (nights.length || stepDays.length) { o.nights = nights.length; o.days = stepDays.length; } // step 16; absent otherwise, so earlier readings are unchanged
  return o;
}

function gitClaims(rs, tz, now, claims) {
  const L = rs.map(r => Object.assign({ at: localParts(r.date, r.zone || tz) }, r));

  // rhythm: peak 4-hour window, late-night share, weekend share
  const byHour = new Array(24).fill(0);
  L.forEach(r => byHour[r.at.hour]++);
  let best = 0, bestStart = 0;
  for (let h = 0; h < 24; h++) {
    const s = byHour[h] + byHour[(h + 1) % 24] + byHour[(h + 2) % 24] + byHour[(h + 3) % 24];
    if (s > best) { best = s; bestStart = h; }
  }
  const inPeak = r => ((r.at.hour - bestStart + 24) % 24) < 4;
  const pad = h => String(h).padStart(2, '0') + ':00';
  claims.push({ id: 'peak', facet: 'rhythm', kind: 'observation',
    text: pct(best, L.length) + '% of your commits land between ' + pad(bestStart) + ' and ' + pad((bestStart + 4) % 24) + ' (' + zoneLabel(L, tz) + ').',
    zh: '你 ' + pct(best, L.length) + '% commits 落在 ' + pad(bestStart) + ' 至 ' + pad((bestStart + 4) % 24) + '（' + zoneLabel(L, tz, true) + '）。',
    evidence: sample(L.filter(inPeak), 3), n: { share: pct(best, L.length) } });
  const late = L.filter(r => r.at.hour < 5);
  if (late.length) claims.push({ id: 'late', facet: 'rhythm', kind: 'observation',
    text: pct(late.length, L.length) + '% of your commits (' + late.length + ') are made between 00:00 and 05:00.',
    zh: '你 ' + pct(late.length, L.length) + '% commits（' + late.length + ' 個）於 00:00 至 05:00 之間作出。',
    evidence: sample(late, 3), n: { share: pct(late.length, L.length) } });
  const wkend = L.filter(r => r.at.weekday === 'Sat' || r.at.weekday === 'Sun');
  claims.push({ id: 'weekend', facet: 'rhythm', kind: 'observation',
    text: pct(wkend.length, L.length) + '% of your commits fall on a Saturday or Sunday.',
    zh: '你 ' + pct(wkend.length, L.length) + '% commits 落在星期六或星期日。',
    evidence: wkend.length ? sample(wkend, 3) : sample(L, 1), n: { share: pct(wkend.length, L.length) } });

  // focus: breadth and concentration
  const byRepo = {};
  L.forEach(r => (byRepo[r.repo] = byRepo[r.repo] || []).push(r));
  const repos = Object.keys(byRepo).sort((a, b) => byRepo[b].length - byRepo[a].length);
  const top = repos[0];
  claims.push({ id: 'breadth', facet: 'focus', kind: 'observation',
    text: 'You committed to ' + repos.length + ' project' + (repos.length === 1 ? '' : 's') + '; ' + top + ' holds ' + pct(byRepo[top].length, L.length) + '% of the work.',
    zh: '你曾 commit 至 ' + repos.length + ' 個 project；' + top + ' 佔工作 ' + pct(byRepo[top].length, L.length) + '%。',
    evidence: repos.slice(0, 3).map(n => cite(byRepo[n][byRepo[n].length - 1])), n: { projects: repos.length, top: pct(byRepo[top].length, L.length) } });
  const days = {};
  L.forEach(r => (days[r.at.day] = days[r.at.day] || new Set()).add(r.repo));
  const dayList = Object.keys(days);
  const multi = dayList.filter(d => days[d].size >= 3);
  if (multi.length) claims.push({ id: 'switching', facet: 'focus', kind: 'observation',
    text: 'On ' + multi.length + ' of ' + dayList.length + ' active days you touched three or more projects.',
    zh: dayList.length + ' 個活躍日中，有 ' + multi.length + ' 日你動了三個或以上 project。',
    evidence: multi.slice(-3).map(d => cite(L.filter(r => r.at.day === d)[0])), n: { share: pct(multi.length, dayList.length) } });

  // arc: first half vs second half of the active span
  const t0 = Date.parse(rs[0].date), t1 = Date.parse(rs[rs.length - 1].date), mid = (t0 + t1) / 2;
  const first = L.filter(r => Date.parse(r.date) <= mid), second = L.filter(r => Date.parse(r.date) > mid);
  claims.push({ id: 'arc', facet: 'arc', kind: 'observation',
    text: 'Across ' + rs[0].date.slice(0, 10) + ' → ' + rs[rs.length - 1].date.slice(0, 10) + ', the first half of the span holds ' + first.length + ' commits and the second half ' + second.length + '.',
    zh: rs[0].date.slice(0, 10) + ' → ' + rs[rs.length - 1].date.slice(0, 10) + '，前半段有 ' + first.length + ' 個 commits，後半段 ' + second.length + ' 個。',
    evidence: [cite(rs[0]), cite(rs[rs.length - 1])], n: { commits: rs.length } });
  const fixes = L.filter(r => /^(fix|hotfix|revert)\b/i.test(r.subject));
  const feats = L.filter(r => /^feat\b/i.test(r.subject));
  if (fixes.length || feats.length) claims.push({ id: 'mix', facet: 'arc', kind: 'observation',
    text: feats.length + ' commits are labelled feature and ' + fixes.length + ' are labelled fix or revert.',
    zh: feats.length + ' 個 commits 標為 feature，' + fixes.length + ' 個標為 fix 或 revert。',
    evidence: sample(fixes.concat(feats).sort((a, b) => Date.parse(a.date) - Date.parse(b.date)), 3), n: { fix: pct(fixes.length, fixes.length + feats.length) } });

  // blind spot: projects started and then left quiet for 14+ days
  const quiet = repos.filter(n => {
    const last = Date.parse(byRepo[n][byRepo[n].length - 1].date);
    return (now - last) > 14 * 864e5 && byRepo[n].length <= 5;
  });
  if (quiet.length) claims.push({ id: 'quiet', facet: 'blind-spot', kind: 'observation',
    text: quiet.length + ' project' + (quiet.length === 1 ? '' : 's') + ' got five or fewer commits and none in the last 14 days: ' + quiet.slice(0, 5).join(', ') + (quiet.length > 5 ? ', …' : '') + '.',
    zh: quiet.length + ' 個 project 只有五個或以下 commits，且近 14 日全無：' + quiet.slice(0, 5).join(', ') + (quiet.length > 5 ? ', …' : '') + '。',
    evidence: quiet.slice(0, 5).map(n => cite(byRepo[n][byRepo[n].length - 1])), n: { projects: quiet.length } });

  // interpretation — always labelled, always resting on named observations
  const has = id => claims.some(c => c.id === id);
  if (has('late') && pct(late.length, L.length) >= 20) claims.push({ id: 'i-late', facet: 'rhythm', kind: 'interpretation',
    text: 'Late night is a regular working hour for you, not an exception. Worth asking whether that is chosen or drifted into.',
    zh: '深夜於你是常態工作時段，並非例外。值得一問：此為自選，抑或不覺間滑入？',
    restsOn: ['late', 'peak'], evidence: sample(late, 2) });
  if (has('switching') && multi.length / dayList.length >= 0.3) claims.push({ id: 'i-switch', facet: 'focus', kind: 'interpretation',
    text: 'You work as a portfolio: many projects move on the same day. That spreads attention; depth may come from fewer, longer runs.',
    zh: '你以組合方式工作：同一日多個 project 並進。注意力因而分散；深度或來自較少而較長的專注段。',
    restsOn: ['switching', 'breadth'], evidence: claims.find(c => c.id === 'switching').evidence.slice(0, 2) });
  if (has('quiet')) claims.push({ id: 'i-quiet', facet: 'blind-spot', kind: 'interpretation',
    text: 'Starting comes easier than returning. The quiet projects are where a decision (finish, hand off, or close) is owed.',
    zh: '開始易於回頭。靜下來的 project 正是欠一個決定之處（完成、交出，抑或關閉）。',
    restsOn: ['quiet', 'breadth'], evidence: claims.find(c => c.id === 'quiet').evidence.slice(0, 2) });
  if (has('mix') && fixes.length > feats.length) claims.push({ id: 'i-fix', facet: 'arc', kind: 'interpretation',
    text: 'More of your commits repair than add. Either the work is maturing, or shipping runs ahead of checking.',
    zh: '你修補的 commits 多於新增。或工作漸趨成熟，或 ship 跑在檢查之前。',
    restsOn: ['mix'], evidence: claims.find(c => c.id === 'mix').evidence.slice(0, 2) });
}

// time: how you spend time, from the owner's own calendar events
function timeClaims(es, tz, claims, spanWeeks) { // spanWeeks: a window's own length (step 9), else the events' span
  const L = es.map(r => Object.assign({ at: localParts(r.date, r.zone || tz) }, r));
  const pad = h => String(h).padStart(2, '0') + ':00';
  const meetings = L.filter(r => r.others > 0 && r.mins > 0);
  const solo = L.filter(r => r.others === 0 && r.mins > 0);
  const span0 = Date.parse(L[0].date), span1 = Date.parse(L[L.length - 1].date);
  const weeks = spanWeeks || Math.max(1, Math.ceil((span1 - span0 + 864e5) / (7 * 864e5)));
  let weekly = 0, heavyShare = 0;
  if (meetings.length) {
    const hrs = meetings.reduce((a, r) => a + r.mins, 0) / 60;
    weekly = Math.round(10 * hrs / weeks) / 10;
    claims.push({ id: 'meet-load', facet: 'time', kind: 'observation',
      text: 'Across ' + weeks + ' week' + (weeks === 1 ? '' : 's') + ' (' + L[0].date.slice(0, 10) + ' → ' + L[L.length - 1].date.slice(0, 10) + '), meetings with other people took ' + weekly + ' h a week on average (' + meetings.length + ' meetings).',
      zh: weeks + ' 週間（' + L[0].date.slice(0, 10) + ' → ' + L[L.length - 1].date.slice(0, 10) + '），與他人開會平均每週 ' + weekly + ' h（共 ' + meetings.length + ' 個會議）。',
      evidence: sample(meetings, 3), n: { hw: weekly } });
    const byHour = new Array(24).fill(0);
    meetings.forEach(r => byHour[r.at.hour]++);
    let best = 0, bestStart = 0;
    for (let h = 0; h < 24; h++) {
      const s = byHour[h] + byHour[(h + 1) % 24] + byHour[(h + 2) % 24];
      if (s > best) { best = s; bestStart = h; }
    }
    claims.push({ id: 'meet-hours', facet: 'time', kind: 'observation',
      text: pct(best, meetings.length) + '% of your meetings start between ' + pad(bestStart) + ' and ' + pad((bestStart + 3) % 24) + ' (' + zoneLabel(meetings, tz) + ').',
      zh: '你 ' + pct(best, meetings.length) + '% 會議於 ' + pad(bestStart) + ' 至 ' + pad((bestStart + 3) % 24) + ' 開始（' + zoneLabel(meetings, tz, true) + '）。',
      evidence: sample(meetings.filter(r => ((r.at.hour - bestStart + 24) % 24) < 3), 3), n: { share: pct(best, meetings.length) } });
    const perDay = {};
    meetings.forEach(r => (perDay[r.at.day] = perDay[r.at.day] || []).push(r));
    const mDays = Object.keys(perDay), heavy = mDays.filter(d => perDay[d].length >= 4);
    heavyShare = heavy.length / mDays.length;
    if (heavy.length) claims.push({ id: 'heavy-days', facet: 'time', kind: 'observation',
      text: 'On ' + heavy.length + ' of ' + mDays.length + ' days with meetings you had four or more.',
      zh: mDays.length + ' 個有會議之日中，有 ' + heavy.length + ' 日你開了四個或以上。',
      evidence: heavy.slice(-3).map(d => cite(perDay[d][0])), n: { share: pct(heavy.length, mDays.length) } });
    const mine = meetings.filter(r => r.organised);
    claims.push({ id: 'organised', facet: 'time', kind: 'observation',
      text: 'You organised ' + mine.length + ' of ' + meetings.length + ' meetings; the rest were invitations you accepted.',
      zh: meetings.length + ' 個會議中，你主辦 ' + mine.length + ' 個；其餘為你接受的邀請。',
      evidence: sample(mine.length ? mine : meetings, 3), n: { share: pct(mine.length, meetings.length) } });
  }
  const blocks = solo.filter(r => r.mins >= 90);
  if (blocks.length) claims.push({ id: 'focus-blocks', facet: 'time', kind: 'observation',
    text: 'You booked ' + blocks.length + ' solo block' + (blocks.length === 1 ? '' : 's') + ' of 90+ minutes (' + Math.round(blocks.reduce((a, r) => a + r.mins, 0) / 60) + ' h in total).',
    zh: '你預留了 ' + blocks.length + ' 段 90 分鐘以上獨處時段（共 ' + Math.round(blocks.reduce((a, r) => a + r.mins, 0) / 60) + ' h）。',
    evidence: sample(blocks, 3), n: { blocks: blocks.length } });

  if (meetings.length && weekly >= 15) claims.push({ id: 'i-meet', facet: 'time', kind: 'interpretation',
    text: 'Meetings take a working-week-sized share of your time. Worth asking which of them need you, and which only need your answer.',
    zh: '會議佔去等同一個工作週的時間。值得一問：哪些須你在場，哪些只須你的答覆？',
    restsOn: ['meet-load'], evidence: claims.find(c => c.id === 'meet-load').evidence.slice(0, 2) });
  if (meetings.length && !blocks.length && heavyShare >= 0.3) claims.push({ id: 'i-unguarded', facet: 'time', kind: 'interpretation',
    text: 'Your calendar guards meetings but not focus: crowded days, and no long solo block booked. Deep work may be happening only in what is left over.',
    zh: '你的日曆守住會議，卻未守住專注：日子擠滿，亦無長段獨處時段。深度工作或只發生於剩餘空隙。',
    restsOn: ['heavy-days', 'meet-load'], evidence: claims.find(c => c.id === 'heavy-days').evidence.slice(0, 2) });
}

// cross-source: both records are the owner's (each already passed the consent gate)
function crossClaims(commits, events, claims) {
  const meetings = events.filter(r => r.others > 0 && r.mins > 0);
  if (!meetings.length) return;
  const pairs = [];
  for (const c of commits) {
    const t = Date.parse(c.date);
    const m = meetings.find(e => Date.parse(e.date) <= t && t < Date.parse(e.end));
    if (m) pairs.push([c, m]);
  }
  if (!pairs.length) return;
  const picked = pairs.length <= 3 ? pairs : [0, 1, 2].map(i => pairs[Math.floor(i * (pairs.length - 1) / 2)]);
  claims.push({ id: 'during', facet: 'time', kind: 'observation',
    text: pairs.length + ' of your ' + commits.length + ' commits (' + pct(pairs.length, commits.length) + '%) were made while one of your meetings was running.',
    zh: '你 ' + commits.length + ' 個 commits 中，有 ' + pairs.length + ' 個（' + pct(pairs.length, commits.length) + '%）於你的會議進行期間作出。',
    evidence: [].concat(...picked.map(([c, m]) => [cite(c), cite(m)])), n: { share: pct(pairs.length, commits.length) } });
  if (pct(pairs.length, commits.length) >= 10 && claims.some(c => c.id === 'meet-load')) claims.push({ id: 'i-split', facet: 'time', kind: 'interpretation',
    text: 'You often ship while a meeting runs. One of the two is getting partial attention; it may be worth knowing which.',
    zh: '你常於會議進行時 ship。兩者之一只得到部分注意力；或值得知道是哪一方。',
    restsOn: ['during', 'meet-load'], evidence: claims.find(c => c.id === 'during').evidence.slice(0, 2) });
}

// learn: what you study (your #topics), how often you return to one, questions asked vs answered.
// Only the owner's own labels (#topics) and counts are printed; a note's sentences never are.
function span(rs) { return rs[0].date.slice(0, 10) + ' → ' + rs[rs.length - 1].date.slice(0, 10); }
function uniqEv(ev) { const s = new Set(); return ev.filter(e => { const k = e.note + ':' + e.line; return s.has(k) ? false : (s.add(k), true); }); }
function at(r, line) { return { source: 'notes', note: r.note, line: line, date: r.date }; }
function learnClaims(ns, claims) {
  const byTag = {};
  ns.forEach(r => r.tags.forEach(t => (byTag[t] = byTag[t] || []).push(r)));
  const tags = Object.keys(byTag).sort((a, b) => byTag[b].length - byTag[a].length || (a < b ? -1 : 1));
  if (tags.length) claims.push({ id: 'note-topics', facet: 'learn', kind: 'observation',
    text: 'Across ' + ns.length + ' note entries (' + span(ns) + ') you tagged ' + tags.length + ' topic' + (tags.length === 1 ? '' : 's') + '; most written: ' +
      tags.slice(0, 3).map(t => '#' + t + ' (' + byTag[t].length + ' entr' + (byTag[t].length === 1 ? 'y' : 'ies') + ')').join(', ') + '.',
    zh: ns.length + ' 則筆記（' + span(ns) + '）中，你標了 ' + tags.length + ' 個 topic；寫得最多：' + tags.slice(0, 3).map(t => '#' + t + '（' + byTag[t].length + ' 則）').join('、') + '。',
    evidence: uniqEv(tags.slice(0, 3).map(t => cite(byTag[t][byTag[t].length - 1]))), n: { topics: tags.length } });
  const days = t => new Set(byTag[t].map(r => r.date.slice(0, 10)));
  const returned = tags.filter(t => days(t).size >= 3 && Date.parse(byTag[t][byTag[t].length - 1].date) - Date.parse(byTag[t][0].date) >= 14 * 864e5);
  const once = tags.filter(t => days(t).size === 1);
  if (tags.length >= 2) claims.push({ id: 'note-return', facet: 'learn', kind: 'observation',
    text: 'You came back to ' + returned.length + ' of ' + tags.length + ' topics on three or more separate days spread over two weeks or more' +
      (returned.length ? ' (' + returned.slice(0, 3).map(t => '#' + t + ': ' + days(t).size + ' days').join(', ') + ')' : '') + '; ' + once.length + (once.length === 1 ? ' appears' : ' appear') + ' on one day only.',
    zh: tags.length + ' 個 topic 中，你於兩週或以上、三個或以上不同日子回到 ' + returned.length + ' 個' +
      (returned.length ? '（' + returned.slice(0, 3).map(t => '#' + t + '：' + days(t).size + ' 日').join('、') + '）' : '') + '；' + once.length + ' 個只見於一日。',
    evidence: returned.length ? [cite(byTag[returned[0]][0]), cite(byTag[returned[0]][byTag[returned[0]].length - 1])] : tags.slice(0, 2).map(t => cite(byTag[t][0])), n: { returned: returned.length } });
  const qs = [].concat(...ns.map(r => r.questions.map(q => Object.assign(at(r, q.line), { answered: q.answered }))));
  const answered = qs.filter(q => q.answered);
  if (qs.length) claims.push({ id: 'note-questions', facet: 'learn', kind: 'observation',
    text: 'You asked yourself ' + qs.length + ' question' + (qs.length === 1 ? '' : 's') + ' in your notes and marked ' + answered.length + ' answered (' + pct(answered.length, qs.length) + '%).',
    zh: '你於筆記中問自己 ' + qs.length + ' 個問題，標為已答 ' + answered.length + ' 個（' + pct(answered.length, qs.length) + '%）。',
    evidence: sample(qs, 3), n: { answered: pct(answered.length, qs.length) } });
  if (returned.length >= 2 && returned.length / tags.length >= 0.3) claims.push({ id: 'i-return', facet: 'learn', kind: 'interpretation',
    text: 'You learn by returning: several topics come back across weeks rather than once. Worth asking which of them you want to take further, on purpose.',
    zh: '你以回頭方式學習：數個 topic 跨週重現，並非一次即止。值得一問：當中哪些你想刻意走得更遠？',
    restsOn: ['note-return', 'note-topics'], evidence: claims.find(c => c.id === 'note-return').evidence.slice(0, 2) });
  if (qs.length >= 5 && answered.length / qs.length < 0.3) claims.push({ id: 'i-open', facet: 'learn', kind: 'interpretation',
    text: 'Most questions you ask yourself stay open in your notes. Worth asking which you still want answered, and which you have answered elsewhere without writing it down.',
    zh: '你問自己的問題，多數於筆記中仍未有答案。值得一問：哪些仍想解答，哪些已於別處答了卻未記下？',
    restsOn: ['note-questions'], evidence: claims.find(c => c.id === 'note-questions').evidence.slice(0, 2) });
}

// love: who and what you write about with care, how often, and how that changes. People are opaque
// ids from the consent gate: a reading prints how many, never who.
function careWhat(care) { return care && !care.builtin ? '(from your own list of care words)' : '(love, miss, thanks, worry, pride)'; }
function careWhatZh(care) { return care && !care.builtin ? '（出自你自己的關懷字詞表）' : '（愛、想念、感謝、擔心、驕傲）'; }
function loveClaims(ns, claims, care) {
  const withPeople = ns.filter(r => r.people.length);
  const per = {};
  withPeople.forEach(r => r.people.forEach(p => (per[p] = per[p] || []).push(r)));
  const ranked = Object.keys(per).sort((a, b) => per[b].length - per[a].length);
  if (ranked.length) claims.push({ id: 'people', facet: 'love', kind: 'observation',
    text: 'You wrote about ' + ranked.length + ' ' + (ranked.length === 1 ? 'person' : 'people') + ' across ' + withPeople.length + ' of ' + ns.length + ' entries; the one you write about most appears in ' + per[ranked[0]].length + '. (Names never pass the consent gate: counts only.)',
    zh: ns.length + ' 則筆記中，有 ' + withPeople.length + ' 則寫及他人，共 ' + ranked.length + ' 人；寫得最多那人見於 ' + per[ranked[0]].length + ' 則。（名字從不通過 consent gate：只計數目。）',
    evidence: sample(withPeople, 3), n: { people: ranked.length } });
  const cared = ns.filter(r => r.care.length);
  const caredPeople = cared.filter(r => r.people.length);
  if (cared.length) claims.push({ id: 'care', facet: 'love', kind: 'observation',
    text: cared.length + ' of ' + ns.length + ' entries carry words of care ' + careWhat(care) + '; ' + caredPeople.length + ' of them are about a person.',
    zh: ns.length + ' 則筆記中，有 ' + cared.length + ' 則帶關懷字詞' + careWhatZh(care) + '；當中 ' + caredPeople.length + ' 則關於某人。',
    evidence: sample(cared.map(r => at(r, r.care[0])), 3), n: { share: pct(cared.length, ns.length) } });
  let a = 0, b = 0;
  if (cared.length >= 2 && ns.length >= 2) {
    const t0 = Date.parse(ns[0].date), mid = (t0 + Date.parse(ns[ns.length - 1].date)) / 2;
    a = cared.filter(r => Date.parse(r.date) <= mid).length; b = cared.length - a;
    claims.push({ id: 'care-arc', facet: 'love', kind: 'observation',
      text: 'Across ' + span(ns) + ', the first half of your notes holds ' + a + ' entries written with care and the second half ' + b + '.',
      zh: span(ns) + '，前半段筆記有 ' + a + ' 則帶關懷，後半段 ' + b + ' 則。',
      evidence: [cite(cared[0], cared[0].care[0]), cite(cared[cared.length - 1], cared[cared.length - 1].care[0])] });
  }
  const careTag = {};
  cared.forEach(r => (r.careTags || []).forEach(t => (careTag[t] = careTag[t] || []).push(r)));
  const ct = Object.keys(careTag).sort((x, y) => careTag[y].length - careTag[x].length || (x < y ? -1 : 1));
  if (ct.length) claims.push({ id: 'care-what', facet: 'love', kind: 'observation',
    text: 'Words of care sit most often on the same line as your topics ' + ct.slice(0, 3).map(t => '#' + t + ' (' + careTag[t].length + ')').join(', ') + '.',
    zh: '關懷字詞最常與以下 topic 同行：' + ct.slice(0, 3).map(t => '#' + t + '（' + careTag[t].length + '）').join('、') + '。',
    evidence: uniqEv(ct.slice(0, 3).map(t => { const r = careTag[t][careTag[t].length - 1]; return cite(r, r.care[0]); })) });
  if (cared.length >= 4 && b * 2 < a) claims.push({ id: 'i-care-fade', facet: 'love', kind: 'interpretation',
    text: 'You write with care less often than before. Worth asking whether this is a quieter season, or distance growing somewhere.',
    zh: '你帶關懷書寫比以前少。值得一問：此為較靜的時節，抑或某處距離漸遠？',
    restsOn: ['care-arc', 'care'], evidence: claims.find(c => c.id === 'care-arc').evidence.slice(0, 2) });
  if (withPeople.length >= 5 && per[ranked[0]].length / withPeople.length >= 0.5) claims.push({ id: 'i-care-one', facet: 'love', kind: 'interpretation',
    text: 'Much of what you write about people centres on one person. Worth asking whether they know what you write here.',
    zh: '你寫及他人時，多圍繞一人。值得一問：此人知否你於此所寫？',
    restsOn: ['people'], evidence: claims.find(c => c.id === 'people').evidence.slice(0, 2) });
}

// love, from the messages you sent (step 6): when you write to people, how fast you answer, whom you start
// conversations with vs only answer (chats as opaque counts), and how that changes half against half.
function median(xs) { if (!xs.length) return null; const s = xs.slice().sort((a, b) => a - b), k = Math.floor(s.length / 2); return s.length % 2 ? s[k] : Math.round((s[k - 1] + s[k]) / 2); }
function mins(m) { return m === null ? 'n/a' : m < 60 ? m + ' min' : (Math.round(m / 6) / 10) + ' h'; }
function messageClaims(ms, tz, claims, care) {
  const L = ms.map(r => Object.assign({ at: localParts(r.date, r.zone || tz) }, r));
  const pad = h => String(h).padStart(2, '0') + ':00';
  const byHour = new Array(24).fill(0);
  L.forEach(r => byHour[r.at.hour]++);
  let best = 0, bestStart = 0;
  for (let h = 0; h < 24; h++) { const s = byHour[h] + byHour[(h + 1) % 24] + byHour[(h + 2) % 24]; if (s > best) { best = s; bestStart = h; } }
  const late = L.filter(r => r.at.hour < 5);
  claims.push({ id: 'msg-when', facet: 'love', kind: 'observation',
    text: 'Across ' + L.length + ' messages you sent (' + span(L) + '), ' + pct(best, L.length) + '% went out between ' + pad(bestStart) + ' and ' + pad((bestStart + 3) % 24) + ' (' + zoneLabel(L, tz) + '); ' + pct(late.length, L.length) + '% between 00:00 and 05:00.',
    zh: '你發出 ' + L.length + ' 則訊息（' + span(L) + '），' + pct(best, L.length) + '% 於 ' + pad(bestStart) + ' 至 ' + pad((bestStart + 3) % 24) + ' 發出（' + zoneLabel(L, tz, true) + '）；' + pct(late.length, L.length) + '% 於 00:00 至 05:00。',
    evidence: sample(L.filter(r => ((r.at.hour - bestStart + 24) % 24) < 3), 3), n: { late: pct(late.length, L.length) } });
  const answers = L.filter(r => r.turn === 'answer'), starts = L.filter(r => r.turn === 'start');
  // Only answers with a measured time are timed: a mail answering a mail not in the file is an answer, never a fast one.
  const timed = answers.filter(r => typeof r.replyMins === 'number'), untimed = answers.length - timed.length;
  if (timed.length) {
    const fast = timed.filter(r => r.replyMins < 60);
    claims.push({ id: 'msg-reply', facet: 'love', kind: 'observation',
      text: 'When someone wrote and you answered, you answered within an hour ' + fast.length + ' of ' + timed.length + ' times (' + pct(fast.length, timed.length) + '%); your median answer took ' + mins(median(timed.map(r => r.replyMins))) + '.' +
        (untimed ? ' ' + untimed + ' more answer' + (untimed === 1 ? '' : 's') + ' went to mail not in the file you gave, so ' + (untimed === 1 ? 'it has' : 'they have') + ' no time.' : ''),
      zh: '有人來訊而你回覆時，' + timed.length + ' 次中有 ' + fast.length + ' 次於一小時內回覆（' + pct(fast.length, timed.length) + '%）；回覆時間 median 為 ' + mins(median(timed.map(r => r.replyMins))) + '。' +
        (untimed ? '另有 ' + untimed + ' 次回覆指向你所給檔案以外的郵件，故無時間。' : ''),
      evidence: sample(timed, 3), n: { median: median(timed.map(r => r.replyMins)), fast: pct(fast.length, timed.length) } });
  }
  const chats = {};
  L.forEach(r => { const c = chats[r.chatId] = chats[r.chatId] || { start: 0, answer: 0 }; if (r.turn === 'start') c.start++; if (r.turn === 'answer') c.answer++; });
  const ids = Object.keys(chats), started = ids.filter(id => chats[id].start), onlyAnswered = ids.filter(id => !chats[id].start && chats[id].answer);
  claims.push({ id: 'msg-start', facet: 'love', kind: 'observation',
    text: 'You started ' + starts.length + ' conversation' + (starts.length === 1 ? '' : 's') + ' and answered ' + answers.length + ' times. Of ' + ids.length + ' chat' + (ids.length === 1 ? '' : 's') + ' (one person, one group or one mail thread each, never named), you started at least once in ' + started.length + ' and only ever answered in ' + onlyAnswered.length + '. (A conversation starts after 12 h of silence' + (L.some(r => r.mail) ? '; a mail starts one when it answers no other mail' : '') + '.)',
    zh: '你開啟 ' + starts.length + ' 段對話，回覆 ' + answers.length + ' 次。' + ids.length + ' 個 chat（每個為一人、一群組或一串郵件，從不具名）中，你至少開啟過一次者 ' + started.length + ' 個，只曾回覆者 ' + onlyAnswered.length + ' 個。（沉默 12 h 後即為新對話' + (L.some(r => r.mail) ? '；一封不回覆任何郵件的郵件亦開啟一段' : '') + '。）',
    evidence: sample(starts.length ? starts : L, 3), n: { started: pct(started.length, ids.length) } });
  let half = null;
  if (L.length >= 2) {
    const mid = (Date.parse(L[0].date) + Date.parse(L[L.length - 1].date)) / 2;
    const h1 = L.filter(r => Date.parse(r.date) <= mid), h2 = L.filter(r => Date.parse(r.date) > mid);
    const timedIn = h => h.filter(r => r.turn === 'answer' && typeof r.replyMins === 'number').map(r => r.replyMins);
    const a1 = timedIn(h1), a2 = timedIn(h2);
    half = { a1, a2, m1: median(a1), m2: median(a2) };
    claims.push({ id: 'msg-arc', facet: 'love', kind: 'observation',
      text: 'Across ' + span(L) + ', the first half holds ' + h1.length + ' messages you sent (' + h1.filter(r => r.turn === 'start').length + ' conversations started, median answer ' + mins(half.m1) + ') and the second half ' + h2.length + ' (' + h2.filter(r => r.turn === 'start').length + ' started, median answer ' + mins(half.m2) + ').',
      zh: span(L) + '，前半段你發出 ' + h1.length + ' 則訊息（開啟 ' + h1.filter(r => r.turn === 'start').length + ' 段對話，回覆 median ' + mins(half.m1) + '），後半段 ' + h2.length + ' 則（開啟 ' + h2.filter(r => r.turn === 'start').length + ' 段，回覆 median ' + mins(half.m2) + '）。',
      evidence: [cite(L[0]), cite(L[L.length - 1])] });
  }
  const cared = L.filter(r => r.care);
  if (cared.length) claims.push({ id: 'msg-care', facet: 'love', kind: 'observation',
    text: cared.length + ' of your ' + L.length + ' messages carry words of care ' + careWhat(care) + '; they went to ' + new Set(cared.map(r => r.chatId)).size + ' of ' + ids.length + ' chats.',
    zh: '你 ' + L.length + ' 則訊息中，有 ' + cared.length + ' 則帶關懷字詞' + careWhatZh(care) + '；發往 ' + ids.length + ' 個 chat 中 ' + new Set(cared.map(r => r.chatId)).size + ' 個。',
    evidence: sample(cared, 3), n: { share: pct(cared.length, L.length) } });
  if (half && half.a1.length >= 5 && half.a2.length >= 5 && half.m2 >= 30 && half.m2 >= 2 * half.m1) claims.push({ id: 'i-msg-slower', facet: 'love', kind: 'interpretation',
    text: 'You answer people more slowly than before (median ' + mins(half.m1) + ' → ' + mins(half.m2) + '). Worth asking whether answering got heavier, or whether you are choosing where your attention goes.',
    zh: '你回覆他人比以前慢（median ' + mins(half.m1) + ' → ' + mins(half.m2) + '）。值得一問：回覆變得沉重，抑或你正選擇注意力投向何處？',
    restsOn: ['msg-arc', 'msg-reply'], evidence: claims.find(c => c.id === 'msg-arc').evidence.slice(0, 2) });
  if (ids.length >= 3 && onlyAnswered.length / ids.length >= 0.5) claims.push({ id: 'i-msg-wait', facet: 'love', kind: 'interpretation',
    text: 'In most of your chats the other side starts and you answer. Worth asking whom you would write to first, if it were easy.',
    zh: '你多數 chat 由對方開口、你回覆。值得一問：若容易，你會先寫給誰？',
    restsOn: ['msg-start'], evidence: claims.find(c => c.id === 'msg-start').evidence.slice(0, 2) });
}
// rest (step 16): how you sleep and move, from your own health export, and beside when you work and write. Only
// nights (sleep start, wake, minutes asleep) and days (step counts) reach here; every line cites export file + line.
function clockMin(iso, zone) { const ms = Date.parse(iso), w = new Date(ms + offsetAt(ms, zone) * 6e4); return w.getUTCHours() * 60 + w.getUTCMinutes(); }
function hhmm(m) { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
function hrs(mins) { return mins === null ? null : Math.round(mins / 6) / 10; }
const SHORT_NIGHT = 360, LOW_STEPS = 5000, WORK_BEFORE_SLEEP = 60 * 6e4;
function restClaims(src, tz, claims) {
  const { nights, stepDays, commits, sent, events } = src;
  if (nights.length) {
    const N = nights.length, short = nights.filter(r => r.mins < SHORT_NIGHT);
    const onset = r => clockMin(r.date, r.zone || tz), late = nights.filter(r => onset(r) >= 60 && onset(r) < 360);
    // Clock medians on a day that turns at noon, so 23:30 and 00:30 sit beside each other.
    const sleepAt = hhmm(median(nights.map(r => (onset(r) + 720) % 1440)) - 720), wakeAt = hhmm(median(nights.map(r => clockMin(r.end, r.zone || tz))));
    const h = hrs(median(nights.map(r => r.mins)));
    claims.push({ id: 'sleep', facet: 'rest', kind: 'observation',
      text: 'Across ' + N + ' night' + (N === 1 ? '' : 's') + ' (' + span(nights) + ') you slept a median ' + h + ' h a night (asleep, not time in bed); ' + short.length + ' of ' + N + ' (' + pct(short.length, N) + '%) were under 6 h, and ' + pct(late.length, N) + '% began between 01:00 and 06:00. You fell asleep around ' + sleepAt + ' and woke around ' + wakeAt + ' (median, ' + zoneLabel(nights, tz) + ').',
      zh: N + ' 晚（' + span(nights) + '）你每晚睡眠 median ' + h + ' h（實際入睡，非臥床時間）；當中 ' + short.length + ' 晚（' + pct(short.length, N) + '%）少於 6 h，' + pct(late.length, N) + '% 於 01:00 至 06:00 之間方入睡。你約於 ' + sleepAt + ' 入睡、' + wakeAt + ' 醒來（median，' + zoneLabel(nights, tz, true) + '）。',
      evidence: sample(short.length ? short : nights, 3), n: { hours: h, short: pct(short.length, N), late: pct(late.length, N) } });
    if (N >= 10 && short.length / N >= 0.3) claims.push({ id: 'i-short', facet: 'rest', kind: 'interpretation',
      text: 'About one night in three or more, you sleep under six hours. Worth asking whether that is chosen, and what keeps those nights short.',
      zh: '約每三晚便有一晚或更多，你睡不足六小時。值得一問：此為自選，抑或有事令那些夜晚變短？',
      restsOn: ['sleep'], evidence: sample(short, 2) });
  }
  if (stepDays.length) {
    const D = stepDays.length, low = stepDays.filter(r => r.steps < LOW_STEPS), med = median(stepDays.map(r => r.steps));
    claims.push({ id: 'steps', facet: 'rest', kind: 'observation',
      text: 'Across ' + D + ' day' + (D === 1 ? '' : 's') + ' with steps counted (' + span(stepDays) + '), your median day was ' + med + ' steps; ' + low.length + ' of ' + D + ' (' + pct(low.length, D) + '%) were under 5,000. (When two of your devices counted one day, each hour takes the higher device\'s count, never the sum.)',
      zh: D + ' 個有步數紀錄之日（' + span(stepDays) + '），你每日步數 median 為 ' + med + ' 步；當中 ' + low.length + ' 日（' + pct(low.length, D) + '%）少於 5,000 步。（同一日兩部你的裝置均有計數時，逐小時取較高者，從不相加。）',
      evidence: sample(low.length ? low : stepDays, 3), n: { low: pct(low.length, D) } });
    if (D >= 10 && low.length / D >= 0.5) claims.push({ id: 'i-still', facet: 'rest', kind: 'interpretation',
      text: 'Most of your days stay under 5,000 steps. Worth asking whether you move as much as you would like to, and what would make it easy.',
      zh: '你多數日子少於 5,000 步。值得一問：你的活動量是否如你所願，怎樣可令走動變得容易？',
      restsOn: ['steps'], evidence: sample(low, 2) });
  }
  // Cross-source: a night whose last commit or sent message came within the hour before you fell asleep.
  const work = commits.concat(sent).map(r => ({ r, t: Date.parse(r.date) })).sort((a, b) => a.t - b.t);
  if (nights.length && work.length) {
    const on = [], off = [], pairs = [];
    for (const n of nights) {
      const t = Date.parse(n.date);
      let w = null;
      for (const x of work) { if (x.t >= t) break; if (x.t >= t - WORK_BEFORE_SLEEP) w = x; }
      if (w) { on.push(n); pairs.push([n, w.r]); } else off.push(n);
    }
    const mOn = hrs(median(on.map(r => r.mins))), mOff = hrs(median(off.map(r => r.mins)));
    const picked = pairs.length <= 2 ? pairs : [pairs[0], pairs[pairs.length - 1]];
    claims.push({ id: 'rest-work', facet: 'rest', kind: 'observation',
      text: 'On ' + on.length + ' of ' + nights.length + ' nights (' + pct(on.length, nights.length) + '%) a commit or a message you sent came within the hour before you fell asleep' +
        (on.length && off.length ? '; you slept a median ' + mOn + ' h on those nights and ' + mOff + ' h on the others.' : '.'),
      zh: nights.length + ' 晚中，有 ' + on.length + ' 晚（' + pct(on.length, nights.length) + '%）你入睡前一小時內仍有 commit 或發出訊息' +
        (on.length && off.length ? '；該等夜晚睡眠 median ' + mOn + ' h，其餘夜晚 ' + mOff + ' h。' : '。'),
      evidence: pairs.length ? [].concat(...picked.map(([n, w]) => [cite(n), cite(w)])) : sample(nights, 1), n: { share: pct(on.length, nights.length) } });
    if (nights.length >= 10 && on.length >= 5 && off.length >= 5 && on.length / nights.length >= 0.3 && mOn <= mOff - 0.5) claims.push({ id: 'i-rest-work', facet: 'rest', kind: 'interpretation',
      text: 'Work often runs right up to sleep, and those nights are shorter. Worth asking whether the work could stop earlier, or whether it is what keeps you up.',
      zh: '工作常延至臨睡之前，而那些夜晚睡得較少。值得一問：工作可否早些停下，抑或正是它令你遲睡？',
      restsOn: ['rest-work', 'sleep'], evidence: claims.find(c => c.id === 'rest-work').evidence.slice(0, 2) });
  }
  // Cross-source: nights after a day with 4+ of your meetings (the day a night belongs to turns at noon).
  const meetings = events.filter(r => r.others > 0 && r.mins > 0);
  if (nights.length && meetings.length) {
    const perDay = {};
    meetings.forEach(r => { const d = localParts(r.date, r.zone || tz).day; (perDay[d] = perDay[d] || []).push(r); });
    const heavy = new Set(Object.keys(perDay).filter(d => perDay[d].length >= 4));
    const eveOf = n => localParts(new Date(Date.parse(n.date) - 12 * 36e5).toISOString(), n.zone || tz).day;
    const after = nights.filter(n => heavy.has(eveOf(n))), rest = nights.filter(n => !heavy.has(eveOf(n)));
    if (after.length >= 3 && rest.length >= 3) {
      const mA = hrs(median(after.map(r => r.mins))), mR = hrs(median(rest.map(r => r.mins)));
      claims.push({ id: 'rest-meet', facet: 'rest', kind: 'observation',
        text: 'After ' + after.length + ' days with four or more meetings you slept a median ' + mA + ' h; on the other ' + rest.length + ' nights, ' + mR + ' h.',
        zh: '於 ' + after.length + ' 個有四個或以上會議之日後，你睡眠 median ' + mA + ' h；其餘 ' + rest.length + ' 晚則為 ' + mR + ' h。',
        evidence: [cite(perDay[eveOf(after[after.length - 1])][0]), cite(after[after.length - 1]), cite(rest[rest.length - 1])], n: { after: mA } });
      if (mA <= mR - 0.75) claims.push({ id: 'i-rest-meet', facet: 'rest', kind: 'interpretation',
        text: 'Crowded meeting days are followed by shorter nights. Worth asking what those days leave unfinished, and whether it follows you to bed.',
        zh: '會議擠滿之日，其後夜晚睡得較少。值得一問：那些日子留下甚麼未完，又是否隨你上床？',
        restsOn: ['rest-meet'], evidence: claims.find(c => c.id === 'rest-meet').evidence.slice(0, 2) });
    }
  }
  moveClaims(stepDays, commits, events, tz, claims);
}
// When you move (step 20): on days with 4+ of your meetings, against your other working days, the share of your
// working hours in which you walked 250+ steps, from the same hour-merged steps (step 19). Only the two shares leave
// this function: the hour profile a step day carries is read here, inside the run, and never written to a reading. A
// day counted only by a day total (Oura, Garmin) has no hours and is left out, said in the line; a day with no meeting or
// commit has no working hours and is left out.
// Your working day, with its breaks (step 22): working hours run from your first meeting or commit of a day to your
// last, less its breaks: a gap of 90+ minutes with neither a meeting nor a commit (a lunch, an errand, a school run).
// An hour lying wholly inside a break is not a working hour, walked or still. 90 minutes, fixed, not your own median
// gap: a commit is a moment, so the time coding between two commits is work with no mark, and an hour between them must
// not be cut; a fixed rule keeps two readings comparable (a median moves with your own week, so a change in it would be
// the rule, not you). A day whose kept hours are fewer than 3 is left out, as a short day was.
const MOVE_STEPS = 250, MOVE_SPAN = 3, CROWDED = 4, BREAK_MIN = 90;
// The hours of a day that are working hours: first to last marked hour, less every hour wholly inside a break.
// marks: [start, end] in minutes of the local day (a commit is [m, m]; a meeting its own span, clipped to the day).
function workingHours(marks) {
  const xs = marks.slice().sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  if (!xs.length) return [];
  const first = Math.floor(xs[0][0] / 60), cut = new Set();
  let reach = xs[0][0], last = first;
  for (const [a, b] of xs) {
    if (a - reach >= BREAK_MIN) for (let h = Math.ceil(reach / 60); (h + 1) * 60 <= a; h++) cut.add(h);
    reach = Math.max(reach, b); last = Math.max(last, Math.floor(Math.max(a, b - 1) / 60)); // a meeting ending 11:00 ends in hour 10
  }
  const out = [];
  for (let h = first; h <= last; h++) if (!cut.has(h)) out.push(h);
  return out;
}
function moveClaims(stepDays, commits, events, tz, claims) {
  const meetings = events.filter(r => r.others > 0 && r.mins > 0);
  if (!meetings.length || !stepDays.length) return;
  const withHours = stepDays.filter(r => Array.isArray(r.hours)), dayOnly = stepDays.length - withHours.length;
  const work = {}; // local day → its marks (minutes of the day) and its meetings
  const mark = (day, a, b, m) => { const w = work[day] = work[day] || { marks: [], meets: [] }; w.marks.push([a, b]); if (m) w.meets.push(m); };
  meetings.forEach(r => { const z = r.zone || tz, s = localParts(r.date, z), e = localParts(new Date(Date.parse(r.date) + r.mins * 6e4).toISOString(), z), a = s.hour * 60 + s.minute; mark(s.day, a, e.day === s.day ? Math.max(a, e.hour * 60 + e.minute) : 1440, r); });
  commits.forEach(r => { const p = localParts(r.date, r.zone || tz), m = p.hour * 60 + p.minute; mark(p.day, m, m); });
  const crowded = [], other = [];
  for (const r of withHours) {
    const w = work[r.off ? r.date.slice(0, 10) : localParts(r.date, tz).day]; // the day ownHealth counted it on
    const hrs = w ? workingHours(w.marks) : [];
    if (hrs.length < MOVE_SPAN) continue;
    let moving = 0;
    for (const h of hrs) if (r.hours[h] >= MOVE_STEPS) moving++;
    (w.meets.length >= CROWDED ? crowded : other).push({ r, w, span: hrs.length, moving });
  }
  if (crowded.length < 3 || other.length < 3) return;
  const share = xs => pct(xs.reduce((s, x) => s + x.moving, 0), xs.reduce((s, x) => s + x.span, 0));
  const sC = share(crowded), sO = share(other), lc = crowded[crowded.length - 1], lo = other[other.length - 1];
  claims.push({ id: 'move-meet', facet: 'rest', kind: 'observation',
    text: 'On ' + crowded.length + ' days with four or more meetings you walked (250+ steps in the hour) in ' + sC + '% of your working hours (from your first meeting or commit that day to your last, less breaks of 90+ minutes with neither); on ' + other.length + ' other working days, ' + sO + '%.' +
      (dayOnly ? ' ' + dayOnly + ' day' + (dayOnly === 1 ? '' : 's') + ' counted only as a day total (no hours, such as Oura\'s or Garmin\'s) ' + (dayOnly === 1 ? 'is' : 'are') + ' left out, never guessed.' : ''),
    zh: '於 ' + crowded.length + ' 個有四個或以上會議之日，你工作時段（由當日首個會議或 commit 至最後一個，扣除 90 分鐘以上兩者皆無之休息）中 ' + sC + '% 之小時有走動（該小時 250+ 步）；其餘 ' + other.length + ' 個工作日則為 ' + sO + '%。' +
      (dayOnly ? dayOnly + ' 日只有全日總數（無逐小時，如 Oura 或 Garmin），不計入，從不推測。' : ''),
    evidence: [cite(lc.r), cite(lc.w.meets[0]), cite(lo.r)], n: { crowded: sC, other: sO } });
  if (crowded.length >= 5 && other.length >= 5 && sC <= sO - 15) claims.push({ id: 'i-move-meet', facet: 'rest', kind: 'interpretation',
    text: 'On crowded meeting days you walk in fewer of your working hours than on other days. Worth asking whether those days leave room to stand up between meetings, and whether one of them could be held on foot.',
    zh: '會議擠滿之日，你於工作時段中走動之小時少於其他日子。值得一問：那些日子可有空隙於會議之間起身，又可否有一個會議邊走邊談？',
    restsOn: ['move-meet'], evidence: claims.find(c => c.id === 'move-meet').evidence.slice(0, 2) });
}

// ---- change over time (step 7) ---------------------------------------------------
// Each reading compares itself with the owner's previous reading. What is compared: the numbers behind each kind
// of line (claim id = the same key the answers learn by), not the claims themselves. A claim's text is prose and its
// stable key includes the exact records it cites, which change whenever a record is added; the number behind it
// (a share, hours a week, a median) is what can move or hold. Each reading carries its own numbers in one comment
// line (`<!-- om:numbers {...} -->`): numbers only, never a name, a tag, a project or a sentence, so the comparison
// keeps no copy of anything and needs no second store. The previous reading is the newest reading file in the
// readings folder (or the one named with --since).
// unit → [moved at, interpretation at]. pct: points; hw: hours a week; min: answer time (ratio, plus a floor); count: any change.
const MEASURES = {
  peak: { share: ['share of commits in your busiest 4 hours', 'pct', '最忙 4 小時內 commits 佔比'] },
  late: { share: ['share of commits made 00:00–05:00', 'pct', '00:00–05:00 commits 佔比'] },
  weekend: { share: ['share of commits on a weekend', 'pct', '週末 commits 佔比'] },
  breadth: { projects: ['projects you committed to', 'count', '你 commit 過的 project 數'], top: ['share of the work in your main project', 'pct', '主要 project 佔工作比例'] },
  switching: { share: ['active days touching 3+ projects', 'pct', '動及 3+ project 的活躍日'] },
  arc: { commits: ['commits read', 'count', '讀取 commits 數'] },
  mix: { fix: ['fix or revert, of commits labelled fix or feature', 'pct', '標為 fix 或 feature 者中 fix / revert 佔比'] },
  quiet: { projects: ['projects left quiet 14+ days', 'count', '靜止 14+ 日的 project 數'] },
  'meet-load': { hw: ['meeting hours a week', 'hw', '每週會議時數'] },
  'meet-hours': { share: ['meetings starting in your busiest 3 hours', 'pct', '於最忙 3 小時內開始的會議'] },
  'heavy-days': { share: ['meeting days with 4+ meetings', 'pct', '有 4+ 會議的會議日'] },
  organised: { share: ['meetings you organised', 'pct', '你主辦的會議'] },
  'focus-blocks': { blocks: ['solo blocks of 90+ min', 'count', '90+ 分鐘獨處時段數'] },
  during: { share: ['commits made while a meeting ran', 'pct', '會議進行中作出的 commits'] },
  'note-topics': { topics: ['topics tagged in your notes', 'count', '筆記中標記的 topic 數'] },
  'note-return': { returned: ['topics returned to over 2+ weeks', 'count', '兩週以上回頭的 topic 數'] },
  'note-questions': { answered: ['your questions marked answered', 'pct', '標為已答的問題'] },
  people: { people: ['people you write about', 'count', '你寫及的人數'] },
  care: { share: ['note entries written with care', 'pct', '帶關懷的筆記'] },
  'msg-when': { late: ['messages sent 00:00–05:00', 'pct', '00:00–05:00 發出的訊息'] },
  'msg-reply': { median: ['median answer time', 'min', '回覆時間 median'], fast: ['answers within an hour', 'pct', '一小時內回覆'] },
  'msg-start': { started: ['chats where you started at least once', 'pct', '你至少開啟過一次的 chat'] },
  'msg-care': { share: ['messages written with care', 'pct', '帶關懷的訊息'] },
  sleep: { hours: ['median hours asleep a night', 'h', '每晚睡眠 median'], short: ['nights under 6 h asleep', 'pct', '睡眠少於 6 h 之夜'], late: ['nights asleep only between 01:00 and 06:00', 'pct', '01:00 至 06:00 方入睡之夜'] },
  steps: { low: ['days under 5,000 steps', 'pct', '少於 5,000 步之日'] },
  'rest-work': { share: ['nights with a commit or message in the hour before sleep', 'pct', '入睡前一小時內有 commit 或訊息之夜'] },
  'rest-meet': { after: ['median sleep after days with 4+ meetings', 'h', '4+ 會議日後之睡眠 median'] },
  'move-meet': { crowded: ['working hours walked on days with 4+ meetings', 'pct', '4+ 會議日工作時段中有走動之小時'], other: ['working hours walked on other working days', 'pct', '其他工作日工作時段中有走動之小時'] }, // step 20
};
const MEASURES_H = ['sleep', 'rest-meet']; // kinds measured in hours asleep (unit h)
const MOVE = { pct: 5, hw: 1, min: 1.25, minFloor: 5, count: 1, h: 0.5 };   // h: hours asleep a night (step 16)   // past these, a number moved; below, it held
const ASK = { pct: 15, hw: 5, min: 2, minFloor: 30, h: 1.5 };               // past these, an interpretation (a question) is added
// How a day's steps are counted (step 19). A reading before step 19 carries no marker and counted day-max (the higher
// day total of two devices); from step 19 a reading with a steps line says hour-max. Readings of two methods count the
// same walking differently, so steps is not compared across them (said, never a fake move). i-still rests on steps.
// Step 21: hour-split. hour-max (steps 19–20) placed each sample whole in the hour it starts in; hour-split spreads it over
// the hours its span covers (and Fitbit's minutes land in their own local hour, also at +05:30). Day totals barely move
// (a sample across midnight); move-meet's walked hours can, so a reading counted hour-max is not compared for those either.
const STEPS_METHOD = 'hour-split', STEPS_METHODS = ['day-max', 'hour-max', 'hour-split'];
// The kinds a reading of each earlier method is not compared for: what rests on how its steps were counted.
const STEPS_KINDS = { 'day-max': ['steps', 'i-still'], 'hour-max': ['steps', 'i-still', 'move-meet'] };
const STEPS_DESC = { 'day-max': ['two devices on one day: the higher day total', '兩部裝置同日，取全日較高者'],
  'hour-max': ['the higher device in each hour, added up, each record placed whole in the hour it starts in', '逐小時取較高者再相加，每筆紀錄整筆歸其起始之小時'],
  'hour-split': ['the higher device in each hour, added up, each record spread over the hours it spans', '逐小時取較高者再相加，每筆紀錄按時長分攤至所跨之小時'] };
// How a day's working hours are counted (step 22), a word of its own: it is about meetings and commits, not steps, and
// the steps-method word stays what it says. A reading before step 22 carries no marker and counted first-last (first
// meeting or commit to the last); from step 22 a reading with a move-meet line says breaks-90. Only move-meet rests on
// working hours (focus-blocks counts solo calendar blocks, never the span of a day), so only it is not compared.
const WORK_METHOD = 'breaks-90', WORK_METHODS = ['first-last', 'breaks-90'];
const WORK_KINDS = { 'first-last': ['move-meet'] };
const WORK_DESC = { 'first-last': ['first meeting or commit of a day to the last', '由當日首個會議或 commit 至最後一個'],
  'breaks-90': ['first meeting or commit of a day to the last, less breaks of 90+ minutes with neither', '由當日首個會議或 commit 至最後一個，扣除 90 分鐘以上兩者皆無之休息'] };
const NUM_RE = /<!-- om:numbers (\{[^\n]*?\}) -->/;
function fmtNum(v, unit) { return v === null ? 'n/a' : unit === 'pct' ? v + '%' : unit === 'hw' || unit === 'h' ? v + ' h' : unit === 'min' ? mins(v) : String(v); }
function fmtDelta(a, b, unit, zh) { if (unit === 'min') return ''; const d = Math.round(10 * (b - a)) / 10; return zh ? '（' + (d > 0 ? '+' : '') + d + (unit === 'pct' ? ' 個百分點' : unit === 'hw' || unit === 'h' ? ' h' : '') + '）' : ' (' + (d > 0 ? '+' : '') + d + (unit === 'pct' ? ' points' : unit === 'hw' || unit === 'h' ? ' h' : '') + ')'; }
// One measure, both languages (step 11): the same numbers on both sides, only the words differ.
function measureParts(id, k, a, b) {
  const [label, unit, zhLabel] = MEASURES[id][k], na = fmtNum(a, unit), nb = fmtNum(b, unit), both = a !== null && b !== null;
  return { en: label + ' ' + na + ' → ' + nb + (both ? fmtDelta(a, b, unit) : ''), zh: zhLabel + ' ' + na + ' → ' + nb + (both ? fmtDelta(a, b, unit, true) : ''),
    askEn: label + ' went from ' + na + ' to ' + nb, askZh: zhLabel + '由 ' + na + ' 變為 ' + nb };
}
function moved(a, b, unit) {
  if (a === null || b === null) return a !== b;
  if (unit === 'min') { const lo = Math.min(a, b), hi = Math.max(a, b); return hi - lo >= MOVE.minFloor && hi >= MOVE.min * Math.max(lo, 1); }
  return Math.abs(b - a) >= MOVE[unit];
}
function asks(a, b, unit) {
  if (a === null || b === null || unit === 'count') return false;
  if (unit === 'min') { const lo = Math.min(a, b), hi = Math.max(a, b); return hi >= ASK.minFloor && hi >= ASK.min * Math.max(lo, 1); }
  return Math.abs(b - a) >= ASK[unit];
}
// The numbers a reading stores about itself: claim id → { metric: number }. Numbers only (test-enforced).
function numbersOf(reading) {
  const out = {};
  reading.claims.forEach(c => {
    if (c.facet === 'change' || !c.n || !MEASURES[c.id]) return;
    const m = {};
    Object.keys(MEASURES[c.id]).forEach(k => { const v = c.n[k]; if (v === null || (typeof v === 'number' && isFinite(v))) m[k] = v; });
    if (Object.keys(m).length) out[c.id] = m;
  });
  const o = { v: 1, generated: reading.generated, numbers: out };
  if (reading.care && /^[0-9a-f]{12}$/.test(reading.care.fp)) o.care = reading.care.fp; // which care list counted care / msg-care: a fingerprint, never a word
  if (out.steps) o['steps-method'] = STEPS_METHOD; // how a day's steps were counted (step 19): a fixed word, never a person's
  if (out['move-meet']) o['work-hours'] = WORK_METHOD; // how a day's working hours were counted (step 22): a fixed word
  return o;
}
// Reads the numbers line of an earlier reading. Anything but known ids and plain numbers is refused, never guessed.
function readingNumbers(md) {
  const m = NUM_RE.exec(String(md));
  if (!m) return { none: true };
  let o;
  try { o = JSON.parse(m[1]); } catch (e) { throw new Error('has a numbers line that is not valid JSON'); }
  if (!o || o.v !== 1 || isNaN(Date.parse(o.generated)) || !o.numbers || typeof o.numbers !== 'object' || Array.isArray(o.numbers)) throw new Error('has a malformed numbers line');
  for (const id of Object.keys(o.numbers)) {
    const x = o.numbers[id];
    if (!MEASURES[id] || !x || typeof x !== 'object' || Array.isArray(x)) throw new Error('has a numbers line naming an unknown kind of line: ' + id);
    for (const k of Object.keys(x)) if (!MEASURES[id][k] || !(x[k] === null || (typeof x[k] === 'number' && isFinite(x[k])))) throw new Error('has a numbers line carrying something other than a number: ' + id + '.' + k);
  }
  for (const k of Object.keys(o)) if (['v', 'generated', 'numbers', 'care', 'steps-method', 'work-hours'].indexOf(k) === -1) throw new Error('has a numbers line with an unknown field: ' + k);
  if ('care' in o && !(typeof o.care === 'string' && /^[0-9a-f]{12}$/.test(o.care))) throw new Error('has a numbers line whose care-list fingerprint is not 12 hex');
  if ('steps-method' in o && STEPS_METHODS.indexOf(o['steps-method']) === -1) throw new Error('has a numbers line with an unknown steps method');
  if ('work-hours' in o && WORK_METHODS.indexOf(o['work-hours']) === -1) throw new Error('has a numbers line with an unknown working-hours method');
  // A reading from before step 10 counted care with the built-in list; one from before step 19 counted steps day-max.
  return { generated: o.generated, numbers: o.numbers, care: o.care || CARE_DEFAULT.fp, stepsMethod: o['steps-method'] || 'day-max', workHours: o['work-hours'] || 'first-last' };
}
// `<date>-work.md` (before step 9) or `<date>-<HHMMSS>[-<n>]-work.md` (UTC). Sorted by date, then time, then n; a
// file without a time (an older version's) sorts before any timed file of the same day.
const READING_FILE = /^(\d{4}-\d\d-\d\d)(?:-(\d{6})(?:-(\d+))?)?-work\.md$/;
function readingOrder(a, b) {
  const k = f => { const m = READING_FILE.exec(f); return [m[1], m[2] || '', Number(m[3] || 1)]; };
  const p = k(a), q = k(b);
  return p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : p[1] < q[1] ? -1 : p[1] > q[1] ? 1 : p[2] - q[2];
}
// Writes a new reading file, never over an earlier one (two runs in one second get -2, -3 …). Returns its path.
function writeReading(dir, generated, body) {
  const stem = generated.slice(0, 10) + '-' + generated.slice(11, 19).replace(/:/g, '');
  for (let i = 1; ; i++) {
    const file = path.join(dir, stem + (i > 1 ? '-' + i : '') + '-work.md');
    try { fs.writeFileSync(file, body, { mode: 0o600, flag: 'wx' }); return file; } catch (e) { if (e.code !== 'EEXIST') throw e; }
  }
}
// The previous reading: --since <file>, else the newest reading file in the readings folder. Returns
// { file, generated, numbers } | { file, problem } | null (first reading). Never throws on an old file: the reading says why.
function previousReading(dir, since) {
  let file = since ? path.resolve(since) : null;
  if (!file) {
    if (!fs.existsSync(dir)) return null;
    const fs_ = fs.readdirSync(dir).filter(f => READING_FILE.test(f)).sort(readingOrder);
    if (!fs_.length) return null;
    file = path.join(dir, fs_[fs_.length - 1]);
  }
  let md;
  try { md = fs.readFileSync(file, 'utf8'); } catch (e) { if (since) throw new Error('--since: cannot read ' + since); return { file, problem: 'could not be read' }; }
  try {
    const r = readingNumbers(md);
    if (r.none) return { file, problem: 'was made before readings carried their numbers (before step 7)' };
    return Object.assign({ file }, r);
  } catch (e) { return { file, problem: e.message }; }
}
function when(iso) { return iso.slice(0, 16).replace('T', ' ') + ' UTC'; }
// One line per kind of line in both readings: moved (past MOVE) or held, citing both readings and the new evidence.
const CARE_KINDS = ['care', 'msg-care']; // the kinds whose numbers depend on the care list
function changeClaims(reading, prev) {
  const out = [], cmp = { prev: prev ? { file: path.basename(prev.file), generated: prev.generated || null, problem: prev.problem || null } : null, gone: [], added: [] };
  if (!prev || prev.problem) return { claims: out, compare: cmp };
  const now = numbersOf(reading).numbers, since = { file: path.basename(prev.file), date: prev.generated };
  const was = 'your reading of ' + when(prev.generated), is = 'this one (' + when(reading.generated) + ')';
  const wasZh = ' ' + when(prev.generated) + ' 解讀', isZh = '本次（' + when(reading.generated) + '）';
  // Step 10: care and msg-care count words from a list the owner keeps. If the list changed between the two readings,
  // their numbers count different words: not compared, and the section says why (never a fake move).
  const careNow = (reading.care || CARE_DEFAULT).fp, carePrev = prev.care || CARE_DEFAULT.fp;
  const careKinds = careNow === carePrev ? [] : CARE_KINDS.filter(id => now[id] && prev.numbers[id]);
  if (careNow !== carePrev) cmp.careChanged = { kinds: careKinds, prevBuiltin: carePrev === CARE_DEFAULT.fp, now: (reading.care || CARE_DEFAULT).desc, nowZh: (reading.care || CARE_DEFAULT).descZh };
  // Step 19: steps counted by another method in the last reading (day-max before step 19) is not compared: the move
  // would be the method, not you. Said in the section; i-still rests on steps and is named with it.
  // Step 21: a reading counted hour-max is not compared for steps, i-still and move-meet (move-meet rests on the hours).
  const stepsPrev = prev.stepsMethod || 'day-max', methodKinds = stepsPrev !== STEPS_METHOD ? STEPS_KINDS[stepsPrev] : [];
  const stepsKinds = methodKinds.some(id => now[id] && prev.numbers[id]) ? methodKinds.slice() : [];
  if (stepsKinds.length) { cmp.stepsMethod = { was: stepsPrev, now: STEPS_METHOD, kinds: stepsKinds.slice() }; }
  // Step 22: a reading whose working hours ran first-last (steps 20–21) is not compared for move-meet: its hours held
  // the lunch walk and the still errand, this one cuts them.
  const workPrev = prev.workHours || 'first-last', workKinds = workPrev !== WORK_METHOD ? WORK_KINDS[workPrev].filter(id => now[id] && prev.numbers[id]) : [];
  if (workKinds.length) cmp.workMethod = { was: workPrev, now: WORK_METHOD, kinds: workKinds.slice() };
  cmp.gone = Object.keys(prev.numbers).filter(id => !now[id]).sort();
  cmp.added = Object.keys(now).filter(id => !prev.numbers[id]).sort();
  if (MEASURES_H.some(id => now[id] && prev.numbers[id])) cmp.rest = true; // step 16: the intro then states the hours-asleep threshold
  for (const c of reading.claims) {
    if (!now[c.id] || !prev.numbers[c.id] || out.some(x => x.of === c.id) || careKinds.indexOf(c.id) !== -1 || stepsKinds.indexOf(c.id) !== -1 || workKinds.indexOf(c.id) !== -1) continue;
    const parts = [], partsZh = [], movedParts = [], askParts = [], askZh = [];
    for (const k of Object.keys(MEASURES[c.id])) {
      if (!(k in now[c.id]) || !(k in prev.numbers[c.id])) continue;
      const unit = MEASURES[c.id][k][1], a = prev.numbers[c.id][k], b = now[c.id][k], m = measureParts(c.id, k, a, b);
      parts.push(m.en); partsZh.push(m.zh);
      if (moved(a, b, unit)) movedParts.push(m.en);
      if (asks(a, b, unit)) { askParts.push(m.askEn); askZh.push(m.askZh); }
    }
    if (!parts.length) continue;
    const isMoved = movedParts.length > 0;
    const o = { id: (isMoved ? 'moved-' : 'held-') + c.id, of: c.id, facet: 'change', kind: 'observation', since,
      text: (isMoved ? 'Moved' : 'Held') + ' since ' + was + ' → ' + is + ', ' + c.id + ' (' + c.facet + '): ' + parts.join('; ') + '.' +
        (isMoved ? '' : ' Within the threshold, so it held.'),
      zh: (isMoved ? '已變' : '持平') + '：由' + wasZh + ' → ' + isZh + '，' + c.id + '（' + c.facet + '）：' + partsZh.join('；') + '。' + (isMoved ? '' : '變化未過門檻，故為持平。'),
      evidence: c.evidence.slice(0, 3) };
    out.push(o);
    if (askParts.length) out.push({ id: 'i-moved-' + c.id, of: c.id, facet: 'change', kind: 'interpretation', since,
      text: 'Between ' + prev.generated.slice(0, 10) + ' and ' + reading.generated.slice(0, 10) + ' your ' + askParts.join(', and ') + '. Worth asking what changed in that time, and whether you chose it.',
      zh: prev.generated.slice(0, 10) + ' 至 ' + reading.generated.slice(0, 10) + '，你' + askZh.join('，以及') + '。值得一問：期間有何改變，是否出於你的選擇？',
      restsOn: [o.id], evidence: o.evidence.slice(0, 2) });
  }
  return { claims: out, compare: cmp };
}

// ---- over a window (step 9) -------------------------------------------------------
// Whole history against whole history hides a slow drift inside the totals, and two runs over different sources
// differ for that reason alone. So each reading also splits its own records into two equal windows ending now (the
// last 30 days, and the 30 before), computes the same numbers (MEASURES) on each with the same code, and compares
// them with the same thresholds (MOVE, ASK). Same sources on both sides, no earlier reading needed.
const WINDOW_DAYS = 30; // the default length of each window; --window <days> sets it (step 12)
// Bounds (step 12): under 7 days a window holds less than one week, so a weekend share or hours a week stand on part
// of a week; over 365 the two windows reach back more than two years, which is whole history again (step 7's job).
const WINDOW_MIN_DAYS = 7, WINDOW_MAX_DAYS = 365;
const WINDOW_MIN = 5; // each window must hold this many records of a kind's source, or that kind is named, not compared.
// The same at every length: 5 is about how many records a share stands on, not about time.
// Kinds that need a span of days to be seen at all (step 12): a project quiet for 14+ days, a topic returned to over
// 2+ weeks. A window shorter than this can never show one, so the kind would vanish without a word: named instead.
const WINDOW_NEEDS = { quiet: 15, 'note-return': 15 };
function windowDays(v) {
  const d = v === undefined || v === null ? WINDOW_DAYS : /^\d+$/.test(String(v)) ? Number(v) : NaN;
  if (!Number.isInteger(d) || d < WINDOW_MIN_DAYS || d > WINDOW_MAX_DAYS) throw new Error('--window must be a whole number of days from ' + WINDOW_MIN_DAYS + ' to ' + WINDOW_MAX_DAYS + ' (got ' + v + '). Nothing was read.');
  return d;
}
// Which source a kind of line is counted from (its records decide whether a window holds enough).
function kindSource(id) {
  if (/^msg-/.test(id)) return 'messages';
  if (id === 'sleep' || /^rest-/.test(id)) return 'nights'; // step 16
  if (id === 'steps' || id === 'move-meet') return 'days'; // move-meet: step days with hours (step 20)
  if (/^note-/.test(id) || id === 'people' || id === 'care') return 'notes';
  if (['meet-load', 'meet-hours', 'heavy-days', 'organised', 'focus-blocks'].indexOf(id) !== -1) return 'events';
  return 'commits'; // git kinds, and `during` (a share of commits)
}
// Kinds a reading leaves out when their count is zero (no late commit → no `late` line). Inside a window that has
// enough records of the kind's source, absent means zero, so 0% → 52% late is a move, not "in one window only".
// heavy-days and during speak of meetings, so they are zero only when that window has meetings at all.
const ABSENT_IS_ZERO = { late: { share: 0 }, switching: { share: 0 }, quiet: { projects: 0 }, 'focus-blocks': { blocks: 0 },
  care: { share: 0 }, 'msg-care': { share: 0 }, 'heavy-days': { share: 0, needs: 'meet-load' }, during: { share: 0, needs: 'meet-load' } };
function zeroFor(id, nums) {
  const z = ABSENT_IS_ZERO[id];
  if (!z || (z.needs && !nums[z.needs])) return null;
  const o = Object.assign({}, z); delete o.needs; return o;
}
function windowClaims(own, opts) {
  opts = opts || {};
  const now = opts.now ? Date.parse(new Date(opts.now).toISOString()) : Date.now(), day = 864e5;
  const D = windowDays(opts.days);
  const to = now, mid = now - D * day, from = now - 2 * D * day;
  const iso = t => new Date(t).toISOString();
  const care = opts.care || CARE_DEFAULT;
  const win = { from: iso(from), mid: iso(mid), to: iso(to), days: D, min: WINDOW_MIN, care: care.desc, careZh: care.descZh };
  const inW = (a, b) => own.filter(r => { const t = Date.parse(r.date); return t > a && t <= b; });
  const recsB = inW(mid, to), recsA = inW(from, mid);
  const recent = read(recsB, { tz: opts.tz, now: iso(to), weeks: D / 7, care });
  const before = read(recsA, { tz: opts.tz, now: iso(mid), weeks: D / 7, care });
  const size = r => ({ commits: r.commits, events: r.events, notes: r.notes, messages: r.messages, nights: r.nights || 0, days: r.days || 0 });
  win.recent = size(recent); win.before = size(before);
  const nA = numbersOf(before).numbers, nB = numbersOf(recent).numbers;
  const out = [], thin = [], only = [], short = [];
  const ids = Array.from(new Set(Object.keys(nA).concat(Object.keys(nB)))).sort();
  for (const id of ids) {
    const src = kindSource(id);
    if (WINDOW_NEEDS[id] && D < WINDOW_NEEDS[id]) { short.push(id); continue; }
    if (win.recent[src] < WINDOW_MIN || win.before[src] < WINDOW_MIN) { thin.push(id); continue; }
    const a0 = nA[id] || zeroFor(id, nA), b0 = nB[id] || zeroFor(id, nB);
    if (!a0 || !b0) { only.push(id); continue; }
    nA[id] = a0; nB[id] = b0;
    // A zero side has no line of its own: it cites the newest record of the kind's source in that window.
    const newest = (rs, r) => { const of = rs.filter(x => (x.source === 'calendar' ? 'events' : x.source === 'notes' ? 'notes' : x.source === 'chat' ? 'messages' : x.source === 'health' ? (x.kind === 'night' ? 'nights' : 'days') : 'commits') === kindSource(id))
      .sort((x, y) => Date.parse(x.date) - Date.parse(y.date)); return { evidence: [cite(of[of.length - 1])], facet: r.claims.length ? r.claims[0].facet : '' }; };
    const cB = recent.claims.find(c => c.id === id) || newest(recsB, recent), cA = before.claims.find(c => c.id === id) || newest(recsA, before);
    const facet = (recent.claims.find(c => c.id === id) || before.claims.find(c => c.id === id)).facet;
    const parts = [], partsZh = [], movedParts = [], askParts = [], askZh = [];
    for (const k of Object.keys(MEASURES[id])) {
      if (!(k in nA[id]) || !(k in nB[id])) continue;
      const unit = MEASURES[id][k][1], a = nA[id][k], b = nB[id][k], m = measureParts(id, k, a, b);
      parts.push(m.en); partsZh.push(m.zh);
      if (moved(a, b, unit)) movedParts.push(m.en);
      if (asks(a, b, unit)) { askParts.push(m.askEn); askZh.push(m.askZh); }
    }
    if (!parts.length) continue;
    const isMoved = movedParts.length > 0;
    // Cites records from both windows: the last D days first, then the D before. Ids carry no length (step 12).
    const o = { id: 'win-' + (isMoved ? 'moved-' : 'held-') + id, of: id, facet: 'window', kind: 'observation', window: { from: win.from, mid: win.mid, to: win.to },
      text: (isMoved ? 'Moved' : 'Held') + ' over ' + D + ' days, ' + id + ' (' + facet + '), the ' + D + ' days before → the last ' + D + ' days: ' + parts.join('; ') + '.' +
        (isMoved ? '' : ' Within the threshold, so it held.'),
      zh: (isMoved ? '已變' : '持平') + '：' + D + ' 日之間，' + id + '（' + facet + '），之前 ' + D + ' 日 → 近 ' + D + ' 日：' + partsZh.join('；') + '。' + (isMoved ? '' : '變化未過門檻，故為持平。'),
      evidence: cB.evidence.slice(0, 2).concat(cA.evidence.slice(0, 1)) };
    out.push(o);
    if (askParts.length) out.push({ id: 'i-win-' + id, of: id, facet: 'window', kind: 'interpretation', window: o.window,
      text: 'In the last ' + D + ' days, against the ' + D + ' before, your ' + askParts.join(', and ') + '. Worth asking what changed in that time, and whether you chose it.',
      zh: '近 ' + D + ' 日對比之前 ' + D + ' 日，你' + askZh.join('，以及') + '。值得一問：期間有何改變，是否出於你的選擇？',
      restsOn: [o.id], evidence: o.evidence.slice(0, 2) });
  }
  // A kind that needs more days than the window has is named whenever its source has records here (no silent gap).
  Object.keys(WINDOW_NEEDS).forEach(id => { const s = kindSource(id); if (D < WINDOW_NEEDS[id] && short.indexOf(id) === -1 && (win.recent[s] || win.before[s])) short.push(id); });
  short.sort();
  win.thin = thin; win.only = only; win.short = short;
  win.careKinds = CARE_KINDS.filter(id => out.some(c => c.of === id) || thin.indexOf(id) !== -1 || only.indexOf(id) !== -1);
  return { claims: out, window: win };
}

// Problems with one claim; empty list = claim may be shown.
function claimProblems(c, all) {
  const p = [];
  if (!c || typeof c !== 'object') return ['not an object'];
  if (typeof c.id !== 'string' || !c.id) p.push('needs an id');
  if (KINDS.indexOf(c.kind) === -1) p.push('kind must be observation or interpretation');
  if (FACETS.indexOf(c.facet) === -1) p.push('facet must be one of ' + FACETS.join(', '));
  if (typeof c.text !== 'string' || !c.text.trim()) p.push('needs text');
  if (typeof c.zh !== 'string' || !c.zh.trim()) p.push('needs its 繁中 text (zh), so a reading in either language shows every line');
  if (!Array.isArray(c.evidence) || !c.evidence.length) p.push('must cite evidence');
  else c.evidence.forEach((e, i) => {
    const git = e && /^[0-9a-f]{7,40}$/.test(e.sha || '') && e.repo;
    const cal = e && typeof e.uid === 'string' && e.uid && typeof e.cal === 'string' && e.cal;
    const note = e && typeof e.note === 'string' && e.note && Number.isInteger(e.line) && e.line >= 1;
    const chat = e && typeof e.chat === 'string' && e.chat && Number.isInteger(e.line) && e.line >= 1;
    const health = e && typeof e.health === 'string' && e.health && Number.isInteger(e.line) && e.line >= 1;
    if (!(git || cal || note || chat || health) || isNaN(Date.parse(e && e.date))) p.push('evidence ' + i + ' needs repo+sha, cal+uid, note+line, chat+line or health+line, and a date');
  });
  if (c.facet === 'window') {
    const w = c.window || {}, f = Date.parse(w.from), m = Date.parse(w.mid), t = Date.parse(w.to);
    if (!(f < m && m < t)) p.push('a window line must name its two windows (from, mid, to)');
    else if (Array.isArray(c.evidence) && c.evidence.some(e => !(Date.parse(e && e.date) > f && Date.parse(e && e.date) <= t))) p.push('a window line must cite records inside its windows');
  }
  if (c.facet === 'change' && !(c.since && typeof c.since.file === 'string' && c.since.file && !isNaN(Date.parse(c.since.date)))) p.push('a what-moved line must cite the earlier reading (file and date)');
  if (c.kind === 'interpretation') {
    if (!Array.isArray(c.restsOn) || !c.restsOn.length) p.push('interpretation must name the observations it rests on');
    else c.restsOn.forEach(id => {
      const o = (all || []).find(x => x.id === id);
      if (!o || o.kind !== 'observation') p.push('rests on unknown observation ' + id);
    });
  }
  return p;
}

// Reading language (step 11): 'en' (default) or 'zh' (繁中, HK wording). Only the words change: claim ids, numbers
// (om:numbers), evidence, claim keys and the answer markers (`[ ] true · [ ] not-me`, om:claim) are the same in both,
// so answers and comparisons carry across a language switch.
const LANGS = ['en', 'zh'];
const FACET_ZH = { rhythm: '節奏', focus: '專注', arc: '走勢', 'blind-spot': '盲點', time: '時間', learn: '學習', love: '愛', rest: '休息', window: '時段之間', change: '有何變化' };
function claimText(c, zh) { return zh ? c.zh : c.text; }
function render(reading, meta) {
  meta = meta || {};
  const zh = meta.lang === 'zh';
  const commits = reading.commits === undefined ? reading.records : reading.commits, events = reading.events || 0;
  const src = [];
  const notes = reading.notes || 0, nd = meta.notesDropped;
  const msgs = reading.messages || 0, cd = meta.chatsDropped;
  const rest = (reading.nights || 0) + (reading.days || 0), hd = meta.healthDropped;
  if (zh) {
    if (commits || (!events && !notes && !msgs && !rest)) src.push('你自己的 git commits（' + commits + ' 筆' +
      (meta.othersDropped ? '；他人 ' + meta.othersDropped + ' 個 commits 已於 consent gate 剔除' : '') + '）');
    if (events || meta.eventsDropped) src.push('你自己的日曆事件（' + events + ' 筆' +
      (meta.eventsDropped ? '；' + meta.eventsDropped + ' 個非你主辦或接受的事件已於 consent gate 剔除' : '') + '）');
    if (msgs) src.push('你發出的訊息（' + msgs + ' 則，來自 ' + (cd ? cd.chats : '?') + ' 個 chat export' +
      (cd ? '；consent gate 剔除他人訊息 ' + cd.messages + ' 則、媒體名稱 ' + cd.media + ' 個、系統訊息 ' + cd.system + ' 行，並只計人數 ' + cd.people + ' 人，從不具名' : '') + '）');
    if (notes) src.push('你自己的筆記（' + notes + ' 則，讀自你指定的資料夾' +
      (nd ? '；consent gate 剔除引述或貼上段落 ' + nd.passages + ' 段、電郵地址 ' + nd.emails + ' 個，並只計人數 ' + nd.people + ' 人，從不具名' : '') + '）');
    if (rest) src.push('你自己的健康匯出檔（' + (reading.nights || 0) + ' 晚睡眠、' + (reading.days || 0) + ' 日步數' +
      (hd ? '；consent gate 剔除你未以 --me 指明之 ' + hd.sources + ' 個來源的紀錄 ' + hd.records + ' 筆，只計數目，從不具名；其他類別紀錄 ' + hd.notRead + ' 筆（心率、體能訓練及路線、臨床紀錄等）從不讀取；臥床或清醒時段 ' + hd.inBed + ' 筆不算睡眠；少於 3 h 之睡眠 ' + hd.naps + ' 段不算一晚' + (hd.filesNotRead ? '；帳戶匯出檔中其他 ' + hd.filesNotRead + ' 個檔案（心率、卡路里、運動及其 GPS、個人資料等）從不開啟' : '') + (hd.fitRead + hd.fitOther + hd.fitRefused ? '；Garmin FIT 檔：' + hd.fitRead + ' 個 monitoring 檔讀其步數，其他 ' + hd.fitOther + ' 個（活動及其 GPS 路線等）只讀檔案類型、從不解碼，' + hd.fitRefused + ' 個無法讀取而拒讀' : '') : '') + '）');
  } else {
    if (commits || (!events && !notes && !msgs && !rest)) src.push('your own git commits (' + commits + ' records' +
      (meta.othersDropped ? '; ' + meta.othersDropped + ' commits by other people were dropped at the consent gate' : '') + ')');
    if (events || meta.eventsDropped) src.push('your own calendar events (' + events + ' records' +
      (meta.eventsDropped ? '; ' + meta.eventsDropped + ' events you did not organise or accept were dropped at the consent gate' : '') + ')');
    if (msgs) src.push('the messages you sent (' + msgs + ' messages from ' + (cd ? cd.chats : '?') + ' chat export' + (cd && cd.chats === 1 ? '' : 's') +
      (cd ? '; at the consent gate ' + cd.messages + ' messages by other people, ' + cd.media + ' media names and ' + cd.system + ' system lines were dropped, and ' + cd.people + ' people were counted, never named' : '') + ')');
    if (notes) src.push('your own notes (' + notes + ' entries, read in the folder you named' +
      (nd ? '; at the consent gate ' + nd.passages + ' quoted or pasted passages and ' + nd.emails + ' email addresses were dropped, and ' + nd.people + ' people were counted, never named' : '') + ')');
    if (rest) src.push('your own health export (' + (reading.nights || 0) + ' nights of sleep and ' + (reading.days || 0) + ' days of steps' +
      (hd ? '; at the consent gate ' + hd.records + ' records from ' + hd.sources + ' source' + (hd.sources === 1 ? '' : 's') + ' you did not name with --me were dropped and counted, never named; ' + hd.notRead + ' records of other kinds (heart rate, workouts and routes, clinical records and the rest) were never read; ' + hd.inBed + ' in-bed or awake spans are not sleep; ' + hd.naps + ' sleeps under 3 h were not read as nights' + (hd.filesNotRead ? '; ' + hd.filesNotRead + ' other files in the account export (heart rate, calories, exercise and its GPS, profile and the rest) were never opened' : '') + (hd.fitRead + hd.fitOther + hd.fitRefused ? '; Garmin FIT files: ' + hd.fitRead + ' monitoring files read for their steps, ' + hd.fitOther + ' others (activities and their GPS routes and the rest) read for their file type only, never decoded, and ' + hd.fitRefused + ' refused as unreadable' : '') : '') + ')');
  }
  const compared = reading.compare && reading.compare.prev && !reading.compare.prev.problem;
  const careOn = reading.care && (notes || msgs);
  const lines = zh ? ['# OpenMirror 解讀：你如何工作、運用時間、學習與愛', '',
    '私人檔案，只存於你的機器。來源：' + src.join('及') + '。',
    '時區：' + reading.tz + '。產生於 ' + reading.generated + '。' + (compared ? '已與你上次解讀 ' + reading.compare.prev.file + ' 對比：見「有何變化」。' : ''), '',
    ...placesIntro(reading.places, true),
    ...(careOn ? ['關懷字詞：' + (reading.care.descZh || reading.care.desc) + '。解讀從不印出字詞本身；只保留字詞表的 fingerprint（' + reading.care.fp + '），以便下次得知字詞表已改。' +
      (reading.care.builtin ? '加入你自己的字詞（任何語言，emoji 亦可）：`node mirror.js care`。' : '字詞表可隨時修改；改動會被指明，從不當作你的變化。'), ''] : []),
    '每行均引述其所據紀錄（commit id、日曆事件 uid、筆記檔案及行號，或 chat 檔案及行號' + (rest ? '，或健康匯出檔及行號' : '') + '，連日期）。**觀察** = 由你的紀錄計算所得。**詮釋** = 對該等數字的一種解讀；請視之為問題，而非判決。', '']
    : ['# OpenMirror reading — how you work, spend time, learn and love', '',
    'Private. This file exists only on your machine. Sources: ' + src.join(' and ') + '.',
    'Timezone: ' + reading.tz + '. Generated ' + reading.generated + '.' + (compared ? ' Compared with your last reading, ' + reading.compare.prev.file + ': see "what moved".' : ''), '',
    ...placesIntro(reading.places, false),
    ...(careOn ? ['Words of care: ' + reading.care.desc + '. The words themselves are never printed in a reading; it keeps only the list\'s fingerprint (' + reading.care.fp + '), so the next reading can tell when the list changed. ' +
      (reading.care.builtin ? 'Add your own words (any language, emoji too): `node mirror.js care`.' : 'Edit the list any time; a changed list is named, never read as a change in you.'), ''] : []),
    'Every line cites the records it rests on (commit id, calendar event uid, note file and line, or chat file and line' + (rest ? ', or health export and line' : '') + ', with date). **Observation** = counted from your records. **Interpretation** = a reading of those counts; treat it as a question, not a verdict.', ''];
  const fb = reading.feedback;
  if (zh) {
    lines.push('回應：於任何一行下剔 `[x] true` 或 `[x] not-me`（兩格留空即略過），然後執行 `node mirror.js answer <此檔案>`。答案只存於本機 ~/.openmirror/answers；從不外傳。英文或中文解讀的答案通用。');
    lines.push(fb && fb.stored ? '你較早答案：已存 ' + fb.stored + ' 個；此處已有答案的行 ' + fb.judged + ' 行；暫緩 ' + fb.held + ' 行（列於最後，附原因）；已確認的詮釋 ' + fb.confirmed + ' 個。' : '尚未存有答案。', '');
  } else {
    lines.push('Answer back: under any line tick `[x] true` or `[x] not-me` (leave both blank to skip), then run `node mirror.js answer <this file>`. Answers stay on this machine in ~/.openmirror/answers; they are never sent anywhere.');
    lines.push(fb && fb.stored ? 'Your earlier answers: ' + fb.stored + ' stored; ' + fb.judged + ' line' + (fb.judged === 1 ? '' : 's') + ' here already judged; ' +
      fb.held + ' held back (listed last, with the reason); ' + fb.confirmed + ' interpretation' + (fb.confirmed === 1 ? '' : 's') + ' confirmed.' : 'No answers stored yet.', '');
  }
  const line = c => {
    const interp = c.kind === 'interpretation';
    const out = [zh
      ? '- **' + (interp ? '詮釋' : '觀察') + '：** ' + (c.confirmed ? '**你曾確認此類解讀。** ' : '') + claimText(c, true) + (c.restsOn ? ' _（依據：' + c.restsOn.join(', ') + '）_' : '')
      : '- **' + (interp ? 'Interpretation' : 'Observation') + ':** ' + (c.confirmed ? '**You confirmed this kind of reading before.** ' : '') + c.text + (c.restsOn ? ' _(rests on: ' + c.restsOn.join(', ') + ')_' : ''),
      '  - ' + (zh ? '證據：' : 'evidence: ') + c.evidence.map(e => (e.note ? 'note:' + e.note + ':' + e.line : e.chat ? 'chat:' + e.chat + ':' + e.line : e.health ? 'health:' + e.health + ':' + e.line : e.uid ? 'cal:' + e.cal + '#' + e.uid : e.repo + '@' + e.sha) + ' ' + e.date.slice(0, 10)).join('; ')];
    const wd = c.window && Math.round((Date.parse(c.window.mid) - Date.parse(c.window.from)) / 864e5); // the line's own window length
    if (c.window) out.push(zh
      ? '  - 時段：' + c.window.from.slice(0, 10) + ' → ' + c.window.mid.slice(0, 10) + '（之前 ' + wd + ' 日）及 ' + c.window.mid.slice(0, 10) + ' → ' + c.window.to.slice(0, 10) + '（近 ' + wd + ' 日）；上列證據先列近 ' + wd + ' 日，後列之前 ' + wd + ' 日'
      : '  - windows: ' + c.window.from.slice(0, 10) + ' → ' + c.window.mid.slice(0, 10) + ' (the ' + wd + ' days before) and ' + c.window.mid.slice(0, 10) + ' → ' + c.window.to.slice(0, 10) + ' (the last ' + wd + ' days); evidence above is from the last ' + wd + ' days first, then the ' + wd + ' before');
    if (c.since) out.push(zh
      ? '  - 對比：' + c.since.file + '（' + c.since.date.slice(0, 10) + '）→ 本次解讀（' + reading.generated.slice(0, 10) + '）；上列證據出自本次解讀'
      : '  - compared: ' + c.since.file + ' (' + c.since.date.slice(0, 10) + ') → this reading (' + reading.generated.slice(0, 10) + '); evidence above is from this reading');
    if (c.adjust) out.push('  - ' + (zh ? '鏡：' + c.adjustZh : 'mirror: ' + c.adjust));
    if (c.judged) out.push(zh ? '  - 你曾於 ' + c.judged.date + ' 答 ' + c.judged.answer + '（同一行、同一證據）' : '  - you answered ' + c.judged.answer + ' on ' + c.judged.date + ' (same line, same evidence)');
    const box = a => '[' + (c.judged && c.judged.answer === a ? 'x' : ' ') + '] ' + a;
    out.push('  - ' + (zh ? '答覆：' : 'your answer: ') + box('true') + ' · ' + box('not-me') + ' <!-- om:claim ' +
      JSON.stringify({ key: c.key || claimKey(c), id: c.id, facet: c.facet, kind: c.kind }) + ' -->');
    return out;
  };
  for (const f of FACETS) {
    const cs = reading.claims.filter(c => c.facet === f && !c.held);
    if (f === 'window' && reading.window) { lines.push(...windowIntro(reading.window, zh)); cs.forEach(c => lines.push(...line(c))); lines.push(''); continue; }
    if (f === 'change' && reading.compare) { lines.push(...movedIntro(reading.compare, zh)); cs.forEach(c => lines.push(...line(c))); lines.push(''); continue; }
    if (!cs.length) continue;
    lines.push('## ' + (zh ? FACET_ZH[f] + ' (' + f + ')' : f), '');
    cs.forEach(c => lines.push(...line(c)));
    lines.push('');
  }
  const held = reading.claims.filter(c => c.held);
  if (held.length) {
    lines.push(...(zh ? ['## 暫緩 (held back)', '', held.length + ' 行屬你曾標為 not-me 的類別。列於最後，並未隱藏：答 `true` 即可讓該類回復。', '']
      : ['## held back', '', held.length + ' line' + (held.length === 1 ? '' : 's') + ' of a kind you have marked not-me before. Shown last, not hidden: answer `true` to bring a kind back.', '']));
    held.forEach(c => lines.push(...line(c)));
    lines.push('');
  }
  if (reading.claims.some(c => c.facet === 'learn' || c.facet === 'love')) lines.push(...(zh ? ['## 橋接 (bridges)', '',
    'OpenAcademy（你如何學習）可由你的學習行開始；OpenLove（你如何愛）可由你的愛行開始。橋接由你親手交出：如你願意，自行複製某一節過去。鏡從不傳送任何東西，你的筆記與訊息從不複製至任何伺服器。', '']
    : ['## bridges', '',
    'OpenAcademy (how you learn) can start from your learn lines; OpenLove (how you love) from your love lines. A bridge is a hand-off you make yourself: copy a section across if you choose. The mirror sends nothing, and your notes and messages are never copied to any server.', '']));
  // The numbers behind this reading, for the next one to compare against. Numbers only: no name, tag, project or sentence.
  // The same in every language: a reading in one language compares with a reading in another.
  lines.push('<!-- om:numbers ' + JSON.stringify(numbersOf(reading)) + ' -->', '');
  return lines.join('\n');
}
// Why the last reading was not compared, in 繁中 (the English reasons come from previousReading / readingNumbers).
// Where you were (step 14): said in the header whenever any record was read away from --tz, a journey was found, or
// --one-tz was given. Never silent: the counts per source and each zone used.
function placesIntro(pl, zh) {
  if (!pl) return [];
  if (pl.oneTz) return [zh ? '你身在何處：已加 --one-tz，每項記錄均以 ' + pl.tz + ' 讀取（同第十四步之前）。' : 'Where you were: --one-tz given, so every record is read in ' + pl.tz + ' (as before step 14).', ''];
  const a = pl.away, n = a.commits + a.mail + (a.chat || 0) + (a.health || 0) + a.journey;
  if (!n && !pl.journeys) return [];
  const zones = Object.keys(pl.zones).sort().map(z => z + ' (' + pl.zones[z] + ')').join(', ');
  return [zh
    ? '你身在何處：' + n + ' 項記錄不按 ' + pl.tz + ' 讀取，而按其來源本身所載時區：' + a.commits + ' 個 commits 按其 UTC offset、' + a.mail + ' 封已寄電郵按其 Date 標頭、' + (a.chat ? a.chat + ' 則 chat 訊息按其匯出所載 UTC offset、' : '') + (a.health ? a.health + ' 項健康紀錄（睡眠及步數）按其所載 UTC offset、' : '') + a.journey + ' 項按你日曆上 ' + pl.journeys + ' 段行程（於一時區開始、另一時區結束之事件，如航班）。' +
      (zones ? '所用時區：' + zones + '。' : '') + '其餘（無行程時之 chat 訊息及日曆事件、浮動時間、筆記）以 ' + pl.tz + ' 讀取。若想全部以 ' + pl.tz + ' 讀取：加 --one-tz。'
    : 'Where you were: ' + n + ' record' + (n === 1 ? '' : 's') + ' read not in ' + pl.tz + ' but in the zone their own source carries: ' + a.commits + ' commits at their own UTC offset, ' + a.mail + ' sent mails at their Date header\'s offset, ' + (a.chat ? a.chat + ' chat messages at the UTC offset their export carries, ' : '') + (a.health ? a.health + ' health records (sleep and steps) at the UTC offset each carries, ' : '') + a.journey + ' placed by ' + pl.journeys + ' journey' + (pl.journeys === 1 ? '' : 's') + ' on your calendar (an event that starts in one zone and ends in another, such as a flight).' +
      (zones ? ' Zones used: ' + zones + '.' : '') + ' Everything else (chat messages and events with no journey before them, floating times, notes) is read in ' + pl.tz + '. To read all of it in ' + pl.tz + ': add --one-tz.', ''];
}
function problemZh(p) {
  if (p === 'could not be read') return '無法讀取';
  if (/before step 7/.test(p)) return '產生於解讀附帶數字之前（step 7 之前）';
  return '其數字行有問題（' + p + '）';
}
function windowIntro(w, zh) {
  const hasRest = !!(w.recent.nights || w.recent.days || w.before.nights || w.before.days); // step 16: said only when a health export was given
  if (zh) {
    const n = s => s.commits + ' 個 commits、' + s.events + ' 個事件、' + s.notes + ' 則筆記、' + s.messages + ' 則訊息' + (hasRest ? '、' + s.nights + ' 晚睡眠、' + s.days + ' 日步數' : '');
    const out = ['## ' + w.days + ' 日之間 (over ' + w.days + ' days)', '', '於本次解讀之內：近 ' + w.days + ' 日（' + w.mid.slice(0, 10) + ' → ' + w.to.slice(0, 10) + '：' + n(w.recent) + '）對比之前 ' + w.days + ' 日（' +
      w.from.slice(0, 10) + ' → ' + w.mid.slice(0, 10) + '：' + n(w.before) + '），同一來源、同一數字，逐類比較。' +
      '時段長短由你以 --window 選定（預設 30 日）；此等數字不存入解讀，亦不與另一份解讀比較。' +
      '某類只於兩個時段各有 ' + w.min + '+ 筆其來源紀錄時才比較，任何時段長短皆同。' +
      '數字變動達 5+ 個百分點（佔比）、每週 1+ h、任何數目改變，或回覆時間相差 25%+ 且 5+ min，即為**已變**；否則為**持平**。' +
      '只於 15+ 個百分點、每週 5+ h，或回覆時間倍增或減半（且 30+ min）時才加一個詮釋；那是問題，不是判決。' + (hasRest ? '每晚睡眠時數變動達 0.5 h 即為已變，達 1.5 h 方加詮釋。' : '')];
    if (w.thin.length) out.push('', '未比較，其中一個時段的來源紀錄少於 ' + w.min + ' 筆：' + w.thin.join(', ') + '。');
    if (w.only.length) out.push('', '只見於一個時段（另一邊合適紀錄太少）：' + w.only.join(', ') + '。');
    if (w.short && w.short.length) out.push('', '未比較，' + w.days + ' 日時段容不下（須跨 14+ 日方可見）：' + w.short.join(', ') + '。');
    if (w.careKinds && w.careKinds.length) out.push('', '兩個時段以同一字詞表（' + (w.careZh || w.care) + '）計算關懷，故此處 ' + w.careKinds.join(' 或 ') + ' 的變化，是你所寫的變化，並非字詞表的變化。');
    out.push('');
    return out;
  }
  const out = ['## over ' + w.days + ' days', ''];
  const n = s => s.commits + ' commits, ' + s.events + ' events, ' + s.notes + ' note entries, ' + s.messages + ' messages' + (hasRest ? ', ' + s.nights + ' nights, ' + s.days + ' days of steps' : '');
  out.push('Within this reading: the last ' + w.days + ' days (' + w.mid.slice(0, 10) + ' → ' + w.to.slice(0, 10) + ': ' + n(w.recent) + ') against the ' + w.days + ' before (' +
    w.from.slice(0, 10) + ' → ' + w.mid.slice(0, 10) + ': ' + n(w.before) + '), the same numbers from the same sources, kind of line by kind of line. ' +
    'You choose the length with --window (30 days by default); these numbers are not stored, and never compared with another reading. ' +
    'A kind is compared only when each window holds ' + w.min + '+ records of its source, at any length. ' +
    'A number **moved** when it changed by 5+ points (a share), 1+ h a week, any count, or an answer time 25%+ and 5+ min apart; otherwise it **held**. ' +
    'An interpretation is added only at 15+ points, 5+ h a week, or an answer time doubled or halved (and 30+ min); it is a question, not a verdict.' + (hasRest ? ' Hours asleep moved at 0.5 h a night and raise a question at 1.5 h.' : ''));
  if (w.thin.length) out.push('', 'Not compared, fewer than ' + w.min + ' records of their source in one window: ' + w.thin.join(', ') + '.');
  if (w.only.length) out.push('', 'In one window only (too few of the right records on the other side): ' + w.only.join(', ') + '.');
  if (w.short && w.short.length) out.push('', 'Not compared, a ' + w.days + '-day window cannot hold them (they need 14+ days to be seen): ' + w.short.join(', ') + '.');
  if (w.careKinds && w.careKinds.length) out.push('', 'Both windows count care with the same list (' + w.care + '), so a move in ' + w.careKinds.join(' or ') + ' here is a move in what you wrote, not in the list.');
  out.push('');
  return out;
}
function movedIntro(cmp, zh) {
  if (zh) {
    const out = ['## 有何變化 (what moved)', ''];
    if (!cmp.prev) return out.concat(['此為你於此處首次解讀：尚無可比。下次解讀會與此次對比，說明何者已變、何者持平。', '']);
    if (cmp.prev.problem) return out.concat(['你上次解讀（' + cmp.prev.file + '）' + problemZh(cmp.prev.problem) + '，故未作比較。下次解讀會與此次對比。', '']);
    out.push('與你上次解讀（' + cmp.prev.file + '，產生於 ' + when(cmp.prev.generated) + '）逐類（claim id）對比。兩次解讀各自涵蓋你當時所給紀錄；兩者語言可以不同，數字相同。' +
      '數字變動達 5+ 個百分點（佔比）、每週 1+ h、任何數目改變，或回覆時間相差 25%+ 且 5+ min，即為**已變**；否則為**持平**。' +
      '只於 15+ 個百分點、每週 5+ h，或回覆時間倍增或減半（且 30+ min）時才加一個詮釋；那是問題，不是判決。' + (cmp.rest ? '每晚睡眠時數變動達 0.5 h 即為已變，達 1.5 h 方加詮釋。' : ''));
    if (cmp.gone.length) out.push('', '見於上次而不見於此次（此次未給該來源，或紀錄太少）：' + cmp.gone.join(', ') + '。');
    if (cmp.added.length) out.push('', '此次新增：' + cmp.added.join(', ') + '。');
    const cc = cmp.careChanged;
    if (cc) out.push('', '你的關懷字詞表自上次解讀後已改（上次用' + (cc.prevBuiltin ? '內置字詞表' : '你另一份字詞表') + '；此次用' + (cc.nowZh || cc.now) + '）' +
      (cc.kinds.length ? '，故 ' + cc.kinds.join(' 及 ') + ' 背後數字於兩次解讀計算不同字詞，不作比較：該處變化屬字詞表，不屬你。' : '。兩次解讀並無共同關懷行，故比較未有扣起任何項目。'));
    if (cmp.stepsMethod) out.push('', '方法已改，不作比較（method changed: not compared）：' + cmp.stepsMethod.kinds.join(' 及 ') + '。上次解讀之步數以 ' + cmp.stepsMethod.was + ' 計（' + STEPS_DESC[cmp.stepsMethod.was][1] + '），此次以 ' + cmp.stepsMethod.now + ' 計（' + STEPS_DESC[cmp.stepsMethod.now][1] + '），同一步行兩法得數不同：該處變化屬方法，不屬你。下次解讀即可比較。');
    if (cmp.workMethod) out.push('', '方法已改，不作比較（method changed: not compared）：' + cmp.workMethod.kinds.join(' 及 ') + '。上次解讀之工作時段以 ' + cmp.workMethod.was + ' 計（' + WORK_DESC[cmp.workMethod.was][1] + '），此次以 ' + cmp.workMethod.now + ' 計（' + WORK_DESC[cmp.workMethod.now][1] + '），同一日兩法所計之小時不同：該處變化屬方法，不屬你。下次解讀即可比較。');
    out.push('');
    return out;
  }
  const out = ['## what moved', ''];
  if (!cmp.prev) return out.concat(['This is your first reading here: nothing to compare yet. The next reading will compare itself with this one and say what moved and what held.', '']);
  if (cmp.prev.problem) return out.concat(['Your last reading (' + cmp.prev.file + ') ' + cmp.prev.problem + ', so nothing was compared. The next reading will compare itself with this one.', '']);
  out.push('Compared with your last reading (' + cmp.prev.file + ', generated ' + when(cmp.prev.generated) + '), kind of line by kind of line (claim id). Both readings cover the records you gave each time. ' +
    'A number **moved** when it changed by 5+ points (a share), 1+ h a week, any count, or an answer time 25%+ and 5+ min apart; otherwise it **held**. ' +
    'An interpretation is added only at 15+ points, 5+ h a week, or an answer time doubled or halved (and 30+ min); it is a question, not a verdict.' + (cmp.rest ? ' Hours asleep moved at 0.5 h a night and raise a question at 1.5 h.' : ''));
  if (cmp.gone.length) out.push('', 'In your last reading but not in this one (a source not given this time, or too few records): ' + cmp.gone.join(', ') + '.');
  if (cmp.added.length) out.push('', 'New in this reading: ' + cmp.added.join(', ') + '.');
  const cc = cmp.careChanged;
  if (cc) out.push('', 'Your list of care words changed since your last reading (that one used ' + (cc.prevBuiltin ? 'the built-in list' : 'another list of yours') + '; this one uses ' + cc.now + ')' +
    (cc.kinds.length ? ', so the numbers behind ' + cc.kinds.join(' and ') + ' count different words in the two readings and are not compared: a move there would be the list, not you.' : '. No care line was in both readings, so nothing was held back from the comparison.'));
  if (cmp.stepsMethod) out.push('', 'Method changed: not compared: ' + cmp.stepsMethod.kinds.join(' and ') + '. Your last reading counted steps ' + cmp.stepsMethod.was + ' (' + STEPS_DESC[cmp.stepsMethod.was][0] + '); this one counts ' + cmp.stepsMethod.now + ' (' + STEPS_DESC[cmp.stepsMethod.now][0] + '), so the same walking gives different numbers: a move there would be the method, not you. Your next reading compares them again.');
  if (cmp.workMethod) out.push('', 'Method changed: not compared: ' + cmp.workMethod.kinds.join(' and ') + '. Your last reading counted working hours ' + cmp.workMethod.was + ' (' + WORK_DESC[cmp.workMethod.was][0] + '); this one counts ' + cmp.workMethod.now + ' (' + WORK_DESC[cmp.workMethod.now][0] + '), so the same day gives different hours: a move there would be the method, not you. Your next reading compares them again.');
  out.push('');
  return out;
}

// Output must stay on the owner's machine and outside any git working tree.
function insideGitTree(p) {
  let d = path.resolve(p);
  while (true) {
    if (fs.existsSync(path.join(d, '.git'))) return true;
    const up = path.dirname(d);
    if (up === d) return false;
    d = up;
  }
}
function safeOutDir(dir, what) {
  const d = path.resolve(dir || path.join(os.homedir(), '.openmirror', 'readings'));
  if (insideGitTree(d)) throw new Error('refusing to write ' + (what || 'a private reading') + ' inside a git repo: ' + d);
  return d;
}
function safeAnswersDir(dir) { return safeOutDir(dir || path.join(os.homedir(), '.openmirror', 'answers'), 'private answers'); }

// ---- owner feedback (step 3) ----------------------------------------------------
// The owner answers each line of a reading: true, not-me, or skip. Answers live only in
// ~/.openmirror/answers/answers.json (mode 600, refused inside git trees, never sent anywhere).
// Stable identity of one claim: its id + facet + the exact evidence it cites.
function claimKey(c) {
  const ev = c.evidence.map(e => e.note ? 'note:' + e.note + ':' + e.line + '@' + e.date : e.chat ? 'chat:' + e.chat + ':' + e.line + '@' + e.date : e.health ? 'health:' + e.health + ':' + e.line + '@' + e.date : e.uid ? 'cal:' + e.cal + '#' + e.uid + '@' + e.date : e.repo + '@' + e.sha).sort().join(',');
  return crypto.createHash('sha256').update(c.id + '|' + c.facet + '|' + ev).digest('hex').slice(0, 16);
}
function answersFile(dir) { return path.join(dir, 'answers.json'); }
function loadAnswers(dir) {
  const f = answersFile(dir);
  if (!fs.existsSync(f)) return [];
  let list;
  try { list = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error('answers file unreadable, not using it: ' + f + ' (' + e.message + ')'); }
  if (!Array.isArray(list) || list.some(a => !a || typeof a.key !== 'string' || typeof a.id !== 'string' || ANSWERS.indexOf(a.answer) === -1 || isNaN(Date.parse(a.date))))
    throw new Error('answers file malformed, not using it: ' + f);
  return list;
}
function saveAnswers(dir, list) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const f = answersFile(dir), tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(list, null, 1) + '\n', { mode: 0o600 });
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, f);
  return f;
}
// Read the ticked boxes of a rendered reading. Both boxes ticked on one line is an error, never a guess.
function parseAnswers(md) {
  const out = [], conflicts = [];
  let skipped = 0;
  for (const line of String(md).split('\n')) {
    const m = /<!-- om:claim (\{[^\n]*?\}) -->/.exec(line);
    if (!m) continue;
    const meta = JSON.parse(m[1]);
    const t = /\[[xX]\] true/.test(line), n = /\[[xX]\] not-me/.test(line);
    if (t && n) conflicts.push(meta.id);
    else if (t || n) out.push({ key: meta.key, id: meta.id, facet: meta.facet, kind: meta.kind, answer: t ? 'true' : 'not-me' });
    else skipped++;
  }
  if (conflicts.length) throw new Error('both true and not-me ticked on: ' + conflicts.join(', ') + ' (pick one per line); nothing stored');
  return { answers: out, skipped };
}
// Merge new answers into the store; the same answer keeps its first date, a changed one gets today's.
function mergeAnswers(store, answers, now) {
  const day = (now ? new Date(now) : new Date()).toISOString().slice(0, 10);
  const by = new Map(store.map(a => [a.key, a]));
  let added = 0, changed = 0, unchanged = 0;
  for (const a of answers) {
    const old = by.get(a.key);
    if (!old) { by.set(a.key, Object.assign({ date: day }, a)); added++; }
    else if (old.answer !== a.answer) { by.set(a.key, Object.assign({}, a, { date: day })); changed++; }
    else unchanged++;
  }
  return { store: Array.from(by.values()), added, changed, unchanged };
}
function listDates(as, zh) { const d = as.map(a => a.date).sort(); return d.length > 1 ? d.slice(0, -1).join(zh ? '、' : ', ') + (zh ? ' 及 ' : ' and ') + d[d.length - 1] : d[0]; }
// The mirror learns the person. Every adjustment is written on the claim it changes: no silent filtering.
function learn(reading, answers) {
  answers = answers || [];
  const byKey = new Map(answers.map(a => [a.key, a]));
  const fb = { stored: answers.length, judged: 0, held: 0, confirmed: 0 };
  const claims = reading.claims.map(c0 => {
    const c = Object.assign({}, c0, { key: claimKey(c0) });
    const j = byKey.get(c.key);
    if (j) { c.judged = { answer: j.answer, date: j.date }; fb.judged++; }
    const kin = answers.filter(a => a.id === c.id);
    const notMe = kin.filter(a => a.answer === 'not-me'), yes = kin.filter(a => a.answer === 'true');
    if (notMe.length >= HOLD_AFTER && notMe.length > yes.length) {
      c.held = true; fb.held++;
      c.adjust = 'held back because you marked this kind of line (' + c.id + ') not-me on ' + listDates(notMe) + '.';
      c.adjustZh = '暫緩，因你曾於 ' + listDates(notMe, true) + ' 將此類行（' + c.id + '）標為 not-me。';
    } else if (c.kind === 'interpretation' && yes.length && yes.length >= notMe.length) {
      c.confirmed = true; fb.confirmed++;
      c.adjust = 'confidence raised because you marked this interpretation (' + c.id + ') true on ' + listDates(yes) + '.';
      c.adjustZh = '信心已提高，因你曾於 ' + listDates(yes, true) + ' 將此詮釋（' + c.id + '）標為 true。';
    }
    return c;
  });
  return Object.assign({}, reading, { claims, feedback: fb });
}

// `node mirror.js answer <reading.md> [--answers <dir>]`: store the ticked boxes, locally only.
function answerMain(argv) {
  let file = null, adir = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--answers') adir = argv[++i];
    else file = argv[i];
  }
  if (!file) throw new Error('usage: node mirror.js answer <reading file> [--answers <dir>]');
  const dir = safeAnswersDir(adir);
  const { answers, skipped } = parseAnswers(fs.readFileSync(file, 'utf8'));
  const m = mergeAnswers(loadAnswers(dir), answers);
  const f = saveAnswers(dir, m.store);
  console.log('answers stored (private): ' + m.added + ' new, ' + m.changed + ' changed, ' + m.unchanged + ' unchanged, ' + skipped + ' skipped → ' + f);
  return f;
}

// First run (step 5): a stranger who types `node mirror.js` with nothing else gets this guide, not a bare
// usage error. It names every source, every flag and where the output lands; it reads nothing.
const GUIDE = [
  'OpenMirror: a private reading of you, from your own records. Nothing leaves this machine.',
  '',
  '  node mirror.js --me <your email> [--ics <calendar.ics>] [--notes <folder>] [--chat <export.txt>] [--health <export.xml|folder>] [<repo> ...]',
  '',
  'Sources (name at least one; only records that are yours pass the consent gate):',
  '  <repo> ...          a git repository: your own commits (author email = --me)',
  '  --ics <file.ics>    a calendar export: events you organised, accepted, or wrote for yourself;',
  '                      daily, weekly, monthly and yearly repeats count each time they happened',
  '  --notes <folder>    your notes or journals (.md .markdown .txt): counts, #tags, file + line only',
  '  --chat <file|dir>   messages you sent, only yours: a WhatsApp "Export chat" .txt, a Telegram Desktop',
  '                      result.json, your sent mail as .mbox, an Apple Messages .txt (imessage-exporter)',
  '                      or a Signal data.json (signal-export), or a folder of them. Add --me with your',
  '                      name as the export shows it (or your number, Telegram user id, or mail address)',
  '  --health <path>     how you rest: your Apple Health export.xml (Health app, your picture, Export All',
  '                      Health Data; unzip export.zip). Only sleep and step counts are read, and only from',
  '                      sources you name: add --me with each of your devices or apps as the export names',
  '                      them (sourceName), e.g. --me "Your Name\'s Apple Watch". Heart rate, workouts,',
  '                      routes and clinical records are never read; export_cda.xml is never opened.',
  '                      Also a Fitbit export (Google Takeout: the folder with sleep-*.json and',
  '                      steps-*.json, or since the move to Google accounts UserSleeps_*.csv and',
  '                      steps_*.csv) or a Garmin export (the folder with *_sleepData.json and',
  '                      UDSFile_*.json, and its UploadedFiles_*.zip of FIT files): a whole',
  '                      account is one person\'s, so every sleep and step record in it is read as yours.',
  '                      Also a Samsung Health export (the samsunghealth_* folder from Settings,',
  '                      Download personal data): a whole account, read as yours.',
  '                      Also a Withings export (the unzipped folder from Download my data): read as yours.',
  '                      Also a Zepp export (Amazfit, Mi Band: the unzipped folder from Export data): read as yours.',
  '                      Also a Huawei Health export (the unzipped folder from Request your data): read as yours.',
  '                      Also a Polar Flow export (the unzipped folder from Download your data): read as yours.',
  '                      Also a Xiaomi Mi Fitness export (the unzipped folder from Manage your data): read as yours.',
  '                      Also a Whoop export (the unzipped folder from Data Export): read as yours.',
  '                      Also a Google Fit Takeout (the folder with Fit/Daily activity metrics and',
  '                      Fit/All Sessions, and All Data\'s sleep stages): a whole Google account, read as yours.',
  '                      Also an Oura export (the folder with sleepmodel.csv and dailyactivity.csv) or',
  '                      Android\'s Health Connect export (the folder with health_connect_export.db; name',
  '                      each app that writes your sleep or steps with --me; needs Node 22.13 or later)',
  '',
  'Options:',
  '  --me <who>          who you are: email, or your name / number in a chat export (repeatable). Required',
  "  --tz <zone>         your timezone, e.g. Asia/Hong_Kong (default: this machine's); records that carry",
  '                      their own zone (a commit, a sent mail, a calendar journey) are read in that zone',
  '  --one-tz            read every record in --tz, ignoring the zones records carry (as before step 14)',
  '  --out <dir>         where the reading goes (default: ~/.openmirror/readings, file mode 600)',
  '  --answers <dir>     where your answers live (default: ~/.openmirror/answers)',
  '  --since <reading>   compare with this earlier reading (default: your newest one in the readings folder)',
  '  --care <file>       your own words of care (default: ~/.openmirror/care-words.txt, if it exists)',
  '  --lang <en|zh>      the language of the reading: en (default) or zh (繁中)',
  '  --window <days>     how long each window of "## over N days" is: 7 to 365 (default 30)',
  '  --date-order <o>    how your chat export writes dates: dmy (31/12), mdy (12/31) or ymd (2026/12/31)',
  '',
  'Your language: --lang zh writes the reading in 繁中（以 --lang zh 寫成繁中解讀）. Only the words change:',
  'claim ids, numbers and evidence are the same, so a line you answered in English is pre-ticked in 繁中,',
  'and "what moved" compares a 繁中 reading with an English one number by number.',
  '',
  'Words of care: the love lines count words of care. Keep your own (any language, pet names, emoji),',
  'one per line, added to the built-in English + 繁中 list. Start the file with',
  '  node mirror.js care          (writes ~/.openmirror/care-words.txt, mode 600, never overwrites)',
  'The words never leave this machine and no reading prints them; a changed list is named, not read as a move.',
  '',
  'Answer back: tick [x] true or [x] not-me under any line of the reading, then run',
  '  node mirror.js answer ~/.openmirror/readings/<date>-<time>-work.md',
  '',
  'Change over time: each reading ends with "## what moved", comparing its numbers with your last',
  'reading in the same folder: what moved past a stated threshold and what held. "## over 30 days"',
  'compares your last 30 days with the 30 before, inside the one reading. Every run is kept.',
  '',
  'Your window: --window 7 (or 14, 90 …) compares your last 7 days with the 7 before instead. Only that',
  'section changes; "what moved" and the numbers kept for your next reading stay whole history.',
  '',
  'Your dates: a WhatsApp export whose dates are all like 03/04 is read day-first (03 = day) unless you',
  'say --date-order mdy (03 = month). A file whose own dates contradict --date-order stops the run.',
  '',
  'Apple Messages and Signal: neither app exports your chats itself. Apple Messages keeps them in',
  '~/Library/Messages/chat.db (Full Disk Access only); Signal encrypts its database. The mirror opens',
  'neither. Run an open-source exporter yourself and give --chat what it writes:',
  '  imessage-exporter -f txt -o ~/imessage_export     (one .txt per chat; you are "Me")',
  '  sigexport ~/signal_export                         (one folder per chat, each with data.json; you are "Me")',
  'In these two exports "Me" is you; everyone else is dropped and only counted, as for every chat.',
  '',
  'Where you were: a commit is read at the clock it was made on (its own UTC offset), a sent mail at its',
  'Date header, and an event of yours that starts in one zone and ends in another (a flight) moves your',
  'later events and chat messages to its end zone. Nothing is looked up; the reading says what moved where.',
  '',
  'Fitbit and Garmin: Fitbit (now Google) exports through Google Takeout (takeout.google.com, choose Fitbit;',
  'it can take hours to days); Garmin through your account (Data Management, Export Your Data; a link comes',
  'by email). Unzip either and pass the folder: --health ~/Downloads/Takeout. Only sleep-*.json and',
  'steps-*.json (Fitbit) and *_sleepData.json and UDSFile_*.json (Garmin) are opened, one file at a time;',
  'heart rate, GPS, profile and every other file are never opened. Fitbit sleep times carry no zone (read',
  'in --tz, moved by a journey); Fitbit steps and Garmin sleep are UTC instants. A Fitbit account moved to',
  'a Google account (step 43) writes no sleep-*.json or steps-*.json: its Takeout (Fitbit/ or Google Health/)',
  'holds Health Fitness Data_GoogleData/UserSleeps_*.csv (a night per row, read at your own offset) and',
  'Physical Activity_GoogleData/steps_*.csv (UTC), and only those two are opened; sleep stages and scores,',
  'exercises, heart rate and the readmes are never opened. A night or an hour in both layouts counts once. Garmin steps come from',
  'its daily summaries (UDSFile: calendarDate and totalSteps only), a day total each, read in --tz: no',
  'hours by themselves. Its hours come from the watch\'s monitoring FIT files inside UploadedFiles_*.zip',
  '(or *.fit files you unzipped), read with no dependency, one entry at a time: each file\'s type first,',
  'and only monitoring files are decoded past it. Activity FIT files (your workouts and their GPS routes)',
  'stop at their type and are never decoded; a file that breaks the format is refused, counted, and said.',
  'Walking and running counts become steps per interval, at the watch\'s own UTC offset. The hours stand',
  'when they fall short of Garmin\'s own day total by less than 250 steps; otherwise the total counts alone.',
  '',
  'Oura and Android: Oura exports from its Membership Hub (Export data); unzip it and pass the folder. Only',
  'sleepmodel.csv (each sleep at the ring\'s own UTC offset) and dailyactivity.csv (steps per day) are opened.',
  'Android: Health Connect, Backup and restore, Export writes Health Connect.zip; unzip it and pass the folder',
  'holding health_connect_export.db. It is a database, but the copy you exported: it is opened read-only',
  '(Node 22.13 or later), only sleep sessions and steps are read, and only from apps you name with --me:',
  '  sqlite3 health_connect_export.db "select app_name, package_name from application_info_table"',
  'Google Fit (an Android phone, or a Wear OS, Mi Band, Amazfit or other watch that wrote to Google Fit before',
  'Health Connect): at takeout.google.com choose Fit only, unzip what it sends and pass the Takeout folder:',
  '--health ~/Downloads/Takeout. Only Fit/Daily activity metrics/<date>.csv (your steps each quarter hour, at',
  'the offset Google wrote beside each one) and All Sessions/*_SLEEP.json (each sleep: when it began and ended,',
  'light, deep and REM asleep; Google Fit marks no nap, so a sleep under 3 hours is never a night) are read,',
  'and All Data/raw_com.google.sleep.segment*.json (the stages a sleep app wrote with no session: light, deep',
  'and REM asleep, placed by --tz; a night also in a session counts once). Calories, distance, heart points,',
  'heart rate, weight, where you were, workouts and routes, and the rest of All Data are never read. Health Connect holds only what was written after you turned it on, so years before are only',
  'in this Takeout; Google Fit\'s APIs close in 2026, so take it now. If you pass it with Health Connect, Fitbit or',
  'Apple Health, a night or a walk in both counts once. A Takeout names its folders in your account\'s language:',
  'English and Spanish (Métricas de actividad diaria, Hora de inicio, Recuento de pasos) are read; any other',
  'language is not read yet: set your Google account to English before you ask for it.',
  'Japanese (日別のアクティビティ指標) is told, not read: its folder and Start time (開始時間) have been seen in a real export, its step column not,',
  'so its day files are never opened, and the run says how many it passed over.',
  'All Data\'s step streams (merge_step_deltas and each app\'s raw steps) are never read: they hold the same merge',
  'as Daily activity metrics, and no real Takeout has been seen with a step day there that Daily activity metrics',
  'lacks. If yours has one (a <date>.csv missing for a day you walked), it is not read yet.',
  'All Data\'s activity segments (com.google.activity.segment, where activity 72 is sleep) are never read: a',
  'sleep app writes a night as a session or as sleep stages, both read above, and no real Takeout has been seen',
  'with a night held only in activity segments. If yours has one, it is not read yet.',
  '',
  'Samsung Health (Galaxy Watch, Samsung phone): in the app, Settings, Download personal data; copy the',
  'samsunghealth_* folder it writes to your computer and pass it: --health ~/Downloads/samsunghealth_you_2026.',
  'Only com.samsung.shealth.tracker.pedometer_step_count.*.csv (steps per interval, per device, at the',
  'device\'s own UTC offset), com.samsung.shealth.sleep.*.csv (your sleep sessions) and sleep_stage.*.csv',
  '(only its awake stages, taken off their session) are opened, one file at a time; heart rate, exercise',
  'and its GPS, weight, your profile, Samsung\'s own day totals and every other file are never opened.',
  'Your phone and your watch count the same walk: each hour takes the higher device, never the sum. If',
  'Samsung Health also syncs to Health Connect and you pass both, a night or a walk in both counts once.',
  '',
  'Withings (ScanWatch, Steel HR, a ring or the Sleep Analyzer mat): on the Health Mate web dashboard, your',
  'avatar, Settings, choose yourself, Download my data; unzip what it sends and pass the folder:',
  '--health ~/Downloads/withings_data. Only raw_tracker_steps.csv (your steps, segment by segment, at the',
  'device\'s own UTC offset) and sleep.csv (your nights: light, deep and REM are asleep) are opened, one file',
  'at a time; Withings\' own day totals (aggregates_steps.csv), workouts, sleep stages, heart rate, weight,',
  'blood pressure and every other file are never opened. Rows that overlap in time are two trackers counting',
  'the same walk: each hour takes the higher, never the sum. If Withings also syncs to Apple Health or Health',
  'Connect and you pass both, a night or a walk in both counts once.',
  '',
  'Zepp (Amazfit watches; Zepp Life or Mi Fit for a Xiaomi Mi Band): in the app, Profile, Settings, Account,',
  'Export data; the zip it emails is locked with a password the email gives: unzip it with that and pass the',
  'folder: --health ~/Downloads/zepp_export. Only ACTIVITY_MINUTE (your steps minute by minute, written in',
  'the band\'s local time with no zone: placed by --tz), ACTIVITY (Zepp\'s own day total, the check on the',
  'minutes), SLEEP (your nights: deep, light and REM are asleep) and SLEEP_MINUTE (below) are opened, one',
  'file at a time; walks',
  '(ACTIVITY_STAGE), naps, heart rate, workouts (SPORT), weight (BODY), your profile (USER) and every other',
  'file are never opened. A minute written twice is two trackers counting the same walk: each hour takes',
  'the higher, never the sum. If Zepp also syncs to Apple Health or Health Connect and you pass both, a',
  'night or a walk in both counts once. Checked again (step 41): a second reader of real exports reads the',
  'same columns and the same clocks; a quote escaped with a backslash inside a cell is read as a quote, and a',
  'minute past 23:59 (63:54 has been seen) is counted unreadable, never moved to a later day. Sleep minutes',
  '(SLEEP_MINUTE) are read beside SLEEP (step 54; step 42 never opened them): SLEEP keeps one sleep a date,',
  'and a real export\'s minutes hold afternoon sleeps of 3 hours and more that SLEEP lacks. Their date is a',
  'day ahead: the shift is measured against SLEEP\'s own nights (each begins where a run of minutes begins),',
  'and a file whose shift cannot be measured (no SLEEP, or the wrong --tz) is counted unreadable, never',
  'placed. A run that meets a SLEEP night is SLEEP\'s; any other run is a sleep (LIGHT, DEEP and REM asleep,',
  'WAKE not): 3 hours asleep or more is a night, less is a nap.',
  '',
  'Huawei Health (Huawei watches and bands; 華為運動健康): sign in to your Huawei ID\'s privacy centre, Request',
  'your data, choose Health; unzip what it sends (with the password it gives, if it asks) and pass the folder:',
  '--health ~/Downloads/HUAWEI_HEALTH_<date>. Only sport per minute merged data.json (your steps minute by',
  'minute, placed by --tz) and, inside health detail data.json, the sleep minutes (PROFESSIONAL_SLEEP_*: light,',
  'deep and REM are asleep; a nap is never a night) are read; heart rate, SpO2, stress, weight, workouts and',
  'their routes (motion path detail data) and every other file are never parsed. The same minute from your',
  'phone and your watch counts the same walk: each hour takes the higher, never the sum. If Huawei Health also',
  'syncs to Apple Health and you pass both, a night or a walk in both counts once.',
  '',
  'Polar Flow (Polar watches): sign in at account.polar.com, Download your data; unzip what it sends and',
  'pass the folder: --health ~/Downloads/polar-user-data-export. Only activity-<date>-<id>.json (your steps',
  'minute by minute, placed by --tz; Polar\'s own day total checks them) and sleep_result.json (each night\'s',
  'hypnogram: light, deep and REM are asleep) are read; training sessions and their routes, heart rate (247ohr),',
  'PPI samples, nightly recharge, sleep scores and every other file are never opened. If Polar also syncs to',
  'Apple Health or Health Connect and you pass both, a night or a walk in both counts once.',
  '',
  'Xiaomi Mi Fitness (Xiaomi Smart Band 7 and later, Xiaomi and Redmi watches): sign in at account.xiaomi.com,',
  'Privacy, Manage your data, Mi Fitness; unzip what it sends and pass the folder: --health ~/Downloads/MiFitness.',
  'Only *_hlth_center_fitness_data.csv is read, row by row: your steps minute by minute and your nights (light,',
  'deep and REM are asleep; a nap is never a night). Heart rate, SpO2, stress and weight rows are never parsed;',
  'day totals, workouts and routes, device names and your profile are never opened. If Mi Fitness also syncs to',
  'Apple Health or Health Connect and you pass both, a night or a walk in both counts once.',
  '',
  'Whoop (the strap): in the app, More, App Settings, Data Export; unzip what it sends and pass the folder:',
  '--health ~/Downloads/my_whoop_data. Only sleeps.csv is read, row by row: when each sleep began and ended and',
  'how long you were asleep (a nap is never a night). Whoop\'s export holds no steps. physiological_cycles.csv',
  '(recovery, strain, heart rate, HRV), workouts and your journal are never opened. If Whoop also syncs to Apple',
  'Health or Health Connect and you pass both, a night in both counts once. A Spanish Whoop export (sueño.csv,',
  'Spanish columns) is read the same way, and a French (sommeil.csv), Portuguese (sonos.csv) or German',
  '(Schlaf.csv) one; a Whoop export in any other language is not read, and the run says so: set the app to',
  'English, Spanish, French, Portuguese or German and export again.',
  '',
  'Your offset (Fitbit\'s new CSVs, Whoop\'s cycle timezone) is read only as +08:00, +0800, UTC+08:00 or',
  'UTC+0800, UTC or Z, the forms seen in an export or a reader. Any other (-300, +530, +8, a zone name) is not',
  'read as an offset: that night is placed by --tz, and the run says how many.',
  '',
  'Coros: Coros gives its wearers no file of their sleep or steps (the Training Hub exports workouts only, and',
  'their routes are never read here). In the Coros app, Profile, Settings, 3rd Party Apps, Data Sync, turn on',
  'Apple Health (or Health Connect) with Sleep and Steps, then pass that export as above; it carries records',
  'from the day you turn it on.',
  '',
  'Suunto: Suunto\'s data export (sleep and wellness JSON, workouts as FIT) has no documented format, so',
  'its sleep and wellness files are not read, and a workout .fit is read by its type only. In the Suunto app,',
  'Settings, turn on Save to Apple Health and pass that export as above: it carries your steps from the day',
  'you turn it on. Suunto sends no sleep to Apple Health, so a Suunto wearer\'s nights are not in the mirror.',
  'Looked for again (step 40): no open reader, post or Suunto page shows a file of that export\'s sleep, its',
  'names or its fields, so none is guessed: its JSON, NDJSON and GPX files are never opened, only counted.',
  'If you have one, its nights are not read yet.',
  '',
  'Steps from two of your devices: a phone and a watch count the same walk, so their steps are never added.',
  'Each hour of a day takes the higher device\'s count, and the day adds the hours up: a phone left on the',
  'desk while the watch walks still counts the walk. A source that only gives a day total (Oura, Garmin) counts',
  'when it is higher than the whole hour-merged day. A record that runs across an hour (or midnight) is',
  'spread over the hours it covers by time, and Fitbit\'s minutes each land in their own local hour, also',
  'in a half-hour zone such as India\'s. A reading says this method (steps-method: hour-split, step 21;',
  'steps-method: hour-max placed a record whole in its first hour); a reading made by an earlier method is',
  'named "method changed: not compared" for steps (and, after hour-max, move-meet).',
  '',
  'When you move: with --health and your calendar (and commits), the rest facet reads in which of your',
  'working hours (your first meeting or commit of a day to your last) you walked 250+ steps, on days with',
  'four or more meetings against your other working days (move-meet). The hours stay inside the run: only',
  'the two shares reach a reading. A day Oura or Garmin counted only as a total (Garmin: no FIT hours) has no hours: left out, and said.',
  'A break is not a working hour: a gap of 90+ minutes with no meeting and no commit (a lunch, an errand)',
  'cuts every hour wholly inside it. A reading says this method (work-hours: breaks-90, step 22); one that',
  'counted first to last is named "method changed: not compared" for move-meet.',
  '',
  'No account, no server, no network code. Source and rules: https://github.com/hectorchanht/openmirror',
].join('\n');
const VALUE_FLAGS = ['--me', '--ics', '--notes', '--chat', '--health', '--out', '--tz', '--answers', '--since', '--care', '--lang', '--window', '--date-order'];
// `node mirror.js care [--care <file>]`: writes a starter care list (mode 600). Never overwrites, never inside a git tree.
function careMain(argv) {
  let file = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--care' && argv[i + 1] && !argv[i + 1].startsWith('--')) file = argv[++i];
    else throw new Error('usage: node mirror.js care [--care <file>]');
  }
  const f = path.resolve(file || CARE_FILE());
  if (insideGitTree(path.dirname(f))) throw new Error('refusing to write a care list inside a git repo: ' + f);
  if (fs.existsSync(f)) { console.log('care list already there (not touched): ' + f); return f; }
  fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 });
  fs.writeFileSync(f, CARE_TEMPLATE, { mode: 0o600, flag: 'wx' });
  console.log('care list written (private, mode 600): ' + f + '\nAdd your own words of care, one per line; the next reading counts them.');
  return f;
}

function main(argv) {
  if (!argv.length || argv[0] === '--help' || argv[0] === '-h' || argv[0] === 'help') { console.log(GUIDE); return null; }
  if (argv[0] === 'answer') return answerMain(argv.slice(1));
  if (argv[0] === 'care') return careMain(argv.slice(1));
  const me = [], repos = [], cals = [], notes = [], chats = [], healths = [];
  let out = null, tz = null, adir = null, since = null, careFile = null, lang = 'en', days = WINDOW_DAYS, dateOrder = null, oneTz = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (VALUE_FLAGS.includes(a) && (i + 1 >= argv.length || argv[i + 1].startsWith('--'))) throw new Error(a + ' needs a value. Run `node mirror.js` with no arguments for the guide.');
    if (a === '--me') me.push(argv[++i]);
    else if (a === '--ics') cals.push(argv[++i]);
    else if (a === '--notes') notes.push(argv[++i]);
    else if (a === '--chat') chats.push(argv[++i]);
    else if (a === '--health') healths.push(argv[++i]);
    else if (a === '--out') out = argv[++i];
    else if (a === '--tz') { tz = argv[++i]; if (!validTz(tz)) throw new Error('--tz must be a timezone this machine knows, e.g. Asia/Hong_Kong (got ' + tz + '). Nothing was read.'); }
    else if (a === '--one-tz') oneTz = true;
    else if (a === '--answers') adir = argv[++i];
    else if (a === '--since') since = argv[++i];
    else if (a === '--care') careFile = argv[++i];
    else if (a === '--lang') { lang = argv[++i]; if (LANGS.indexOf(lang) === -1) throw new Error('--lang must be one of ' + LANGS.join(', ') + ' (got ' + lang + '). Nothing was read.'); }
    else if (a === '--window') days = windowDays(argv[++i]); // bounds checked before any source is opened
    else if (a === '--date-order') { dateOrder = argv[++i]; if (DATE_ORDERS.indexOf(dateOrder) === -1) throw new Error('--date-order must be one of ' + DATE_ORDERS.join(', ') + ' (got ' + dateOrder + '). Nothing was read.'); }
    else if (a.startsWith('-')) throw new Error('unknown option ' + a + '. Run `node mirror.js` with no arguments for the guide.');
    else repos.push(a);
  }
  // Consent gate first: without --me nothing is opened, not even the sources named.
  if (!me.length) throw new Error('consent gate: name yourself with --me <email>; the mirror reads only your own records. Run `node mirror.js` with no arguments for the guide.');
  if (!repos.length && !cals.length && !notes.length && !chats.length && !healths.length) throw new Error('name at least one source (a git repo, --ics <file>, --notes <folder>, --chat <export.txt>, or --health <export.xml>).\n\n' + GUIDE);
  const dir = safeOutDir(out);
  const care = loadCare(careFile); // throws on a named file that is missing, a list inside a git tree, or a broken list: nothing written
  if (care.warn) console.error(care.warn);
  const all = [];
  for (const r of repos) { try { all.push(...gitLog(r)); } catch (e) { console.error('skip ' + r + ': not a git repo'); } }
  for (const f of cals) {
    const { records, stats } = icsEvents(f, { tz }); // throws if the file cannot be read: never a silent empty source
    all.push(...records);
    if (stats.unexpanded) console.error(f + ': ' + stats.unexpanded + ' repeating event(s) not fully expanded (counted once, or only the dates that could be read), because of: ' +
      Object.keys(stats.gaps).sort().map(g => g + ' (' + stats.gaps[g] + ')').join(', '));
    if (stats.zoneUnknown) console.error(f + ': ' + stats.zoneUnknown + ' event(s) name a timezone this machine does not know and the file does not define; read in ' +
      (tz || Intl.DateTimeFormat().resolvedOptions().timeZone) + ', so their hours may be wrong: ' + Object.keys(stats.zoneNames).sort().map(z => z + ' (' + stats.zoneNames[z] + ')').join(', '));
  }
  for (const d of notes) all.push(...readNotes(d, { tz })); // throws on a missing or empty folder
  for (const c of chats) all.push(...readChats(c, { tz, dateOrder })); // throws on a missing file, an empty folder, or a file that is not a chat export
  for (const h of healths) all.push(...readHealth(h, { tz })); // step 16/17: streamed; throws on a missing path, a zip, or a file that is not a health export
  const gate = ownRecords(all, me, { care: care.list, tz: tz || Intl.DateTimeFormat().resolvedOptions().timeZone });
  const { othersDropped, eventsDropped, notesDropped, chatsDropped, healthDropped } = gate;
  // Where you were (step 14): after the gate, so only the owner's own records can place them.
  const { own, places } = placeRecords(gate.own, tz || Intl.DateTimeFormat().resolvedOptions().timeZone, oneTz);
  if (chats.length) {
    // No silent breakage: chats named but no line is yours means --me does not match how the export names you.
    if (!own.some(r => r.source === 'chat')) throw new Error('none of the messages in the chat export(s) is yours: pass --me with your name exactly as the export shows it (or your phone number, Telegram user id, or the address your mail is sent from; Apple Messages and Signal exports mark you as "Me"). Nothing was written.');
    if (chatsDropped.chatsWithoutYou) console.error(chatsDropped.chatsWithoutYou + ' chat export(s) had no message from --me and gave nothing to the reading');
    if (chatsDropped.told) console.error(chatsDropped.told + ' chat export(s) had only dates like 03/04: read ' + DATE_ORDER_SAY[dateOrder] + ', as --date-order ' + dateOrder + ' says');
    if (chatsDropped.ambiguous - chatsDropped.told) console.error((chatsDropped.ambiguous - chatsDropped.told) + ' chat export(s) had only dates like 03/04: read day-first (03 = day); if they are month-first, run again with --date-order mdy');
  }
  if (healths.length) {
    if (healthDropped.whUnseen) console.error('health export: ' + whoopUnseenSay(healthDropped.whUnseen)); // step 47
    if (healthDropped.gfUnseen) console.error('health export: ' + gfUnseenSay(healthDropped.gfUnseen.n, healthDropped.gfUnseen.l)); // step 38
    // No silent breakage: a health export with no record from a source you named means --me does not name your devices.
    if (!own.some(r => r.source === 'health') && all.some(r => r.source === 'health' && r.account) && !all.some(r => r.source === 'health' && !r.account))
      throw new Error('the health export holds no sleep (3 h or more asleep) or step record that could be read, up to now: ' + healthDropped.unreadable + ' record(s) could not be read. Pass the unzipped folder that holds sleep-*.json and steps-*.json, or UserSleeps_*.csv and steps_*.csv (Fitbit), *_sleepData.json or UDSFile_*.json (Garmin), sleepmodel.csv and dailyactivity.csv (Oura) or com.samsung.shealth.*.csv (Samsung Health) or raw_tracker_steps.csv and sleep.csv (Withings) or ACTIVITY_MINUTE, ACTIVITY and SLEEP (Zepp) or sport per minute merged data.json and health detail data.json (Huawei Health) or activity-<date>-<id>.json and sleep_result.json (Polar) or *_MiFitness_hlth_center_fitness_data.csv (Mi Fitness) or sleeps.csv or sueño.csv (Whoop) or Fit/Daily activity metrics/<date>.csv and Fit/All Sessions/*_SLEEP.json (Google Fit). Nothing was written.');
    if (!own.some(r => r.source === 'health')) throw new Error('none of the sleep or step records in the health export comes from a source you named: pass --me with each of your own devices and apps exactly as the export names them (its sourceName), e.g. --me "Your Name\'s Apple Watch" --me "Your Name\'s iPhone". To list the names in your export: grep -o \'sourceName="[^"]*"\' export.xml | sort | uniq -c' +
      (all.some(r => r.format === 'health-connect') ? '. For Health Connect, name each app that wrote your sleep or steps, e.g. --me "Samsung Health"; to list them: sqlite3 health_connect_export.db "select app_name, package_name from application_info_table"' : '') + '. Nothing was written.');
    if (healthDropped.unreadable) console.error('health export: ' + healthDropped.unreadable + ' sleep or step record(s) could not be read (no start, end or count where the export puts them) and were skipped');
    if (healthDropped.offUnseen) console.error('health export: ' + healthDropped.offUnseen + ' night(s) carried a UTC offset in a form no export or reader shows (only ±hh:mm, ±hhmm, UTC±… and UTC or Z are read; e.g. "-300" is not): placed by --tz instead'); // step 45
    if (healthDropped.records) console.error('health export: ' + healthDropped.records + ' sleep or step record(s) from ' + healthDropped.sources + ' source(s) you did not name with --me were dropped (add --me "<source name>" if one of them is yours)');
  }
  const base = read(own, { tz, care: care.list });
  // Change over time (step 7): read the last reading before this one replaces any file. Never silent: a problem is said.
  const prev = previousReading(dir, since);
  if (prev && prev.problem) console.error('last reading ' + prev.file + ' ' + prev.problem + ': nothing compared');
  const ch = changeClaims(base, prev);
  const win = windowClaims(own, { tz, now: base.generated, care: care.list, days }); // step 9 / 12: the last N days vs the N before, inside this reading
  const reading = learn(Object.assign({}, base, { claims: base.claims.concat(win.claims, ch.claims), compare: ch.compare, window: win.window, places }), loadAnswers(safeAnswersDir(adir)));
  const bad = reading.claims.map(c => claimProblems(c, reading.claims)).filter(p => p.length);
  if (bad.length) throw new Error('reading broke its own rules: ' + JSON.stringify(bad));
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = writeReading(dir, reading.generated, render(reading, { othersDropped, eventsDropped, notesDropped, chatsDropped, healthDropped, lang }));
  const nm = ch.claims.filter(c => /^moved-/.test(c.id)).length, nh = ch.claims.filter(c => /^held-/.test(c.id)).length;
  const wm = win.claims.filter(c => /^win-moved-/.test(c.id)).length, wh = win.claims.filter(c => /^win-held-/.test(c.id)).length;
  if (ch.compare.stepsMethod) console.error('steps are counted ' + ch.compare.stepsMethod.now + ' since step 21; ' + path.basename(prev.file) + ' counted ' + ch.compare.stepsMethod.was + ': ' + ch.compare.stepsMethod.kinds.join(', ') + ' not compared (method changed)');
  if (ch.compare.workMethod) console.error('working hours are counted ' + ch.compare.workMethod.now + ' since step 22; ' + path.basename(prev.file) + ' counted ' + ch.compare.workMethod.was + ': ' + ch.compare.workMethod.kinds.join(', ') + ' not compared (method changed)');
  if (ch.compare.careChanged) console.error('your care list changed since ' + path.basename(prev.file) + (ch.compare.careChanged.kinds.length ? ': ' + ch.compare.careChanged.kinds.join(', ') + ' not compared' : ' (no care line in both readings)'));
  console.log('reading written (private, ' + reading.claims.length + ' claims from ' + reading.records + ' records; care words: ' + (care.list.builtin ? 'built-in' : 'yours') + '; language: ' + lang + '; over ' + days + ' days: ' + wm + ' moved, ' + wh + ' held; ' +
    (prev && !prev.problem ? 'since ' + path.basename(prev.file) + ': ' + nm + ' moved, ' + nh + ' held' : 'nothing to compare yet') + '): ' + file);
  return file;
}

module.exports = { fitCrc, fitDecode, fitType, fitMonitoring, zipEntries, garminFitHours, FIT_EPOCH, kindSource, workingHours, BREAK_MIN, WORK_METHOD, parseHealth, readHealth, parseFitbit, parseGarmin, parseOura, parseSamsung, samsungTime, samsungOffset, parseWithings, withingsTime, withingsList, withingsSleepFile, parseZepp, zeppTime, zeppSleepFile, csvFirstLine, parseHuawei, huaweiOffset, jsonListItems, parsePolar, polarDuration, polarTime, parseMiFitness, miEpoch, miOffset, miCells, parseWhoop, whoopOffset, wearerOffset, WEARER_OFF, whoopTime, whoopSleepFile, WH_LANGS, whoopUnseenSay, parseGoogleFit, gfOffset, gfTime, gfDayFile, gfNorm, GF_LANGS, GF_UNSEEN, gfUnseenLang, gfUnseenSay, gfNanos, gfStage, gfDataPoints, GF_SEG, parseHealthConnect, csvCells, hcOffset, accountFiles, healthCiteName, ownHealth, eachLine, restClaims, parseIMessage, parseSignal, imsgBody, parseAny, placeRecords, zoneLabel, localParts, offsetAt, main, GUIDE, LANGS, FACET_ZH, CARE_BUILTIN, CARE_DEFAULT, CARE_TEMPLATE, careMatcher, parseCareList, careList, loadCare, careMain, MEASURES, numbersOf, readingNumbers, previousReading, changeClaims, windowClaims, windowDays, writeReading, readingOrder, WINDOW_DAYS, WINDOW_MIN, WINDOW_MIN_DAYS, WINDOW_MAX_DAYS, WINDOW_NEEDS, DATE_ORDERS, parseNotes, readNotes, noteFiles, ownNote, parseChat, parseTelegram, parseMbox, mailOwnWords, readChats, ownChat, CHAT_GAP, ownRecords, read, claimProblems, render, safeOutDir, safeAnswersDir, insideGitTree, gitLog, parseICS, icsEvents, ownsEvent,
  claimKey, loadAnswers, saveAnswers, parseAnswers, mergeAnswers, learn, KINDS, FACETS, ANSWERS, HOLD_AFTER };
if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
}
