// Browser push without extra packages. We send an empty "wake up" push signed with the VAPID keys;
// the service worker then asks /api/social?action=latest what to show, so no personal text travels through the push service.
import crypto from 'node:crypto';
import { repo } from './deps.js';

const b64u = (buf) => Buffer.from(buf).toString('base64url');
const norm = (s) => String(s || '').trim().replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
let doFetch = (...a) => fetch(...a);
export const setPushFetch = (fn) => { doFetch = fn; };

/** Keys come from Vercel environment variables. Returns null when push is not set up. */
export function vapidConfig(env = process.env) {
  const pub = norm(env.VAPID_PUBLIC_KEY); const priv = norm(env.VAPID_PRIVATE_KEY);
  if (!pub || !priv) return null;
  if (Buffer.from(pub, 'base64url').length !== 65) return null;
  return { pub, priv, subject: String(env.VAPID_SUBJECT || 'mailto:codexinc.web@gmail.com').trim() };
}

/** Only real browser push services are allowed, so nobody can make the server call an address of their choice. */
const HOSTS = [/(^|\.)googleapis\.com$/, /(^|\.)mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
export function validEndpoint(endpoint) {
  if (typeof endpoint !== 'string' || endpoint.length > 700) return false;
  let u; try { u = new URL(endpoint); } catch { return false; }
  return u.protocol === 'https:' && !u.port && !u.username && HOSTS.some((r) => r.test(u.hostname));
}

export function vapidHeader(endpoint, cfg, now = Date.now()) {
  const header = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = b64u(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: cfg.subject }));
  const pubBytes = Buffer.from(cfg.pub, 'base64url');
  const d = Buffer.concat([Buffer.alloc(32), Buffer.from(cfg.priv, 'base64url')]).subarray(-32);
  const key = crypto.createPrivateKey({ key: { kty: 'EC', crv: 'P-256', x: b64u(pubBytes.subarray(1, 33)), y: b64u(pubBytes.subarray(33, 65)), d: b64u(d) }, format: 'jwk' });
  const sig = crypto.sign('sha256', Buffer.from(`${header}.${claims}`), { key, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${header}.${claims}.${b64u(sig)}, k=${cfg.pub}`;
}

/** Sends one empty push. Returns the HTTP status (0 when it could not be sent). */
export async function sendPush(endpoint, cfg) {
  try {
    const res = await doFetch(endpoint, { method: 'POST', headers: { Authorization: vapidHeader(endpoint, cfg), TTL: '86400', Urgency: 'normal', 'Content-Length': '0' }, signal: AbortSignal.timeout(4000) });
    return res.status;
  } catch { return 0; }
}

/** Wakes every device this student turned push on for. Dead addresses (404/410) are removed. */
export async function pushTo(userId) {
  const cfg = vapidConfig();
  if (!cfg) return 0;
  let sent = 0;
  for (const endpoint of await repo().pushList(userId)) {
    const st = await sendPush(endpoint, cfg);
    if (st === 404 || st === 410) await repo().pushRemove(endpoint);
    else if (st >= 200 && st < 300) sent++;
  }
  return sent;
}
