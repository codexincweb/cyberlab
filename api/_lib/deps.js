// Wiring for the parts that touch the outside world (database, email, Google).
// Tests replace them with setDeps(); in production the real ones are created lazily.
import { createNeonRepo } from './repo-neon.js';

let override = {};
export const setDeps = (d) => { override = d; };

let neonRepo = null;
export function repo() {
  if (override.repo) return override.repo;
  return (neonRepo ||= createNeonRepo(process.env.DATABASE_URL));
}

/** Sends one transactional email through Brevo's HTTP API. */
export async function sendMail({ to, subject, html }) {
  if (override.sendMail) return override.sendMail({ to, subject, html });
  const key = process.env.BREVO_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!key || !from) throw new Error('Email is not configured (BREVO_API_KEY / MAIL_FROM)');
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: { name: process.env.MAIL_FROM_NAME || 'CyberLab', email: from }, to: [{ email: to }], subject, htmlContent: html }),
  });
  if (!res.ok) throw new Error(`Brevo responded ${res.status}`);
}

/** Creates a Flutterwave hosted-checkout link. Returns the URL. */
export async function flwInit(payload) {
  if (override.flwInit) return override.flwInit(payload);
  const res = await fetch('https://api.flutterwave.com/v3/payments', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j || j.status !== 'success' || !j.data || !j.data.link) throw new Error(`flutterwave init failed (${res.status})`);
  return j.data.link;
}

/** Asks Flutterwave (not the browser) what really happened to a transaction. */
export async function flwVerify(id) {
  if (override.flwVerify) return override.flwVerify(id);
  const res = await fetch(`https://api.flutterwave.com/v3/transactions/${encodeURIComponent(id)}/verify`, {
    headers: { Authorization: `Bearer ${process.env.FLW_SECRET_KEY}` },
  });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j) throw new Error(`flutterwave verify failed (${res.status})`);
  return j; // { status: 'success', data: { status: 'successful', tx_ref, amount, currency, id } }
}

/** Trades the one-time code from Google's popup for the signed-in person's identity claims. */
export async function googleExchange(code) {
  if (override.googleExchange) return override.googleExchange(code);
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code, client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: 'postmessage', grant_type: 'authorization_code',
    }),
  });
  if (!res.ok) throw new Error('google token exchange failed');
  const { id_token: idToken } = await res.json();
  const part = String(idToken || '').split('.')[1];
  if (!part) throw new Error('no id_token');
  // The token came straight from Google over TLS in exchange for our secret, so we check its claims.
  const claims = JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
  const okIss = claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com';
  if (!okIss || claims.aud !== process.env.GOOGLE_CLIENT_ID || claims.exp * 1000 < Date.now()) throw new Error('bad id_token claims');
  return claims;
}
