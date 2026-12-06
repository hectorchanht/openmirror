#!/usr/bin/env node
/* OpenMirror — first dogfood slice: a "how you work" reading from one record source,
 * the owner's own git history.
 *
 * Iron rules (from the founding page; test.js fails if any breaks):
 *  - Consent is the gate: only records authored by the owner are read. Anyone else's
 *    commits in the same repos are dropped before analysis and only counted.
 *  - Every claim cites the behaviour it rests on (evidence with commit ids and dates).
 *  - Interpretation is labelled as interpretation and names the observations it rests on.
 *  - Local-first, your own copy: the reading is written only to the owner's machine
 *    (default ~/.openmirror/readings, mode 600), never inside a repo, never uploaded.
 *
 * No dependencies. `node mirror.js --me <email> [--me <email>] <repo> [<repo> ...]`
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const KINDS = ['observation', 'interpretation'];
const FACETS = ['rhythm', 'focus', 'arc', 'blind-spot'];
const SEP = '\x1f';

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

// Consent gate. Returns only the owner's records; others are counted, never kept.
function ownRecords(records, ownerEmails) {
  const me = new Set((ownerEmails || []).map(e => String(e).toLowerCase()));
  if (!me.size) throw new Error('consent gate: name yourself with --me <email>; the mirror reads only your own records');
  const own = [], seen = new Set();
  let others = 0;
  for (const r of records) {
    if (!me.has(r.email)) { others++; continue; }
    if (seen.has(r.sha)) continue; // same commit reachable from several refs
    seen.add(r.sha);
    own.push(r);
  }
  return { own, othersDropped: others };
}

// ---- reading ------------------------------------------------------------------
function localParts(iso, tz) {
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', hourCycle: 'h23', weekday: 'short' });
  const p = {};
  for (const x of f.formatToParts(d)) p[x.type] = x.value;
  return { day: p.year + '-' + p.month + '-' + p.day, hour: Number(p.hour), weekday: p.weekday };
}

function cite(r) { return { repo: r.repo, sha: r.sha.slice(0, 12), date: r.date }; }
function sample(rs, n) { // spread samples across the range, not just the newest
  if (rs.length <= n) return rs.map(cite);
  const out = [];
  for (let i = 0; i < n; i++) out.push(cite(rs[Math.floor(i * (rs.length - 1) / (n - 1))]));
  return out;
}
function pct(a, b) { return b ? Math.round(100 * a / b) : 0; }

function read(own, opts) {
  opts = opts || {};
  const tz = opts.tz || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const now = opts.now ? new Date(opts.now) : new Date();
  const rs = own.slice().sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  const claims = [];
  if (!rs.length) return { tz, records: 0, claims, generated: now.toISOString() };
  const L = rs.map(r => Object.assign({ at: localParts(r.date, tz) }, r));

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
    text: pct(best, L.length) + '% of your commits land between ' + pad(bestStart) + ' and ' + pad((bestStart + 4) % 24) + ' (' + tz + ').',
    evidence: sample(L.filter(inPeak), 3) });
  const late = L.filter(r => r.at.hour < 5);
  if (late.length) claims.push({ id: 'late', facet: 'rhythm', kind: 'observation',
    text: pct(late.length, L.length) + '% of your commits (' + late.length + ') are made between 00:00 and 05:00.',
    evidence: sample(late, 3) });
  const wkend = L.filter(r => r.at.weekday === 'Sat' || r.at.weekday === 'Sun');
  claims.push({ id: 'weekend', facet: 'rhythm', kind: 'observation',
    text: pct(wkend.length, L.length) + '% of your commits fall on a Saturday or Sunday.',
    evidence: wkend.length ? sample(wkend, 3) : sample(L, 1) });

  // focus: breadth and concentration
  const byRepo = {};
  L.forEach(r => (byRepo[r.repo] = byRepo[r.repo] || []).push(r));
  const repos = Object.keys(byRepo).sort((a, b) => byRepo[b].length - byRepo[a].length);
  const top = repos[0];
  claims.push({ id: 'breadth', facet: 'focus', kind: 'observation',
    text: 'You committed to ' + repos.length + ' project' + (repos.length === 1 ? '' : 's') + '; ' + top + ' holds ' + pct(byRepo[top].length, L.length) + '% of the work.',
    evidence: repos.slice(0, 3).map(n => cite(byRepo[n][byRepo[n].length - 1])) });
  const days = {};
  L.forEach(r => (days[r.at.day] = days[r.at.day] || new Set()).add(r.repo));
  const dayList = Object.keys(days);
  const multi = dayList.filter(d => days[d].size >= 3);
  if (multi.length) claims.push({ id: 'switching', facet: 'focus', kind: 'observation',
    text: 'On ' + multi.length + ' of ' + dayList.length + ' active days you touched three or more projects.',
    evidence: multi.slice(-3).map(d => cite(L.filter(r => r.at.day === d)[0])) });

  // arc: first half vs second half of the active span
  const t0 = Date.parse(rs[0].date), t1 = Date.parse(rs[rs.length - 1].date), mid = (t0 + t1) / 2;
  const first = L.filter(r => Date.parse(r.date) <= mid), second = L.filter(r => Date.parse(r.date) > mid);
  claims.push({ id: 'arc', facet: 'arc', kind: 'observation',
    text: 'Across ' + rs[0].date.slice(0, 10) + ' → ' + rs[rs.length - 1].date.slice(0, 10) + ', the first half of the span holds ' + first.length + ' commits and the second half ' + second.length + '.',
    evidence: [cite(rs[0]), cite(rs[rs.length - 1])] });
  const fixes = L.filter(r => /^(fix|hotfix|revert)\b/i.test(r.subject));
  const feats = L.filter(r => /^feat\b/i.test(r.subject));
  if (fixes.length || feats.length) claims.push({ id: 'mix', facet: 'arc', kind: 'observation',
    text: feats.length + ' commits are labelled feature and ' + fixes.length + ' are labelled fix or revert.',
    evidence: sample(fixes.concat(feats).sort((a, b) => Date.parse(a.date) - Date.parse(b.date)), 3) });

  // blind spot: projects started and then left quiet for 14+ days
  const quiet = repos.filter(n => {
    const last = Date.parse(byRepo[n][byRepo[n].length - 1].date);
    return (now - last) > 14 * 864e5 && byRepo[n].length <= 5;
  });
  if (quiet.length) claims.push({ id: 'quiet', facet: 'blind-spot', kind: 'observation',
    text: quiet.length + ' project' + (quiet.length === 1 ? '' : 's') + ' got five or fewer commits and none in the last 14 days: ' + quiet.slice(0, 5).join(', ') + (quiet.length > 5 ? ', …' : '') + '.',
    evidence: quiet.slice(0, 5).map(n => cite(byRepo[n][byRepo[n].length - 1])) });

  // interpretation — always labelled, always resting on named observations
  const has = id => claims.some(c => c.id === id);
  if (has('late') && pct(late.length, L.length) >= 20) claims.push({ id: 'i-late', facet: 'rhythm', kind: 'interpretation',
    text: 'Late night is a regular working hour for you, not an exception. Worth asking whether that is chosen or drifted into.',
    restsOn: ['late', 'peak'], evidence: sample(late, 2) });
  if (has('switching') && multi.length / dayList.length >= 0.3) claims.push({ id: 'i-switch', facet: 'focus', kind: 'interpretation',
    text: 'You work as a portfolio: many projects move on the same day. That spreads attention; depth may come from fewer, longer runs.',
    restsOn: ['switching', 'breadth'], evidence: claims.find(c => c.id === 'switching').evidence.slice(0, 2) });
  if (has('quiet')) claims.push({ id: 'i-quiet', facet: 'blind-spot', kind: 'interpretation',
    text: 'Starting comes easier than returning. The quiet projects are where a decision (finish, hand off, or close) is owed.',
    restsOn: ['quiet', 'breadth'], evidence: claims.find(c => c.id === 'quiet').evidence.slice(0, 2) });
  if (has('mix') && fixes.length > feats.length) claims.push({ id: 'i-fix', facet: 'arc', kind: 'interpretation',
    text: 'More of your commits repair than add. Either the work is maturing, or shipping runs ahead of checking.',
    restsOn: ['mix'], evidence: claims.find(c => c.id === 'mix').evidence.slice(0, 2) });

  return { tz, records: L.length, claims, generated: now.toISOString() };
}

// Problems with one claim; empty list = claim may be shown.
function claimProblems(c, all) {
  const p = [];
  if (!c || typeof c !== 'object') return ['not an object'];
  if (typeof c.id !== 'string' || !c.id) p.push('needs an id');
  if (KINDS.indexOf(c.kind) === -1) p.push('kind must be observation or interpretation');
  if (FACETS.indexOf(c.facet) === -1) p.push('facet must be one of ' + FACETS.join(', '));
  if (typeof c.text !== 'string' || !c.text.trim()) p.push('needs text');
  if (!Array.isArray(c.evidence) || !c.evidence.length) p.push('must cite evidence');
  else c.evidence.forEach((e, i) => {
    if (!e || !/^[0-9a-f]{7,40}$/.test(e.sha || '') || !e.repo || isNaN(Date.parse(e.date))) p.push('evidence ' + i + ' needs repo, sha and date');
  });
  if (c.kind === 'interpretation') {
    if (!Array.isArray(c.restsOn) || !c.restsOn.length) p.push('interpretation must name the observations it rests on');
    else c.restsOn.forEach(id => {
      const o = (all || []).find(x => x.id === id);
      if (!o || o.kind !== 'observation') p.push('rests on unknown observation ' + id);
    });
  }
  return p;
}

function render(reading, meta) {
  meta = meta || {};
  const lines = ['# OpenMirror reading — how you work', '',
    'Private. This file exists only on your machine. Source: your own git commits (' + reading.records + ' records' +
    (meta.othersDropped ? '; ' + meta.othersDropped + ' commits by other people were dropped at the consent gate' : '') + ').',
    'Timezone: ' + reading.tz + '. Generated ' + reading.generated + '.', '',
    'Every line cites the commits it rests on. **Observation** = counted from your records. **Interpretation** = a reading of those counts; treat it as a question, not a verdict.', ''];
  for (const f of FACETS) {
    const cs = reading.claims.filter(c => c.facet === f);
    if (!cs.length) continue;
    lines.push('## ' + f, '');
    for (const c of cs) {
      lines.push('- **' + (c.kind === 'interpretation' ? 'Interpretation' : 'Observation') + ':** ' + c.text +
        (c.restsOn ? ' _(rests on: ' + c.restsOn.join(', ') + ')_' : ''));
      lines.push('  - evidence: ' + c.evidence.map(e => e.repo + '@' + e.sha + ' ' + e.date.slice(0, 10)).join('; '));
    }
    lines.push('');
  }
  return lines.join('\n');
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
function safeOutDir(dir) {
  const d = path.resolve(dir || path.join(os.homedir(), '.openmirror', 'readings'));
  if (insideGitTree(d)) throw new Error('refusing to write a private reading inside a git repo: ' + d);
  return d;
}

function main(argv) {
  const me = [], repos = [];
  let out = null, tz = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--me') me.push(argv[++i]);
    else if (argv[i] === '--out') out = argv[++i];
    else if (argv[i] === '--tz') tz = argv[++i];
    else repos.push(argv[i]);
  }
  if (!repos.length) throw new Error('usage: node mirror.js --me <email> <repo> [<repo> ...]');
  const dir = safeOutDir(out);
  const all = [];
  for (const r of repos) { try { all.push(...gitLog(r)); } catch (e) { console.error('skip ' + r + ': not a git repo'); } }
  const { own, othersDropped } = ownRecords(all, me);
  const reading = read(own, { tz });
  const bad = reading.claims.map(c => claimProblems(c, reading.claims)).filter(p => p.length);
  if (bad.length) throw new Error('reading broke its own rules: ' + JSON.stringify(bad));
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = path.join(dir, reading.generated.slice(0, 10) + '-work.md');
  fs.writeFileSync(file, render(reading, { othersDropped }), { mode: 0o600 });
  console.log('reading written (private, ' + reading.claims.length + ' claims from ' + reading.records + ' records): ' + file);
  return file;
}

module.exports = { ownRecords, read, claimProblems, render, safeOutDir, insideGitTree, gitLog, KINDS, FACETS };
if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(1); }
}
