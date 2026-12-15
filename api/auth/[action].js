// One serverless function that handles every /api/auth/* call (keeps us far below Vercel's function limit).
import { repo, googleExchange } from '../_lib/deps.js';
import { removeMember } from '../_lib/squads.js';
import { hashPassword, verifyPassword, sha256, newToken, parseCookies, COOKIE, sessionCookie, clearCookie, clientIp, sameOriginPost, appUrl } from '../_lib/security.js';
import { sendVerifyEmail, sendResetEmail } from '../_lib/mail.js';
import { passwordCheck, validEmail, validUsername, deleteCommand, deleteReasonText } from '../../js/auth/policy.js';
import { cleanName } from '../../js/store.js';
import { payMode, price, CURRENCY, isPaid, isAdmin } from '../_lib/pay.js';

const HOUR = 3600 * 1000;
const view = async (u) => ({ uid: u.id, email: u.email, name: u.username, verified: !!u.email_verified, google: !!u.google_sub, paid: await isPaid(u), admin: isAdmin(u) });
const bad = (res, code, error, extra = {}) => res.status(code).json({ error, ...extra });
const lc = (e) => String(e || '').trim().toLowerCase();

async function startSession(req, res, user, remember) {
  const token = newToken();
  await repo().createSession(sha256(token), user.id, new Date(Date.now() + (remember ? 30 * 24 : 12) * HOUR));
  res.setHeader('Set-Cookie', sessionCookie(req, token, remember));
}

async function issueEmailToken(user, kind, ttlHours) {
  const token = newToken();
  await repo().createEmailToken(sha256(token), user.id, kind, new Date(Date.now() + ttlHours * HOUR));
  return token;
}

