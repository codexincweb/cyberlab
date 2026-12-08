// Flutterwave payments. The amount, currency and "paid" decision are all made here on the server.
import { timingSafeEqual } from 'node:crypto';
import { repo, flwInit, flwVerify } from '../_lib/deps.js';
import { paymentsOn, price, CURRENCY } from '../_lib/pay.js';
import { sha256, newToken, parseCookies, COOKIE, sameOriginPost, appUrl, clientIp } from '../_lib/security.js';

const bad = (res, code, error) => res.status(code).json({ error });
const REF = /^CL-[A-Za-z0-9_-]{8,64}$/;

async function userFrom(req) {
  const tok = parseCookies(req.headers.cookie)[COOKIE];
  return tok ? repo().getSessionUser(sha256(tok)) : null;
}

/** Verifies with Flutterwave and, only if everything matches our own record, marks the payment paid. */
async function settle(txRef, transactionId) {
  const pay = await repo().getPayment(txRef);
  if (!pay) return { ok: false, reason: 'unknown_ref' };
  if (pay.status === 'paid') return { ok: true, userId: pay.user_id, already: true };
  const v = await flwVerify(transactionId);
  const d = v && v.data;
  const good = v && v.status === 'success' && d
    && d.status === 'successful'
    && d.tx_ref === txRef
    && d.currency === pay.currency
    && Number(d.amount) >= pay.amount;
  if (!good) return { ok: false, reason: 'not_successful' };
  await repo().markPaymentPaid(txRef, d.id ?? transactionId);
  return { ok: true, userId: pay.user_id };
}

const actions = {
  async start(req, res) {
    const user = await userFrom(req);
    if (!user) return bad(res, 401, 'unauthorized');
    if (await repo().hasPaid(user.id)) return res.status(200).json({ paid: true });
    if ((await repo().rateHit(`paystart:${user.id}`, 3600)) > 10) return bad(res, 429, 'too_many');
    const amount = price();
    const txRef = `CL-${user.id.replace(/-/g, '').slice(0, 8)}-${newToken().slice(0, 16)}`;
    await repo().createPayment(txRef, user.id, amount, CURRENCY);
    const link = await flwInit({
      tx_ref: txRef,
      amount,
      currency: CURRENCY,
      redirect_url: `${appUrl(req)}/`,
      customer: { email: user.email, name: user.username },
      customizations: { title: 'CyberLab by Codex Inc', description: 'One-time CyberLab access: all labs and your certificate' },
    });
    return res.status(200).json({ link });
  },

  // The browser comes back from Flutterwave with ?status&tx_ref&transaction_id. None of that is trusted:
  // we re-ask Flutterwave and check it is OUR payment, for THIS student, for the right amount.
  async confirm(req, res) {
    const user = await userFrom(req);
    if (!user) return bad(res, 401, 'unauthorized');
    const { tx_ref: txRef, transaction_id: tid } = req.body || {};
    if (typeof txRef !== 'string' || !REF.test(txRef) || !/^\d{1,20}$/.test(String(tid))) return bad(res, 400, 'invalid_input');
    if ((await repo().rateHit(`payconfirm:${user.id}`, 600)) > 20) return bad(res, 429, 'too_many');
    const pay = await repo().getPayment(txRef);
    if (!pay || pay.user_id !== user.id) return bad(res, 404, 'unknown_payment'); // you cannot claim someone else's payment
    const r = await settle(txRef, String(tid));
    if (!r.ok) return res.status(200).json({ paid: false, reason: r.reason });
    return res.status(200).json({ paid: true });
  },

  // Flutterwave's own server calls this even if the student closed the tab before returning.
  async webhook(req, res) {
    const want = process.env.FLW_WEBHOOK_HASH || '';
    const got = String(req.headers['verif-hash'] || '');
    const a = Buffer.from(got); const b = Buffer.from(want);
    if (!want || a.length !== b.length || !timingSafeEqual(a, b)) return bad(res, 401, 'unauthorized');
    const ev = req.body || {};
    const d = ev.data || {};
    if (ev.event === 'charge.completed' && typeof d.tx_ref === 'string' && REF.test(d.tx_ref) && d.id !== undefined) {
      try { await settle(d.tx_ref, String(d.id)); } catch (e) { console.error('webhook settle failed', e.message); return bad(res, 500, 'server'); }
    }
    return res.status(200).json({ ok: true });
  },
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const name = String((req.query && req.query.action) || '');
  const fn = Object.prototype.hasOwnProperty.call(actions, name) ? actions[name] : null;
  if (!fn || !paymentsOn()) return bad(res, 404, 'not_found');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return bad(res, 405, 'method'); }
  if (name !== 'webhook' && !sameOriginPost(req)) return bad(res, 403, 'forbidden');
  try { return await fn(req, res); } catch (e) { console.error(`pay/${name} error`, e && e.message); return bad(res, 500, 'server'); }
}
