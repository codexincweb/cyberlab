import { repo } from './deps.js';

// Two ways to be paid. Flutterwave wins if its key is set; otherwise manual bank transfer if a bank account is set.
export const flwOn = () => !!process.env.FLW_SECRET_KEY;
export const manualOn = () => !flwOn() && !!process.env.BANK_ACCOUNT_NUMBER;
// Payments are OFF unless PAYMENTS_ENABLED=true is set. Bank or Flutterwave details alone do not turn them on.
export const paymentsOn = () => process.env.PAYMENTS_ENABLED === 'true' && (flwOn() || manualOn());
export const payMode = () => (!paymentsOn() ? null : flwOn() ? 'flutterwave' : 'manual');
export const CURRENCY = 'NGN';
export function price() {
  const n = Number.parseInt(process.env.PRICE_NGN || '1000', 10);
  return Number.isFinite(n) && n >= 100 && n <= 1000000 ? n : 1000; // the amount always comes from the server, never from the browser
}
export const bankDetails = () => ({
  bank: process.env.BANK_NAME || '',
  number: process.env.BANK_ACCOUNT_NUMBER || '',
  name: process.env.BANK_ACCOUNT_NAME || '',
});

export const adminEmails = () => String(process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
/** Admins are people you list in ADMIN_EMAILS who have a verified email. */
export const isAdmin = (u) => !!u && !!u.email_verified && adminEmails().includes(String(u.email || '').toLowerCase());

/** True if this student may use the labs. Everyone passes while payments are off; admins always pass. */
export async function isPaid(user) {
  if (!paymentsOn() || isAdmin(user)) return true;
  return repo().hasPaid(user.id);
}
