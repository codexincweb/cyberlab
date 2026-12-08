import { repo } from './deps.js';

/** Payments are switched on only when a Flutterwave secret key is configured. */
export const paymentsOn = () => !!process.env.FLW_SECRET_KEY;
export const CURRENCY = 'NGN';
export function price() {
  const n = Number.parseInt(process.env.PRICE_NGN || '1000', 10);
  return Number.isFinite(n) && n >= 100 && n <= 1000000 ? n : 1000; // the amount always comes from the server, never from the browser
}
/** True if this student may use the labs. Everyone passes while payments are off. */
export async function isPaid(userId) { return !paymentsOn() || repo().hasPaid(userId); }
