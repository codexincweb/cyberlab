// The leaderboard holds at most 20 rows. Anyone pushed out of the top 20 has their leaderboard row deleted
// straight away (their account, progress and certificate are NOT touched). Until real students fill it,
// made-up names keep it looking alive; they are removed first whenever a real student takes their place.
import { repo } from './deps.js';
import { honestXp, completedAll } from './xpcap.js';
import { hiddenAmong } from './social.js';

export const LIMIT = 20;      // weekly board
export const ALL_LIMIT = 5;   // all-time board
// Made-up names. The all-time board shows only 5, starting at 150 XP so real students can reach it.
export const SEEDS = [['NullByte_', 220], ['zer0_cool', 200], ['Ada_Hacks', 180], ['shadowfox', 165], ['tunde_sec', 150]];
// The weekly board shows 20 names, with smaller scores because they only count one week.
const WEEK_NAMES = [
  ['NullByte_', 250], ['zer0_cool', 235], ['Ada_Hacks', 220], ['shadowfox', 205], ['tunde_sec', 190],
  ['CipherQueen', 178], ['Mallam_Root', 166], ['ghost_ping', 155], ['Chidi404', 145], ['KernelKing', 135],
  ['binary_baba', 125], ['ngozi.codes', 115], ['r00tkit', 105], ['Zainab_Sec', 95], ['packet_wolf', 85],
  ['ayo_exploit', 75], ['SudoSam', 65], ['Amaka_Dev', 55], ['0xFATIMA', 45], ['hexhunter', 30],
];

/** The name shown on the boards: the name the student set in their profile, else their account username. */
export function displayName(user, data) {
  const n = String((data && data.name) || '').trim().replace(/\s+/g, '_').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 20);
  return n.length >= 3 ? n : String(user.username || 'student');
}

async function ensureSeeded() {
  if ((await repo().lbCount()) === 0) await repo().lbSeed(SEEDS);
}

/** Called after a student's progress is saved. Adds or updates their row if they qualify, then trims to 20. */
export async function recordScore(user, data) {
  const xp = honestXp(data);
  if (xp <= 0) return;
  await ensureSeeded();
  const db = repo();
  const has = await db.lbHas(user.id);
  if (!has) {
    const count = await db.lbCount();
    const min = await db.lbMin();
    if (count >= ALL_LIMIT && !(xp > min)) return; // not good enough to get in
  }
  await db.lbUpsert(user.id, displayName(user, data), xp);
  await db.lbTrim(ALL_LIMIT);
}

/** The board as the browser sees it. */
export async function board(user, data) {
  await ensureSeeded();
  await repo().lbTrim(ALL_LIMIT); // keeps the table at 5 rows, even if it held more before
  const rows = await repo().lbTop(ALL_LIMIT);
  const hidden = await hiddenAmong(rows.map((r) => r.user_id));
  const top = rows.map((r, i) => ({ rank: i + 1, name: r.username, xp: r.xp, me: r.user_id === user.id, id: r.user_id && !hidden.has(r.user_id) ? r.user_id : null }));
  const xp = honestXp(data);
  const mine = top.find((r) => r.me);
  const last = top[top.length - 1];
  return { top, me: { xp, rank: mine ? mine.rank : null, needed: mine || !last ? 0 : Math.max(1, last.xp + 1 - xp) } };
}

// ---------- weekly board ----------
const HOUR = 3600000;
const LAGOS = HOUR; // Lagos is UTC+1 all year
/** The Monday (Lagos time) that starts the week containing `now`, as YYYY-MM-DD. */
export function weekKey(now = Date.now()) {
  const d = new Date(now + LAGOS);
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - back)).toISOString().slice(0, 10);
}
/** Milliseconds until the next Monday 00:00 in Lagos. */
export function weekResetIn(now = Date.now()) {
  const start = Date.parse(weekKey(now) + 'T00:00:00Z') - LAGOS;
  return start + 7 * 24 * HOUR - now;
}
export const WEEK_SEEDS = WEEK_NAMES.map(([n, x]) => [n, Math.max(10, Math.round(x / 2.5))]);

async function ensureWeek(now) {
  const wk = weekKey(now);
  if ((await repo().wkCount(wk)) === 0) { await repo().wkPurge(wk); await repo().wkSeed(wk, WEEK_SEEDS); }
  return wk;
}

/** Adds the XP a student just earned to this week's total. */
export async function recordWeekly(user, gained, now = Date.now(), data = null) {
  if (!(gained > 0)) return;
  const wk = await ensureWeek(now);
  await repo().wkAdd(user.id, displayName(user, data), wk, Math.round(gained));
  await repo().wkTrimSeeds(wk, LIMIT);
}

export async function weekBoard(user, now = Date.now()) {
  const wk = await ensureWeek(now);
  const rows = await repo().wkTop(wk, LIMIT);
  const hidden = await hiddenAmong(rows.map((r) => r.user_id));
  const top = rows.map((r, i) => ({ rank: i + 1, name: r.username, xp: r.xp, me: r.user_id === user.id, id: r.user_id && !hidden.has(r.user_id) ? r.user_id : null }));
  const mine = top.find((r) => r.me);
  const xp = mine ? mine.xp : await repo().wkMine(user.id, wk);
  const last = top[top.length - 1];
  return { top, me: { xp, rank: mine ? mine.rank : null, needed: mine || !last ? 0 : Math.max(1, last.xp + 1 - xp) }, resetsInMs: weekResetIn(now) };
}

/** Keeps the boards in step when a student changes their profile name. */
export async function renameEverywhere(user, data) {
  const name = displayName(user, data);
  await repo().lbRename(user.id, name);
  await repo().wkRename(user.id, name);
  await repo().hallRename(user.id, name);
}

// ---------- Hall of Fame ----------
/**
 * A student who solved every challenge leaves both boards so others can catch up, and joins the Hall of Fame
 * once their certificate is made. Returns true when the student has finished everything.
 */
export async function settleHall(user, data) {
  if (!completedAll(data)) return false;
  await repo().lbDelete(user.id);
  await repo().wkDelete(user.id);
  if (data && data.cert) await repo().hallUpsert(user.id, displayName(user, data), honestXp(data));
  return true;
}

let lastSweep = 0;
/** Adds students who finished and made a certificate before the Hall of Fame existed. Runs at most once a minute. */
async function sweepHall(now = Date.now()) {
  if (now - lastSweep < 60000) return;
  lastSweep = now;
  for (const { user, data } of await repo().certifiedProgress()) {
    try { await settleHall(user, data); } catch (e) { console.error('hall sweep failed', e && e.message); }
  }
}
export function resetHallSweep() { lastSweep = 0; }

export async function hallBoard(user, data) {
  await sweepHall();
  const rows = await repo().hallList(200);
  const hidden = await hiddenAmong(rows.map((r) => r.user_id));
  const list = rows.map((r, i) => ({ n: i + 1, name: r.username, at: r.certified_at, me: r.user_id === user.id, id: hidden.has(r.user_id) ? null : r.user_id }));
  return { list, count: await repo().hallCount(), me: { done: completedAll(data), certified: list.some((r) => r.me) } };
}
