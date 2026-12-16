// Squads: small teams with a weekly race, a private chat and squad-vs-squad profile battles.
// All rules are enforced here on the server; the browser only displays what it is sent.
import { randomBytes } from 'node:crypto';
import { repo } from './deps.js';
import { weekKey, weekResetIn } from './leaderboard.js';
import { ensureProfile, UUID, search as searchPeople } from './social.js';
import { notifyUser, notifyThrottled } from './notify.js';
import { byId, pickFor, maxPoints, DEFEND_POINTS, isRight } from './challenges.js';
import { levelInfo } from '../../js/store.js';
import { parseCrest, crestString, crestColor, lockedItems } from '../../js/crest.js';

export const MAX_MEMBERS = 8;
export const MIN_BATTLE = 3;
export const BATTLE_MS = 72 * 3600000;
export const PENDING_MS = 24 * 3600000;
export const MSG_MAX = 300;
export const REACTS = ['fire', 'flag', 'clap'];
const BLOCKED = /\b(fuck\w*|shit\w*|bitch\w*|nigg\w*|cunt|whore|slut|rape\w*|dick|pussy)\b/i;
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _.-]{2,19}$/;
export class Rule extends Error { constructor(code, status = 400) { super(code); this.code = code; this.status = status; } }

const code8 = () => randomBytes(5).toString('hex');
const cleanText = (s, max) => String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const memberView = (m, viewerIsLeader, leaderId) => ({
  id: m.visible ? m.user_id : null, name: m.visible ? m.name : 'Anonymous member', xp: m.visible ? m.xp : 0, week: m.week_xp, leader: m.user_id === leaderId,
  level: m.visible ? levelInfo(m.xp).level : 1, ...(viewerIsLeader && m.user_id !== leaderId ? { kickId: m.user_id } : {}),
});

/** Checks a crest the squad designed and returns the string to store plus its main colour. Locked items need battle wins. */
function checkCrest(raw, wins, legacyColor) {
  const c = parseCrest(raw, legacyColor);
  if (raw && lockedItems(c, wins).length) throw new Rule('crest_locked', 403);
  return { crest: crestString(c), color: crestColor(c) };
}

async function nameOf(id) { const p = await repo().profileGet(id); return p ? p.name : 'A student'; }

/** Slot for a new member: the clue group the squad has the fewest people on. */
async function nextSlot(squadId) {
  const ms = await repo().sqMembers(squadId, weekKey());
  const n = [0, 0, 0]; ms.forEach((m) => { n[m.slot % 3] += 1; });
  return n.indexOf(Math.min(...n));
}

export async function inBattle(squadId) {
  for (const b of await repo().btFor(squadId, 5)) { await tidy(b); if ((await repo().btGet(b.id)).status === 'pending' || (await repo().btGet(b.id)).status === 'active') return true; }
  return false;
}

/** Expires old challenges and ends battles whose time is up. Safe to call on every read. */
export async function tidy(b, now = Date.now()) {
  if (b.status === 'pending' && now - Date.parse(b.created_at) > PENDING_MS) await repo().btClose(b.id, 'expired');
  if (b.status === 'active' && Date.parse(b.ends_at) <= now) await settle(b.id, null);
}

async function scoreOf(battleId, squadId) {
  const f = (await repo().btFindings(battleId)).filter((x) => x.squad_id === squadId);
  return { points: f.reduce((s, x) => s + x.points, 0), last: f.length ? Date.parse(f[f.length - 1].created_at) : Infinity, n: f.length };
}

/** Ends an active battle. `finisher` is a squad that has just collected every point (wins at once). */
export async function settle(id, finisher) {
  const b = await repo().btGet(id);
  if (!b || b.status !== 'active') return;
  const a = await scoreOf(id, b.a_squad); const c = await scoreOf(id, b.b_squad);
  let winner = null;
  if (finisher) winner = finisher;
  else if (a.points !== c.points) winner = a.points > c.points ? b.a_squad : b.b_squad;
  else if (a.points > 0 && a.last !== c.last) winner = a.last < c.last ? b.a_squad : b.b_squad; // same score: the squad that got there first
  if (!(await repo().btFinish(id, winner, a.points, c.points))) return;
  for (const [mine, theirs] of [[b.a_squad, b.b_squad], [b.b_squad, b.a_squad]]) {
    const sq = await repo().sqGet(theirs);
    const kind = !winner ? 'draw' : winner === mine ? 'won' : 'lost';
    if (!sq) continue;
    for (const m of await repo().sqMembers(mine, weekKey())) await notifyUser(m.user_id, kind, sq.leader);
  }
}

