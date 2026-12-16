// Community features: public profiles, follows, cheers and the activity feed.
// A profile row is a small public summary (name, XP, on/off switch). Emails are never exposed here.
import { repo } from './deps.js';
import { notifyUser } from './notify.js';
import { displayName } from './leaderboard.js';
import { honestXp, CATALOG, completedAll } from './xpcap.js';
import { levelInfo } from '../../js/store.js';
import { BADGES } from '../../js/badges.js';

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_FOLLOWING = 300;
export const CHEERS_PER_DAY = 40;
const LAB_IDS = Object.keys(CATALOG).filter((id) => id !== 'learn');
const LAGOS = 3600000;
export const dayKey = (now = Date.now()) => new Date(now + LAGOS).toISOString().slice(0, 10);
export const parse = (d) => { if (typeof d === 'string') { try { return JSON.parse(d); } catch { return null; } } return d || null; };

const solvedIn = (data, lab) => Object.keys(CATALOG[lab]).filter((k) => data && data.labs && data.labs[lab] && data.labs[lab].solved && data.labs[lab].solved[k] === true);
const labDone = (data, lab) => solvedIn(data, lab).length === Object.keys(CATALOG[lab]).length;

/** Keeps the public summary in step with the student's progress, and writes feed events for milestones. */
export async function syncProfile(user, clean, prev) {
  const xp = honestXp(clean);
  const row = await repo().profileUpsert(user.id, displayName(user, clean), xp);
  if (!row || row.visible === false) return;
  const events = [];
  const before = levelInfo(honestXp(prev || {})); const after = levelInfo(xp);
  if (after.level > before.level && after.level > 1) events.push(['level', after.rank]);
  for (const lab of LAB_IDS) if (labDone(clean, lab) && !(prev && labDone(prev, lab))) events.push(['lab', lab]);
  if (completedAll(clean) && clean.cert && !(prev && prev.cert && completedAll(prev))) events.push(['hall', 'hall']);
  for (const [k, l] of events) await repo().addActivity(user.id, k, l);
  // Followers hear about it straight away (in the app, and by push if they turned it on). Everyone else gets the daily digest.
  if (events.length) {
    const followers = await repo().followerIds(user.id, 50);
    for (const [k] of events) await Promise.allSettled(followers.map((f) => notifyUser(f, `act_${k}`, user.id)));
  }
}

let lastSweep = 0;
/** Creates summaries for students who saved progress before the community existed. At most once a minute. */
export async function sweepProfiles(now = Date.now()) {
  if (now - lastSweep < 60000) return;
  lastSweep = now;
  for (const { user, data } of await repo().profilesMissing(200)) {
    try { await repo().profileUpsert(user.id, displayName(user, data), honestXp(data)); } catch (e) { console.error('profile sweep failed', e && e.message); }
  }
}
export function resetProfileSweep() { lastSweep = 0; }

/** Ids from this list whose owners switched their profile off. */
export const hiddenAmong = (ids) => repo().hiddenAmong(ids.filter((i) => i && UUID.test(i)));

const card = (r, following) => ({ id: r.user_id, name: r.name, xp: r.xp, following: following.has(r.user_id) });

export async function ensureProfile(id) {
  let row = await repo().profileGet(id);
  if (row) return row;
  const user = await repo().findUserById(id);
  const data = parse(await repo().getProgress(id));
  if (!user || !data) return null;
  await repo().profileUpsert(id, displayName(user, data), honestXp(data));
  return repo().profileGet(id);
}

export async function profilePayload(viewer, id) {
  const row = await ensureProfile(id);
  const isMe = id === viewer.id;
  if (!row || (!row.visible && !isMe)) return null;
  const data = parse(await repo().getProgress(id)) || {};
  const xp = honestXp(data);
  const labs = {}; const honestLabs = {};
  for (const lab of Object.keys(CATALOG)) {
    const ids = solvedIn(data, lab);
    labs[lab] = { solved: ids.length, total: Object.keys(CATALOG[lab]).length };
    honestLabs[lab] = { solved: Object.fromEntries(ids.map((k) => [k, true])), best: 0 };
  }
  const state = { xp, labs: honestLabs, streak: { count: Math.min(10000, Number(data.streak && data.streak.count) || 0), last: '' }, cert: data.cert ? { ok: true } : null };
  const labList = LAB_IDS.map((lab) => ({ id: lab, total: labs[lab].total }));
  const badges = BADGES.filter((b) => b.id !== 'owl' && b.test(state, labList)).map((b) => b.id);
  const counts = await repo().socialCounts(id);
  return {
    id, me: isMe, name: row.name, xp, joined: row.created_at ? new Date(row.created_at).toISOString() : null, visible: row.visible,
    hall: completedAll(data) && !!data.cert, streak: state.streak.count, labs, badges,
    followers: counts.followers, following: counts.following, cheers: counts.cheers,
    iFollow: isMe ? false : await repo().isFollowing(viewer.id, id),
    cheeredToday: isMe ? false : await repo().cheeredToday(viewer.id, id, dayKey()),
  };
}

export async function people(viewer) {
  await sweepProfiles();
  const following = await repo().followingSet(viewer.id);
  return (await repo().peopleRecent(viewer.id, 20)).map((r) => card(r, following));
}
export async function search(viewer, q) {
  const following = await repo().followingSet(viewer.id);
  return (await repo().peopleSearch(viewer.id, q, 20)).map((r) => card(r, following));
}
export async function connections(viewer, id, kind) {
  const row = await repo().profileGet(id);
  if (!row || (!row.visible && id !== viewer.id)) return null;
  const following = await repo().followingSet(viewer.id);
  return (await repo().connections(id, kind, 50)).map((r) => card(r, following));
}
export async function feed(viewer, scope) {
  const rows = await repo().feed(viewer.id, scope === 'all', 30);
  return rows.map((r) => ({ id: r.id, user: { id: r.user_id, name: r.name, xp: r.xp }, kind: r.kind, label: r.label, at: r.created_at }));
}
