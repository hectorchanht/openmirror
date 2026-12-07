// OpenMirror seam tests — `node test.js`. Fails (exit 1) if any iron rule breaks:
// consent gate, every claim cites evidence, interpretation labelled, reading stays private,
// public page shows method not content, STATUS kept current.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const M = require('./mirror.js');

let failed = 0, passed = 0;
function ok(cond, name) { if (cond) passed++; else { failed++; console.error('FAIL ' + name); } }
function throws(fn) { try { fn(); return false; } catch (e) { return true; } }

// --- fixture records ------------------------------------------------------------
const ME = 'me@example.com';
function rec(repo, n, iso, email, subject) {
  return { repo, sha: (n.toString(16) + 'a'.repeat(40)).slice(0, 40), date: iso, email, subject: subject || 'chore: x' };
}
const recs = [];
let n = 1;
for (let d = 1; d <= 20; d++) {
  const day = '2026-11-' + String(d).padStart(2, '0');
  recs.push(rec('alpha', n++, day + 'T02:15:00+08:00', ME, d % 3 ? 'fix: thing' : 'feat: thing'));
  recs.push(rec('beta', n++, day + 'T14:00:00+08:00', ME, 'fix: other'));
  if (d % 2) recs.push(rec('gamma', n++, day + 'T23:30:00+08:00', ME, 'feat: g'));
}
recs.push(rec('dormant', n++, '2026-10-01T10:00:00+08:00', ME, 'init'));
recs.push(rec('alpha', 999, '2026-11-05T03:00:00+08:00', 'stranger@example.com', 'secret: other person'));
recs.push(rec('alpha', 998, '2026-11-06T03:00:00+08:00', 'STRANGER@example.com', 'secret: other person'));
recs.push(Object.assign({}, recs[0])); // duplicate (same commit via two refs)

// --- consent gate ---------------------------------------------------------------
ok(throws(() => M.ownRecords(recs, [])), 'consent gate: no owner named → refuse to read');
const { own, othersDropped } = M.ownRecords(recs, [ME.toUpperCase()]);
ok(othersDropped === 2, 'consent gate: other people\'s commits dropped and counted (' + othersDropped + ')');
ok(own.every(r => r.email === ME), 'consent gate: only the owner\'s records pass');
ok(own.length === new Set(own.map(r => r.sha)).size, 'duplicate commits counted once');

// --- reading obeys its rules ----------------------------------------------------
const reading = M.read(own, { tz: 'Asia/Hong_Kong', now: '2026-12-06T00:00:00Z' });
ok(reading.claims.length >= 6, 'reading has claims across facets (' + reading.claims.length + ')');
reading.claims.forEach(c => {
  const p = M.claimProblems(c, reading.claims);
  ok(p.length === 0, 'claim ' + c.id + ' valid: ' + p.join('; '));
});
const ownShas = new Set(own.map(r => r.sha.slice(0, 12)));
ok(reading.claims.every(c => c.evidence.every(e => ownShas.has(e.sha))), 'every citation points at one of the owner\'s own commits');
ok(!JSON.stringify(reading).includes('secret: other person') && !JSON.stringify(reading).includes('stranger'), 'nothing of another person leaks into the reading');
ok(reading.claims.some(c => c.kind === 'interpretation'), 'fixture triggers at least one interpretation');
ok(FACETS_COVERED(reading, ['rhythm', 'focus', 'arc', 'blind-spot']), 'all four facets present for the fixture');
function FACETS_COVERED(r, fs_) { return fs_.every(f => r.claims.some(c => c.facet === f)); }
const peak = reading.claims.find(c => c.id === 'peak');
ok(peak && /Asia\/Hong_Kong/.test(peak.text), 'times read in the owner\'s timezone');
ok(reading.claims.find(c => c.id === 'quiet') && /dormant/.test(reading.claims.find(c => c.id === 'quiet').text), 'blind spot finds the project started then left quiet');
ok(M.read([], {}).claims.length === 0, 'no records → no claims (nothing invented)');

// claimProblems catches each broken rule
const obs = { id: 'o', facet: 'rhythm', kind: 'observation', text: 't', evidence: [{ repo: 'a', sha: 'abcdef123456', date: '2026-01-01T00:00:00Z' }] };
ok(M.claimProblems(obs, [obs]).length === 0, 'well-formed observation passes');
ok(M.claimProblems(Object.assign({}, obs, { evidence: [] }), []).length > 0, 'claim without evidence rejected');
ok(M.claimProblems(Object.assign({}, obs, { kind: 'fact' }), []).length > 0, 'unlabelled kind rejected');
ok(M.claimProblems(Object.assign({}, obs, { id: 'i', kind: 'interpretation' }), [obs]).length > 0, 'interpretation without restsOn rejected');
ok(M.claimProblems(Object.assign({}, obs, { id: 'i', kind: 'interpretation', restsOn: ['nope'] }), [obs]).length > 0, 'interpretation resting on unknown observation rejected');

// rendered reading labels every line
const md = M.render(reading, { othersDropped });
ok(/Private\./.test(md) && /consent gate/.test(md), 'rendered reading states privacy and the consent gate');
const bullets = md.split('\n').filter(l => /^- /.test(l));
ok(bullets.length === reading.claims.length && bullets.every(l => /^- \*\*(Observation|Interpretation):\*\*/.test(l)), 'every rendered line is labelled observation or interpretation');