async function recordOf(id) { const r = await repo().btRecord(id); return { won: r.won, lost: r.lost, draw: r.drawn }; }

async function ranked() { return repo().sqList('', 200, weekKey()); }

export async function home(user) {
  const week = weekKey();
  const race = await ranked();
  const mem = await repo().sqOf(user.id);
  const top = race.slice(0, 10).map((s, i) => ({ id: s.id, rank: i + 1, name: s.name, color: s.color, crest: s.crest || '', members: s.members, xp: s.week_xp, mine: !!mem && s.id === mem.squad_id }));
  const mine = mem ? await squadPayload(user, mem.squad_id) : null;
  return { mine, race: top, resetIn: weekResetIn(), week, max: MAX_MEMBERS };
}

export async function list(user, q) {
  const week = weekKey();
  const rows = await repo().sqList(q, 20, week);
  return rows.map((s) => ({ id: s.id, name: s.name, motto: s.motto, color: s.color, crest: s.crest || '', open: s.open, members: s.members, full: s.members >= MAX_MEMBERS, xp: s.week_xp }));
}

export async function squadPayload(viewer, idOrRow, code = '') {
  const row = typeof idOrRow === 'string' ? await repo().sqGet(idOrRow) : idOrRow;
  if (!row) return null;
  const week = weekKey();
  const mem = await repo().sqOf(viewer.id);
  const isMember = !!mem && mem.squad_id === row.id;
  const isLeader = row.leader === viewer.id;
  const members = await repo().sqMembers(row.id, week);
  const race = await ranked();
  const idx = race.findIndex((s) => s.id === row.id);
  const battles = [];
  for (const b of await repo().btFor(row.id, 6)) {
    await tidy(b);
    const nb = await repo().btGet(b.id);
    if (nb.status === 'expired' || nb.status === 'declined') continue;
    const mineIsA = nb.a_squad === row.id;
    const other = await repo().sqGet(mineIsA ? nb.b_squad : nb.a_squad);
    battles.push({ id: nb.id, status: nb.status, versus: other ? { id: other.id, name: other.name, color: other.color, crest: other.crest || '' } : null, mine: mineIsA ? nb.a_score : nb.b_score, theirs: mineIsA ? nb.b_score : nb.a_score,
      result: nb.status === 'done' ? (!nb.winner ? 'draw' : nb.winner === row.id ? 'won' : 'lost') : null, incoming: nb.status === 'pending' && nb.b_squad === row.id, endsAt: nb.ends_at });
  }
  const showCode = isMember || (code && code === row.code);
  return {
    id: row.id, name: row.name, motto: row.motto, color: row.color, crest: row.crest || '', open: row.open, members: members.length, max: MAX_MEMBERS, wins: (await repo().btRecord(row.id)).won,
    xp: members.reduce((t, m) => t + m.week_xp, 0), rank: idx >= 0 ? idx + 1 : null, total: race.length,
    record: await recordOf(row.id), isMember, isLeader, canBattle: members.length >= MIN_BATTLE,
    code: isMember ? row.code : null, invited: !isMember && showCode && !row.open,
    list: members.map((m) => memberView(m, isLeader, row.leader)), battles, minBattle: MIN_BATTLE,
    myBattle: await myBattle(viewer, mem),
    me: { squadId: mem ? mem.squad_id : null, leader: mem ? (await repo().sqGet(mem.squad_id) || {}).leader === viewer.id : false },
  };
}

async function myBattle(viewer, mem) {
  if (!mem) return null;
  for (const b of await repo().btFor(mem.squad_id, 5)) { await tidy(b); const nb = await repo().btGet(b.id); if (nb.status === 'pending' || nb.status === 'active') return nb.id; }
  return null;
}

export async function squadByCode(viewer, code) {
  const row = await repo().sqByCode(String(code || '').toLowerCase().replace(/[^a-f0-9]/g, '').slice(0, 12));
  return row ? squadPayload(viewer, row, row.code) : null;
}

