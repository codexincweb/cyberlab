// One endpoint for the community: GET ?action=people|search|feed|profile|connections|me|notifications|latest|pushkey,
// POST {action: follow|unfollow|cheer|visibility|read|subscribe|unsubscribe}.
import { repo } from './_lib/deps.js';
import { sha256, parseCookies, COOKIE, sameOriginPost } from './_lib/security.js';
import { UUID, MAX_FOLLOWING, CHEERS_PER_DAY, dayKey, parse, people, search, connections, feed, profilePayload } from './_lib/social.js';
import { displayName } from './_lib/leaderboard.js';
import { honestXp } from './_lib/xpcap.js';
import { notifyUser, textFor } from './_lib/notify.js';
import { vapidStatus, validEndpoint } from './_lib/push.js';
import * as sq from './_lib/squads.js';

async function userFrom(req) {
  const tok = parseCookies(req.headers.cookie)[COOKIE];
  return tok ? repo().getSessionUser(sha256(tok)) : null;
}
const bad = (res, code = 400, error = 'invalid_input') => res.status(code).json({ error });

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const user = await userFrom(req);
    if (!user) return bad(res, 401, 'unauthorized');
    if ((await repo().rateHit(`soc:${user.id}`, 60)) > 150) return bad(res, 429, 'too_many');
    if (req.method === 'GET') {
      const q = req.query || {};
      const id = String(q.id || '');
      switch (q.action) {
        case 'sq_home': return res.status(200).json({ ok: true, ...(await sq.home(user)) });
        case 'sq_list': return res.status(200).json({ ok: true, list: await sq.list(user, String(q.q || '').toLowerCase().replace(/[^a-z0-9 _.-]/g, '').trim().slice(0, 20)) });
        case 'sq_get': {
          if (!UUID.test(id)) return bad(res, 404, 'not_found');
          const p = await sq.squadPayload(user, id, String(q.code || '').toLowerCase().replace(/[^a-f0-9]/g, '').slice(0, 12));
          return p ? res.status(200).json({ ok: true, squad: p }) : bad(res, 404, 'not_found');
        }
        case 'sq_invite': { const p = await sq.squadByCode(user, q.code); return p ? res.status(200).json({ ok: true, squad: p }) : bad(res, 404, 'not_found'); }
        case 'sq_find': return res.status(200).json({ ok: true, list: await sq.find(user, String(q.q || '').replace(/[^A-Za-z0-9 _.-]/g, '').trim().slice(0, 24)) });
        case 'sq_invites': return res.status(200).json({ ok: true, list: await sq.invitesOf(user) });
        case 'sq_chat': return res.status(200).json({ ok: true, ...(await sq.chat(user, id)) });
        case 'bt_get': return res.status(200).json({ ok: true, battle: await sq.battle(user, q.id) });
        case 'people': return res.status(200).json({ ok: true, list: await people(user) });
        case 'search': {
          const term = String(q.q || '').toLowerCase().replace(/[^a-z0-9_. -]/g, '').trim().slice(0, 20);
          if (term.length < 2) return res.status(200).json({ ok: true, list: [] });
          return res.status(200).json({ ok: true, list: await search(user, term) });
        }
        case 'feed': return res.status(200).json({ ok: true, items: await feed(user, q.scope === 'all' ? 'all' : 'following') });
        case 'profile': {
          if (!UUID.test(id)) return bad(res, 404, 'not_found');
          const p = await profilePayload(user, id);
          return p ? res.status(200).json({ ok: true, profile: p }) : bad(res, 404, 'not_found');
        }
        case 'connections': {
          if (!UUID.test(id)) return bad(res, 404, 'not_found');
          const list = await connections(user, id, q.kind === 'following' ? 'following' : 'followers');
          return list ? res.status(200).json({ ok: true, list }) : bad(res, 404, 'not_found');
        }
        case 'notifications': {
          const following = await repo().followingSet(user.id);
          const rows = await repo().notifications(user.id, 30);
          const items = rows.map((r) => {
            const shown = r.name && r.visible !== false;
            return { id: r.id, kind: r.kind, at: r.created_at, read: r.read, from: shown ? { id: r.from_user, name: r.name, xp: r.xp, following: following.has(r.from_user) } : null };
          });
          return res.status(200).json({ ok: true, items, unread: await repo().unreadCount(user.id) });
        }
        case 'latest': {
          const n = await repo().latestUnread(user.id);
          return res.status(200).json({ ok: true, unread: await repo().unreadCount(user.id), item: n ? { text: textFor(n.kind, n.visible === false ? null : n.name) } : null });
        }
        case 'pushkey': { const st = vapidStatus(); return res.status(200).json(st.ok ? { ok: true, key: st.cfg.pub } : { ok: true, key: null, reason: st.reason, detail: st.detail || null }); }
        case 'me': {
          let row = await repo().profileGet(user.id);
          if (!row) { const data = parse(await repo().getProgress(user.id)); if (data) { await repo().profileUpsert(user.id, displayName(user, data), honestXp(data)); row = await repo().profileGet(user.id); } }
          const counts = await repo().socialCounts(user.id);
          return res.status(200).json({ ok: true, id: user.id, visible: row ? row.visible : true, unread: await repo().unreadCount(user.id), push: (await repo().pushList(user.id)).length > 0, ...counts });
        }
        default: return bad(res, 400);
      }
    }
    if (req.method === 'POST') {
      if (!sameOriginPost(req)) return bad(res, 403, 'forbidden');
      const b = req.body || {};
      const id = String(b.id || '');
      if (b.action === 'visibility') {
        if (typeof b.visible !== 'boolean') return bad(res);
        const data = parse(await repo().getProgress(user.id));
        if (!(await repo().profileGet(user.id))) await repo().profileUpsert(user.id, displayName(user, data), honestXp(data));
        await repo().profileSetVisible(user.id, b.visible);
        return res.status(200).json({ ok: true, visible: b.visible });
      }
      if (typeof b.action === 'string' && /^(sq|bt)_/.test(b.action)) {
        switch (b.action) {
          case 'sq_create': return res.status(200).json({ ok: true, squad: await sq.create(user, b) });
          case 'sq_join': return res.status(200).json({ ok: true, squad: await sq.join(user, b) });
          case 'sq_invite': await sq.invite(user, b.id); return res.status(200).json({ ok: true });
          case 'sq_invite_accept': return res.status(200).json({ ok: true, squad: await sq.acceptInvite(user, b.id) });
          case 'sq_invite_decline': await sq.declineInvite(user, b.id); return res.status(200).json({ ok: true });
          case 'sq_leave': await sq.leave(user); return res.status(200).json({ ok: true });
          case 'sq_kick': await sq.kick(user, b.id); return res.status(200).json({ ok: true });
          case 'sq_edit': return res.status(200).json({ ok: true, squad: await sq.edit(user, b) });
          case 'sq_send': await sq.send(user, id, b.text); return res.status(200).json({ ok: true });
          case 'sq_unsend': await sq.removeMsg(user, b.msg); return res.status(200).json({ ok: true });
          case 'sq_react': await sq.react(user, b.msg, String(b.kind || '')); return res.status(200).json({ ok: true });
          case 'bt_challenge': return res.status(200).json({ ok: true, battle: await sq.challenge(user, id) });
          case 'bt_accept': await sq.respond(user, b.id, true); return res.status(200).json({ ok: true });
          case 'bt_decline': await sq.respond(user, b.id, false); return res.status(200).json({ ok: true });
          case 'bt_answer': return res.status(200).json({ ok: true, ...(await sq.answer(user, b.id, String(b.finding || ''), String(b.text || '').slice(0, 60))) });
          case 'bt_defend': return res.status(200).json({ ok: true, ...(await sq.defend(user, b.id, b.choice)) });
          default: return bad(res);
        }
      }
      if (b.action === 'read') { await repo().markRead(user.id); return res.status(200).json({ ok: true }); }
      if (b.action === 'subscribe') {
        if (!validEndpoint(b.endpoint)) return bad(res);
        await repo().pushAdd(user.id, b.endpoint);
        return res.status(200).json({ ok: true });
      }
      if (b.action === 'unsubscribe') {
        if (typeof b.endpoint === 'string' && (await repo().pushList(user.id)).includes(b.endpoint)) await repo().pushRemove(b.endpoint);
        return res.status(200).json({ ok: true });
      }
      if (!UUID.test(id) || id === user.id) return bad(res);
      const target = await repo().profileGet(id);
      if (!target || !target.visible) return bad(res, 404, 'not_found');
      if (b.action === 'follow') {
        if (!(await repo().isFollowing(user.id, id)) && (await repo().followingCount(user.id)) >= MAX_FOLLOWING) return bad(res, 400, 'follow_limit');
        const fresh = await repo().follow(user.id, id);
        if (fresh) await notifyUser(id, 'follow', user.id);
        return res.status(200).json({ ok: true, following: true });
      }
      if (b.action === 'unfollow') { await repo().unfollow(user.id, id); return res.status(200).json({ ok: true, following: false }); }
      if (b.action === 'cheer') {
        const day = dayKey();
        if (await repo().cheeredToday(user.id, id, day)) return res.status(200).json({ ok: true, already: true });
        if ((await repo().rateHit(`cheer:${user.id}`, 86400)) > CHEERS_PER_DAY) return bad(res, 429, 'too_many');
        const fresh = await repo().cheer(user.id, id, day);
        if (fresh) await notifyUser(id, 'cheer', user.id);
        return res.status(200).json({ ok: true, already: false });
      }
      return bad(res);
    }
    res.setHeader('Allow', 'GET, POST');
    return bad(res, 405, 'method');
  } catch (e) {
    if (e instanceof sq.Rule) return bad(res, e.status, e.code);
    console.error('social error', e && e.message);
    return bad(res, 500, 'server');
  }
}