// --- calendar source (ICS): parse, consent rule, time facet, merge ----------------
const BOSS = 'boss@example.com', STRANGER = 'stranger@example.com';
const ics = [
  'BEGIN:VCALENDAR', 'VERSION:2.0',
  // E1 weekly standup I organise, Mon+Wed 10:00 HKT, 6 instances, one EXDATE, one moved instance
  'BEGIN:VEVENT', 'UID:standup-1', 'DTSTART;TZID=Asia/Hong_Kong:20261102T100000', 'DTEND;TZID=Asia/Hong_Kong:20261102T110000',
  'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=6', 'EXDATE;TZID=Asia/Hong_Kong:20261104T100000',
  'ORGANIZER;CN=Me:mailto:' + ME, 'ATTENDEE;PARTSTAT=ACCEPTED:mailto:' + ME, 'ATTENDEE;CN=Stranger;PARTSTAT=ACCEPTED:mailto:' + STRANGER,
  'ATTENDEE;CUTYPE=ROOM;PARTSTAT=ACCEPTED:mailto:room-1@example.com', 'SUMMARY:SECRET-TITLE standup',
  'BEGIN:VALARM', 'TRIGGER:-PT10M', 'DESCRIPTION:alarm text', 'END:VALARM', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:standup-1', 'RECURRENCE-ID;TZID=Asia/Hong_Kong:20261109T100000',
  'DTSTART;TZID=Asia/Hong_Kong:20261109T150000', 'DTEND;TZID=Asia/Hong_Kong:20261109T160000',
  'ORGANIZER:mailto:' + ME, 'ATTENDEE;PARTSTAT=ACCEPTED:mailto:' + STRANGER, 'END:VEVENT',
  // E2 invitation I accepted; folded line, quoted CN with comma and colon
  'BEGIN:VEVENT', 'UID:review-2', 'DTSTART:20261103T060000Z', 'DTEND:20261103T073000Z',
  'ORGANIZER;CN="Boss, The: Big":mailto:' + BOSS,
  'ATTENDEE;CN="Me, Myself";PARTSTAT=ACCE', ' PTED:mailto:' + ME.toUpperCase(), 'SUMMARY:SECRET-TITLE review', 'END:VEVENT',
  // E3 declined, E4 tentative, E5 not invited, E7 cancelled, E12 organised but self-declined → all dropped
  'BEGIN:VEVENT', 'UID:declined-3', 'DTSTART:20261103T080000Z', 'DTEND:20261103T090000Z', 'ORGANIZER:mailto:' + BOSS, 'ATTENDEE;PARTSTAT=DECLINED:mailto:' + ME, 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:tentative-4', 'DTSTART:20261103T090000Z', 'DTEND:20261103T100000Z', 'ORGANIZER:mailto:' + BOSS, 'ATTENDEE;PARTSTAT=TENTATIVE:mailto:' + ME, 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:not-mine-5', 'DTSTART:20261103T090000Z', 'DTEND:20261103T100000Z', 'ORGANIZER:mailto:' + BOSS, 'ATTENDEE;PARTSTAT=ACCEPTED:mailto:' + STRANGER, 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:cancelled-7', 'DTSTART:20261104T090000Z', 'DTEND:20261104T100000Z', 'STATUS:CANCELLED', 'ORGANIZER:mailto:' + ME, 'ATTENDEE;PARTSTAT=ACCEPTED:mailto:' + STRANGER, 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:self-declined-12', 'DTSTART:20261104T110000Z', 'DTEND:20261104T120000Z', 'ORGANIZER:mailto:' + ME, 'ATTENDEE;PARTSTAT=DECLINED:mailto:' + ME, 'ATTENDEE;PARTSTAT=ACCEPTED:mailto:' + STRANGER, 'END:VEVENT',
  // E6 personal solo block, 2 h, no organiser
  'BEGIN:VEVENT', 'UID:focus-6', 'DTSTART:20261105T010000Z', 'DTEND:20261105T030000Z', 'SUMMARY:deep work', 'END:VEVENT',
  // E8 all-day, E9 future, E11 monthly rule (not expanded, counted once)
  'BEGIN:VEVENT', 'UID:allday-8', 'DTSTART;VALUE=DATE:20261106', 'DTEND;VALUE=DATE:20261107', 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:future-9', 'DTSTART:20270101T010000Z', 'DTEND:20270101T020000Z', 'ORGANIZER:mailto:' + ME, 'ATTENDEE;PARTSTAT=ACCEPTED:mailto:' + STRANGER, 'END:VEVENT',
  'BEGIN:VEVENT', 'UID:monthly-11', 'DTSTART:20261110T010000Z', 'DURATION:PT45M', 'RRULE:FREQ=MONTHLY', 'ORGANIZER:mailto:' + ME, 'ATTENDEE;PARTSTAT=ACCEPTED:mailto:' + STRANGER, 'END:VEVENT',
  // E13 four meetings on 2026-11-12 (heavy day); one runs during a commit below
  ...[1, 3, 5, 7].map(h => ['BEGIN:VEVENT', 'UID:busy-' + h, 'DTSTART:20261112T0' + h + '0000Z', 'DURATION:PT1H', 'ORGANIZER:mailto:' + BOSS, 'ATTENDEE;PARTSTAT=ACCEPTED:mailto:' + ME, 'END:VEVENT'].join('\r\n')),
  'END:VCALENDAR', ''].join('\r\n');
const NOW = '2026-12-06T00:00:00Z';
const parsed = M.parseICS(ics, 'work.ics', { tz: 'Asia/Hong_Kong', now: NOW });
const occ = uid => parsed.records.filter(r => r.uid === uid);
ok(occ('standup-1').length === 5, 'RRULE weekly BYDAY COUNT=6 minus EXDATE → 5 (incl. moved one): ' + occ('standup-1').length);
ok(occ('standup-1')[0].date === '2026-11-02T02:00:00.000Z', 'TZID wall time converted to UTC (10:00 HKT → 02:00Z)');
ok(occ('standup-1').some(r => r.date === '2026-11-09T07:00:00.000Z') && !occ('standup-1').some(r => r.date === '2026-11-09T02:00:00.000Z'), 'RECURRENCE-ID override replaces the original instance');
ok(occ('review-2').length === 1 && occ('review-2')[0].mins === 90 && occ('review-2')[0].attendees[0].partstat === 'ACCEPTED', 'folded lines and quoted params (comma, colon) parse');
ok(occ('busy-1')[0].mins === 60, 'DURATION gives the event length');
ok(!occ('allday-8').length && parsed.stats.allDay === 1, 'all-day events are skipped (a day marker, not time spent)');
ok(!occ('future-9').length && parsed.stats.future >= 1, 'future events are not behaviour yet: skipped');
ok(occ('monthly-11').length === 1 && parsed.stats.unexpanded === 1, 'unsupported repeat rule counted once and reported, never silently');
ok(!JSON.stringify(parsed.records).includes('alarm text'), 'VALARM content does not leak into the event');
// DST: a weekly 09:00 New York meeting keeps its wall time across the 2026-11-01 change
const dst = M.parseICS(['BEGIN:VEVENT', 'UID:ny', 'DTSTART;TZID=America/New_York:20261026T090000', 'DTEND;TZID=America/New_York:20261026T093000',
  'RRULE:FREQ=WEEKLY;COUNT=2', 'END:VEVENT'].join('\n'), 'ny.ics', { now: NOW });
ok(dst.records.map(r => r.date).join() === '2026-10-26T13:00:00.000Z,2026-11-02T14:00:00.000Z', 'DST-safe: 09:00 New York before and after the change: ' + dst.records.map(r => r.date).join());

// consent rule (the decision): organiser-not-declined, personal entry, or ACCEPTED invitation
const gate = M.ownRecords(parsed.records, [ME]);
const kept = new Set(gate.own.map(r => r.uid));
ok(kept.has('standup-1') && kept.has('review-2') && kept.has('focus-6') && kept.has('busy-1'), 'calendar gate keeps: organised by me, accepted invitation, personal block');
ok(['declined-3', 'tentative-4', 'not-mine-5', 'cancelled-7', 'self-declined-12'].every(u => !kept.has(u)), 'calendar gate drops: declined, tentative, not invited, cancelled, self-declined');
ok(gate.eventsDropped === 5 && gate.othersDropped === 0, 'dropped events are counted, not kept (' + gate.eventsDropped + ')');
ok(!JSON.stringify(gate.own).match(/stranger|boss|SECRET-TITLE|room-1/i), 'gate strips other people\'s emails and event titles; only a head-count leaves');
ok(gate.own.find(r => r.uid === 'standup-1').others === 1, 'head-count excludes the owner and rooms');
ok(throws(() => M.ownRecords(parsed.records, [])), 'calendar records also refuse without a named owner');
ok(M.ownRecords(parsed.records.concat(parsed.records), [ME]).own.length === gate.own.length, 'duplicate events (same uid + time) counted once');