// ---------------- membership ----------------
export async function create(user, b) {
  if (await repo().sqOf(user.id)) throw new Rule('already_in_squad');
  const name = cleanText(b.name, 20); const motto = cleanText(b.motto, 40);
  if (!NAME_RE.test(name) || BLOCKED.test(name) || BLOCKED.test(motto)) throw new Rule('bad_name');
  if (await repo().sqNameTaken(name)) throw new Rule('name_taken', 409);
  const { crest, color } = checkCrest(b.crest, 0, b.color);
  await ensureProfile(user.id);
  const id = await repo().sqCreate({ name, motto, color, open: b.open !== false, leader: user.id, code: code8(), crest });
  if (!id) throw new Rule('name_taken', 409);
  return squadPayload(user, id);
}

/** Puts a student into a squad once every rule has been checked. */
async function enter(user, row) {
  if (await repo().sqOf(user.id)) throw new Rule('already_in_squad');
  if ((await repo().sqCount(row.id)) >= MAX_MEMBERS) throw new Rule('squad_full', 409);
  if (await inBattle(row.id)) throw new Rule('in_battle', 409);
  await ensureProfile(user.id);
  if (!(await repo().sqJoin(row.id, user.id, await nextSlot(row.id)))) throw new Rule('already_in_squad');
  await repo().sqInviteClear(user.id);
  await notifyUser(row.leader, 'squad_join', user.id);
}

export async function join(user, b) {
  if (await repo().sqOf(user.id)) throw new Rule('already_in_squad');
  let row = UUID.test(String(b.id || '')) ? await repo().sqGet(b.id) : null;
  const code = String(b.code || '').toLowerCase().replace(/[^a-f0-9]/g, '').slice(0, 12);
  if (!row && code) row = await repo().sqByCode(code);
  if (!row) throw new Rule('not_found', 404);
  if (!row.open && code !== row.code && !(await repo().sqInviteGet(row.id, user.id))) throw new Rule('invite_only', 403);
  await enter(user, row);
  return squadPayload(user, row.id);
}

// ---------------- invitations ----------------
const MAX_PENDING = 10;

/** Finds students a member can invite. Students already in a squad are marked so they cannot be invited. */
export async function find(user, q) {
  const mem = await repo().sqOf(user.id);
  if (!mem) throw new Rule('forbidden', 403);
  if (q.length < 2) return [];
  const people = await searchPeople(user, q);
  const ids = people.map((p) => p.id);
  const invited = new Set(await repo().sqInvited(mem.squad_id, ids));
  const out = [];
  for (const p of people) {
    const m = await repo().sqOf(p.id);
    out.push({ id: p.id, name: p.name, level: levelInfo(p.xp).level, inSquad: !!m, invited: invited.has(p.id) });
  }
  return out;
}

export async function invite(user, targetId) {
  const mem = await repo().sqOf(user.id);
  const sq = mem && await repo().sqGet(mem.squad_id);
  if (!sq) throw new Rule('forbidden', 403);
  const target = UUID.test(String(targetId || '')) ? await repo().profileGet(targetId) : null;
  if (!target || target.visible === false || targetId === user.id) throw new Rule('not_found', 404);
  if (await repo().sqOf(targetId)) throw new Rule('target_in_squad', 409);
  if ((await repo().sqCount(sq.id)) >= MAX_MEMBERS) throw new Rule('squad_full', 409);
  if ((await repo().rateHit(`sqinv:${user.id}`, 3600)) > 20) throw new Rule('too_many', 429);
  if (!(await repo().sqInviteGet(sq.id, targetId)) && (await repo().sqInvitePending(sq.id)) >= MAX_PENDING) throw new Rule('invite_limit', 409);
  await repo().sqInviteAdd(sq.id, targetId, user.id);
  await notifyUser(targetId, 'squad_invite', user.id);
}

export async function invitesOf(user) {
  return (await repo().sqInvitesFor(user.id)).map((i) => ({
    squad: { id: i.squad_id, name: i.name, color: i.color, crest: i.crest || '', members: i.members, max: MAX_MEMBERS },
    from: i.from_name && i.from_visible !== false ? i.from_name : 'A student', at: i.created_at,
  }));
}

