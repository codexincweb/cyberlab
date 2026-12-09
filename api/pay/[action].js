// Flutterwave payments. The amount, currency and "paid" decision are all made here on the server.
import { timingSafeEqual, randomInt } from 'node:crypto';
import { repo, flwInit, flwVerify } from '../_lib/deps.js';
import { flwOn, manualOn, price, CURRENCY, bankDetails, isAdmin, adminEmails } from '../_lib/pay.js';
import { sendClaimAdminEmail, sendApprovedEmail } from '../_lib/mail.js';
import { LABS } from '../../js/labs/index.js';
import { sha256, newToken, parseCookies, COOKIE, sameOriginPost, appUrl, clientIp } from '../_lib/security.js';

const bad = (res, code, error) => res.status(code).json({ error });
const REF = /^CL-[A-Za-z0-9_-]{8,64}$/;
const MREF = /^CL-[A-Z2-9]{6}$/;
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I so people can read it out
const newManualRef = () => `CL-${Array.from({ length: 6 }, () => ALPHA[randomInt(ALPHA.length)]).join('')}`;

/** A certificate can only be paid for once every challenge is solved, judged from progress stored on the server. */
async function finishedAllLabs(user) {
  if (isAdmin(user)) return true;
  let data = await repo().getProgress(user.id);
  if (typeof data === 'string') { try { data = JSON.parse(data); } catch { data = null; } }
  const labs = (data && data.labs) || {};
  return LABS.every((l) => {
    const v = labs[l.id];
    const n = Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v.solved || v).length : 0;
    return n >= l.total;
  });
}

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
    if (!(await finishedAllLabs(user))) return bad(res, 403, 'labs_incomplete');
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
      customizations: { title: 'CyberLab by Codex Inc', description: 'CyberLab certificate' },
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

  // ---------- manual bank transfer ----------
  /** Gives the student their personal reference code and the account to pay into. */
  async manual(req, res) {
    const user = await userFrom(req);
    if (!user) return bad(res, 401, 'unauthorized');
    if (await repo().hasPaid(user.id)) return res.status(200).json({ paid: true });
    if (!(await finishedAllLabs(user))) return bad(res, 403, 'labs_incomplete');
    if ((await repo().rateHit(`manualref:${user.id}`, 3600)) > 20) return bad(res, 429, 'too_many');
    let pay = await repo().findPendingManualPayment(user.id);
    for (let i = 0; !pay && i < 5; i++) {
      const ref = newManualRef();
      try { await repo().createPayment(ref, user.id, price(), CURRENCY); pay = { tx_ref: ref, amount: price() }; } catch { /* reference collision, try another */ }
    }
    if (!pay) return bad(res, 500, 'server');
    const claim = await repo().getClaim(pay.tx_ref);
    return res.status(200).json({ ref: pay.tx_ref, amount: pay.amount, currency: CURRENCY, bank: bankDetails(), claimed: !!claim });
  },

  /** The student says "I have paid". Nothing unlocks until an admin approves. */
  async claim(req, res) {
    const user = await userFrom(req);
    if (!user) return bad(res, 401, 'unauthorized');
    const sender = String((req.body || {}).sender_name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 80);
    const note = String((req.body || {}).note || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 200);
    if (sender.length < 2) return bad(res, 400, 'invalid_input');
    if ((await repo().rateHit(`claim:${user.id}`, 600)) > 5) return bad(res, 429, 'too_many');
    if (!(await finishedAllLabs(user))) return bad(res, 403, 'labs_incomplete');
    const pay = await repo().findPendingManualPayment(user.id);
    if (!pay) return bad(res, 404, 'unknown_payment');
    await repo().upsertClaim(pay.tx_ref, user.id, sender, note);
    const link = `${appUrl(req)}/#/admin`;
    for (const to of adminEmails()) { try { await sendClaimAdminEmail(to, `${user.username} (${user.email})`, pay.amount, pay.tx_ref, sender, link); } catch (e) { console.error('mail failed', e.message); } }
    return res.status(200).json({ ok: true });
  },

  async status(req, res) {
    const user = await userFrom(req);
    if (!user) return bad(res, 401, 'unauthorized');
    const pay = await repo().findPendingManualPayment(user.id);
    return res.status(200).json({ paid: await repo().hasPaid(user.id), claimed: !!(pay && await repo().getClaim(pay.tx_ref)) });
  },

  // ---------- admin ----------
  async 'admin-list'(req, res) {
    const user = await userFrom(req);
    if (!isAdmin(user)) return bad(res, 403, 'forbidden');
    const rows = await repo().listClaims();
    return res.status(200).json({ claims: rows.map((r) => ({ ref: r.tx_ref, name: r.username, email: r.email, sender: r.sender_name, note: r.note, amount: r.amount, currency: r.currency, at: r.claimed_at })) });
  },

  async approve(req, res) {
    const user = await userFrom(req);
    if (!isAdmin(user)) return bad(res, 403, 'forbidden');
    const ref = (req.body || {}).tx_ref;
    if (typeof ref !== 'string' || !MREF.test(ref)) return bad(res, 400, 'invalid_input');
    const pay = await repo().getPayment(ref);
    if (!pay) return bad(res, 404, 'unknown_payment');
    const ok = pay.status === 'paid' || await repo().markPaymentPaid(ref, `manual:${ref}`);
    if (!ok) return bad(res, 409, 'conflict');
    console.log(`manual payment ${ref} approved by ${user.email}`);
    const student = await repo().findUserById(pay.user_id);
    if (student) { try { await sendApprovedEmail(student.email, student.username, `${appUrl(req)}/`); } catch (e) { console.error('mail failed', e.message); } }
    return res.status(200).json({ ok: true });
  },

  async reject(req, res) {
    const user = await userFrom(req);
    if (!isAdmin(user)) return bad(res, 403, 'forbidden');
    const ref = (req.body || {}).tx_ref;
    if (typeof ref !== 'string' || !MREF.test(ref)) return bad(res, 400, 'invalid_input');
    const pay = await repo().getPayment(ref);
    if (!pay || pay.status === 'paid') return bad(res, 404, 'unknown_payment');
    await repo().deleteClaim(ref); // the student can look again and send a new claim
    return res.status(200).json({ ok: true });
  },
};

const FLW_ACTIONS = new Set(['start', 'confirm', 'webhook']);
const GET_ACTIONS = new Set(['status', 'admin-list']);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const name = String((req.query && req.query.action) || '');
  const fn = Object.prototype.hasOwnProperty.call(actions, name) ? actions[name] : null;
  const live = FLW_ACTIONS.has(name) ? flwOn() : manualOn();
  if (!fn || !live) return bad(res, 404, 'not_found');
  const method = GET_ACTIONS.has(name) ? 'GET' : 'POST';
  if (req.method !== method) { res.setHeader('Allow', method); return bad(res, 405, 'method'); }
  if (method === 'POST' && name !== 'webhook' && !sameOriginPost(req)) return bad(res, 403, 'forbidden');
  try { return await fn(req, res); } catch (e) { console.error(`pay/${name} error`, e && e.message); return bad(res, 500, 'server'); }
}