// merged reading: git + calendar, cross-source only on the owner's own records
const commitInMeeting = rec('alpha', 4242, '2026-11-12T05:20:00Z', ME, 'feat: during a meeting');
const strangerInMeeting = rec('alpha', 4343, '2026-11-12T07:10:00Z', STRANGER, 'feat: not mine');
const merged = M.ownRecords(recs.concat([commitInMeeting, strangerInMeeting], parsed.records), [ME]);
const mr = M.read(merged.own, { tz: 'Asia/Hong_Kong', now: NOW });
mr.claims.forEach(c => { const p = M.claimProblems(c, mr.claims); ok(p.length === 0, 'merged claim ' + c.id + ' valid: ' + p.join('; ')); });
ok(['meet-load', 'meet-hours', 'heavy-days', 'organised', 'focus-blocks'].every(id => mr.claims.some(c => c.id === id && c.facet === 'time')), 'time facet: meeting load, time of day, heavy days, organised share, focus blocks');
ok(mr.claims.some(c => c.facet === 'rhythm') && mr.events === gate.own.length && mr.commits === merged.own.length - gate.own.length, 'one reading holds both sources');
const during = mr.claims.find(c => c.id === 'during');
const meetWin = gate.own.filter(r => r.others > 0).map(r => [Date.parse(r.date), Date.parse(r.end)]);
const expectDuring = merged.own.filter(r => r.source !== 'calendar' && meetWin.some(([a, b]) => a <= Date.parse(r.date) && Date.parse(r.date) < b));
ok(expectDuring.some(r => r.sha === commitInMeeting.sha) && during && during.text.startsWith(expectDuring.length + ' of ') &&
  during.evidence.some(e => e.sha) && during.evidence.some(e => e.uid) && !during.evidence.some(e => e.sha === strangerInMeeting.sha.slice(0, 12)),'cross-source: commit during an owner\'s meeting cites both records; the stranger\'s commit is not counted');
