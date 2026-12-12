// Password rules and login throttling. The SAME rules run in the browser (instant feedback)
// and on the server (api/auth/[action].js), so bypassing this page does not bypass the policy.
import { analyzePassword, rating, secondsToCrack, humanTime } from '../lib/strength.js';

export const MIN_LEN = 12;
export const MIN_BITS = 60; // "Strong" on our estimator

export function passwordCheck(pw, { email = '', username = '' } = {}) {
  const a = analyzePassword(pw);
  const lower = pw.toLowerCase();
  const local = String(email).split('@')[0].toLowerCase();
  const user = String(username).toLowerCase();
  const personal = (user.length >= 3 && lower.includes(user)) || (local.length >= 3 && lower.includes(local));
  const checks = [
    { ok: pw.length >= MIN_LEN, label: `At least ${MIN_LEN} characters` },
    { ok: pw.length > 0 && !a.common, label: 'Not a commonly used password' },
    { ok: pw.length > 0 && !personal, label: 'Does not contain your name or email' },
    { ok: a.bits >= MIN_BITS, label: 'Strong enough to resist cracking tools' },
  ];
  return {
    ok: checks.every((c) => c.ok),
    checks,
    bits: a.bits,
    rating: rating(a.bits),
    crack: humanTime(secondsToCrack(a.bits, 1e10)),
  };
}

export const validEmail = (e) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(e) && e.length <= 254;
export const validUsername = (u) => /^[A-Za-z0-9_.-]{3,20}$/.test(u);

// ---- login throttle (a speed bump on this device; the server also rate-limits per IP and account) ----
const FKEY = 'cyberlab.auth.fails';
const read = () => { try { return JSON.parse(localStorage.getItem(FKEY)) || { n: 0, until: 0 }; } catch { return { n: 0, until: 0 }; } };
const write = (v) => { try { localStorage.setItem(FKEY, JSON.stringify(v)); } catch { /* ignore */ } };

/** Seconds left on the lock, or 0. */
export function lockSeconds(now = Date.now()) {
  const f = read();
  return f.until > now ? Math.ceil((f.until - now) / 1000) : 0;
}
export function registerFail(now = Date.now()) {
  const f = read();
  f.n += 1;
  if (f.n >= 5) f.until = now + Math.min(15 * 60, 30 * 2 ** (f.n - 5)) * 1000;
  write(f);
  return f.n;
}
export function clearFails() { write({ n: 0, until: 0 }); }

/** The line a student must type to confirm deleting their account. The server builds the same text. */
export const deleteCommand = (email) => `DELETE FROM users WHERE email = '${String(email || '').replace(/'/g, "''")}';`;

/** The reasons a student can pick when deleting their account. "Others" needs a short note. */
export const DELETE_REASONS = [
  'I no longer need it',
  'I finished the challenges I wanted',
  'It was too difficult',
  'It was too easy',
  'It was not what I expected',
  'I have privacy concerns',
  'It had bugs or was slow',
  'I made another account',
  'Others',
];
/** Turns a choice (and the note for "Others") into the text we keep, or null if it is not valid. */
export function deleteReasonText(choice, note) {
  if (!DELETE_REASONS.includes(choice)) return null;
  if (choice !== 'Others') return choice;
  const n = String(note || '').trim().slice(0, 300);
  return n.length >= 3 ? `Others: ${n}` : null;
}
