import { h, icon } from '../ui.js';
import { APP } from '../config.js';
import * as be from './backend.js';
import { mountPuzzle, markHuman } from './puzzle.js';
import { passwordCheck, validEmail, validUsername, lockSeconds, registerFail, clearFails } from './policy.js';

const G_SVG = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

function shell(title, sub, ...kids) {
  return h('div', { class: 'auth-wrap' },
    h('div', { class: 'auth-card' },
      h('div', { class: 'auth-brand mono' }, icon('shield', 22), APP.name.toUpperCase(), h('span', { class: 'cursor' })),
      h('h1', {}, title),
      sub ? h('p', { class: 'muted' }, sub) : null,
      ...kids,
      h('div', { class: 'auth-foot small muted' }, icon('lock', 14), ' Encrypted connection · ', APP.brand)));
}

function googleButton(label, onClick) {
  if (!be.config().google) return null;
  const chip = h('span', { class: 'g-chip' });
  chip.innerHTML = G_SVG; // constant, trusted markup
  return h('button', { class: 'g-btn', type: 'button', onClick }, chip, h('span', {}, label));
}

function errBox() { return h('div', { class: 'auth-err', role: 'alert' }); }
const setErr = (box, msg) => { box.textContent = msg || ''; box.classList.toggle('on', !!msg); };

function passField({ label, id, autocomplete, value = '' }) {
  const input = h('input', { class: 'input', id, type: 'password', autocomplete, maxlength: '128', value, 'aria-label': label, placeholder: label, spellcheck: 'false', autocapitalize: 'off' });
  const caps = h('div', { class: 'small warn-text', hidden: true }, 'Caps Lock is on');
  const eye = h('button', { class: 'eye', type: 'button', 'aria-label': 'Show password', 'aria-pressed': 'false' }, icon('eye', 18));
  eye.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    eye.setAttribute('aria-pressed', String(show));
    eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });
  const sniff = (e) => { caps.hidden = !(e.getModifierState && e.getModifierState('CapsLock')); };
  input.addEventListener('keydown', sniff); input.addEventListener('keyup', sniff);
  return { input, node: h('div', { class: 'stack', style: { gap: '4px' } }, h('div', { class: 'passrow' }, input, eye), caps) };
}

const field = (label, props) => h('input', { class: 'input', 'aria-label': label, placeholder: label, maxlength: '254', autocapitalize: 'off', spellcheck: 'false', ...props });
const orDivider = () => (be.config().google ? h('div', { class: 'divider small muted mono' }, 'or use email') : null);
const link = (text, onClick) => h('button', { class: 'linkbtn', type: 'button', onClick }, text);

function meterBlock(getCheck) {
  const segs = h('div', { class: 'meter', 'aria-hidden': 'true' }, [0, 1, 2, 3, 4].map(() => h('i')));
  const verdict = h('div', { class: 'small mono' });
  const list = h('ul', { class: 'rules small' });
  const node = h('div', { class: 'stack', style: { gap: '8px' } }, segs, verdict, list);
  function paint(v) {
    const r = getCheck ? getCheck(v) : passwordCheck(v);
    const n = !v ? 0 : r.bits < 30 ? 1 : r.bits < 45 ? 2 : r.bits < 60 ? 3 : r.bits < 80 ? 4 : 5;
    [...segs.children].forEach((x, i) => { x.className = i < n ? r.rating.tone : ''; });
    verdict.textContent = v ? `${r.rating.label} · offline cracking time: ${r.crack}` : 'Tip: a passphrase of 4-5 random words beats a short complex password.';
    list.replaceChildren(...r.checks.map((c) => h('li', { class: c.ok ? 'ok' : '' }, icon(c.ok ? 'check' : 'x', 14), c.label)));
    return r;
  }
  return { node, paint };
}

// ---------- screens: each gets (ctx) where ctx = { nav, authed, busy } ----------

export function gateScreen(ctx) {
  const box = h('div', { class: 'pz' });
  const node = shell('Security checkpoint', 'Prove you are human before you continue. Slide the missing piece into the gap on the circuit board.', box);
  setTimeout(() => mountPuzzle(box, () => { markHuman(); ctx.nav('signin'); }), 0);
  return node;
}

function startLock(btn, note) {
  const tick = () => {
    const s = lockSeconds();
    btn.disabled = s > 0;
    note.textContent = s > 0 ? `Too many failed attempts. Try again in ${s}s.` : '';
    note.classList.toggle('on', s > 0);
    if (s > 0) setTimeout(tick, 1000);
  };
  tick();
}