export async function acceptInvite(user, squadId) {
  const row = UUID.test(String(squadId || '')) ? await repo().sqGet(squadId) : null;
  const inv = row && await repo().sqInviteGet(row.id, user.id);
  if (!inv) throw new Rule('not_found', 404);
  await enter(user, row);
  if (inv.from_user) await notifyUser(inv.from_user, 'invite_accepted', user.id);
  return squadPayload(user, row.id);
}

export async function declineInvite(user, squadId) {
  if (UUID.test(String(squadId || ''))) await repo().sqInviteDelete(squadId, user.id);
}

/** Removes a member. If the leader goes, the longest-standing member takes over; an empty squad is deleted. */
export async function removeMember(userId) {
  const mem = await repo().sqOf(userId);
  if (!mem) return;
  await repo().sqLeave(userId);
  const sq = await repo().sqGet(mem.squad_id);
  if (!sq) return;
  const rest = await repo().sqMembers(sq.id, weekKey());
  if (!rest.length) { await repo().sqDelete(sq.id); return; }
  if (sq.leader === userId) await repo().sqSetLeader(sq.id, rest[0].user_id);
}
export const leave = async (user) => { await removeMember(user.id); };

export async function kick(user, targetId) {
  const mem = await repo().sqOf(user.id);
  const sq = mem && await repo().sqGet(mem.squad_id);
  if (!sq || sq.leader !== user.id) throw new Rule('forbidden', 403);
  const t = UUID.test(String(targetId || '')) ? await repo().sqOf(targetId) : null;
  if (!t || t.squad_id !== sq.id || targetId === user.id) throw new Rule('not_found', 404);
  await repo().sqLeave(targetId);
}

export async function edit(user, b) {
  const mem = await repo().sqOf(user.id);
  const sq = mem && await repo().sqGet(mem.squad_id);
  if (!sq || sq.leader !== user.id) throw new Rule('forbidden', 403);
  const motto = cleanText(b.motto, 40);
  if (BLOCKED.test(motto)) throw new Rule('bad_name');
  const wins = (await repo().btRecord(sq.id)).won;
  const next = b.crest ? checkCrest(b.crest, wins, sq.color) : { crest: sq.crest || crestString(parseCrest('', sq.color)), color: sq.color };
  await repo().sqUpdate(sq.id, motto, next.color, b.open !== false, next.crest);
  return squadPayload(user, sq.id);
}

// ---------------- chat ----------------
async function memberOf(user, squadId) {
  const mem = await repo().sqOf(user.id);
  if (!mem || mem.squad_id !== squadId) throw new Rule('forbidden', 403);
  return mem;
}

export async function chat(user, id) {
  if (!UUID.test(String(id || ''))) throw new Rule('not_found', 404);
  await memberOf(user, id);
  const sq = await repo().sqGet(id);
  const rows = await repo().sqMsgs(id, 40);
  const reacts = await repo().sqReacts(rows.map((r) => r.id));
  return {
    me: user.id, leader: sq ? sq.leader : null,
    items: rows.map((r) => {
      const counts = {}; const mine = [];
      for (const k of REACTS) counts[k] = 0;
      for (const x of reacts) if (x.msg_id === r.id) { counts[x.kind] = (counts[x.kind] || 0) + 1; if (x.user_id === user.id) mine.push(x.kind); }
      return { id: r.id, mine: r.user_id === user.id, user: { id: r.visible === false ? null : r.user_id, name: r.visible === false ? 'Anonymous member' : r.name, level: levelInfo(r.visible === false ? 0 : r.xp).level }, body: r.body, at: r.created_at, counts, reacted: mine };
    }),
  };
}

