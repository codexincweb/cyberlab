import { repo } from './_lib/deps.js';
import { sha256, parseCookies, COOKIE, clientIp, sameOriginPost } from './_lib/security.js';
import { isAdmin } from './_lib/pay.js';
import { CATALOG } from './_lib/xpcap.js';

const LAGOS = 3600000; // UTC+1, no daylight saving
const dayOf = (ms) => new Date(ms + LAGOS).toISOString().slice(0, 10);
const FIRST = new Set(['', 'lab', 'learn', 'tips', 'profile', 'certificate', 'leaderboard', 'pay', 'admin', 'delete', 'privacy', 'partner', 'contact', 'people', 'u']);

/** Turns a hash route into a small, safe key so nobody can fill the table with random paths. */
export function pageKey(raw) {
  const parts = String(raw || '/').replace(/^#/, '').split('?')[0].split('/').filter(Boolean).slice(0, 2);
  const a = (parts[0] || '').toLowerCase();
  if (!FIRST.has(a)) return '/other';
  const b = (parts[1] || '').toLowerCase();
  return '/' + a + (b && /^[a-z0-9_-]{1,24}$/.test(b) && (a === 'lab' || a === 'learn') ? '/' + b : '');
}

async function viewer(req) {
  const tok = parseCookies(req.headers.cookie)[COOKIE];
  return tok ? repo().getSessionUser(sha256(tok)) : null;
}

async function track(req, res) {
  if (!sameOriginPost(req)) return res.status(403).json({ error: 'forbidden' });
  const b = req.body || {};
  const vid = String(b.vid || '');
  if (!/^[a-z0-9]{12,40}$/.test(vid)) return res.status(400).json({ error: 'invalid_input' });
  if ((await repo().rateHit(`trk:${clientIp(req)}`, 60)) > 90) return res.status(429).json({ error: 'too_many' });
  const user = await viewer(req);
  await repo().track({ vid, userId: user ? user.id : null, path: b.view === false || pageKey(b.path) === '/admin' ? null : pageKey(b.path), day: dayOf(Date.now()) });
  return res.status(200).json({ ok: true });
}

function days(n, now) { return Array.from({ length: n }, (_, i) => dayOf(now - (n - 1 - i) * 86400000)); }

export async function buildReport(now = Date.now()) {
  const d14 = days(14, now); const from = days(30, now)[0]; const from7 = days(7, now)[0];
  const a = await repo().analytics({ from, from7 });
  const map = (rows) => Object.fromEntries(rows.map((r) => [r.day, Number(r.n)]));
  const sg = map(a.signups); const vw = map(a.views); const vs = map(a.visitors);
  const sum = (m, ds) => ds.reduce((n, d) => n + (m[d] || 0), 0);
  const d7 = days(7, now); const d30 = days(30, now); const today = dayOf(now);
  const progress = await repo().allProgress(5000);
  const labs = Object.entries(CATALOG).map(([id, items]) => {
    const ids = Object.keys(items); let started = 0; let done = 0;
    for (const p of progress) { const s = (p && p.labs && p.labs[id] && p.labs[id].solved) || {}; const n = ids.filter((k) => s[k]).length; if (n) started++; if (n === ids.length) done++; }
    return { id, started, done };
  });
  return {
    generatedAt: now,
    users: { total: a.users.total, verified: a.users.verified, today: sg[today] || 0, d7: sum(sg, d7), d30: sum(sg, d30), daily: d14.map((d) => ({ day: d, n: sg[d] || 0 })) },
    online: { total: a.online.total, signed: a.online.signed },
    visitors: { today: vs[today] || 0, d7: a.week.visitors, students7: a.week.students, daily: d14.map((d) => ({ day: d, n: vs[d] || 0 })) },
    views: { today: vw[today] || 0, d7: sum(vw, d7), d30: sum(vw, d30), daily: d14.map((d) => ({ day: d, n: vw[d] || 0 })) },
    top: a.top,
    money: { payers: a.paid, pending: a.pending },
    certificates: progress.filter((p) => p && p.cert).length,
    deletions: { total: await repo().deletionCount(), recent: await repo().recentDeletions(30) },
    labs, sampled: progress.length >= 5000,
  };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'POST') return await track(req, res);
    if (req.method === 'GET') {
      const user = await viewer(req);
      if (!isAdmin(user)) return res.status(403).json({ error: 'forbidden' });
      return res.status(200).json({ ok: true, ...(await buildReport()) });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    console.error('stats error', e && e.message);
    return res.status(500).json({ error: 'server' });
  }
}
