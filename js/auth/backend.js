// The only file that talks to the server. Everything else uses these plain functions.
// The server (api/) owns passwords, Google verification, sessions and the Neon database;
// the browser only ever holds an HttpOnly session cookie it cannot read.

let cfg = { configured: false, google: '', email: false };
export const config = () => cfg;

const fail = (code, status = 0) => Object.assign(new Error(code), { code, status });

async function call(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api/${path}`, {
      method,
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'X-CyberLab': '1', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw fail('network'); }
  let data = null;
  try { data = await res.json(); } catch { /* not json */ }
  if (!res.ok) throw fail((data && data.error) || 'server', res.status);
  return data || {};
}

/** Asks the server what is switched on. Throws 'network' offline; returns configured:false if there is no server. */
export async function loadBackend() {
  let res;
  try { res = await fetch('/api/auth/config', { cache: 'no-store' }); } catch { throw fail('network'); }
  let j = null;
  try { j = await res.json(); } catch { /* a plain static host answers with HTML or 404 */ }
  cfg = res.ok && j && typeof j.configured === 'boolean' ? j : { configured: false, google: '', email: false };
  return cfg;
}

/** The signed-in student, or null. */
export async function waitForUser() {
  try { return (await call('auth/me')).user || null; } catch (e) { if (e.status === 401) return null; throw e; }
}

// Never reveal which part was wrong or whether an account exists.
export function friendlyError(e, mode = 'signin') {
  const code = (e && e.code) || '';
  if (code === 'popup_closed') return '';
  if (code === 'network') return 'Network problem. Check your connection and try again.';
  if (code === 'labs_incomplete') return 'Finish every challenge first, then you can unlock your certificate.';
  if (code === 'too_many') return 'Too many attempts. Wait a few minutes and try again.';
  if (code === 'weak_password') return 'That password was rejected as too weak. Pick a longer one.';
  if (code === 'google_failed') return 'Google sign-in did not complete. Please try again.';
  if (code === 'unknown_payment') return 'We could not match that payment to your account.';
  if (code === 'bad_token') return 'That link has expired or was already used. Request a new one.';
  if (code === 'invalid_input') return 'Please check the details you entered.';
  if (code === 'forbidden') return 'The request was blocked. Reload the page and try again.';
  if (mode === 'signup') return 'We could not create that account. If you already have one, sign in or reset your password.';
  if (code === 'server') return 'Something went wrong on our side. Try again in a moment.';
  return 'Email or password is incorrect.';
}

// ---- Google: Google's own pop-up returns a one-time code; our server swaps it for the identity ----
let gisPromise = null;
function loadGis() {
  if (window.google && window.google.accounts) return Promise.resolve();
  return (gisPromise ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = resolve;
    s.onerror = () => { gisPromise = null; reject(fail('network')); };
    document.head.append(s);
  }));
}

export async function signInGoogle(remember = true) {
  await loadGis();
  const code = await new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initCodeClient({
      client_id: cfg.google,
      scope: 'openid email profile',
      ux_mode: 'popup',
      callback: (r) => (r && r.code ? resolve(r.code) : reject(fail('popup_closed'))),
      error_callback: (e) => reject(fail(e && e.type === 'popup_failed_to_open' ? 'popup_blocked' : 'popup_closed')),
    });
    client.requestCode();
  });
  return (await call('auth/google', { method: 'POST', body: { code, remember: remember !== false } })).user;
}

export async function signInEmail(email, password, remember) {
  return (await call('auth/login', { method: 'POST', body: { email, password, remember: !!remember } })).user;
}
export async function signUpEmail(email, password, username) { await call('auth/register', { method: 'POST', body: { email, password, username } }); }
export async function resendVerification(email) { await call('auth/resend', { method: 'POST', body: { email } }); }
export async function sendReset(email) { await call('auth/forgot', { method: 'POST', body: { email } }); }
export async function resetPassword(token, password) { await call('auth/reset', { method: 'POST', body: { token, password } }); }
export async function deleteAccount(reason, note, confirm) { return call('auth/delete', { method: 'POST', body: { reason, note, confirm } }); }
export async function signOutUser() { await call('auth/logout', { method: 'POST' }); }

// ---- payments (Flutterwave). The server decides the price and whether a payment really succeeded. ----
/** Returns { link } to send the student to Flutterwave's checkout, or { paid: true } if already paid. */
export async function startPayment() { return call('pay/start', { method: 'POST', body: {} }); }
export async function confirmPayment(txRef, transactionId) { return call('pay/confirm', { method: 'POST', body: { tx_ref: txRef, transaction_id: String(transactionId) } }); }

// ---- manual bank transfer: student says "I paid", an admin approves ----
export const manualInfo = () => call('pay/manual', { method: 'POST', body: {} });
export const claimPayment = (senderName, note) => call('pay/claim', { method: 'POST', body: { sender_name: senderName, note } });
export const adminStats = () => call('stats');
export const adminClaims = async () => (await call('pay/admin-list')).claims || [];
export const adminApprove = (ref) => call('pay/approve', { method: 'POST', body: { tx_ref: ref } });
export const adminReject = (ref) => call('pay/reject', { method: 'POST', body: { tx_ref: ref } });

// ---- progress: one private row per student in Neon ----
export const leaderboard = (range = 'all') => call(`leaderboard?range=${['week', 'hall'].includes(range) ? range : 'all'}`);

export async function loadCloud() {
  const r = await call('progress');
  if (!r.data) return null;
  return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
}
export async function saveCloud(uid, json) { await call('progress', { method: 'PUT', body: { data: json } }); }

// ---- community: profiles, follows, cheers, activity ----
export const socialGet = (params) => call(`social?${new URLSearchParams(params)}`);
export const socialDo = (action, body = {}) => call('social', { method: 'POST', body: { action, ...body } });