const ownCal = new Set(gate.own.map(r => r.uid + '|' + r.date));
ok(mr.claims.every(c => c.evidence.every(e => e.sha ? ownShas.has(e.sha) || e.sha === commitInMeeting.sha.slice(0, 12) : ownCal.has(e.uid + '|' + e.date))), 'every citation points at one of the owner\'s own commits or events');
ok(!JSON.stringify(mr).match(/stranger|boss|SECRET-TITLE/i), 'nothing of another person leaks into the merged reading');
ok(M.read(gate.own, { tz: 'Asia/Hong_Kong', now: NOW }).claims.every(c => c.facet === 'time'), 'calendar-only reading works (no git source needed)');
const heavyOnly = M.read([0, 1, 2, 3].map(i => ({ source: 'calendar', cal: 'w.ics', uid: 'm' + i, date: '2026-11-12T0' + (2 * i) + ':00:00.000Z', end: '2026-11-12T0' + (2 * i + 1) + ':00:00.000Z', mins: 60, others: 2, organised: false })), { tz: 'UTC', now: NOW });
ok(heavyOnly.claims.some(c => c.id === 'i-unguarded' && c.kind === 'interpretation' && c.restsOn.includes('heavy-days')), 'interpretation fires past its threshold and names what it rests on');
ok(M.claimProblems(Object.assign({}, obs, { evidence: [{ cal: 'w.ics', uid: 'x', date: '2026-01-01T00:00:00Z' }] }), []).length === 0, 'calendar evidence (cal + uid + date) accepted');
ok(M.claimProblems(Object.assign({}, obs, { evidence: [{ cal: 'w.ics', date: '2026-01-01T00:00:00Z' }] }), []).length > 0, 'calendar evidence without a uid rejected');
const mmd = M.render(mr, { othersDropped: merged.othersDropped, eventsDropped: merged.eventsDropped });
ok(/## time/.test(mmd) && /cal:work\.ics#standup-1 \d{4}-\d\d-\d\d/.test(mmd) && /5 events you did not organise or accept were dropped/.test(mmd), 'rendered reading cites events and states the calendar consent gate');
ok(/commits by other people were dropped/.test(mmd), 'rendered reading still states the git consent gate');

// --- owner feedback (step 3): answers keyed on stable claim identity, learning shown ------
const fresh = M.learn(mr, []);
ok(fresh.claims.every(c => /^[0-9a-f]{16}$/.test(c.key)) && new Set(fresh.claims.map(c => c.key)).size === fresh.claims.length, 'every claim gets a distinct stable key');
ok(M.learn(M.read(merged.own, { tz: 'Asia/Hong_Kong', now: NOW }), []).claims.map(c => c.key).join() === fresh.claims.map(c => c.key).join(), 'same records → same claim keys (stable identity across readings)');
const lateC = fresh.claims.find(c => c.id === 'late');
ok(M.claimKey(lateC) !== M.claimKey(Object.assign({}, lateC, { evidence: lateC.evidence.slice(1) })), 'key changes when the cited evidence changes');
ok(M.claimKey(lateC) !== M.claimKey(Object.assign({}, lateC, { facet: 'focus' })), 'key changes when the facet changes');
const fmd = M.render(fresh, {});
ok((fmd.match(/your answer: \[ \] true · \[ \] not-me <!-- om:claim /g) || []).length === fresh.claims.length && /No answers stored yet/.test(fmd), 'every rendered line carries blank answer boxes');
ok(M.parseAnswers(fmd).answers.length === 0 && M.parseAnswers(fmd).skipped === fresh.claims.length, 'untouched boxes = skip (nothing stored)');
// owner ticks: late → not-me, i-late → true
const tick = (md, id, a) => md.split('\n').map(l => l.includes('"id":"' + id + '"') ? l.replace('[ ] ' + a, '[x] ' + a) : l).join('\n');
const ticked = tick(tick(fmd, 'late', 'not-me'), 'i-late', 'true');
const pa = M.parseAnswers(ticked);
ok(pa.answers.length === 2 && pa.answers.find(a => a.id === 'late').answer === 'not-me' && pa.answers.find(a => a.key === fresh.claims.find(c => c.id === 'i-late').key).answer === 'true', 'ticked boxes parse to answers keyed on the claim');
ok(throws(() => M.parseAnswers(tick(tick(fmd, 'late', 'not-me'), 'late', 'true'))), 'both boxes ticked on one line → refused loudly, nothing stored');
let store = M.mergeAnswers([], pa.answers, '2026-12-01T09:00:00Z');
ok(store.added === 2 && store.store.every(a => a.date === '2026-12-01'), 'answers stored with the day they were given');
ok(M.mergeAnswers(store.store, pa.answers, '2026-12-09T00:00:00Z').store.every(a => a.date === '2026-12-01'), 're-importing the same answers keeps their first date');
// next reading: the same lines are known as judged; one not-me alone does not hold anything back
const r2 = M.learn(mr, store.store);
ok(r2.claims.find(c => c.id === 'late').judged.answer === 'not-me' && !r2.claims.find(c => c.id === 'late').held, 'a later reading knows the line was judged; one not-me is not yet a pattern');
const r2md = M.render(r2, {});
ok(/you answered not-me on 2026-12-01/.test(r2md) && /\[x\] not-me <!-- om:claim \{"key":"[0-9a-f]+","id":"late"/.test(r2md), 'judged line shows the earlier answer, box pre-ticked');
ok(r2.claims.find(c => c.id === 'i-late').confirmed && /\*\*You confirmed this kind of reading before\.\*\* /.test(r2md) && /confidence raised because you marked this interpretation \(i-late\) true on 2026-12-01/.test(r2md), 'interpretation marked true raises its wording, and says why');
// a second not-me on the same kind (different evidence, later reading) → held back, visibly
const other = { key: 'ffffffffffffffff', id: 'late', facet: 'rhythm', kind: 'observation', answer: 'not-me', date: '2026-12-05' };
const r3 = M.learn(mr, store.store.concat([other]));
const r3md = M.render(r3, {});
const lateLine = r3md.split('\n').findIndex(l => /% of your commits \(\d+\) are made between 00:00 and 05:00/.test(l));
const heldAt = r3md.indexOf('## held back');
ok(r3.claims.find(c => c.id === 'late').held && heldAt > -1 && r3md.split('\n').findIndex(l => l === '## held back') < lateLine, 'kind marked not-me twice is demoted to the held-back section (shown last)');
ok(/held back because you marked this kind of line \(late\) not-me on 2026-12-01 and 2026-12-05\./.test(r3md) && /1 held back/.test(r3md), 'demotion is visible: the reason and dates are on the line, and counted in the header');
ok(r3md.split('\n').filter(l => /^- /.test(l)).length === r3.claims.length, 'no silent filtering: every claim still rendered, held ones included');
ok(r3.claims.every(c => M.claimProblems(c, r3.claims).length === 0), 'claims stay valid after learning (evidence, labels, restsOn)');
const back = M.learn(mr, store.store.concat([other], [0, 1, 2].map(i => ({ key: 'e' + i + 'eeeeeeeeeeeeee', id: 'late', facet: 'rhythm', kind: 'observation', answer: 'true', date: '2026-12-06' }))));
ok(!back.claims.find(c => c.id === 'late').held, 'answering true again brings a kind back');
ok(!M.learn(mr, [other, Object.assign({}, other, { key: 'eeee', id: 'peak' })]).claims.some(c => c.held), 'one not-me per kind never holds back');
// consent gate unchanged by answers: answers cannot add records, claims or other people
const injected = M.learn(mr, [{ key: 'x', id: 'stranger@example.com', facet: 'time', kind: 'observation', answer: 'true', date: '2026-12-01' }]);
ok(injected.claims.length === mr.claims.length && !JSON.stringify(injected).match(/stranger/i), 'answers never add claims or people to a reading');
ok(throws(() => M.ownRecords(merged.own, [])), 'consent gate unchanged: still refuses without a named owner');
// answers stay private: local-only code path, never in a git tree, owner-only file
const src = fs.readFileSync(path.join(__dirname, 'mirror.js'), 'utf8');
ok(!/require\(['"](node:)?(https?|net|tls|dgram|http2|dns|undici)['"]\)|\bimport\s*\(|\bfetch\(|XMLHttpRequest|WebSocket|EventSource/.test(src), 'mirror.js has no network code: answers and readings are never sent anywhere');
ok(throws(() => M.safeAnswersDir(path.join(__dirname, 'answers'))), 'refuses to keep answers inside this repo');
ok(/\.openmirror\/answers$/.test(M.safeAnswersDir()), 'default answers home is ~/.openmirror/answers');
const atmp = fs.mkdtempSync(path.join(os.tmpdir(), 'om-ans-'));
const adir = path.join(atmp, 'answers');
M.saveAnswers(adir, store.store);
ok((fs.statSync(path.join(adir, 'answers.json')).mode & 0o077) === 0 && (fs.statSync(adir).mode & 0o077) === 0, 'answers file and folder readable by the owner only');
ok(M.loadAnswers(adir).length === 2 && M.loadAnswers(path.join(atmp, 'none')).length === 0, 'answers load back; no store → no answers');
fs.writeFileSync(path.join(adir, 'answers.json'), '{broken');
ok(throws(() => M.loadAnswers(adir)), 'a corrupt answers file fails loudly (never silently ignored)');
fs.rmSync(atmp, { recursive: true, force: true });

// --- notes and journals (step 4): consent gate, learn + love facets, citations, privacy ----------
// Fixture: other people appear as @Mention, an email, a quoted line, a blockquote, a fenced paste and
// a mail header. None of their names or words may pass the gate; only counts.
const SECRET = ['Alice', 'Bob', 'Carol', 'alice@friends.example', 'QUOTED-SECRET', 'PASTED-SECRET', 'FENCE-SECRET', 'HEADER-SECRET', 'PRIVATE-SENTENCE'];
const journal = [
  '---', 'title: journal', 'author: someone', '---',
  '## 2026-10-01', 'PRIVATE-SENTENCE learning #rust today. Why do lifetimes exist?', 'A: they track borrows.',
  'Dinner with @Alice, I love how she listens. #family', '> QUOTED-SECRET she said this', '> second quoted line',
  '## 2026-10-02', 'More #rust. What is Pin?', 'Called @Bob, worried about him. #family', 'He said "QUOTED-SECRET words" to me.',
  '```', 'FENCE-SECRET pasted log', '```',
  '## 2026-10-08', '#rust again, and #piano. How do traits differ from interfaces?', 'Grateful for @Alice. #family',
  'Mail from alice@friends.example arrived.', 'From: HEADER-SECRET <x@y.z>',
  '## 2026-10-20', '#rust: async. Is tokio needed?', 'Miss @Alice. #alice is my tag for her.',
  '## 2026-11-15', '#piano scales. Why is my left hand slow?', 'Thought about @Carol and @Alice.',
  '## 2026-11-25', 'Plain day, #gardening once. Should I move the tomatoes?', '- [x] Did I water them?', 'Met @Alice again.',
  '## 2026-11-30', 'Quiet. #piano', 'Saw @Alice.',
].join('\n');
const nTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'om-notes-'));
const nDir = path.join(nTmp, 'journal');
fs.mkdirSync(path.join(nDir, 'people'), { recursive: true });
fs.writeFileSync(path.join(nDir, 'journal.md'), journal);
fs.writeFileSync(path.join(nDir, 'people', 'alice-birthday-2026-11-02.txt'), 'Bought a gift for @Alice. Love her. #family\n');
fs.writeFileSync(path.join(nDir, 'skip.png'), 'not a note');
fs.mkdirSync(path.join(nDir, '.obsidian'));
fs.writeFileSync(path.join(nDir, '.obsidian', 'hidden.md'), '## 2026-10-01\n@Hidden secret #hidden\n');
const rawNotes = M.readNotes(nDir, { tz: 'Asia/Hong_Kong' });
ok(rawNotes.length === 8 && rawNotes.every(r => r.source === 'notes'), 'notes: dated headings split a journal into entries; .md and .txt read, hidden folders and other files skipped (' + rawNotes.length + ')');
ok(rawNotes.find(r => /alice-birthday/.test(r.note)).date.slice(0, 10) === '2026-11-02', 'notes: a date in the file name dates the note');
ok(rawNotes[0].date === '2026-10-01T04:00:00.000Z', 'notes: a day-only date sits at noon in the owner\'s timezone');
ok(throws(() => M.readNotes(path.join(nTmp, 'missing'))) && throws(() => M.readNotes(path.join(nDir, 'people', 'alice-birthday-2026-11-02.txt'))), 'notes: a missing folder or a file instead of a folder fails loudly');
const emptyDir = path.join(nTmp, 'empty'); fs.mkdirSync(emptyDir);
ok(throws(() => M.readNotes(emptyDir)), 'notes: a folder with no notes fails loudly (no silent empty source)');
// real-world shapes (found dogfooding): a date mid-heading, a heading inside a code fence, inline code, colours
const odd = M.parseNotes(['# Plan for launch (2026-11-01)', 'Body #design- and color #fff, `#notatag @types/node`, see https://x.io/@user.', '```', '## 2026-11-02 not a heading', '```', '## 2026-11-03 Tue', 'Real entry #design?'].join('\n'), 'n/plan-2026-10-30.md', { tz: 'UTC' });
ok(odd.length === 2 && odd[0].date.slice(0, 10) === '2026-10-30' && odd[1].date.slice(0, 10) === '2026-11-03', 'notes: only a heading that starts with a date opens an entry; none inside a code fence (' + odd.map(e => e.date.slice(0, 10)).join() + ')');
const oddG = M.ownRecords(odd, [ME]).own;
ok(oddG[0].tags.join() === 'design' && !oddG[0].people.length, 'notes: trailing dash trimmed; #fff colour, inline code and URL @paths are neither topics nor people: ' + oddG[0].tags.join());
// consent gate for notes
const ng = M.ownRecords(rawNotes, [ME]);
const ngJson = JSON.stringify(ng);
ok(SECRET.every(s => !ngJson.toLowerCase().includes(s.toLowerCase())), 'notes gate: no other person\'s name, email, quoted, pasted or private sentence passes (only counts)');
ok(ng.own.every(r => r.text === undefined && r.lines === undefined), 'notes gate: no note text leaves the gate');
ok(ng.notesDropped.people === 3, 'notes gate: people counted as opaque ids, names dropped (' + ng.notesDropped.people + ')');
ok(ng.notesDropped.emails === 1 && ng.notesDropped.passages === 4, 'notes gate: quoted / pasted passages and emails dropped and counted (' + ng.notesDropped.passages + ' passages, ' + ng.notesDropped.emails + ' emails)');
ok(!ng.own.some(r => r.tags.includes('alice')) && ng.own.some(r => r.tags.includes('rust')), 'notes gate: a #tag that is also someone\'s @name is treated as a person, other tags pass as the owner\'s labels');
ok(ng.own.some(r => r.note === 'journal/people/@…-birthday-2026-11-02.txt'), 'notes gate: a file name carrying a person\'s name is cited with the name masked');
ok(throws(() => M.ownRecords(rawNotes, [])), 'notes gate: still refuses without a named owner');
ok(M.ownRecords(rawNotes.concat(rawNotes), [ME]).own.length === ng.own.length, 'notes: duplicate entries counted once');
// reading: learn + love facets
const nr = M.read(ng.own, { tz: 'Asia/Hong_Kong', now: NOW });
nr.claims.forEach(c => { const p = M.claimProblems(c, nr.claims); ok(p.length === 0, 'notes claim ' + c.id + ' valid: ' + p.join('; ')); });
ok(['note-topics', 'note-return', 'note-questions'].every(id => nr.claims.some(c => c.id === id && c.facet === 'learn')), 'learn facet: topics, returning, questions asked vs answered');
ok(['people', 'care', 'care-arc', 'care-what'].every(id => nr.claims.some(c => c.id === id && c.facet === 'love')), 'love facet: people (counts), care, how care changes, what care sits beside');
const qc = nr.claims.find(c => c.id === 'note-questions');
ok(qc && /asked yourself 7 questions[^.]*marked 2 answered/.test(qc.text), 'questions: an `A:` next line or a ticked box marks a question answered: ' + (qc && qc.text));
ok(/#rust/.test(nr.claims.find(c => c.id === 'note-topics').text) && /#rust: 4 days/.test(nr.claims.find(c => c.id === 'note-return').text), 'learn: names your own topics and how often you came back');
ok(/3 people/.test(nr.claims.find(c => c.id === 'people').text), 'love: counts people, never names them');
ok(nr.claims.some(c => c.id === 'i-care-one' && c.kind === 'interpretation' && c.restsOn.includes('people')), 'love interpretation fires past its threshold and names what it rests on');
ok(nr.claims.filter(c => c.kind === 'interpretation').every(c => /Worth asking/.test(c.text)), 'interpretations are phrased as questions');
const fileLines = {};
for (const f of M.noteFiles(nDir)) fileLines[path.join('journal', path.relative(nDir, f)).split(path.sep).join('/')] = fs.readFileSync(f, 'utf8').split('\n');
const unmask = n => n.replace('@…', 'alice');
ok(nr.claims.every(c => c.evidence.every(e => !e.note || (fileLines[unmask(e.note)] && e.line >= 1 && e.line <= fileLines[unmask(e.note)].length && !isNaN(Date.parse(e.date))))), 'note citations are valid: file exists in the named folder, line inside it, date set');
const careC = nr.claims.find(c => c.id === 'care');
ok(careC.evidence.every(e => /love|worried|grateful|miss|love/i.test(fileLines[unmask(e.note)][e.line - 1])), 'care citations point at the very line carrying the word of care');
ok(qc.evidence.length === 3 && qc.evidence.every(e => /\?\s*$/.test(fileLines[unmask(e.note)][e.line - 1])), 'question citations point at the very line asking the question');
ok(nr.claims.find(c => c.id === 'people').evidence.every(e => /^## \d{4}-\d\d-\d\d|@/.test(fileLines[unmask(e.note)][e.line - 1])), 'entry citations point at the entry\'s dated heading (or the note\'s own line)');
ok(!JSON.stringify(nr).match(/alice|bob|carol|SECRET|PRIVATE-SENTENCE/i), 'nothing of another person, and no note sentence, leaks into the reading');
ok(M.claimProblems(Object.assign({}, obs, { evidence: [{ note: 'j/a.md', line: 3, date: '2026-01-01T00:00:00Z' }] }), []).length === 0, 'note evidence (file + line + date) accepted');
ok(M.claimProblems(Object.assign({}, obs, { evidence: [{ note: 'j/a.md', date: '2026-01-01T00:00:00Z' }] }), []).length > 0 &&
  M.claimProblems(Object.assign({}, obs, { evidence: [{ note: 'j/a.md', line: 0, date: '2026-01-01T00:00:00Z' }] }), []).length > 0, 'note evidence without a valid line rejected');
// thresholds: open questions and fading care
const many = [1, 2, 3, 4, 5, 6].map(i => ({ source: 'notes', note: 'j/q.md', line: i, date: '2026-0' + (i < 4 ? 1 : 9) + '-1' + i + 'T04:00:00.000Z', words: 5,
  tags: [], people: [], questions: [{ line: i, answered: false }], care: i < 5 ? [i] : [] }));
const mr2 = M.read(many, { tz: 'UTC', now: NOW });
ok(mr2.claims.some(c => c.id === 'i-open' && c.restsOn[0] === 'note-questions'), 'open-questions interpretation fires at 5+ questions under 30% answered');
ok(mr2.claims.some(c => c.id === 'i-care-fade') && /first half of your notes holds 3 entries written with care and the second half 1/.test(mr2.claims.find(c => c.id === 'care-arc').text), 'fading care is counted half against half, and the interpretation fires');
ok(!M.read(many.slice(0, 2), { tz: 'UTC', now: NOW }).claims.some(c => c.kind === 'interpretation'), 'below thresholds: no interpretation (observations only)');
const few = M.read(many.slice(1, 3), { tz: 'UTC', now: NOW }).claims.find(c => c.id === 'note-questions');
ok(few && few.evidence.map(e => e.line).join() === '2,3', 'few records: each question cites its own line (' + (few && few.evidence.map(e => e.line).join()) + ')');
// merged with git + calendar; feedback (step 3) works on the new lines
const all3 = M.ownRecords(recs.concat(parsed.records, rawNotes), [ME]);
const r4 = M.read(all3.own, { tz: 'Asia/Hong_Kong', now: NOW });
ok(['rhythm', 'time', 'learn', 'love'].every(f => r4.claims.some(c => c.facet === f)) && r4.notes === nr.notes, 'one reading holds git, calendar and notes');
const l4 = M.learn(r4, []);
const md4 = M.render(l4, { othersDropped: all3.othersDropped, eventsDropped: all3.eventsDropped, notesDropped: all3.notesDropped });
ok(/## learn/.test(md4) && /## love/.test(md4) && /note:journal\/journal\.md:\d+ 2026-10-\d\d/.test(md4), 'rendered reading has learn and love sections citing note file:line and date');
ok(/your own notes \(8 entries[^)]*4 quoted or pasted passages and 1 email addresses were dropped, and 3 people were counted, never named/.test(md4), 'rendered reading states the notes consent gate with its counts');
ok(/## bridges/.test(md4) && /OpenAcademy/.test(md4) && /OpenLove/.test(md4) && /never copied to any server/.test(md4), 'reading names the bridges as a hand-off, never a copy');
ok(!/alice|bob|carol|SECRET|PRIVATE-SENTENCE/i.test(md4.replace(/@…/g, '')), 'rendered reading: no other person\'s name and no note sentence');
const b4 = md4.split('\n').filter(l => /^- /.test(l));
ok(b4.length === l4.claims.length && b4.every(l => /^- \*\*(Observation|Interpretation):\*\*/.test(l)), 'every learn/love line is labelled and rendered');
ok((md4.match(/your answer: \[ \] true · \[ \] not-me <!-- om:claim /g) || []).length === l4.claims.length, 'step 3 kept: every new line has answer boxes');
const tick4 = tick(tick(md4, 'people', 'not-me'), 'i-care-one', 'true');
const st4 = M.mergeAnswers([], M.parseAnswers(tick4).answers, '2026-12-07T00:00:00Z').store;
const l4b = M.learn(r4, st4.concat([{ key: 'abababababababab', id: 'people', facet: 'love', kind: 'observation', answer: 'not-me', date: '2026-12-08' }]));
ok(l4b.claims.find(c => c.id === 'people').held && l4b.claims.find(c => c.id === 'i-care-one').confirmed, 'step 3 learns from true / not-me on love lines (held back, confirmed)');
ok(M.learn(r4, []).claims.map(c => c.key).join() === M.learn(M.read(M.ownRecords(recs.concat(parsed.records, M.readNotes(nDir, { tz: 'Asia/Hong_Kong' })), [ME]).own, { tz: 'Asia/Hong_Kong', now: NOW }), []).claims.map(c => c.key).join(), 'note claim keys stable across readings');
// end to end: --notes writes a private reading, no names, owner-only; refuses inside a git tree
const nOut = path.join(nTmp, 'out');
execFileSync(process.execPath, [path.join(__dirname, 'mirror.js'), '--me', ME, '--tz', 'Asia/Hong_Kong', '--out', nOut, '--answers', path.join(nTmp, 'ans'), '--notes', nDir], { stdio: 'pipe' });
const nf = fs.readdirSync(nOut);
const nBody = nf.length === 1 ? fs.readFileSync(path.join(nOut, nf[0]), 'utf8') : '';
ok(/## learn/.test(nBody) && /## love/.test(nBody) && !/alice|bob|carol|SECRET|PRIVATE-SENTENCE/i.test(nBody.replace(/@…/g, '')), 'end-to-end: --notes reading has learn and love, nobody else in it');
ok(nf.length === 1 && (fs.statSync(path.join(nOut, nf[0])).mode & 0o077) === 0, 'end-to-end: notes reading is owner-only');
ok(throws(() => execFileSync(process.execPath, [path.join(__dirname, 'mirror.js'), '--out', nOut, '--notes', nDir], { stdio: 'pipe' })), 'CLI with only --notes and no --me refuses (consent gate)');
ok(throws(() => execFileSync(process.execPath, [path.join(__dirname, 'mirror.js'), '--me', ME, '--out', nOut, '--notes', emptyDir], { stdio: 'pipe' })), 'CLI fails loudly on an empty notes folder');
let nRefused = false;
try { execFileSync(process.execPath, [path.join(__dirname, 'mirror.js'), '--me', ME, '--out', path.join(__dirname, 'readings'), '--notes', nDir], { stdio: 'pipe' }); }
catch (e) { nRefused = /refusing/.test(String(e.stderr)); }
ok(nRefused, 'CLI refuses to write a notes reading inside a git repo');
fs.rmSync(nTmp, { recursive: true, force: true });

// --- privacy: reading never lands in a repo ------------------------------------
ok(throws(() => M.safeOutDir(path.join(__dirname, 'readings'))), 'refuses to write a reading inside this repo');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'om-'));
ok(!throws(() => M.safeOutDir(path.join(tmp, 'r'))), 'allows a private dir outside any git tree');
// end-to-end on a throwaway repo
const repo = path.join(tmp, 'repo');
fs.mkdirSync(repo);
const g = (args, env) => execFileSync('git', ['-C', repo].concat(args), { env: Object.assign({}, process.env, env), stdio: 'pipe' });
g(['init', '-q']);
g(['commit', '-q', '--allow-empty', '-m', 'feat: mine'], { GIT_AUTHOR_NAME: 'Me', GIT_AUTHOR_EMAIL: ME, GIT_COMMITTER_NAME: 'Me', GIT_COMMITTER_EMAIL: ME });
g(['commit', '-q', '--allow-empty', '-m', 'fix: theirs'], { GIT_AUTHOR_NAME: 'X', GIT_AUTHOR_EMAIL: 'x@example.com', GIT_COMMITTER_NAME: 'X', GIT_COMMITTER_EMAIL: 'x@example.com' });
const outDir = path.join(tmp, 'out');
const res = execFileSync(process.execPath, [path.join(__dirname, 'mirror.js'), '--me', ME, '--out', outDir, repo], { encoding: 'utf8' });
const files = fs.readdirSync(outDir);
ok(files.length === 1 && /-work\.md$/.test(files[0]), 'CLI writes one reading file: ' + res.trim());
const st = fs.statSync(path.join(outDir, files[0]));
ok((st.mode & 0o077) === 0, 'reading file is readable by its owner only (mode ' + (st.mode & 0o777).toString(8) + ')');
const body = fs.readFileSync(path.join(outDir, files[0]), 'utf8');
ok(!/theirs/.test(body) && /1 commits by other people were dropped/.test(body), 'end-to-end: the other author\'s commit never reaches the reading');
let refused = false;
try { execFileSync(process.execPath, [path.join(__dirname, 'mirror.js'), '--me', ME, '--out', path.join(repo, 'r'), repo], { stdio: 'pipe' }); }
catch (e) { refused = /refusing/.test(String(e.stderr)); }
ok(refused, 'CLI refuses --out inside a git repo');
ok(throws(() => execFileSync(process.execPath, [path.join(__dirname, 'mirror.js'), '--out', outDir, repo], { stdio: 'pipe' })), 'CLI without --me refuses (consent gate)');
// end-to-end with a calendar export beside the repo
const icsFile = path.join(tmp, 'work.ics');
fs.writeFileSync(icsFile, ics);
const outDir2 = path.join(tmp, 'out2');
execFileSync(process.execPath, [path.join(__dirname, 'mirror.js'), '--me', ME, '--tz', 'Asia/Hong_Kong', '--out', outDir2, '--ics', icsFile, repo], { encoding: 'utf8', stdio: 'pipe' });
const f2 = fs.readdirSync(outDir2);
const body2 = f2.length === 1 ? fs.readFileSync(path.join(outDir2, f2[0]), 'utf8') : '';
ok(/## time/.test(body2) && /cal:work\.ics#/.test(body2) && !/stranger|boss|SECRET-TITLE/i.test(body2), 'end-to-end: --ics merges the calendar into the private reading, nobody else in it');
ok((fs.statSync(path.join(outDir2, f2[0])).mode & 0o077) === 0, 'merged reading file is owner-only');
ok(throws(() => execFileSync(process.execPath, [path.join(__dirname, 'mirror.js'), '--me', ME, '--out', outDir2, '--ics', path.join(tmp, 'missing.ics')], { stdio: 'pipe' })), 'CLI fails loudly on an unreadable calendar file (no silent empty source)');
ok(throws(() => execFileSync(process.execPath, [path.join(__dirname, 'mirror.js'), '--out', outDir2, '--ics', icsFile], { stdio: 'pipe' })), 'CLI with only --ics and no --me refuses (consent gate)');
// end-to-end answer loop: reading → tick → `answer` → next reading shows the answer
const ansDir = path.join(tmp, 'answers');
const readCli = o => { execFileSync(process.execPath, [path.join(__dirname, 'mirror.js'), '--me', ME, '--tz', 'Asia/Hong_Kong', '--out', o, '--answers', ansDir, '--ics', icsFile, repo], { stdio: 'pipe' }); return fs.readFileSync(path.join(o, fs.readdirSync(o)[0]), 'utf8'); };
const first = readCli(path.join(tmp, 'r1'));
const firstFile = path.join(tmp, 'r1', fs.readdirSync(path.join(tmp, 'r1'))[0]);
const firstIds = (first.match(/"id":"([^"]+)"/g) || []).map(s => s.slice(6, -1));
const tickId = firstIds[0];
fs.writeFileSync(firstFile, tick(first, tickId, 'not-me'));
const ansOut = execFileSync(process.execPath, [path.join(__dirname, 'mirror.js'), 'answer', firstFile, '--answers', ansDir], { encoding: 'utf8' });
ok(/1 new/.test(ansOut) && (fs.statSync(path.join(ansDir, 'answers.json')).mode & 0o077) === 0, 'CLI `answer` stores the ticked line, owner-only: ' + ansOut.trim());
const second = readCli(path.join(tmp, 'r2'));
ok(/you answered not-me on \d{4}-\d\d-\d\d/.test(second) && /Your earlier answers: 1 stored; 1 line here already judged/.test(second), 'CLI: the next reading knows which line was already judged');
let ansRefused = false;
try { execFileSync(process.execPath, [path.join(__dirname, 'mirror.js'), 'answer', firstFile, '--answers', path.join(repo, 'a')], { stdio: 'pipe' }); }
catch (e) { ansRefused = /refusing/.test(String(e.stderr)); }
ok(ansRefused && !fs.existsSync(path.join(repo, 'a')), 'CLI `answer` refuses to store answers inside a git repo');
fs.rmSync(tmp, { recursive: true, force: true });

// --- repo hygiene: no reading is tracked ---------------------------------------
const ignore = fs.readFileSync(path.join(__dirname, '.gitignore'), 'utf8');
ok(/^readings\/$/m.test(ignore) && /^\*-work\.md$/m.test(ignore), '.gitignore fences reading files');
let tracked = [];
try { tracked = execFileSync('git', ['-C', __dirname, 'ls-files'], { encoding: 'utf8' }).split('\n'); } catch (e) {}
ok(!tracked.some(f => /-work\.md$|^readings\//.test(f)), 'no reading file is tracked in git');

// --- public page: method yes, content never; STATUS current ---------------------
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const status = (/<span class="status" id="status" data-en="([^"]+)"/.exec(page) || [])[1] || '';
ok(status && !/first release in preparation/.test(status), 'STATUS updated past founding: ' + status);
ok(/id="method"/.test(page) && /Consent gate/.test(page) && /Founding brief/.test(page), 'page shows the founding brief and method');
ok(/<ol id="roadmap">(\s*<li[^>]*>[^<]+<\/li>){3,}/.test(page), 'ROADMAP lists real steps');
ok(!/Roadmap — founding brief in preparation/.test(page), 'placeholder roadmap removed');
ok(!/OpenMirror reading — how you work/.test(page) && !/\b[a-z0-9-]+@[0-9a-f]{12}\b/.test(page), 'page carries no reading output or commit citations');
ok(!/cal:[^\s"#<]+#\S/.test(page) && !/BEGIN:VEVENT|ATTENDEE[;:]/.test(page), 'page carries no calendar citations or calendar data');
ok(/calendar/i.test(status), 'STATUS names the calendar source: ' + status);
ok(/<li data-en="Second source[^"]*Shipped/.test(page), 'ROADMAP marks step 2 (calendar) shipped');
ok(/<li data-en="Your answer back[^"]*Shipped/.test(page), 'ROADMAP marks step 3 (owner feedback) shipped');
ok(/<li data-en="Journals and notes[^"]*Shipped/.test(page), 'ROADMAP marks step 4 (notes: learn, love) shipped');
ok(/<li data-en="Open to everyone[^"]*Shipped/.test(page) && /Step 5 shipped/.test(status) && /notes/i.test(status), 'ROADMAP and STATUS mark step 5 (open to everyone) shipped: ' + status);
ok(/Next: a fourth source/.test(status) && /<li data-en="Fourth source: the messages you sent/.test(page), 'STATUS and ROADMAP name the next step (messages you sent)');
ok(/id="bridges" data-en="(?=[^"]*OpenAcademy)(?=[^"]*OpenLove)(?=[^"]*never a copy of your notes on a server)/.test(page) && /href="https:\/\/openacademy\.dawnstudio\.app\/"/.test(page) && /href="https:\/\/openlove\.dawnstudio\.app\/"/.test(page), 'page names the bridges (OpenAcademy, OpenLove) as a hand-off, never a copy');
ok(/seven facets \(rhythm, focus, arc, blind spots, time, learn, love\)/.test(page) && /A note counts when it sits in the folder you name/.test(page), 'page states the seven facets and the notes consent rule');
ok(!/note:[^\s"<]+:\d+/.test(page) && !/## (learn|love)\b/.test(page), 'page carries no note citations or reading sections');
ok(/<li data-en="Answer: [^"]*not-me[^"]*" data-zh="回應：/.test(page), 'page method explains the answer step');
ok(!/om:claim|answers\.json"?\s*[:{[]/.test(page) && !/you answered (true|not-me) on/.test(page), 'page carries no answers or answer markers');
ok(/property="og:image" content="https:\/\/openmirror\.dawnstudio\.app\/og\.png"/.test(page) && fs.existsSync(path.join(__dirname, 'og.png')), 'media card present');
ok(/searchParams\.get\('lang'\)==='zh'|get\('lang'\)==='zh'/.test(page), 'language is URL state (?lang=zh)');
const enCount = (page.match(/data-en="/g) || []).length, zhCount = (page.match(/data-zh="/g) || []).length;
ok(enCount === zhCount, 'every EN string has a 繁中 twin (' + enCount + '/' + zhCount + ')');
ok(!/[们这说时对发经过问题视频默认数据库]/.test(page), 'no Simplified characters on the page');
const brief = fs.readFileSync(path.join(__dirname, 'BRIEF.md'), 'utf8');
ok(/Iron rules/.test(brief) && /Roadmap/.test(brief), 'BRIEF.md has rules and roadmap');
ok(/Owner feedback \(step 3\)/.test(brief) && /answers\.json/.test(brief) && /held back/.test(brief), 'BRIEF.md states the owner-feedback rules');
ok(/Calendar consent rule/.test(brief) && /ACCEPTED/.test(brief), 'BRIEF.md states the calendar consent rule');
ok(/Notes consent rule/.test(brief) && /opaque id/.test(brief) && /--notes/.test(brief), 'BRIEF.md states the notes consent rule');
ok(/OpenAcademy \(how you learn/.test(brief) && /OpenLove \(how you love/.test(brief) && /never copied to a server/.test(brief), 'BRIEF.md names the bridges as a hand-off, never a copy');
ok(/4\. Journals and notes[^\n]*Shipped/.test(brief), 'BRIEF.md roadmap marks step 4 shipped');

// --- step 5: open to everyone (one file, its checksum, first-run guide) ---------------
// Shipped == tested: the file a stranger downloads (served from this repo) must be the file these tests ran,
// and the hash they check it against (mirror.js.sha256 and the page) must be that file's hash.
const crypto = require('crypto');
const shipped = fs.readFileSync(path.join(__dirname, 'mirror.js'));
const sha = crypto.createHash('sha256').update(shipped).digest('hex');
const shaFile = fs.existsSync(path.join(__dirname, 'mirror.js.sha256')) ? fs.readFileSync(path.join(__dirname, 'mirror.js.sha256'), 'utf8') : '';
ok(shaFile === sha + '  mirror.js\n', 'mirror.js.sha256 is the SHA-256 of the tested mirror.js (expected "' + sha + '  mirror.js")');
ok(new RegExp('<code id="sha256">' + sha + '</code>').test(page), 'page prints the SHA-256 of the tested mirror.js (' + sha + ')');
ok(require.resolve('./mirror.js') === path.join(__dirname, 'mirror.js') && shipped.equals(fs.readFileSync(require.resolve('./mirror.js'))), 'the tested module is the shipped file');
ok(!fs.existsSync(path.join(__dirname, 'package.json')) && !/\brequire\(['"](?!fs['"]|os['"]|path['"]|crypto['"]|child_process['"])/.test(src), 'mirror.js needs nothing but Node built-ins (no package, no install step)');
const runCmd = (/<pre class="cmd" id="run-cmd"><code>([\s\S]*?)<\/code><\/pre>/.exec(page) || [])[1] || '';
ok(/^curl -fsSLO https:\/\/openmirror\.dawnstudio\.app\/mirror\.js$/m.test(runCmd) && /^curl -fsSLO https:\/\/openmirror\.dawnstudio\.app\/mirror\.js\.sha256$/m.test(runCmd) &&
   /^shasum -a 256 -c mirror\.js\.sha256$/m.test(runCmd) && /^node mirror\.js$/m.test(runCmd) && /^node mirror\.js --me \S+/m.test(runCmd), 'page "Run it yourself" carries the exact commands: download, checksum, first run, run');
ok(/data-en="Run it yourself" data-zh="自己執行"/.test(page) && /~\/\.openmirror\/readings/.test(page) && /file mode 600/.test(page) && /node mirror\.js answer ~\/\.openmirror\/readings/.test(page), 'page says what it reads, where the reading lands (mode 600), how to answer back');
// First run: no arguments → a guide on stdout, exit 0, nothing read or written (HOME is a fresh temp dir)
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'om-home-'));
const env = Object.assign({}, process.env, { HOME: home, USERPROFILE: home });
let guide = '';
try { guide = execFileSync(process.execPath, [path.join(__dirname, 'mirror.js')], { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { guide = 'EXIT ' + e.status + ': ' + e.stderr; }
ok(guide === M.GUIDE + '\n' && ['--me', '--ics', '--notes', '--tz', '--out', '~/.openmirror/readings', 'mode 600', 'node mirror.js answer'].every(w => guide.includes(w)), 'first run with no arguments prints the guide (sources, flags, where output goes, how to answer)');
ok(fs.readdirSync(home).length === 0, 'first run writes nothing');
let helpOut = '';
try { helpOut = execFileSync(process.execPath, [path.join(__dirname, 'mirror.js'), '--help'], { encoding: 'utf8', env, stdio: 'pipe' }); } catch (e) { helpOut = 'EXIT ' + e.status; }
ok(helpOut === guide, '--help prints the same guide');
function cliErr(args) { try { execFileSync(process.execPath, [path.join(__dirname, 'mirror.js')].concat(args), { stdio: 'pipe', env }); return null; } catch (e) { return String(e.stderr); } }
// Consent gate still refuses, and refuses before opening anything: a missing source must not even be looked at.
const gateErr = cliErr(['--notes', path.join(home, 'no-such-folder'), '--ics', path.join(home, 'no.ics'), path.join(home, 'no-repo')]);
ok(gateErr !== null && /consent gate/.test(gateErr) && !/ENOENT|no such|not a git repo/i.test(gateErr), 'without --me the CLI refuses before opening any named source (consent gate first)');
ok(fs.readdirSync(home).length === 0, 'a refused run writes nothing');
const noSrc = cliErr(['--me', ME]);
ok(noSrc !== null && /name at least one source/.test(noSrc) && noSrc.includes('--notes <folder>'), '--me with no source fails with the guide, never an empty reading');
ok(/needs a value/.test(cliErr(['--me']) || '') && /needs a value/.test(cliErr(['--notes', '--me', ME]) || ''), 'a flag missing its value fails loudly (never swallows the next flag)');
ok(/unknown option --bogus/.test(cliErr(['--me', ME, '--bogus', 'x']) || ''), 'an unknown option fails loudly (never read as a repo path)');

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
