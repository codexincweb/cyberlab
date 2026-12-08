import { h, icon, toast } from './ui.js';
import { APP } from './config.js';
import * as be from './auth/backend.js';
import { withLoader } from './auth/loader.js';
import { needsPay, recheckPaid } from './auth/session.js';

export function money(amount, currency) {
  try { return new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount); } catch { return `${currency} ${amount}`; }
}

const PERKS = [
  'All 5 hands-on labs: phishing, links, passwords, traffic and crypto',
  'XP, ranks and badges that follow you across devices',
  `A certificate of participation signed by ${APP.ceo} when you finish`,
  'Progress saved to your account',
];

export function payView(root) {
  const cfg = be.config().payments;
  const wrap = h('div', { class: 'stack' });
  root.append(wrap);
  if (!cfg || !needsPay()) {
    wrap.append(h('div', { class: 'card stack' },
      h('h1', {}, cfg ? 'You have full access' : 'Everything is unlocked'),
      h('p', { class: 'muted' }, cfg ? 'Your payment is confirmed. Enjoy the labs.' : 'There is nothing to pay right now.'),
      h('a', { class: 'btn primary', href: '#/' }, 'Go to the labs')));
    return;
  }
  const err = h('div', { class: 'auth-err', role: 'alert' });
  const showErr = (m) => { err.textContent = m || ''; err.classList.toggle('on', !!m); };
  const payBtn = h('button', { class: 'btn primary block', type: 'button' }, icon('lock', 18), `Pay ${money(cfg.amount, cfg.currency)} securely`);
  payBtn.addEventListener('click', async () => {
    showErr('');
    payBtn.disabled = true;
    try {
      const r = await withLoader(['Creating secure payment…', 'Opening Flutterwave checkout…'], () => be.startPayment(), 1200);
      if (r.paid) { await recheckPaid(); location.hash = '#/'; location.reload(); return; }
      location.assign(r.link);
    } catch (e) { payBtn.disabled = false; showErr(be.friendlyError(e) || 'Could not start the payment. Try again.'); }
  });
  const again = h('button', { class: 'linkbtn', type: 'button' }, 'Already paid? Check again');
  again.addEventListener('click', async () => {
    const ok = await withLoader(['Checking your payment…'], () => recheckPaid(), 900);
    if (ok) { toast('Payment confirmed. Welcome aboard!', 'ok'); location.hash = '#/'; location.reload(); } else toast('No confirmed payment found yet. Bank transfers can take a few minutes.', '');
  });
  wrap.append(...[
    h('div', {}, h('div', { class: 'eyebrow' }, 'Unlock CyberLab'), h('h1', {}, 'Get full access')),
    h('div', { class: 'card stack paycard' },
      h('div', { class: 'price' }, h('b', { class: 'mono' }, money(cfg.amount, cfg.currency)), h('span', { class: 'small muted' }, 'one-time payment')),
      h('ul', { class: 'rules perks' }, PERKS.map((t) => h('li', { class: 'ok' }, icon('check', 16), t))),
      h('p', { class: 'small muted' }, 'Learn articles and Security Tips stay free for everyone.'),
      err, payBtn,
      h('div', { class: 'small' }, again)),
    h('p', { class: 'small dim' }, 'Payments are processed by Flutterwave (cards, bank transfer, USSD). We never see your card details, and Flutterwave emails your receipt. The certificate is a participation certificate for a self-paced simulation, not an accredited qualification.'),
    APP.support ? h('p', { class: 'small dim' }, `Payment problem? Contact ${APP.support}.`) : null,
  ].filter(Boolean));
}
