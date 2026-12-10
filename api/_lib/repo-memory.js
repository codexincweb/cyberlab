// In-memory twin of repo-neon.js. Used ONLY by the local test server (tests/ and server/dev.mjs --memory).
// Production never imports this: deps.js throws if DATABASE_URL is missing.
import { randomUUID } from 'node:crypto';

export function createMemoryRepo() {
  const users = new Map(); const sessions = new Map(); const tokens = new Map(); const progress = new Map(); const hits = new Map();
  const lbM = new Map(); let tick = 0;
  const lbSorted = () => [...lbM.values()].sort((a, b) => b.xp - a.xp || Number(a.is_seed) - Number(b.is_seed) || a.t - b.t);
  const wkM = new Map();
  const wkSorted = (week) => [...wkM.values()].filter((r) => r.week === week).sort((a, b) => b.xp - a.xp || Number(a.is_seed) - Number(b.is_seed) || a.t - b.t);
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
      const u = { id: randomUUID(), email, username, pw_hash: pwHash, google_sub: googleSub, email_verified: verified };
      users.set(u.id, u); return pub(u);
    },
    markVerified: async (id) => { users.get(id).email_verified = true; },
    linkGoogle: async (id, sub) => { const u = users.get(id); u.google_sub = sub; u.email_verified = true; },
    setPassword: async (id, h) => { users.get(id).pw_hash = h; },
    createSession: async (h, userId, exp) => { sessions.set(h, { userId, exp: new Date(exp).getTime() }); },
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
    lbUpsert: async (userId, username, xp) => { const k = 'u:' + userId; const o = lbM.get(k); lbM.set(k, { id: k, user_id: userId, username, xp: Math.max(o ? o.xp : 0, xp), is_seed: false, t: o ? o.t : ++tick + 1000 }); },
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
    lbRename: async (userId, name) => { const r = lbM.get('u:' + userId); if (r) r.username = name; },
    wkRename: async (userId, name) => { const r = wkM.get('u:' + userId); if (r) r.username = name; },
    getProgress: async (id) => progress.get(id) || null,
    putProgress: async (id, json) => { progress.set(id, JSON.parse(json)); },
  };
}