async function googleFlow(ctx, err, remember) {
  setErr(err, '');
  try {
    const user = await ctx.busy(['Opening Google sign-in…', 'Verifying identity token…'], () => be.signInGoogle(remember), 1100);
    clearFails();
    ctx.authed(user);
  } catch (e) { setErr(err, be.friendlyError(e)); }
}

export function signinScreen(ctx) {
  const err = errBox(); const lock = errBox();
  const flash = ctx.flash ? h('div', { class: 'auth-ok', role: 'status' }, ctx.flash) : null;
  ctx.flash = '';
  const email = field('Email address', { type: 'email', autocomplete: 'username', inputmode: 'email' });
  const pw = passField({ label: 'Password', id: 'si-pw', autocomplete: 'current-password' });
  const remember = h('input', { type: 'checkbox', id: 'remember', checked: true });
  const submit = h('button', { class: 'btn primary block', type: 'submit' }, 'Sign in');
  const form = h('form', { class: 'stack', novalidate: true, autocomplete: 'on' },
    email, pw.node,
    h('label', { class: 'check small muted', for: 'remember' }, remember, ' Keep me signed in on this device (untick on a shared phone or computer)'),
    err, lock, submit,
    h('div', { class: 'row between small' }, link('Forgot password?', () => ctx.nav('forgot')), link('Create account', () => ctx.nav('signup'))));
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (lockSeconds() > 0) return;
    const em = email.value.trim();
    if (!validEmail(em) || !pw.input.value) { setErr(err, 'Enter your email and password.'); return; }
    setErr(err, '');
    try {
      const user = await ctx.busy(['Encrypting credentials…', 'Verifying with server…'], () => be.signInEmail(em, pw.input.value, remember.checked), 1000);
      clearFails();
      ctx.authed(user);
    } catch (e) {
      if (e.code === 'unverified') { ctx.nav('verify', { email: em }); return; }
      const m = be.friendlyError(e); if (e.code !== 'network') registerFail();
      pw.input.value = '';
      setErr(err, m); startLock(submit, lock);
    }
  });
  const node = shell('Sign in', 'Welcome back, operator.',
    flash,
    googleButton('Continue with Google', () => googleFlow(ctx, err, remember.checked)),
    orDivider(),
    form);
  startLock(submit, lock);
  return node;
}

export function signupScreen(ctx) {
  const err = errBox();
  const username = field('Username (3-20 letters, numbers, . _ -)', { type: 'text', autocomplete: 'nickname', maxlength: '20' });
  const email = field('Email address', { type: 'email', autocomplete: 'email', inputmode: 'email' });
  const pw = passField({ label: 'Create a strong password', id: 'su-pw', autocomplete: 'new-password' });
  const pw2 = passField({ label: 'Confirm password', id: 'su-pw2', autocomplete: 'new-password' });
  const m = meterBlock((v) => passwordCheck(v, { email: email.value, username: username.value }));
  const submit = h('button', { class: 'btn primary block', type: 'submit', disabled: true }, 'Create account');
  function paint() {
    const r = m.paint(pw.input.value); const v = pw.input.value;
    const match = v && v === pw2.input.value;
    submit.disabled = !(r.ok && match && validEmail(email.value.trim()) && validUsername(username.value.trim()));
  }
  [username, email, pw.input, pw2.input].forEach((i) => i.addEventListener('input', paint));
  const form = h('form', { class: 'stack', novalidate: true },
    username, email, pw.node, m.node, pw2.node, err, submit,
    h('div', { class: 'small muted' }, 'We will email you a link to verify your address before you can enter the labs.'),
    h('div', { class: 'row small' }, 'Already have an account? ', link('Sign in', () => ctx.nav('signin'))));
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    paint();
    if (submit.disabled) return;
    setErr(err, '');
    try {
      const em = email.value.trim();
      await ctx.busy(['Creating secure account…', 'Sending verification email…'], () => be.signUpEmail(em, pw.input.value, username.value.trim()), 1300);
      ctx.nav('verify', { email: em });
    } catch (e) { setErr(err, be.friendlyError(e, 'signup')); }
  });
  const node = shell('Create your account', 'Your progress and certificate follow you to any device.',
    googleButton('Sign up with Google', () => googleFlow(ctx, err, false)),
    orDivider(),
    form);
  paint();
  return node;
}

