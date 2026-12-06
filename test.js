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
ok(/property="og:image" content="https:\/\/openmirror\.dawnstudio\.app\/og\.png"/.test(page) && fs.existsSync(path.join(__dirname, 'og.png')), 'media card present');
ok(/searchParams\.get\('lang'\)==='zh'|get\('lang'\)==='zh'/.test(page), 'language is URL state (?lang=zh)');
const enCount = (page.match(/data-en="/g) || []).length, zhCount = (page.match(/data-zh="/g) || []).length;
ok(enCount === zhCount, 'every EN string has a 繁中 twin (' + enCount + '/' + zhCount + ')');
ok(!/[们这说时对发经过问题视频默认数据库]/.test(page), 'no Simplified characters on the page');
const brief = fs.readFileSync(path.join(__dirname, 'BRIEF.md'), 'utf8');
ok(/Iron rules/.test(brief) && /Roadmap/.test(brief), 'BRIEF.md has rules and roadmap');

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