export async function send(user, id, text) {
  await memberOf(user, id);
  const body = cleanText(text, MSG_MAX);
  if (!body) throw new Rule('empty');
  if (BLOCKED.test(body)) throw new Rule('blocked_words');
  if ((await repo().rateHit(`sqmsg:${user.id}`, 60)) > 12) throw new Rule('too_many', 429);
  const msgId = await repo().sqMsgAdd(id, user.id, body);
  const names = [...new Set([...body.matchAll(/@([A-Za-z0-9_.-]{2,24})/g)].map((m) => m[1].toLowerCase()))].slice(0, 3);
  const members = await repo().sqMembers(id, weekKey());
  const mentioned = members.filter((m) => m.user_id !== user.id && names.includes(m.name.toLowerCase()));
  await Promise.allSettled(mentioned.map((m) => notifyUser(m.user_id, 'mention', user.id)));
  // everyone else in the squad hears about it, at most once every 10 minutes each so a busy chat does not flood phones
  const rest = members.filter((m) => m.user_id !== user.id && !mentioned.some((x) => x.user_id === m.user_id));
  await Promise.allSettled(rest.map((m) => notifyThrottled(m.user_id, 'squad_chat', user.id, 600)));
  return msgId;
}

export async function removeMsg(user, msgId) {
  const m = await repo().sqMsgGet(Number(msgId));
  if (!m) throw new Rule('not_found', 404);
  await memberOf(user, m.squad_id);
  const sq = await repo().sqGet(m.squad_id);
  if (m.user_id !== user.id && (!sq || sq.leader !== user.id)) throw new Rule('forbidden', 403);
  await repo().sqMsgDelete(m.id);
}

export async function react(user, msgId, kind) {
  const m = await repo().sqMsgGet(Number(msgId));
  if (!m || !REACTS.includes(kind)) throw new Rule('not_found', 404);
  await memberOf(user, m.squad_id);
  await repo().sqReactToggle(m.id, user.id, kind);
}

// ---------------- battles ----------------
export async function challenge(user, targetId) {
  const mem = await repo().sqOf(user.id);
  const mine = mem && await repo().sqGet(mem.squad_id);
  if (!mine || mine.leader !== user.id) throw new Rule('forbidden', 403);
  const target = UUID.test(String(targetId || '')) ? await repo().sqGet(targetId) : null;
  if (!target || target.id === mine.id) throw new Rule('not_found', 404);
  if ((await repo().sqCount(mine.id)) < MIN_BATTLE || (await repo().sqCount(target.id)) < MIN_BATTLE) throw new Rule('too_small', 409);
  if ((await inBattle(mine.id)) || (await inBattle(target.id))) throw new Rule('in_battle', 409);
  const id = await repo().btCreate(mine.id, target.id);
  await notifyUser(target.leader, 'challenge', user.id);
  return id;
}

export async function respond(user, battleId, accept) {
  const b = await repo().btGet(Number(battleId));
  if (!b) throw new Rule('not_found', 404);
  await tidy(b);
  const cur = await repo().btGet(b.id);
  if (cur.status !== 'pending') throw new Rule('not_pending', 409);
  const [a, c] = [await repo().sqGet(cur.a_squad), await repo().sqGet(cur.b_squad)];
  if (!a || !c) throw new Rule('not_found', 404);
  if (accept && user.id !== c.leader) throw new Rule('forbidden', 403);
  if (accept) {
    if ((await repo().sqCount(a.id)) < MIN_BATTLE || (await repo().sqCount(c.id)) < MIN_BATTLE) throw new Rule('too_small', 409);
    const now = Date.now();
    if (!(await repo().btStart(cur.id, pickFor(cur.id).id, now, now + BATTLE_MS))) throw new Rule('not_pending', 409);
    await notifyUser(a.leader, 'accepted', user.id);
  } else if (user.id === c.leader || user.id === a.leader) {
    await repo().btClose(cur.id, 'declined'); // the other side says no, or the challenger takes it back
  } else throw new Rule('forbidden', 403);
}

const sideOf = (b, squadId) => (b.a_squad === squadId ? 'a' : b.b_squad === squadId ? 'b' : null);

