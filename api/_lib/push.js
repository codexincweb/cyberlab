// Browser push without extra packages. We send an empty "wake up" push signed with the VAPID keys;
// the service worker then asks /api/social?action=latest what to show, so no personal text travels through the push service.
import crypto from 'node:crypto';
import { repo } from './deps.js';

const b64u = (buf) => Buffer.from(buf).toString('base64url');
let doFetch = (...a) => fetch(...a);
export const setPushFetch = (fn) => { doFetch = fn; };

// Keys are pasted by hand, so strip quotes, spaces and a leading NAME= before using them.
const clean = (v, name) => {
  let x = String(v || '').trim().replace(/^["'`]+|["'`]+$/g, '').trim();
  if (x.toUpperCase().startsWith(name + '=')) x = x.slice(name.length + 1).trim().replace(/^["'`]+|["'`]+$/g, '');
  return x.replace(/\s+/g, '').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

/** Checks the keys from the environment and says what is wrong without ever revealing them. */
export function vapidStatus(env = process.env) {
  const pub = clean(env.VAPID_PUBLIC_KEY, 'VAPID_PUBLIC_KEY'); const priv = clean(env.VAPID_PRIVATE_KEY, 'VAPID_PRIVATE_KEY');
  if (!pub) return { ok: false, reason: 'no_public' };
  if (!priv) return { ok: false, reason: 'no_private' };
  const pb = Buffer.from(pub, 'base64url'); const vb = Buffer.from(priv, 'base64url');
  if (pb.length !== 65 || pb[0] !== 4) return { ok: false, reason: 'bad_public', detail: `${pb.length} bytes` };
  if (vb.length < 30 || vb.length > 32) return { ok: false, reason: 'bad_private', detail: `${vb.length} bytes` };
  const cfg = { pub, priv, subject: String(env.VAPID_SUBJECT || 'mailto:codexinc.web@gmail.com').trim().replace(/^["'`]+|["'`]+$/g, '') };
  try {
    const hdr = vapidHeader('https://fcm.googleapis.com/x', cfg);
    const [t] = /t=([\w.-]+),/.exec(hdr).slice(1);
    const [h, c, sig] = t.split('.');
    const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: b64u(pb.subarray(1, 33)), y: b64u(pb.subarray(33, 65)) }, format: 'jwk' });
    if (!crypto.verify('sha256', Buffer.from(`${h}.${c}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url'))) return { ok: false, reason: 'mismatch' };
  } catch { return { ok: false, reason: 'bad_private' }; }
  return { ok: true, cfg };
}

/** Keys come from Vercel environment variables. Returns null when push is not set up (or the keys are wrong). */
export function vapidConfig(env = process.env) {
  const st = vapidStatus(env);
  return st.ok ? st.cfg : null;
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
