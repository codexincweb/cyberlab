// Called once a day by Vercel Cron. Needs CRON_SECRET in the Vercel environment variables.
import { timingSafeEqual } from 'node:crypto';
import { runReminders } from './_lib/reminders.js';

export const config = { maxDuration: 60 };

function same(a, b) { const x = Buffer.from(a); const y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); }

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const secret = process.env.CRON_SECRET || '';
  if (secret.length < 16) return res.status(503).json({ ok: false, error: 'not_configured' });
  const given = String(req.headers.authorization || '');
  if (req.method !== 'GET' || !same(given, `Bearer ${secret}`)) return res.status(401).json({ ok: false, error: 'unauthorized' });
  try { return res.status(200).json({ ok: true, ...(await runReminders()) }); } catch (e) { console.error('cron failed', e && e.message); return res.status(500).json({ ok: false, error: 'server' }); }
}
