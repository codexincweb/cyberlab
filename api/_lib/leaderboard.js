// The leaderboard holds at most 20 rows. Anyone pushed out of the top 20 has their leaderboard row deleted
// straight away (their account, progress and certificate are NOT touched). Until real students fill it,
// made-up names keep it looking alive; they are removed first whenever a real student takes their place.
import { repo } from './deps.js';
import { honestXp } from './xpcap.js';

export const LIMIT = 20;
export const SEEDS = [
  ['NullByte_', 930], ['zer0_cool', 885], ['Ada_Hacks', 842], ['shadowfox', 801], ['tunde_sec', 760],
  ['CipherQueen', 714], ['Mallam_Root', 668], ['ghost_ping', 630], ['Chidi404', 590], ['KernelKing', 552],
  ['binary_baba', 505], ['ngozi.codes', 470], ['r00tkit', 428], ['Zainab_Sec', 390], ['packet_wolf', 345],
  ['ayo_exploit', 300], ['SudoSam', 255], ['Amaka_Dev', 205], ['0xFATIMA', 140], ['hexhunter', 60],
];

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
    if (count >= LIMIT && !(xp > min)) return; // not good enough to get in
  }
  await db.lbUpsert(user.id, user.username, xp);
  await db.lbTrim(LIMIT);
}

/** The board as the browser sees it. */
export async function board(user, data) {
  await ensureSeeded();
  const rows = await repo().lbTop(LIMIT);
  const top = rows.map((r, i) => ({ rank: i + 1, name: r.username, xp: r.xp, me: r.user_id === user.id }));
  const xp = honestXp(data);
  const mine = top.find((r) => r.me);
  const last = top[top.length - 1];
  return { top, me: { xp, rank: mine ? mine.rank : null, needed: mine || !last ? 0 : Math.max(1, last.xp + 1 - xp) } };
}
