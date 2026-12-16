// The daily reminder run (started by Vercel Cron, see vercel.json).
// One push per student per day at most:
//  - Tuesday and Friday: squad nudges (create or join a squad, grow it, or challenge another squad).
//  - Every other day, and for anyone with no nudge to receive: a digest when students were active in the last 24 hours.
import { repo } from './deps.js';
import { pushTo } from './push.js';
import { inBattle, MIN_BATTLE } from './squads.js';

const LAGOS = 3600000;
export const NUDGE_DAYS = [2, 5]; // Tuesday and Friday, Lagos time

async function nudgeFor(userId) {
  const mem = await repo().sqOf(userId);
  if (!mem) return 'nudge_join';
  const sq = await repo().sqGet(mem.squad_id);
  if (!sq || sq.leader !== userId) return null;
  if ((await repo().sqCount(sq.id)) < MIN_BATTLE) return 'nudge_grow';
  return (await inBattle(sq.id)) ? null : 'nudge_battle';
}

export async function runReminders(now = Date.now(), limit = 400) {
  const dow = new Date(now + LAGOS).getUTCDay();
  const ids = await repo().pushUserIds(limit);
  const active = await repo().activitySince(24);
  const out = { users: ids.length, digests: 0, nudges: 0 };
  for (let i = 0; i < ids.length; i += 15) {
    await Promise.all(ids.slice(i, i + 15).map(async (id) => {
      try {
        const kind = NUDGE_DAYS.includes(dow) ? await nudgeFor(id) : null;
        if (kind) { // a nudge day: they get the nudge (once), never a digest on top of it
          if (await repo().notifySystem(id, kind, 72)) { out.nudges++; await pushTo(id); }
          return;
        }
        if (active > 0 && (await repo().notifySystem(id, 'digest', 20))) { out.digests++; await pushTo(id); }
      } catch (e) { console.error('reminder failed', e && e.message); }
    }));
  }
  return out;
}