export function forgotScreen(ctx) {
  const err = errBox();
  const email = field('Email address', { type: 'email', autocomplete: 'email', inputmode: 'email' });
  const done = h('div', { class: 'auth-ok', hidden: true, role: 'status' }, 'If an account exists for that address, a reset link is on its way. Check your spam folder too.');
  const form = h('form', { class: 'stack', novalidate: true }, email, err, done,
    h('button', { class: 'btn primary block', type: 'submit' }, 'Send reset link'),
    h('div', { class: 'small' }, link('Back to sign in', () => ctx.nav('signin'))));
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!validEmail(email.value.trim())) { setErr(err, 'Enter a valid email address.'); return; }
    setErr(err, '');
    try {
      await ctx.busy(['Contacting auth server…'], async () => { try { await be.sendReset(email.value.trim()); } catch (e) { if (e && e.code === 'network') throw e; } }, 900);
      done.hidden = false; // same message whether or not the account exists
    } catch (e) { setErr(err, be.friendlyError(e)); }
  });
  return shell('Reset your password', 'We will email you a link to choose a new one.', form);
}

export function verifyScreen(ctx, info) {
  const email = (info && info.email) || '';
  const err = errBox();
  const note = h('div', { class: 'auth-ok', hidden: true, role: 'status' }, 'If that account still needs verifying, a new email is on its way.');
  const resend = h('button', { class: 'btn block', type: 'button' }, 'Resend email');
  let cool = 0;
  const tick = () => { resend.disabled = cool > 0; resend.textContent = cool > 0 ? `Resend email (${cool}s)` : 'Resend email'; if (cool > 0) { cool -= 1; setTimeout(tick, 1000); } };
  resend.addEventListener('click', async () => {
    cool = 60; tick(); setErr(err, '');
    try { await be.resendVerification(email); note.hidden = false; } catch (e) { setErr(err, be.friendlyError(e)); }
  });
  return shell('Check your inbox', `We sent a verification link to ${email}. Open it, then come back and sign in. This keeps fake accounts out of the lab. The link works for 24 hours, so check your spam folder too.`,
    note, err,
    h('button', { class: 'btn primary block', type: 'button', onClick: () => ctx.nav('signin') }, 'I verified it, take me to sign in'),
    resend);
}

export function resetScreen(ctx, token) {
  const err = errBox();
  const pw = passField({ label: 'New strong password', id: 'rs-pw', autocomplete: 'new-password' });
  const pw2 = passField({ label: 'Confirm new password', id: 'rs-pw2', autocomplete: 'new-password' });
  const m = meterBlock();
  const submit = h('button', { class: 'btn primary block', type: 'submit', disabled: true }, 'Save new password');
  const paint = () => { const r = m.paint(pw.input.value); submit.disabled = !(r.ok && pw.input.value === pw2.input.value); };
  [pw.input, pw2.input].forEach((i) => i.addEventListener('input', paint));
  const form = h('form', { class: 'stack', novalidate: true }, pw.node, m.node, pw2.node, err, submit);
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault(); paint(); if (submit.disabled) return;
    setErr(err, '');
    try {
      await ctx.busy(['Validating reset link…', 'Re-keying your account…'], () => be.resetPassword(token, pw.input.value), 1200);
      ctx.flash = 'Password changed. Sign in with your new password.';
      ctx.nav('signin');
    } catch (e) { setErr(err, be.friendlyError(e)); }
  });
  const node = shell('Choose a new password', 'Pick something strong. Everywhere you were signed in will be signed out.', form);
  paint();
  return node;
}

export function setupScreen(ctx) {
  return shell('Sign-in is not configured yet', 'This copy of CyberLab has no server attached (database and sign-in), so accounts are switched off.',
    h('ol', { class: 'small muted setup' },
      h('li', {}, 'Create a Neon database and run db/schema.sql.'),
      h('li', {}, 'Create a Google OAuth client ID and a Brevo API key.'),
      h('li', {}, 'Put them in .env, then start with: bash start.sh'),
      h('li', {}, 'Full steps are in the README.')),
    h('button', { class: 'btn block', type: 'button', onClick: () => { try { sessionStorage.setItem('cyberlab.devpreview', '1'); } catch { /* ignore */ } ctx.authed(null); } }, 'Preview without sign-in (development only)'));
}

export function offlineScreen(ctx, last) {
  return shell('You are offline', 'Signing in needs an internet connection.',
    last ? h('button', { class: 'btn primary block', type: 'button', onClick: () => ctx.offlineAs(last) }, `Continue offline as ${last.name || 'student'}`) : null,
    h('button', { class: 'btn block', type: 'button', onClick: () => location.reload() }, icon('refresh', 18), 'Try again'));
}