const actions = {
  async config(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    const db = !!process.env.DATABASE_URL;
    return res.status(200).json({ configured: db, google: process.env.GOOGLE_CLIENT_ID || '', email: !!process.env.BREVO_API_KEY, payments: payMode() ? { mode: payMode(), amount: price(), currency: CURRENCY } : null });
  },

  async me(req, res) {
    const tok = parseCookies(req.headers.cookie)[COOKIE];
    const user = tok ? await repo().getSessionUser(sha256(tok)) : null;
    if (!user) return bad(res, 401, 'unauthorized');
    // Sliding sign-in: a student who keeps using the app stays signed in. Renewed at most once a day, and only for "keep me signed in" sessions.
    if (await repo().touchSession(sha256(tok), new Date(Date.now() + 30 * 24 * HOUR))) res.setHeader('Set-Cookie', sessionCookie(req, tok, true));
    return res.status(200).json({ user: await view(user) });
  },

  async register(req, res) {
    const { email, password, username } = req.body || {};
    const em = lc(email); const un = String(username || '').trim();
    if (!validEmail(em) || !validUsername(un) || typeof password !== 'string' || password.length > 128) return bad(res, 400, 'invalid_input');
    if (!passwordCheck(password, { email: em, username: un }).ok) return bad(res, 400, 'weak_password');
    if ((await repo().rateHit(`reg:${clientIp(req)}`, 3600)) > 10) return bad(res, 429, 'too_many');
    const user = await repo().createUser({ email: em, username: un, pwHash: await hashPassword(password), googleSub: null, verified: false });
    // Same answer whether or not the address was already registered, so this cannot be used to find accounts.
    if (user) {
      const token = await issueEmailToken(user, 'verify', 24);
      try { await sendVerifyEmail(em, un, `${appUrl(req)}/api/auth/verify?token=${token}`); } catch (e) { console.error('mail failed', e.message); }
    }
    return res.status(200).json({ ok: true });
  },

  async verify(req, res) {
    const token = String((req.query && req.query.token) || '');
    const uid = token ? await repo().consumeEmailToken(sha256(token), 'verify') : null;
    if (uid) await repo().markVerified(uid);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Location', uid ? '/?verified=1' : '/?verified=0');
    return res.status(302).end();
  },

  async resend(req, res) {
    const em = lc((req.body || {}).email);
    if (!validEmail(em)) return bad(res, 400, 'invalid_input');
    if ((await repo().rateHit(`resend:${clientIp(req)}:${em}`, 3600)) > 3) return bad(res, 429, 'too_many');
    const user = await repo().findUserByEmail(em);
    if (user && !user.email_verified) {
      const token = await issueEmailToken(user, 'verify', 24);
      try { await sendVerifyEmail(em, user.username, `${appUrl(req)}/api/auth/verify?token=${token}`); } catch (e) { console.error('mail failed', e.message); }
    }
    return res.status(200).json({ ok: true });
  },

  async login(req, res) {
    const { email, password, remember } = req.body || {};
    const em = lc(email);
    if (!validEmail(em) || typeof password !== 'string' || !password || password.length > 128) return bad(res, 400, 'invalid_credentials');
    const key = `login:${clientIp(req)}:${em}`;
    if ((await repo().rateHit(key, 900)) > 8 || (await repo().rateHit(`loginip:${clientIp(req)}`, 900)) > 40) return bad(res, 429, 'too_many');
    const user = await repo().findUserByEmail(em);
    const good = await verifyPassword(password, user && user.pw_hash); // runs even if the user is missing
    if (!user || !good) return bad(res, 401, 'invalid_credentials');
    if (!user.email_verified) return bad(res, 403, 'unverified', { email: em });
    await repo().clearHits(key);
    await startSession(req, res, user, remember !== false); // stay signed in unless the student unticked the box
    return res.status(200).json({ user: await view(user) });
  },

  async google(req, res) {
    const code = (req.body || {}).code;
    if (typeof code !== 'string' || code.length < 4 || code.length > 2048) return bad(res, 400, 'invalid_input');
    if ((await repo().rateHit(`google:${clientIp(req)}`, 900)) > 30) return bad(res, 429, 'too_many');
    let claims;
    try { claims = await googleExchange(code); } catch (e) { console.error('google failed', e.message); return bad(res, 401, 'google_failed'); }
    if (!claims || !claims.sub || !claims.email || claims.email_verified !== true) return bad(res, 401, 'google_failed');
    const em = lc(claims.email);
    let user = await repo().findUserByGoogle(claims.sub);
    if (!user) {
      user = await repo().findUserByEmail(em);
      if (user) { await repo().linkGoogle(user.id, claims.sub); user = { ...user, google_sub: claims.sub, email_verified: true }; } // Google already proved this address
      else {
        const name = cleanName(claims.name || claims.given_name || em.split('@')[0]) || 'operator';
        user = await repo().createUser({ email: em, username: name, pwHash: null, googleSub: claims.sub, verified: true });
        if (!user) return bad(res, 409, 'conflict');
      }
    }
    await startSession(req, res, user, (req.body || {}).remember !== false);
    return res.status(200).json({ user: await view(user) });
  },

  async forgot(req, res) {
    const em = lc((req.body || {}).email);
    if (!validEmail(em)) return bad(res, 400, 'invalid_input');
    if ((await repo().rateHit(`forgot:${clientIp(req)}:${em}`, 3600)) > 3) return bad(res, 429, 'too_many');
    const user = await repo().findUserByEmail(em);
    if (user) {
      const token = await issueEmailToken(user, 'reset', 1);
      try { await sendResetEmail(em, user.username, `${appUrl(req)}/?reset=${token}`); } catch (e) { console.error('mail failed', e.message); }
    }
    return res.status(200).json({ ok: true });
  },

  async reset(req, res) {
    const { token, password } = req.body || {};
    if (typeof token !== 'string' || !token || typeof password !== 'string' || password.length > 128) return bad(res, 400, 'invalid_input');
    if ((await repo().rateHit(`reset:${clientIp(req)}`, 900)) > 10) return bad(res, 429, 'too_many');
    const uid = await repo().peekEmailToken(sha256(token), 'reset'); // look first, so a too-weak password does not burn the link
    if (!uid) return bad(res, 400, 'bad_token');
    const user = await repo().findUserById(uid);
    if (!user) return bad(res, 400, 'bad_token');
    if (!passwordCheck(password, { email: user.email, username: user.username }).ok) return bad(res, 400, 'weak_password');
    if (!(await repo().consumeEmailToken(sha256(token), 'reset'))) return bad(res, 400, 'bad_token');
    await repo().setPassword(user.id, await hashPassword(password));
    await repo().markVerified(user.id); // they proved they own the inbox
    await repo().deleteUserSessions(user.id); // sign out everywhere
    return res.status(200).json({ ok: true });
  },

  async delete(req, res) {
    const tok = parseCookies(req.headers.cookie)[COOKIE];
    const user = tok ? await repo().getSessionUser(sha256(tok)) : null;
    if (!user) return bad(res, 401, 'unauthorized');
    if (isAdmin(user)) return bad(res, 403, 'admin_protected'); // an admin account is removed from the database by its owner
    const { reason, note, confirm } = req.body || {};
    const why = deleteReasonText(reason, note);
    if (!why) return bad(res, 400, 'invalid_input');
    if ((await repo().rateHit(`delacct:${clientIp(req)}`, 3600)) > 10) return bad(res, 429, 'too_many');
    if (typeof confirm !== 'string' || confirm.trim() !== deleteCommand(user.email)) return bad(res, 400, 'confirm_mismatch');
    await repo().recordDeletion(why);
    try { await removeMember(user.id); } catch (e) { console.error('squad cleanup failed', e && e.message); }
    await repo().deleteUser(user.id);
    res.setHeader('Set-Cookie', clearCookie(req));
    return res.status(200).json({ ok: true });
  },

  async logout(req, res) {
    const tok = parseCookies(req.headers.cookie)[COOKIE];
    if (tok) await repo().deleteSession(sha256(tok));
    res.setHeader('Set-Cookie', clearCookie(req));
    return res.status(200).json({ ok: true });
  },
};

const GET_ONLY = new Set(['config', 'me', 'verify']);

export default async function handler(req, res) {
  const name = String((req.query && req.query.action) || '');
  const fn = Object.prototype.hasOwnProperty.call(actions, name) ? actions[name] : null;
  if (!fn) return bad(res, 404, 'not_found');
  res.setHeader('Cache-Control', 'no-store');
  const wantsGet = GET_ONLY.has(name);
  if (req.method !== (wantsGet ? 'GET' : 'POST')) { res.setHeader('Allow', wantsGet ? 'GET' : 'POST'); return bad(res, 405, 'method'); }
  if (!wantsGet && !sameOriginPost(req)) return bad(res, 403, 'forbidden');
  try { return await fn(req, res); } catch (e) { console.error(`auth/${name} error`, e && e.message); return bad(res, 500, 'server'); }
}
