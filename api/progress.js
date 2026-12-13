import { repo } from './_lib/deps.js';
import { sha256, parseCookies, COOKIE, sameOriginPost } from './_lib/security.js';
import { sanitize } from '../js/store.js';
import { isPaid } from './_lib/pay.js';
import { recordScore, recordWeekly, renameEverywhere, settleHall } from './_lib/leaderboard.js';
import { honestXp, honestGross } from './_lib/xpcap.js';
import { syncProfile } from './_lib/social.js';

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
      if (!(await isPaid(user))) clean.cert = null; // a certificate is only stored once it is paid for
      let prev = await repo().getProgress(user.id);
      if (typeof prev === 'string') { try { prev = JSON.parse(prev); } catch { prev = null; } }
      await repo().putProgress(user.id, JSON.stringify(clean));
      // Leaderboard is a bonus: a failure here must never lose the student's progress.
      const gained = honestGross(clean) - honestGross(prev);
      if (String(clean.name || '') !== String((prev && prev.name) || '')) { try { await renameEverywhere(user, clean); } catch (e) { console.error('rename failed', e && e.message); } }
      try { await syncProfile(user, clean, prev); } catch (e) { console.error('profile sync failed', e && e.message); }
      let finished = false;
      try { finished = await settleHall(user, clean); } catch (e) { console.error('hall update failed', e && e.message); }
      if (!finished && (gained !== 0 || honestXp(clean) !== honestXp(prev))) {
        try { await recordScore(user, clean); } catch (e) { console.error('leaderboard update failed', e && e.message); }
        try { await recordWeekly(user, gained, Date.now(), clean); } catch (e) { console.error('weekly update failed', e && e.message); }
      }
      return res.status(200).json({ ok: true });
    }
    res.setHeader('Allow', 'GET, PUT');
    return res.status(405).json({ error: 'method' });
  } catch (e) {
    console.error('progress error', e && e.message);
    return res.status(500).json({ error: 'server' });
  }
}
