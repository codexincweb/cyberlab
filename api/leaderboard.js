import { repo } from './_lib/deps.js';
import { sha256, parseCookies, COOKIE } from './_lib/security.js';
import { board, weekBoard, hallBoard, settleHall } from './_lib/leaderboard.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'method' }); }
    const tok = parseCookies(req.headers.cookie)[COOKIE];
    const user = tok ? await repo().getSessionUser(sha256(tok)) : null;
    if (!user) return res.status(401).json({ error: 'unauthorized' });
    let data = await repo().getProgress(user.id);
    if (typeof data === 'string') { try { data = JSON.parse(data); } catch { data = null; } }
    const done = data ? await settleHall(user, data) : false; // also tidies up students who finished before this existed
    if (req.query && req.query.range === 'hall') return res.status(200).json({ ok: true, range: 'hall', ...(await hallBoard(user, data)) });
    if (req.query && req.query.range === 'week') return res.status(200).json({ ok: true, range: 'week', hall: done, ...(await weekBoard(user)) });
    return res.status(200).json({ ok: true, range: 'all', hall: done, ...(await board(user, data)) });
  } catch (e) {
    console.error('leaderboard error', e && e.message);
    return res.status(500).json({ error: 'server' });
  }
}
