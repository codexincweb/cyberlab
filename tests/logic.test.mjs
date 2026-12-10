// Run with: node tests/logic.test.mjs   (no install needed)
import { sha256 } from '../js/lib/sha256.js';
import * as C from '../js/lib/ciphers.js';
import { analyze } from '../js/lib/url.js';
import { analyzePassword, secondsToCrack, ATTACKS } from '../js/lib/strength.js';
import { LINKS } from '../js/data/links.js';
import { EMAILS } from '../js/data/emails.js';
import { MISSIONS } from '../js/data/traffic.js';
import { PUZZLES } from '../js/labs/crypto.js';
import { candidates } from '../js/labs/password.js';
import { TIPS, EVERYONE, DEV, ROTATE_MS, slotOf, msToNext, tipAt } from '../js/tips.js';
import { APP } from '../js/config.js';
globalThis.localStorage = { _d: {}, getItem(k) { return k in this._d ? this._d[k] : null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } };
const { passwordCheck, validEmail, validUsername, lockSeconds, registerFail, clearFails } = await import('../js/auth/policy.js');
const { mergeStates } = await import('../js/store.js');
const { messages } = await import('../js/auth/onboarding.js');
import { nthGuess, guessIndex, guessCount, formatPow10, keyspaceBits, kindOf, describe, poolSize } from '../js/lib/ascii.js';
import { jpegToPdf } from '../js/lib/pdf.js';
import { certId, formatDate } from '../js/certificate.js';
import { sanitize, cleanName, levelInfo } from '../js/store.js';
import { ARTICLES } from '../js/data/learn.js';
import { BADGES } from '../js/badges.js';

let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const eq = (a, b, m) => ok(a === b, `${m}: got ${JSON.stringify(a)} expected ${JSON.stringify(b)}`);

