import { repo } from './_lib/deps.js';
import { sha256, parseCookies, COOKIE, sameOriginPost } from './_lib/security.js';
import { sanitize } from '../js/store.js';
import { isPaid } from './_lib/pay.js';

async function userFrom(req) {
  const tok = parseCookies(req.headers.cookie)[COOKIE];
  return tok ? repo().getSessionUser(sha256(tok)) : null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const user = await userFrom(req);
    if (!user) return res.status(401).json({ error: 'unauthorized' });
    if (req.method === 'GET') return res.status(200).json({ ok: true, data: await repo().getProgress(user.id) });
    if (req.method === 'PUT') {
      if (!sameOriginPost(req)) return res.status(403).json({ error: 'forbidden' });
      const raw = req.body && typeof req.body.data === 'string' ? req.body.data : '';
      if (!raw || raw.length > 20000) return res.status(400).json({ error: 'invalid_input' });
      let parsed;
      try { parsed = JSON.parse(raw); } catch { return res.status(400).json({ error: 'invalid_input' }); }
      // Re-clean on the server so only known, bounded fields are ever stored.
      const clean = sanitize(parsed);
      if (!(await isPaid(user.id))) { clean.labs = {}; clean.xp = 0; clean.badges = {}; clean.cert = null; } // no record of lab progress or a certificate without payment
      await repo().putProgress(user.id, JSON.stringify(clean));
      return res.status(200).json({ ok: true });
    }
    res.setHeader('Allow', 'GET, PUT');
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    console.error('progress error', e && e.message);
    return res.status(500).json({ error: 'server' });
  }
}