export async function battle(user, battleId) {
  let b = await repo().btGet(Number(battleId));
  if (!b) throw new Rule('not_found', 404);
  await tidy(b); b = await repo().btGet(b.id);
  const mem = await repo().sqOf(user.id);
  const side = mem ? sideOf(b, mem.squad_id) : null;
  if (!side) throw new Rule('forbidden', 403);
  const myId = side === 'a' ? b.a_squad : b.b_squad; const theirId = side === 'a' ? b.b_squad : b.a_squad;
  const [mySq, theirSq] = [await repo().sqGet(myId), await repo().sqGet(theirId)];
  const sqInfo = async (sq, id) => ({ id, name: sq ? sq.name : 'A squad', color: sq ? sq.color : '#94a3b8', crest: sq ? sq.crest || '' : '', members: await repo().sqCount(id) });
  const out = { id: b.id, status: b.status, mine: await sqInfo(mySq, myId), theirs: await sqInfo(theirSq, theirId), isLeader: !!mySq && mySq.leader === user.id,
    incoming: b.status === 'pending' && b.b_squad === myId, createdAt: b.created_at, startsAt: b.starts_at, endsAt: b.ends_at, now: new Date().toISOString() };
  if (b.status === 'pending' || b.status === 'declined' || b.status === 'expired') return out;
  const ch = byId(b.challenge) || pickFor(b.id);
  const found = await repo().btFindings(b.id);
  const mineF = found.filter((f) => f.squad_id === myId); const theirF = found.filter((f) => f.squad_id === theirId);
  const done = b.status === 'done';
  const slot = mem.slot % 3;
  out.max = maxPoints(ch);
  out.score = { mine: mineF.reduce((s, f) => s + f.points, 0), theirs: theirF.reduce((s, f) => s + f.points, 0) };
  out.found = { mine: mineF.length, theirs: theirF.length, total: ch.findings.length + 1 };
  out.winner = done ? (!b.winner ? 'draw' : b.winner === myId ? 'mine' : 'theirs') : null;
  out.profile = { id: ch.id, name: ch.name, handle: ch.handle, tagline: ch.tagline, intro: ch.intro, slot, parts: done ? ch.parts : [ch.parts[slot]], partCount: ch.parts.length };
  out.findings = ch.findings.map((f) => {
    const hit = mineF.find((x) => x.finding === f.id);
    return { id: f.id, q: f.q, points: f.points, done: !!hit, by: hit ? hit.name : null, answer: done || hit ? f.answers[0] : null };
  });
  const dHit = mineF.find((x) => x.finding === 'defend');
  out.defend = { q: ch.defend.q, options: ch.defend.options, points: DEFEND_POINTS, done: !!dHit, by: dHit ? dHit.name : null, correct: done || dHit ? ch.defend.correct : null, explain: done || dHit ? ch.defend.explain : null };
  return out;
}

async function activeFor(user, battleId) {
  let b = await repo().btGet(Number(battleId));
  if (!b) throw new Rule('not_found', 404);
  await tidy(b); b = await repo().btGet(b.id);
  const mem = await repo().sqOf(user.id);
  const side = mem ? sideOf(b, mem.squad_id) : null;
  if (!side) throw new Rule('forbidden', 403);
  if (b.status !== 'active') throw new Rule('battle_over', 409);
  return { b, mem, squadId: mem.squad_id };
}

async function afterFinding(b, squadId) {
  const ch = byId(b.challenge) || pickFor(b.id);
  const s = await scoreOf(b.id, squadId);
  if (s.points >= maxPoints(ch)) await settle(b.id, squadId);
}

export async function answer(user, battleId, findingId, text) {
  if ((await repo().rateHit(`bt:${user.id}`, 60)) > 15) throw new Rule('too_many', 429);
  const { b, squadId } = await activeFor(user, battleId);
  const ch = byId(b.challenge) || pickFor(b.id);
  const f = ch.findings.find((x) => x.id === findingId);
  if (!f) throw new Rule('not_found', 404);
  if (!isRight(f, text)) return { correct: false };
  const fresh = await repo().btFindingAdd(b.id, squadId, user.id, f.id, f.points);
  if (fresh) await afterFinding(b, squadId);
  return { correct: true, points: fresh ? f.points : 0, already: !fresh };
}

export async function defend(user, battleId, choice) {
  if ((await repo().rateHit(`bt:${user.id}`, 60)) > 15) throw new Rule('too_many', 429);
  const { b, squadId } = await activeFor(user, battleId);
  const ch = byId(b.challenge) || pickFor(b.id);
  if (Number(choice) !== ch.defend.correct) return { correct: false };
  const fresh = await repo().btFindingAdd(b.id, squadId, user.id, 'defend', DEFEND_POINTS);
  if (fresh) await afterFinding(b, squadId);
  return { correct: true, points: fresh ? DEFEND_POINTS : 0, already: !fresh };
}
