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

function copyBtn(text, label) {
  const b = h('button', { class: 'btn small', type: 'button', 'aria-label': `Copy ${label}` }, 'Copy');
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text); toast(`${label} copied`, 'ok'); } catch { toast('Copy failed. Select it and copy by hand.', 'bad'); }
  });
  return b;
}
const detail = (label, value) => h('div', { class: 'row between detail' }, h('div', {}, h('div', { class: 'small muted' }, label), h('b', { class: 'mono' }, value)), copyBtn(value, label));

function manualView(wrap, cfg) {
  const body = h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Loading payment details…'));
  wrap.append(
    h('div', {}, h('div', { class: 'eyebrow' }, 'Unlock CyberLab'), h('h1', {}, 'Pay by bank transfer')),
    body);
  const err = h('div', { class: 'auth-err', role: 'alert' });
  const showErr = (m) => { err.textContent = m || ''; err.classList.toggle('on', !!m); };
  const check = async () => {
    const ok = await withLoader(['Checking your payment…'], () => recheckPaid(), 900);
    if (ok) { toast('Payment confirmed. Welcome aboard!', 'ok'); location.hash = '#/'; location.reload(); } else toast('Not confirmed yet. We approve payments by hand, so please give it a little time.', '');
  };
  function paint(info) {
    if (info.paid) { recheckPaid().then(() => { location.hash = '#/'; location.reload(); }); return; }
    const sender = h('input', { class: 'input', maxlength: '80', placeholder: 'Name on the bank account you paid from', 'aria-label': 'Name on the bank account you paid from', autocomplete: 'off' });
    const note = h('input', { class: 'input', maxlength: '200', placeholder: 'Optional: time of transfer or bank used', 'aria-label': 'Optional note', autocomplete: 'off' });
    const send = h('button', { class: 'btn primary block', type: 'button' }, info.claimed ? 'Update my details' : 'I have paid');
    send.addEventListener('click', async () => {
      showErr('');
      if (sender.value.trim().length < 2) { showErr('Enter the name on the account you paid from.'); return; }
      send.disabled = true;
      try {
        await withLoader(['Sending your payment details…'], () => be.claimPayment(sender.value.trim(), note.value.trim()), 900);
        toast('Sent. We will confirm your payment soon.', 'ok');
        paint({ ...info, claimed: true });
      } catch (e) { send.disabled = false; showErr(be.friendlyError(e) || 'Could not send. Try again.'); }
    });
    const put = (...kids) => body.replaceChildren(...kids.filter(Boolean)); // append() would print the word "null"
    put(
      h('div', { class: 'card stack paycard' },
        h('div', { class: 'price' }, h('b', { class: 'mono' }, money(info.amount, info.currency)), h('span', { class: 'small muted' }, 'one-time payment')),
        h('ol', { class: 'small muted steps' },
          h('li', {}, 'Send exactly the amount below from any bank app or USSD.'),
          h('li', {}, 'Put your reference code in the transfer description or narration.'),
          h('li', {}, 'Come back here and tap "I have paid".')),
        detail('Bank', info.bank.bank), detail('Account number', info.bank.number), detail('Account name', info.bank.name),
        detail('Your reference code', info.ref),
        h('p', { class: 'small muted' }, 'The reference code is yours alone. It lets us match your transfer to your account.')),
      info.claimed
        ? h('div', { class: 'auth-ok', role: 'status' }, 'We received your details and will confirm your payment by hand. This can take a little while. You will get an email when it is approved.')
        : null,
      h('div', { class: 'card stack' }, h('b', {}, 'After you have paid'), sender, note, err, send,
        h('div', { class: 'small' }, h('button', { class: 'linkbtn', type: 'button', onClick: check }, 'Already approved? Check again'))),
      h('p', { class: 'small dim' }, 'Unlocking is done by a person, not automatically. The certificate is a participation certificate for a self-paced simulation, not an accredited qualification.'),
      APP.support ? h('p', { class: 'small dim' }, `Payment problem? Contact ${APP.support}.`) : null);
  }
  be.manualInfo().then(paint).catch((e) => { body.replaceChildren(h('div', { class: 'auth-err on' }, be.friendlyError(e) || 'Could not load payment details.')); });
}

export function payView(root) {
  const cfg = be.config().payments;
  const wrap = h('div', { class: 'stack' });
  root.append(wrap);
  if (cfg && cfg.mode === 'manual' && needsPay()) { manualView(wrap, cfg); return; }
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