// sha256 known vectors
eq(sha256(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'sha256 empty');
eq(sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'sha256 abc');
eq(sha256('a'.repeat(1000)), '41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3', 'sha256 long');

// ciphers round trip
eq(C.caesar(C.caesar('Hello, World', 7), -7), 'Hello, World', 'caesar');
eq(C.rot13('Hello'), 'Uryyb', 'rot13');
eq(C.vigenere(C.vigenere('Attack at dawn', 'LEMON'), 'LEMON', true), 'Attack at dawn', 'vigenere');
eq(C.b64decode(C.b64encode('héllo ✓')), 'héllo ✓', 'base64 utf8');
eq(C.hexDecode(C.hexEncode('flag')), 'flag', 'hex');
eq(C.binDecode(C.binEncode('flag')), 'flag', 'bin');

// every crypto puzzle must be solvable with the toolbox
const solve = {
  p1: (t) => { for (let s = 1; s < 26; s++) { const x = C.caesar(t, -s); if (x.includes('CYBERLAB{')) return x; } },
  p2: C.b64decode, p3: C.hexDecode, p4: C.binDecode,
  p5: (t) => C.vigenere(t, 'MINNA', true),
  p6: (t) => C.rot13(C.b64decode(C.hexDecode(t))),
};
for (const p of PUZZLES) {
  const out = solve[p.id](p.build());
  ok(out && out.includes(p.flag), `puzzle ${p.id} not solvable, got ${out}`);
}

// URL analyzer vs. the link lab answers
for (const l of LINKS) {
  const a = analyze(l.url);
  ok(a.ok, `parse ${l.url}`);
  if (l.safe) ok(a.flags.length === 0, `safe link ${l.url} has flags: ${a.flags}`);
  else ok(a.flags.length > 0 || /typosquat|zeros/i.test(l.why), `suspicious link ${l.url} has no flags`);
}
eq(analyze('https://futminna.edu.ng.portal-login.xyz/student').domain, 'portal-login.xyz', 'domain 1');
eq(analyze('https://secure.savannabank.com.ng/').domain, 'savannabank.com.ng', 'domain 2');
eq(analyze('https://savannabank.com.ng@secure-update.top/verify').domain, 'secure-update.top', 'domain 3');

// emails
ok(EMAILS.length === 10 && EMAILS.filter((e) => e.phish).length === 6, 'email mix');
ok(new Set(EMAILS.map((e) => e.id)).size === EMAILS.length, 'unique email ids');

// traffic: evidence packets exist and min is reachable
for (const m of MISSIONS) {
  const nums = new Set(m.packets.map((p) => p.n));
  ok(m.evidence.every((n) => nums.has(n)), `mission ${m.id} evidence refers to missing packets`);
  ok(m.min <= m.evidence.length, `mission ${m.id} min too high`);
  ok(m.question.answer < m.question.options.length, `mission ${m.id} answer index`);
}

// password lab: demo accounts crack/survive as the lesson claims
const targets = new Map([['amina', 'password123'], ['tunde', 'naija2020'], ['ngozi', 'Football!'], ['musa', 'P@ssw0rd'], ['zainab', 'mango-river-tablet-quiet-ladder']].map(([u, p]) => [sha256(p), u]));
const cracked = new Set();
let n = 0;
for (const g of candidates()) { n++; const u = targets.get(sha256(g)); if (u) cracked.add(u); }
console.log(`candidates: ${n}, cracked: ${[...cracked].join(', ')}`);
for (const u of ['amina', 'tunde', 'ngozi', 'musa']) ok(cracked.has(u), `${u} should be cracked`);
ok(!cracked.has('zainab'), 'zainab must survive');

// strength estimator sanity + mission threshold (> 1 year vs fast attack)
const fast = ATTACKS.find((a) => a.id === 'fast').rate;
const yr = 365 * 86400;
const t = (pw) => secondsToCrack(analyzePassword(pw).bits, fast) > yr;
ok(analyzePassword('password').common, 'common detected');
ok(!t('password123'), 'password123 weak');
ok(!t('Minna2026'), 'Minna2026 weak');
ok(!t('P@ssw0rd!'), 'P@ssw0rd! weak');
ok(!t('Qwerty123456'), 'Qwerty123456 weak');
ok(t('river-lantern-goat-sunrise-pepper'), 'passphrase strong');
ok(t('mango-river-tablet-quiet-ladder'), 'zainab passphrase strong');
ok(!t('mango-river-tablet-quiet'), '4 words is only fair against a fast rig');
ok(t('Tr0ub4dor&3xK9#mQ2$vL'), 'random 20 strong');
ok(!t('abcdefgh'), 'abcdefgh weak');
for (const pw of ['password123', 'Minna2026', 'P@ssw0rd!', 'correct horse battery staple', 'xK9#mQ2$vL', 'aaaaaaaaaaaa'])
  console.log(pw.padEnd(34), analyzePassword(pw).bits.toFixed(1), 'bits');


// ---- v2: security tips ----
ok(APP.hashtag === '#SecurityTips' && APP.tipsName === 'Security Tips', 'tips renamed');
ok(TIPS.length === EVERYONE.length + DEV.length, 'interleave keeps every tip');
ok(DEV.length >= 15 && EVERYONE.length >= 15, 'enough tips in both categories');
ok(TIPS.every((t) => t.t && t.d && t.d.length <= 260 && (t.c === 'everyone' || t.c === 'dev')), 'tip shape and length');
ok(!JSON.stringify(TIPS).toLowerCase().includes('wednesday'), 'no wednesday wording left in tips');
ok(new Set(TIPS.map((t) => t.t)).size === TIPS.length, 'unique tip titles');
eq(ROTATE_MS, 300000, 'rotation is 5 minutes');
const t0 = 1_800_000_000_000 - (1_800_000_000_000 % ROTATE_MS); // start of a slot
eq(tipAt(t0).t, tipAt(t0 + ROTATE_MS - 1).t, 'same tip inside a slot');
ok(tipAt(t0).t !== tipAt(t0 + ROTATE_MS).t, 'new tip after 5 minutes');
eq(slotOf(t0 + ROTATE_MS), slotOf(t0) + 1, 'slot advances');
ok(msToNext(t0) === ROTATE_MS && msToNext(t0 + ROTATE_MS - 1) === 1, 'countdown bounds');
ok(tipAt(t0, 'dev').c === 'dev' && tipAt(t0, 'everyone').c === 'everyone', 'filters respected');
ok(tipAt(t0, 'all', 1).t === TIPS[(slotOf(t0) + 1) % TIPS.length].t, 'skip previews next tip');
const seen = new Set(); for (let i = 0; i < TIPS.length; i++) seen.add(tipAt(t0 + i * ROTATE_MS).t);
eq(seen.size, TIPS.length, 'every tip appears within one full cycle');
const cats = new Set(); for (let i = 0; i < 4; i++) cats.add(tipAt(t0 + i * ROTATE_MS).c);
ok(cats.size === 2, 'both audiences appear within 4 consecutive tips');

// ---- v2: ASCII / learn maths ----
for (const cs of ['abcdefghijklmnopqrstuvwxyz', 'abcdefghijklmnopqrstuvwxyz0123456789']) {
  let good = true;
  for (let n = 0; n < 20000; n++) if (guessIndex(nthGuess(n, cs), cs) !== n) { good = false; break; }
  ok(good, 'nthGuess/guessIndex round trip ' + cs.length);
}
eq(nthGuess(0, 'abc'), 'a', 'first guess'); eq(nthGuess(2, 'abc'), 'c', 'k-th guess'); eq(nthGuess(3, 'abc'), 'aa', 'rolls to two chars'); eq(nthGuess(26, 'abcdefghijklmnopqrstuvwxyz'), 'aa', 'z -> aa');
eq(guessIndex('cat', 'abcdefghijklmnopqrstuvwxyz') >= 0, true, 'cat has an index'); eq(guessIndex('Cat', 'abcdefghijklmnopqrstuvwxyz'), -1, 'outside charset');
eq(guessCount(26, 4), 475254, 'guess count a-z up to 4'); eq(guessCount(36, 3), 47988, 'guess count a-z0-9 up to 3');
eq(kindOf(65), 'uppercase', 'A kind'); eq(kindOf(97), 'lowercase', 'a kind'); eq(kindOf(48), 'digit', '0 kind'); eq(kindOf(32), 'space', 'space kind'); eq(kindOf(33), 'symbol', '! kind'); eq(kindOf(126), 'symbol', '~ kind'); eq(kindOf(127), 'control', 'DEL kind'); eq(kindOf(233), 'non-ASCII', 'e-acute kind');
const dd = describe('Aa'); eq(dd[1].code - dd[0].code, 32, 'a - A = 32'); eq(dd[0].bin, '01000001', 'A binary'); eq(dd[1].hex, '61', 'a hex');
eq(poolSize({ lower: true, upper: true, digits: true, symbols: true }), 95, 'printable ASCII is 95');
eq(formatPow10(keyspaceBits(26, 8)), '2.1 × 10¹¹', '26^8 formatting'); eq(formatPow10(keyspaceBits(95, 8)), '6.6 × 10¹⁵', '95^8 formatting'); eq(formatPow10(keyspaceBits(26, 12)), '9.5 × 10¹⁶', '26^12 formatting');
const ratio = 26 ** 12 / 95 ** 8; ok(ratio > 14 && ratio < 15, 'article claim: 12 lowercase ~14x bigger than 8 of 95, got ' + ratio);
eq(formatPow10(Math.log2(1000)), '1,000', 'small numbers stay plain');

// ---- v2: PDF writer produces a structurally valid file ----
const fakeJpeg = new Uint8Array(5000).map((_, i) => (i * 31) & 255); fakeJpeg[0] = 0xff; fakeJpeg[1] = 0xd8;
const pdf = jpegToPdf(fakeJpeg, 2100, 1485);
const txt = Buffer.from(pdf).toString('latin1');
ok(txt.startsWith('%PDF-1.4') && txt.trimEnd().endsWith('%%EOF'), 'pdf header/footer');
const sx = Number(/startxref\n(\d+)/.exec(txt)[1]); ok(txt.slice(sx, sx + 4) === 'xref', 'startxref points at xref');
const entries = [...txt.slice(sx).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
eq(entries.length, 5, 'five xref entries');
entries.forEach((off, i) => ok(txt.slice(off).startsWith(`${i + 1} 0 obj`), `xref entry ${i + 1} points at its object`));
ok(txt.includes('/Filter /DCTDecode') && txt.includes('/Width 2100 /Height 1485'), 'image dictionary');

// ---- v2: certificate and store ----
const id1 = certId('Amina Yusuf', '2026-12-06', 521);
ok(/^CL-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/.test(id1), 'certificate id format ' + id1);
eq(id1, certId('amina yusuf', '2026-12-06', 521), 'id ignores letter case'); ok(id1 !== certId('Amina Yusuf', '2026-12-07', 521), 'id changes with date');
eq(formatDate('2026-12-06'), '6 December 2026', 'date format');
eq(cleanName('  <b>Amina</b>   Yusuf \n'), 'bAmina/b Yusuf', 'cleanName strips angle brackets and extra spaces'); eq(cleanName('x'.repeat(80)).length, 40, 'name length cap');
const sOk = sanitize({ xp: 500, cert: { name: 'Amina Yusuf', date: '2026-12-06', xp: 521 } });
eq(sOk.cert && sOk.cert.name, 'Amina Yusuf', 'cert kept'); eq(sOk.cert.xp, 521, 'cert xp kept');
eq(sanitize({ cert: { name: 'A', date: '2026-12-06', xp: 1 } }).cert, null, 'one-letter name rejected');
eq(sanitize({ cert: { name: 'Amina Yusuf', date: 'nope', xp: 1 } }).cert, null, 'bad date rejected');
eq(sanitize({ cert: 'hack' }).cert, null, 'non-object cert rejected'); eq(sanitize(null).cert, null, 'blank state has no cert');
eq(levelInfo(1021).rank, 'Architect', 'full XP reaches top rank'); ok(levelInfo(1021).maxed, 'max level flagged');
const labXp = 100 + 96 + 85 + 100 + 140 + 170 + 130 + 200; eq(labXp, 1021, 'documented lab XP total');

// ---- v2: learn articles ----
eq(ARTICLES.length, 3, 'three articles');
const ids = ARTICLES.flatMap((a) => a.quiz.map((q) => q.id)); eq(new Set(ids).size, 9, 'nine unique quiz ids');
for (const a of ARTICLES) {
  for (const q of a.quiz) ok(q.answer >= 0 && q.answer < q.options.length && q.explain.length > 20, 'quiz ' + q.id);
  ok(a.sources.every((x) => x.url.startsWith('https://')), a.id + ' sources are https');
  ok(a.blocks.filter((b) => b.t === 'widget').every((b) => ['charTable', 'asciiExplorer', 'charsetCalc', 'bruteDemo'].includes(b.name)), a.id + ' widget names');
}
const john = ARTICLES.find((a) => a.id === 'john'); const jt = JSON.stringify(john.blocks);
ok(jt.includes('1996') && jt.includes('Alexander Peslyak') && jt.includes('Openwall') && jt.includes('Wordlist'), 'john article has the sourced core facts');
ok(john.blocks.find((b) => b.t === 'timeline').items.map((i) => i[0]).slice(0, 6).join() === '1988,1991,1996,1999,2006,2019', 'timeline is in order');
eq(new Set(BADGES.map((b) => b.id)).size, BADGES.length, 'unique badge ids'); eq(BADGES.length, 17, 'seventeen badges');

// ---- v3: accounts ----
ok(!passwordCheck('password123').ok && !passwordCheck('Password123!').ok && !passwordCheck('Short1!').ok, 'weak passwords rejected');
ok(passwordCheck('mango-river-tablet-quiet-ladder').ok, 'strong passphrase accepted');
ok(!passwordCheck('mango-river-tablet-quiet-ladder', { username: 'tablet' }).ok, 'password containing username rejected');
ok(!passwordCheck('abcdefghijkl').ok && !passwordCheck('qwertyuiopasdf').ok, 'keyboard/alphabet runs rejected');
ok(validEmail('a@b.co') && !validEmail('a@b') && !validEmail('a b@c.com'), 'email validation');
ok(validUsername('ghost_w.1') && !validUsername('ab') && !validUsername('bad name') && !validUsername('<script>'), 'username validation');
clearFails();
for (let i = 0; i < 4; i++) registerFail(1000);
eq(lockSeconds(1000), 0, 'no lock after 4 failures');
registerFail(1000);
eq(lockSeconds(1000), 30, 'lock after 5th failure');
eq(lockSeconds(1000 + 31000), 0, 'lock expires');
registerFail(2000); eq(lockSeconds(2000), 60, 'lock doubles');
clearFails(); eq(lockSeconds(), 0, 'clearFails resets');
const A = { xp: 50, name: 'A', labs: { phishing: { solved: { e1: true }, best: 40 } }, badges: { first: true }, streak: { count: 2, last: '2026-12-01' } };
const B = { xp: 80, labs: { phishing: { solved: { e2: true }, best: 20 }, links: { solved: { l1: true }, best: 10 } }, badges: { reader: true }, streak: { count: 1, last: '2026-12-05' }, cert: { name: 'Zed Z', date: '2026-12-06', xp: 80 }, onboarded: true };
const M = mergeStates(A, B);
eq(M.xp, 80, 'merge keeps higher xp'); eq(Object.keys(M.labs.phishing.solved).sort().join(), 'e1,e2', 'merge unions solved items');
eq(M.labs.phishing.best, 40, 'merge keeps best score'); ok(M.badges.first && M.badges.reader, 'merge unions badges');
eq(M.streak.last, '2026-12-05', 'merge keeps latest streak'); ok(M.cert && M.cert.name === 'Zed Z' && M.onboarded, 'merge keeps cert and onboarded');
ok(mergeStates(null, undefined).xp === 0 && sanitize({ onboarded: 'yes' }).onboarded === false, 'merge/sanitize handle junk');
eq(messages('Zed').length, 5, 'five onboarding messages'); ok(messages('Zed')[0].title.includes('Zed'), 'onboarding uses the name');

// ---- leaderboard (top 5, auto-delete, honest XP) ----
{
  const { setDeps, repo } = await import('../api/_lib/deps.js');
  const { createMemoryRepo } = await import('../api/_lib/repo-memory.js');
  const { recordScore, board, SEEDS, ALL_LIMIT: LIMIT } = await import('../api/_lib/leaderboard.js');
  const { xpCap, honestXp, MAX_XP, CATALOG } = await import('../api/_lib/xpcap.js');
  const { PUZZLES: PZ } = await import('../js/labs/crypto.js');
  const { PEOPLE } = await import('../js/labs/profiling.js');
  const { mergeStates: _ms } = await import('../js/store.js');
  eq(honestXp({ xp: PZ[0].xp - 10, spent: 10, labs: { crypto: { solved: { p1: true } } } }), PZ[0].xp - 10, 'spent XP reduces the honest total');
  eq(_ms({ xp: 40, spent: 10, labs: {} }, { xp: 40, spent: 0, labs: {} }).xp, 40, 'merge keeps hint costs');
  eq(MAX_XP, 1021 + 45, 'max honest XP = labs + learn quizzes');
  eq(PEOPLE.reduce((n, p) => n + p.xp, 0), 200, 'profile lab XP');
  const mk = (ids) => ({ xp: 99999, labs: { crypto: { solved: Object.fromEntries(ids.map((i) => [i, true])), best: 0 } } });
  eq(honestXp(mk(['p1', 'p2'])), PZ[0].xp + PZ[1].xp, 'xp cap follows solved items');
  eq(honestXp(mk(['nope'])), 0, 'unknown ids earn nothing');
  eq(honestXp({ xp: 5, labs: {} }), 0, 'claimed xp without solved items is worth nothing');
  const full = { xp: 99999, labs: Object.fromEntries(Object.entries(CATALOG).map(([l, items]) => [l, { solved: Object.fromEntries(Object.keys(items).map((k) => [k, true])) }])) };
  eq(honestXp(full), MAX_XP, 'cheater is capped at the honest maximum');
  setDeps({ repo: createMemoryRepo() });
  const user = (n) => ({ id: 'u-' + n, username: 'student' + n });
  let b = await board(user(0), null);
  eq(b.top.length, LIMIT, 'board starts with 5 generic names'); eq(b.top[0].name, SEEDS[0][0], 'top seed first');
  const solve = (xp) => ({ xp, labs: { traffic: { solved: { m1: true, m2: true, m3: true, m4: true } }, crypto: { solved: Object.fromEntries(PZ.map((p) => [p.id, true])) } } });
  await recordScore(user(1), { xp: 0, labs: {} }); b = await board(user(1), null); ok(!b.top.some((r) => r.me), 'zero XP is not listed');
  await recordScore(user(1), solve(9999)); b = await board(user(1), solve(9999));
  const me = b.top.find((r) => r.me); ok(me && me.xp === honestXp(solve(9999)), 'real student enters with capped XP: ' + (me && me.xp));
  eq(b.top.length, LIMIT, 'still exactly 5 rows'); ok(!b.top.some((r) => r.name === 'tunde_sec'), 'lowest generic name was removed');
  eq(await repo().lbCount(), LIMIT, 'database holds 5 rows, not 6');
  // fill with many real students and watch every generic name disappear, rows stay at 5
  for (let i = 2; i < 40; i++) await recordScore(user(i), { xp: 1, labs: { crypto: { solved: { p1: true, p2: true, p3: true } } } });
  ok((await repo().lbCount()) === LIMIT, 'never more than 20 rows after 40 students');
  const lowReal = (await repo().lbTop(LIMIT)).filter((r) => r.user_id).length; ok(lowReal >= 1, 'real students are in the list');
  // a stronger student pushes the weakest out and that row is deleted
  const before = (await repo().lbTop(LIMIT)).map((r) => r.username);
  const loser = (await repo().lbTop(LIMIT))[LIMIT - 1];
  await recordScore(user(99), full);
  const after = await repo().lbTop(LIMIT);
  eq(after.length, LIMIT, 'still 5 after a new leader'); eq(after[0].username, 'student99', 'new leader on top');
  ok(!after.some((r) => r.username === loser.username && r.user_id === loser.user_id), 'the displaced entry was deleted');
  const ids = [...(await repo().lbTop(100))].length; eq(ids, LIMIT, 'table has no leftovers');
  // below the cut-off nothing is stored
  const n = await repo().lbCount(); await recordScore(user(500), { xp: 1, labs: { crypto: { solved: { p1: true } } } }); eq(await repo().lbCount(), n, 'a score below the cut-off adds no row');
  const bb = await board(user(500), { xp: 1, labs: { crypto: { solved: { p1: true } } } });
  ok(bb.me.rank === null && bb.me.needed >= 1, 'outsider is told how much XP is needed: ' + bb.me.needed);
}

// ---- weekly board ----
{
  const { setDeps, repo } = await import('../api/_lib/deps.js');
  const { createMemoryRepo } = await import('../api/_lib/repo-memory.js');
  const { weekKey, weekResetIn, recordWeekly, weekBoard, WEEK_SEEDS } = await import('../api/_lib/leaderboard.js');
  eq(weekKey(Date.parse('2026-12-09T12:00:00Z')), '2026-12-07', 'Wednesday belongs to the Monday before it');
  eq(weekKey(Date.parse('2026-12-13T22:59:00Z')), '2026-12-07', 'Sunday 23:59 Lagos is still the old week');
  eq(weekKey(Date.parse('2026-12-13T23:00:00Z')), '2026-12-14', 'Monday 00:00 Lagos starts a new week');
  eq(weekResetIn(Date.parse('2026-12-13T22:00:00Z')), 3600000, 'reset countdown');
  setDeps({ repo: createMemoryRepo() });
  const u = (n) => ({ id: 'w-' + n, username: 'wk' + n });
  const t0 = Date.parse('2026-12-09T12:00:00Z');
  let wb = await weekBoard(u(1), t0);
  eq(wb.top.length, 20, 'weekly board starts with 20 generic names'); eq(wb.top[0].name, WEEK_SEEDS[0][0], 'top weekly seed');
  await recordWeekly(u(1), 100, t0); await recordWeekly(u(1), 50, t0 + 1000);
  wb = await weekBoard(u(1), t0 + 2000); eq(wb.me.xp, 150, 'weekly XP adds up'); ok(wb.me.rank !== null, 'student is on the weekly board');
  eq(wb.top.length, 20, 'still 20 rows');
  await recordWeekly(u(1), -5, t0); await recordWeekly(u(1), 0, t0); eq((await weekBoard(u(1), t0 + 2000)).me.xp, 150, 'zero or negative gains are ignored');
  const next = Date.parse('2026-12-14T08:00:00Z');
  wb = await weekBoard(u(1), next); eq(wb.me.xp, 0, 'new week starts at zero'); ok(wb.top.every((r) => !r.me), 'last week is cleared');
  ok(!(repo().wkAll ? repo().wkAll() : []).some((r) => r.week !== '2026-12-14'), 'old weeks are deleted from the database');
  for (let i = 2; i < 40; i++) await recordWeekly(u(i), 500, next);
  ok(!(await repo().wkTop('2026-12-14', 100)).some((r) => r.user_id === null), 'every generic name is gone once real students beat them');
}

// ---- leaderboard names follow the profile name ----
{
  const { displayName } = await import('../api/_lib/leaderboard.js');
  eq(displayName({ username: 'acct_user' }, { name: 'Billie Codes' }), 'Billie_Codes', 'profile name is used, spaces become underscores');
  eq(displayName({ username: 'acct_user' }, { name: '' }), 'acct_user', 'falls back to the account username');
  eq(displayName({ username: 'acct_user' }, { name: '<b>x' }), 'acct_user', 'too-short or junk names fall back');
  eq(displayName({ username: 'u' }, { name: 'A'.repeat(50) }).length, 20, 'names are capped at 20 characters');
  const { SEEDS } = await import('../api/_lib/leaderboard.js');
  ok(SEEDS[0][1] <= 250 && SEEDS.every(([, x], i) => i === 0 || x < SEEDS[i - 1][1]), 'generic names stay within reach (top is 250 XP)');
}

// ---- PPA lab: partial reveal ----
{
  const { matchMask, maskText, matchPositions } = await import('../js/lib/profiler.js');
  const pw = 'emma2006mincom';
  eq(maskText(pw, matchMask(pw, 'emma')), 'emma**********', 'a 4-character match shows in place');
  eq(maskText(pw, matchMask(pw, 'xx2006xx')), '****2006******', 'a correct word shows even when typed in the wrong place');
  eq(maskText(pw, matchMask(pw, 'min')), '**************', 'fewer than 4 characters reveal nothing');
  eq(maskText(pw, matchMask(pw, 'mincom')), '********mincom', 'longer runs reveal fully');
  eq(maskText(pw, matchMask(pw, 'EMMA')), 'emma**********', 'matching ignores capitals but shows the real ones');
  eq(maskText('Bru2005', matchPositions('Bru2005', 'Brx2')), 'Br*2***', 'positional match shows only characters in the right place');
  eq(maskText('Bruno2005', matchMask('Bruno2005', 'zzzzzzzz')), '*********', 'no match shows nothing');
  const { PEOPLE: PP } = await import('../js/labs/profiling.js');
  const { parseInput: pi, crack: ck, countCandidates: cc, MAX_CANDIDATES: MC } = await import('../js/lib/profiler.js');
  const kws = ['bru 2005', 'ars 7 sak 01', 'ibr 1206 abu', 'kel 4471 lag', 'mar kan 1980 ph'];
  eq(PP.map((p) => p.password).join(), 'Bru2005,ars7sak01,Ibr@1206abu,Kel_4471_Lag,Mar!Kan1980PH', 'short passwords');
  for (let i = 0; i < 5; i++) { const { words, nums } = pi(kws[i]); const r = await ck(sha256(PP[i].password), words, nums); eq(r.found, PP[i].password, 'wordlist cracks ' + PP[i].id); }
  { const { words, nums } = pi('a1b c2d e3f g4h 11 22 33 44 55'); eq(words.length + nums.length, 7, 'at most 7 keywords'); ok(cc(words, nums) <= MC + 1, 'guess count is capped'); }
  { const { words, nums } = pi('amaka bruno dog'); const r = await ck(sha256('Bru2005'), words, nums); ok(!r.found, 'full words alone do not find the short password'); }
}

console.log(fail ? `\n${fail} FAILED` : '\nall logic tests passed');
process.exit(fail ? 1 : 0);
