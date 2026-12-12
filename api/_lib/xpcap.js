// The most XP a student could honestly have earned for the challenges their saved progress says they solved.
// Scores for the leaderboard are capped by this, so an edited XP number cannot jump the queue.
import { EMAILS } from '../../js/data/emails.js';
import { LINKS } from '../../js/data/links.js';
import { MISSIONS } from '../../js/data/traffic.js';
import { PUZZLES } from '../../js/labs/crypto.js';
import { XP as SQLI } from '../../js/labs/sqli.js';
import { XP as RECON } from '../../js/labs/recon.js';
import { PEOPLE } from '../../js/labs/profiling.js';

const fixed = (ids, xp) => Object.fromEntries(ids.map((i) => [i, xp]));
export const CATALOG = {
  phishing: fixed(EMAILS.map((e) => e.id), 10),
  links: fixed(LINKS.map((l) => l.id), 8),
  password: { strength: 20, hashes: 20, salt: 15, q1: 10, q2: 10, q3: 10 },
  traffic: Object.fromEntries(MISSIONS.map((m) => [m.id, m.xp])),
  crypto: Object.fromEntries(PUZZLES.map((p) => [p.id, p.xp])),
  sqli: SQLI,
  recon: RECON,
  profiling: Object.fromEntries(PEOPLE.map((p) => [p.id, p.xp])),
  learn: fixed(['j1', 'j2', 'j3', 'a1', 'a2', 'a3', 's1', 's2', 's3'], 5),
};
export const MAX_XP = Object.values(CATALOG).reduce((n, l) => n + Object.values(l).reduce((a, b) => a + b, 0), 0);

/** Highest honest XP for this saved progress (unknown challenge ids count for nothing). */
export function xpCap(data) {
  let sum = 0;
  const labs = (data && data.labs) || {};
  for (const [lab, items] of Object.entries(CATALOG)) {
    const solved = (labs[lab] && labs[lab].solved) || {};
    for (const [id, xp] of Object.entries(items)) if (solved[id] === true) sum += xp;
  }
  return sum;
}
const num = (v) => Math.max(0, Number(v) || 0);
/** XP earned in total (before hint costs), capped by what the solved challenges allow. */
export const honestGross = (data) => Math.min(num(data && data.xp) + num(data && data.spent), xpCap(data));
/** XP the student has right now: honest earnings minus what they spent on hints. */
export const honestXp = (data) => Math.max(0, honestGross(data) - num(data && data.spent));

/** True when every challenge of every lab (Learn is not a lab) is solved in this progress data. */
export function completedAll(data) {
  const labs = (data && data.labs) || {};
  return Object.entries(CATALOG).filter(([id]) => id !== 'learn').every(([id, items]) => {
    const solved = (labs[id] && labs[id].solved) || {};
    return Object.keys(items).every((k) => solved[k]);
  });
}
