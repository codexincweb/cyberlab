import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb);
const N = 16384; const R = 8; const P = 1;

export const sha256 = (s) => createHash('sha256').update(String(s)).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');

export async function hashPassword(pw) {
  const salt = randomBytes(16);
  const dk = await scrypt(pw, salt, 64, { N, r: R, p: P, maxmem: 64 * 1024 * 1024 });
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${dk.toString('base64')}`;
}

const DUMMY = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$' + Buffer.alloc(64).toString('base64');
/** Always does the same work, even when the account does not exist, so timing never reveals it. */
export async function verifyPassword(pw, stored) {
  const parts = String(stored || DUMMY).split('$');
  if (parts[0] !== 'scrypt' || parts.length !== 6) return false;
  const [, n, r, p, salt, hash] = parts;
  const want = Buffer.from(hash, 'base64');
  const got = await scrypt(pw, Buffer.from(salt, 'base64'), want.length, { N: +n, r: +r, p: +p, maxmem: 64 * 1024 * 1024 });
  return stored ? timingSafeEqual(got, want) : false;
}

export function parseCookies(header) {
  const out = {};
  String(header || '').split(';').forEach((c) => { const i = c.indexOf('='); if (i > 0) out[c.slice(0, i).trim()] = c.slice(i + 1).trim(); });
  return out;
}

export const COOKIE = 'cl_session';
export function sessionCookie(req, token, remember) {
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(String(req.headers.host || ''));
  const bits = [`${COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (!local) bits.push('Secure');
  if (remember) bits.push(`Max-Age=${30 * 24 * 3600}`);
  return bits.join('; ');
}
export function clearCookie(req) {
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(String(req.headers.host || ''));
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${local ? '' : '; Secure'}`;
}

export function clientIp(req) {
  return String(req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket?.remoteAddress || 'unknown').trim();
}

/** CSRF defence for anything that changes state: custom header + same-origin check. */
export function sameOriginPost(req) {
  if (req.headers['x-cyberlab'] !== '1') return false;
  const origin = req.headers.origin;
  if (!origin) return true; // same-origin fetches from older browsers can omit it; the custom header still blocks cross-site forms
  try { return new URL(origin).host === String(req.headers['x-forwarded-host'] || req.headers.host); } catch { return false; }
}

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const appUrl = (req) => (process.env.APP_URL || `${/^(localhost|127\.0\.0\.1)/.test(String(req.headers.host)) ? 'http' : 'https'}://${req.headers.host}`).replace(/\/$/, '');
