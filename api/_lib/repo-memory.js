// In-memory twin of repo-neon.js. Used ONLY by the local test server (tests/ and server/dev.mjs --memory).
// Production never imports this: deps.js throws if DATABASE_URL is missing.
import { randomUUID } from 'node:crypto';

export function createMemoryRepo() {
  const users = new Map(); const sessions = new Map(); const tokens = new Map(); const progress = new Map(); const hits = new Map();
  const lbM = new Map(); let tick = 0;
  const lbSorted = () => [...lbM.values()].sort((a, b) => b.xp - a.xp || Number(a.is_seed) - Number(b.is_seed) || a.t - b.t);
  const wkM = new Map(); const hallM = new Map(); const goneM = [];
  const wkSorted = (week) => [...wkM.values()].filter((r) => r.week === week).sort((a, b) => b.xp - a.xp || Number(a.is_seed) - Number(b.is_seed) || a.t - b.t);
  const profM = new Map(); const followM = new Set(); const cheerM = new Set(); let actM = []; let actId = 0; let noteM = []; let noteId = 0; const pushM = new Map();
  const sqInvM = new Map(); const sqM = new Map(); const sqMemM = new Map(); let sqMsgM = []; let sqMsgId = 0; const sqReactM = new Map(); let btM = []; let btId = 0; const btFindM = [];
  const presenceM = new Map(); const seenPage = new Set();
  const viewsM = new Map(); const visM = new Map();
  const repoPay = new Map(); const claimsM = new Map();
  const byEmail = (e) => [...users.values()].find((u) => u.email === e) || null;
  const pub = (u) => (u ? { ...u } : null);
  return {
    users, sessions, tokens, progress,
    findUserByEmail: async (e) => pub(byEmail(e)),
    findUserByGoogle: async (s) => pub([...users.values()].find((u) => u.google_sub === s)),
    findUserById: async (id) => pub(users.get(id)),
    createUser: async ({ email, username, pwHash, googleSub, verified }) => {
      if (byEmail(email)) return null;
      const u = { id: randomUUID(), email, username, pw_hash: pwHash, google_sub: googleSub, email_verified: verified, created_at: new Date().toISOString() };
      users.set(u.id, u); return pub(u);
    },
    markVerified: async (id) => { users.get(id).email_verified = true; },
    linkGoogle: async (id, sub) => { const u = users.get(id); u.google_sub = sub; u.email_verified = true; },
    setPassword: async (id, h) => { users.get(id).pw_hash = h; },
    createSession: async (h, userId, exp) => { sessions.set(h, { userId, exp: new Date(exp).getTime() }); },
    touchSession: async (h, exp) => { const s = sessions.get(h); const e = new Date(exp).getTime(); if (!s || s.exp < Date.now() + 13 * 3600000 || s.exp >= e - 86400000) return false; s.exp = e; return true; },
    getSessionUser: async (h) => { const s = sessions.get(h); if (!s || s.exp < Date.now()) return null; return pub(users.get(s.userId)); },
    deleteSession: async (h) => { sessions.delete(h); },
    deleteUserSessions: async (id) => { for (const [k, v] of sessions) if (v.userId === id) sessions.delete(k); },
    purgeExpired: async () => {},
    createEmailToken: async (h, userId, kind, exp) => { tokens.set(h, { userId, kind, exp: new Date(exp).getTime(), used: false }); },
    peekEmailToken: async (h, kind) => { const t = tokens.get(h); return t && t.kind === kind && !t.used && t.exp > Date.now() ? t.userId : null; },
    consumeEmailToken: async (h, kind) => { const t = tokens.get(h); if (!t || t.kind !== kind || t.used || t.exp < Date.now()) return null; t.used = true; return t.userId; },
    rateHit: async (key, sec) => { const n = Date.now(); const r = hits.get(key); if (!r || r.reset < n) { hits.set(key, { count: 1, reset: n + sec * 1000 }); return 1; } r.count += 1; return r.count; },
    clearHits: async (key) => { hits.delete(key); },
    payments: new Map(),
    createPayment: async (ref, userId, amount, currency) => { repoPay.set(ref, { tx_ref: ref, user_id: userId, amount, currency, status: 'pending', flw: null }); },
    getPayment: async (ref) => (repoPay.get(ref) ? { ...repoPay.get(ref) } : null),
    markPaymentPaid: async (ref, flwId) => { const p = repoPay.get(ref); if (!p || p.status !== 'pending') return false; if ([...repoPay.values()].some((x) => x.flw === String(flwId))) return false; p.status = 'paid'; p.flw = String(flwId); return true; },
    hasPaid: async (userId) => [...repoPay.values()].some((p) => p.user_id === userId && p.status === 'paid'),
    claims: new Map(),
    findPendingManualPayment: async (userId) => { const p = [...repoPay.values()].reverse().find((x) => x.user_id === userId && x.status === 'pending' && /^CL-[A-Z2-9]{6}$/.test(x.tx_ref)); return p ? { ...p } : null; },
    upsertClaim: async (ref, userId, sender, note) => { claimsM.set(ref, { tx_ref: ref, user_id: userId, sender_name: sender, note, claimed_at: new Date().toISOString() }); },
    getClaim: async (ref) => (claimsM.get(ref) ? { ...claimsM.get(ref) } : null),
    listClaims: async () => [...claimsM.values()].filter((c) => repoPay.get(c.tx_ref)?.status === 'pending').map((c) => { const u = users.get(c.user_id); const p = repoPay.get(c.tx_ref); return { ...c, email: u.email, username: u.username, amount: p.amount, currency: p.currency }; }),
    deleteClaim: async (ref) => { claimsM.delete(ref); },
    lbMap: null,
    lbCount: async () => lbM.size,
    lbMin: async () => (lbM.size ? Math.min(...[...lbM.values()].map((r) => r.xp)) : 0),
    lbHas: async (userId) => lbM.has('u:' + userId),
    lbSeed: async (seeds) => { seeds.forEach(([n, x], i) => { if (!lbM.has('seed-' + i)) lbM.set('seed-' + i, { id: 'seed-' + i, user_id: null, username: n, xp: x, is_seed: true, t: i }); }); },
    lbUpsert: async (userId, username, xp) => { const k = 'u:' + userId; const o = lbM.get(k); lbM.set(k, { id: k, user_id: userId, username, xp, is_seed: false, t: o ? o.t : ++tick + 1000 }); },
    lbTrim: async (limit) => { for (const r of lbSorted().slice(limit)) lbM.delete(r.id); },
    lbTop: async (limit) => lbSorted().slice(0, limit).map((r) => ({ user_id: r.user_id, username: r.username, xp: r.xp })),
    wkCount: async (week) => [...wkM.values()].filter((r) => r.week === week).length,
    wkPurge: async (week) => { for (const [k, r] of wkM) if (r.week !== week) wkM.delete(k); },
    wkSeed: async (week, seeds) => { seeds.forEach(([n, x], i) => wkM.set('seed-' + i, { id: 'seed-' + i, user_id: null, username: n, week, xp: x, is_seed: true, t: i })); },
    wkAdd: async (userId, username, week, delta) => { const k = 'u:' + userId; const o = wkM.get(k); wkM.set(k, { id: k, user_id: userId, username, week, xp: o && o.week === week ? o.xp + delta : delta, is_seed: false, t: o ? o.t : ++tick + 1000 }); },
    wkTrimSeeds: async (week, limit) => { const keep = new Set(wkSorted(week).slice(0, limit).map((r) => r.id)); for (const [k, r] of wkM) if (r.is_seed && !keep.has(k)) wkM.delete(k); },
    wkTop: async (week, limit) => wkSorted(week).slice(0, limit).map((r) => ({ user_id: r.user_id, username: r.username, xp: r.xp })),
    wkMine: async (userId, week) => { const r = wkM.get('u:' + userId); return r && r.week === week ? r.xp : 0; },
    wkAll: () => [...wkM.values()],
    deleteUser: async (id) => {
      sqMemM.delete(id); users.delete(id); progress.delete(id); profM.delete(id); for (const k of [...followM]) if (k.split('|').includes(id)) followM.delete(k); for (const k of [...cheerM]) { const [a, b] = k.split('|'); if (a === id || b === id) cheerM.delete(k); } actM = actM.filter((a) => a.user_id !== id); noteM = noteM.filter((n) => n.user_id !== id && n.from_user !== id); for (const [e, v] of [...pushM]) if (v.userId === id) pushM.delete(e); lbM.delete('u:' + id); wkM.delete('u:' + id); hallM.delete(id);
      for (const [k, v] of sessions) if (v.userId === id) sessions.delete(k);
      for (const [k, v] of tokens) if (v.userId === id || v.user_id === id) tokens.delete(k);
      for (const p of presenceM.values()) if (p.user_id === id) p.user_id = null;
    },
    recordDeletion: async (reason) => { goneM.unshift({ reason, at: new Date().toISOString() }); },
    recentDeletions: async (limit = 30) => goneM.slice(0, limit),
    deletionCount: async () => goneM.length,
    lbDelete: async (userId) => { lbM.delete('u:' + userId); },
    wkDelete: async (userId) => { wkM.delete('u:' + userId); },
    hallUpsert: async (userId, username, xp) => { const o = hallM.get(userId); hallM.set(userId, { user_id: userId, username, xp, certified_at: o ? o.certified_at : new Date().toISOString() }); },
    hallList: async (limit) => [...hallM.values()].sort((a, b) => a.certified_at.localeCompare(b.certified_at)).slice(0, limit),
    hallCount: async () => hallM.size,
    hallRename: async (userId, name) => { const r = hallM.get(userId); if (r) r.username = name; },
    lbRename: async (userId, name) => { const r = lbM.get('u:' + userId); if (r) r.username = name; },
    wkRename: async (userId, name) => { const r = wkM.get('u:' + userId); if (r) r.username = name; },
    getProgress: async (id) => progress.get(id) || null,
    putProgress: async (id, json) => { progress.set(id, JSON.parse(json)); },

    track: async ({ vid, userId, path, day }) => {
      const o = presenceM.get(vid); presenceM.set(vid, { user_id: userId || (o && o.user_id) || null, seen: Date.now() });
      if (path !== null) {
        const pk = day + '|' + vid + '|' + path;
        if (!seenPage.has(pk)) { seenPage.add(pk); const k = day + '|' + path; viewsM.set(k, (viewsM.get(k) || 0) + 1); }
        const vk = day + '|' + vid; const v = visM.get(vk); visM.set(vk, { day, vid, user_id: userId || (v && v.user_id) || null });
      }
    },
    analytics: async ({ from, from7 }) => {
      const us = [...users.values()]; const lag = (iso) => new Date(Date.parse(iso) + 3600000).toISOString().slice(0, 10);
      const signups = {}; for (const u of us) { const d = lag(u.created_at); signups[d] = (signups[d] || 0) + 1; }
      const live = [...presenceM.values()].filter((p) => Date.now() - p.seen < 300000);
      const views = {}; const top = {};
      for (const [k, n] of viewsM) { const [d, p] = k.split('|'); if (d >= from) views[d] = (views[d] || 0) + n; if (d >= from7) top[p] = (top[p] || 0) + n; }
      const vis = {}; const wv = new Set(); const wu = new Set();
      for (const v of visM.values()) { if (v.day >= from) vis[v.day] = (vis[v.day] || 0) + 1; if (v.day >= from7) { wv.add(v.vid); if (v.user_id) wu.add(v.user_id); } }
      const paid = new Set([...repoPay.values()].filter((p) => p.status === 'paid').map((p) => p.user_id)).size;
      return {
        users: { total: us.length, verified: us.filter((u) => u.email_verified).length },
        signups: Object.entries(signups).map(([day, n]) => ({ day, n })),
        online: { total: live.length, signed: live.filter((p) => p.user_id).length },
        views: Object.entries(views).map(([day, n]) => ({ day, n })), visitors: Object.entries(vis).map(([day, n]) => ({ day, n })),
        week: { visitors: wv.size, students: wu.size },
        top: Object.entries(top).map(([path, n]) => ({ path, n })).sort((a, b) => b.n - a.n).slice(0, 10),
        paid, pending: [...claimsM.values()].filter((c) => repoPay.get(c.tx_ref)?.status === 'pending').length,
      };
    },

    // ---------- community ----------
    profileUpsert: async (userId, name, xp) => { const o = profM.get(userId); profM.set(userId, { user_id: userId, name, xp, visible: o ? o.visible : true, updated_at: ++tick }); return { visible: o ? o.visible : true }; },
    profileGet: async (userId) => { const p = profM.get(userId); const u = users.get(userId); return p && u ? { ...p, created_at: u.created_at } : null; },
    profileSetVisible: async (userId, visible) => { const p = profM.get(userId); if (p) p.visible = visible; },
    hiddenAmong: async (ids) => new Set(ids.filter((i) => profM.get(i) && !profM.get(i).visible)),
    profilesMissing: async (limit = 200) => [...progress.entries()].filter(([id]) => !profM.has(id) && users.has(id)).slice(0, limit).map(([id, data]) => ({ user: { id, username: users.get(id).username }, data })),
    peopleRecent: async (me, limit) => [...profM.values()].filter((p) => p.visible && p.user_id !== me && p.xp > 0).sort((a, b) => b.updated_at - a.updated_at).slice(0, limit),
    peopleSearch: async (me, q, limit) => [...profM.values()].filter((p) => p.visible && p.user_id !== me && p.name.toLowerCase().includes(q)).sort((a, b) => b.xp - a.xp).slice(0, limit),
    followingSet: async (me) => new Set([...followM].filter((k) => k.startsWith(me + '|')).map((k) => k.split('|')[1])),
    followingCount: async (me) => [...followM].filter((k) => k.startsWith(me + '|')).length,
    isFollowing: async (a, b) => followM.has(a + '|' + b),
    follow: async (a, b) => { const k = a + '|' + b; if (followM.has(k)) return false; followM.add(k); return true; },
    unfollow: async (a, b) => { followM.delete(a + '|' + b); },
    connections: async (id, kind, limit) => [...followM].map((k) => k.split('|')).filter(([a, b]) => (kind === 'followers' ? b === id : a === id)).map(([a, b]) => profM.get(kind === 'followers' ? a : b)).filter((p) => p && p.visible).slice(0, limit),
    socialCounts: async (id) => ({ followers: [...followM].filter((k) => k.endsWith('|' + id)).length, following: [...followM].filter((k) => k.startsWith(id + '|')).length, cheers: [...cheerM].filter((k) => k.split('|')[1] === id).length }),
    cheer: async (from, to, day) => { const k = `${from}|${to}|${day}`; if (cheerM.has(k)) return false; cheerM.add(k); return true; },
    cheeredToday: async (from, to, day) => cheerM.has(`${from}|${to}|${day}`),
    addActivity: async (userId, kind, label) => { actM.unshift({ id: ++actId, user_id: userId, kind, label, created_at: new Date().toISOString() }); actM = actM.slice(0, 500); },
    feed: async (me, all, limit) => { const mine = new Set([...followM].filter((k) => k.startsWith(me + '|')).map((k) => k.split('|')[1])); return actM.filter((a) => { if (Date.now() - new Date(a.created_at).getTime() > 86400000) return false; const p = profM.get(a.user_id); return p && p.visible && (all || mine.has(a.user_id)); }).slice(0, limit).map((a) => ({ ...a, name: profM.get(a.user_id).name, xp: profM.get(a.user_id).xp })); },
    socialTotals: async () => ({ public_profiles: [...profM.values()].filter((p) => p.visible).length, hidden_profiles: [...profM.values()].filter((p) => !p.visible).length, follows: followM.size, cheers: cheerM.size }),

    // ---------- squads ----------
    sqCreate: async ({ name, motto, color, open, leader, code, crest }) => {
      if ([...sqM.values()].some((s) => s.name.toLowerCase() === name.toLowerCase()) || sqMemM.has(leader)) return null;
      const id = randomUUID(); sqM.set(id, { id, name, motto, color, open, leader, code, crest: crest || '', created_at: new Date().toISOString() });
      sqMemM.set(leader, { user_id: leader, squad_id: id, slot: 0, joined_at: new Date(++tick + Date.now()).toISOString() }); return id;
    },
    sqGet: async (id) => sqM.get(id) || null,
    sqByCode: async (code) => [...sqM.values()].find((s) => s.code === code) || null,
    sqNameTaken: async (name) => [...sqM.values()].some((s) => s.name.toLowerCase() === name.toLowerCase()),
    sqOf: async (userId) => sqMemM.get(userId) || null,
    sqMembers: async (id, week) => [...sqMemM.values()].filter((m) => m.squad_id === id).sort((a, b) => a.joined_at.localeCompare(b.joined_at)).map((m) => {
      const p = profM.get(m.user_id); const w = wkM.get('u:' + m.user_id);
      return { user_id: m.user_id, slot: m.slot, joined_at: m.joined_at, name: p ? p.name : 'Student', xp: p ? p.xp : 0, visible: p ? p.visible !== false : true, week_xp: w && w.week === week ? w.xp : 0 };
    }),
    sqCount: async (id) => [...sqMemM.values()].filter((m) => m.squad_id === id).length,
    sqJoin: async (id, userId, slot) => { if (sqMemM.has(userId)) return false; sqMemM.set(userId, { user_id: userId, squad_id: id, slot, joined_at: new Date(++tick + Date.now()).toISOString() }); return true; },
    sqLeave: async (userId) => { sqMemM.delete(userId); },
    sqSetLeader: async (id, userId) => { const s = sqM.get(id); if (s) s.leader = userId; },
    sqUpdate: async (id, motto, color, open, crest) => { const s = sqM.get(id); if (s) Object.assign(s, { motto, color, open, crest: crest || '' }); },
    sqDelete: async (id) => {
      for (const k of [...sqInvM.keys()]) if (k.startsWith(id + '|')) sqInvM.delete(k);
      sqM.delete(id); for (const [k, m] of sqMemM) if (m.squad_id === id) sqMemM.delete(k);
      sqMsgM = sqMsgM.filter((m) => m.squad_id !== id); btM = btM.filter((b) => b.a_squad !== id && b.b_squad !== id);
    },
    sqList: async (q, limit, week) => [...sqM.values()].filter((s) => !q || s.name.toLowerCase().includes(q)).map((s) => {
      const ms = [...sqMemM.values()].filter((m) => m.squad_id === s.id);
      const week_xp = ms.reduce((t, m) => { const w = wkM.get('u:' + m.user_id); return t + (w && w.week === week ? w.xp : 0); }, 0);
      return { id: s.id, name: s.name, motto: s.motto, color: s.color, open: s.open, leader: s.leader, crest: s.crest || '', members: ms.length, week_xp, t: s.created_at };
    }).sort((a, b) => b.week_xp - a.week_xp || b.members - a.members || a.t.localeCompare(b.t)).slice(0, limit),
    sqMsgAdd: async (squadId, userId, body) => { const id = ++sqMsgId; sqMsgM.push({ id, squad_id: squadId, user_id: userId, body, created_at: new Date().toISOString() }); return id; },
    sqMsgs: async (squadId, limit) => sqMsgM.filter((m) => m.squad_id === squadId).slice(-limit).map((m) => { const p = profM.get(m.user_id); return { ...m, name: p ? p.name : 'Student', xp: p ? p.xp : 0, visible: p ? p.visible !== false : true }; }),
    sqMsgGet: async (id) => sqMsgM.find((m) => m.id === id) || null,
    sqMsgDelete: async (id) => { sqMsgM = sqMsgM.filter((m) => m.id !== id); sqReactM.delete(id); },
    sqReactToggle: async (msgId, userId, kind) => { const k = `${userId}|${kind}`; const s = sqReactM.get(msgId) || new Set(); if (s.has(k)) s.delete(k); else s.add(k); sqReactM.set(msgId, s); },
    sqReacts: async (ids) => ids.flatMap((id) => [...(sqReactM.get(id) || [])].map((k) => { const [user_id, kind] = k.split('|'); return { msg_id: id, user_id, kind }; })),
    btCreate: async (a, b) => { const id = ++btId; btM.unshift({ id, a_squad: a, b_squad: b, challenge: '', status: 'pending', created_at: new Date().toISOString(), starts_at: null, ends_at: null, winner: null, a_score: 0, b_score: 0 }); return id; },
    btGet: async (id) => btM.find((b) => b.id === id) || null,
    btFor: async (squadId, limit) => btM.filter((b) => b.a_squad === squadId || b.b_squad === squadId).slice(0, limit),
    btStart: async (id, challenge, startsAt, endsAt) => { const b = btM.find((x) => x.id === id); if (!b || b.status !== 'pending') return false; Object.assign(b, { status: 'active', challenge, starts_at: new Date(startsAt).toISOString(), ends_at: new Date(endsAt).toISOString() }); return true; },
    btClose: async (id, status) => { const b = btM.find((x) => x.id === id); if (!b || b.status !== 'pending') return false; b.status = status; return true; },
    btFinish: async (id, winner, a, b2) => { const b = btM.find((x) => x.id === id); if (!b || b.status !== 'active') return false; Object.assign(b, { status: 'done', winner, a_score: a, b_score: b2 }); return true; },
    btFindingAdd: async (battleId, squadId, userId, finding, points) => { if (btFindM.some((f) => f.battle_id === battleId && f.squad_id === squadId && f.finding === finding)) return false; btFindM.push({ battle_id: battleId, squad_id: squadId, user_id: userId, finding, points, created_at: new Date().toISOString() }); return true; },
    btFindings: async (battleId) => btFindM.filter((f) => f.battle_id === battleId).map((f) => { const p = profM.get(f.user_id); return { ...f, name: p ? p.name : 'Student' }; }),
    btRecord: async (squadId) => { const d = btM.filter((b) => b.status === 'done' && (b.a_squad === squadId || b.b_squad === squadId)); return { won: d.filter((b) => b.winner === squadId).length, lost: d.filter((b) => b.winner && b.winner !== squadId).length, drawn: d.filter((b) => !b.winner).length }; },

    // ---------- reminders and activity alerts ----------
    followerIds: async (id, limit) => [...followM].filter((k) => k.endsWith('|' + id)).map((k) => k.split('|')[0]).slice(0, limit),
    notifySystem: async (to, kind, hours) => {
      const now = Date.now();
      if (noteM.some((n) => n.user_id === to && n.kind === kind && now - n.t < hours * 3600000)) return false;
      noteM.unshift({ id: ++noteId, user_id: to, kind, from_user: null, t: now, read_at: null }); return true;
    },
    notifyThrottled: async (to, kind, from, seconds) => {
      const now = Date.now();
      if (noteM.some((n) => n.user_id === to && n.kind === kind && now - n.t < seconds * 1000)) return false;
      noteM.unshift({ id: ++noteId, user_id: to, kind, from_user: from, t: now, read_at: null }); return true;
    },
    // ---------- squad invitations ----------
    sqInviteAdd: async (squadId, userId, fromId) => { sqInvM.set(`${squadId}|${userId}`, { squad_id: squadId, user_id: userId, from_user: fromId, t: Date.now() }); },
    sqInvitesFor: async (userId) => [...sqInvM.values()].filter((i) => i.user_id === userId && Date.now() - i.t < 7 * 86400000 && sqM.get(i.squad_id)).sort((a, b) => b.t - a.t).map((i) => {
      const s = sqM.get(i.squad_id); const p = profM.get(i.from_user);
      return { squad_id: i.squad_id, created_at: new Date(i.t).toISOString(), name: s.name, color: s.color, crest: s.crest || '', open: s.open, from_name: p ? p.name : null, from_visible: p ? p.visible !== false : true, members: [...sqMemM.values()].filter((m) => m.squad_id === s.id).length };
    }),
    sqInviteGet: async (squadId, userId) => { const i = sqInvM.get(`${squadId}|${userId}`); return i && Date.now() - i.t < 7 * 86400000 ? { squad_id: i.squad_id, user_id: i.user_id, from_user: i.from_user, created_at: new Date(i.t).toISOString() } : null; },
    sqInviteDelete: async (squadId, userId) => { sqInvM.delete(`${squadId}|${userId}`); },
    sqInviteClear: async (userId) => { for (const [k, i] of sqInvM) if (i.user_id === userId) sqInvM.delete(k); },
    sqInvitePending: async (squadId) => [...sqInvM.values()].filter((i) => i.squad_id === squadId && Date.now() - i.t < 7 * 86400000).length,
    sqInvited: async (squadId, ids) => ids.filter((id) => { const i = sqInvM.get(`${squadId}|${id}`); return i && Date.now() - i.t < 7 * 86400000; }),
    pushUserIds: async (limit) => [...new Set([...pushM.values()].map((v) => v.userId))].slice(0, limit),
    activitySince: async (hours) => actM.filter((a) => { const p = profM.get(a.user_id); return p && p.visible !== false && Date.now() - new Date(a.created_at).getTime() < hours * 3600000; }).length,
    // ---------- notifications ----------
    notifyOnce: async (to, kind, from) => {
      const now = Date.now();
      if (noteM.some((n) => n.user_id === to && n.kind === kind && n.from_user === from && now - n.t < 86400000)) return false;
      noteM.unshift({ id: ++noteId, user_id: to, kind, from_user: from, t: now, read_at: null }); return true;
    },
    notifications: async (userId, limit) => noteM.filter((n) => n.user_id === userId).slice(0, limit).map((n) => { const p = profM.get(n.from_user); return { id: n.id, kind: n.kind, from_user: n.from_user, created_at: new Date(n.t).toISOString(), read_at: n.read_at, read: !!n.read_at, name: p ? p.name : null, xp: p ? p.xp : 0, visible: p ? p.visible : null }; }),
    unreadCount: async (userId) => noteM.filter((n) => n.user_id === userId && !n.read_at).length,
    markRead: async (userId) => { noteM.forEach((n) => { if (n.user_id === userId && !n.read_at) n.read_at = 1; }); },
    latestUnread: async (userId) => { const n = noteM.find((x) => x.user_id === userId && !x.read_at); if (!n) return null; const p = profM.get(n.from_user); return { kind: n.kind, name: p ? p.name : null, visible: p ? p.visible : null }; },
    pushAdd: async (userId, endpoint) => { pushM.set(endpoint, { userId, t: ++tick }); const mine = [...pushM.entries()].filter(([, v]) => v.userId === userId).sort((a, b) => b[1].t - a[1].t); mine.slice(5).forEach(([e]) => pushM.delete(e)); },
    pushRemove: async (endpoint) => { pushM.delete(endpoint); },
    pushList: async (userId) => [...pushM.entries()].filter(([, v]) => v.userId === userId).map(([e]) => e),
    pushCount: async () => pushM.size,
    certifiedProgress: async () => [...progress.entries()].filter(([, d]) => d && d.cert).map(([id, d]) => ({ user: { id, username: (users.get(id) || {}).username || 'student' }, data: d })),
    allProgress: async () => [...progress.values()],
  };
}
