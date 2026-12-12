// Decides what the student sees at start-up: loading screen -> human check -> sign in -> email
// verification -> cloud sync -> welcome tour -> the lab. Nothing in the lab renders before that.
import { $, toast } from '../ui.js';
import { store, mergeStates } from '../store.js';
import * as be from './backend.js';
import { withLoader } from './loader.js';
import { humanValid } from './puzzle.js';
import { runOnboarding } from './onboarding.js';
import { gateScreen, signinScreen, signupScreen, forgotScreen, verifyScreen, resetScreen, setupScreen, offlineScreen } from './screens.js';

const LAST = 'cyberlab.lastuser';
const MIGRATED = 'cyberlab.guestmigrated';
const lsGet = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

// ---- sync status, shown on the Profile page ----
let current = null;
const sync = { status: 'local', subs: new Set() };
const setSync = (s) => { sync.status = s; sync.subs.forEach((fn) => fn(s)); };
export const account = () => ({ user: current, status: sync.status });
/** True when payments are on and this student has not paid yet. */
export const needsPay = () => !!current && current.paid === false;
/** Re-asks the server whether this student has paid (after a webhook or a slow bank transfer). */
export async function recheckPaid() {
  try { const u = await be.waitForUser(); if (u && current) current.paid = u.paid; } catch { /* keep state */ }
  return !needsPay();
}
export const onSync = (fn) => { sync.subs.add(fn); return () => sync.subs.delete(fn); };

let timer = 0; let pending = false; let uidNow = null;
async function push() {
  if (!uidNow || !pending) return;
  pending = false;
  try { await be.saveCloud(uidNow, store.exportJSON()); setSync(pending ? 'saving' : 'synced'); } catch { pending = true; setSync('offline'); }
}
function startSync(uid) {
  uidNow = uid;
  store.onSave(() => { pending = true; setSync('saving'); clearTimeout(timer); timer = setTimeout(push, 1500); });
  window.addEventListener('online', () => { if (pending) push(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') push(); });
}

/** Deletes the signed-in account on the server, then wipes this device's copy and starts fresh. */
export async function deleteAccount(reason, note, confirm) {
  const uid = account().user && account().user.uid;
  clearTimeout(timer); pending = false; uidNow = null; // stop any saving while the account goes away
  await be.deleteAccount(reason, note, confirm);
  try { if (uid) localStorage.removeItem(`cyberlab.u.${String(uid).replace(/[^\w-]/g, '').slice(0, 64)}`); sessionStorage.clear(); } catch { /* ignore */ }
  location.hash = '#/';
  location.reload();
}

export async function signOut() {
  clearTimeout(timer);
  await push();
  try { await be.signOutUser(); } catch { /* ignore */ }
  location.reload();
}

const shortName = (u) => (u.name || (u.email || '').split('@')[0] || 'operator').slice(0, 24);

export async function startSession({ enterApp }) {
  const root = $('#app');
  document.body.classList.add('auth-mode');
  const mount = (node) => { root.replaceChildren(node); window.scrollTo(0, 0); };

  const ctx = {
    flash: '',
    busy: (lines, task, min) => withLoader(lines, task, min),
    nav, authed, offlineAs,
  };

  function build(name, arg) {
    switch (name) {
      case 'signin': return signinScreen(ctx);
      case 'signup': return signupScreen(ctx);
      case 'forgot': return forgotScreen(ctx);
      case 'verify': return verifyScreen(ctx, arg);
      case 'reset': return resetScreen(ctx, arg);
      case 'setup': return setupScreen(ctx);
      case 'offline': return offlineScreen(ctx, arg);
      default: return gateScreen(ctx);
    }
  }
  const LINES = { gate: 'Raising the firewall…', signin: 'Opening secure login…', signup: 'Preparing registration…', forgot: 'Opening recovery channel…', verify: 'Checking account status…', reset: 'Opening recovery channel…', setup: 'Reading configuration…', offline: 'Checking network…' };

  async function nav(name, arg) {
    let n = name;
    if (['signin', 'signup', 'forgot'].includes(n) && !humanValid()) n = 'gate';
    await withLoader([LINES[n] || 'Loading…'], async () => { mount(build(n, arg)); }, 750);
  }

  async function finish(user) {
    document.body.classList.remove('auth-mode');
    if (user) lsSet(LAST, JSON.stringify({ uid: user.uid, name: shortName(user) }));
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch { /* ignore */ }
    enterApp(user);
  }

  async function offlineAs(last) {
    store.use(last.uid);
    current = { uid: last.uid, name: last.name, email: '', verified: true, google: false };
    setSync('offline');
    await withLoader(['Loading saved progress…'], async () => {}, 800);
    finish(current);
  }

  async function authed(u) {
    if (!u) { await withLoader(['Starting preview…'], async () => {}, 800); finish(null); return; }
    if (!u.verified && !u.google) { await nav('verify', u); return; }
    current = u;
    let cloudOk = true;
    await withLoader(['Identity confirmed', 'Syncing your progress…'], async () => {
      store.use(u.uid);
      let cloud = null;
      try { cloud = await be.loadCloud(); } catch { cloudOk = false; }
      let merged = cloud ? mergeStates(store.state, cloud) : store.state;
      if (!lsGet(MIGRATED)) { // progress made before accounts existed joins the first account on this device
        const guest = store.peekGuest();
        if (guest) merged = mergeStates(merged, guest);
        lsSet(MIGRATED, '1');
      }
      store.replaceWith(merged);
      if (!store.state.name) store.setName(shortName(u));
      startSync(u.uid);
      pending = true; // push the merged copy up
      setSync(cloudOk ? 'saving' : 'offline');
      clearTimeout(timer); timer = setTimeout(push, 400);
    }, 1300);
    let payMsg = null;
    if (payReturn) { // came back from Flutterwave's checkout
      if (payReturn.status === 'successful' || payReturn.status === 'completed') {
        try {
          const r = await withLoader(['Confirming payment with Flutterwave…', 'Unlocking your certificate…'], () => be.confirmPayment(payReturn.ref, payReturn.id), 1500);
          u.paid = !!r.paid;
          payMsg = r.paid ? ['Payment confirmed. Welcome aboard!', 'ok'] : ['Payment not confirmed yet. If you were charged, access unlocks automatically within a few minutes.', ''];
        } catch { payMsg = ['We could not confirm the payment right now. Use "Check again" on the certificate page.', 'bad']; }
      } else payMsg = ['Payment was not completed. You can try again any time.', ''];
    }
    if (!store.state.onboarded) {
      await runOnboarding(root, store.state.name || shortName(u));
      store.markOnboarded();
      await withLoader(['Loading labs…', 'Entering CyberLab…'], async () => {}, 900);
    }
    if (payReturn) location.hash = '#/certificate';
    finish(u);
    if (payMsg) setTimeout(() => toast(payMsg[0], payMsg[1]), 500);
  }

  // ---- start-up ----
  // Links from emails land here: ?verified=1 after confirming an address, ?reset=TOKEN to choose a new password.
  const q = new URLSearchParams(location.search);
  const resetToken = q.get('reset');
  const payReturn = q.get('tx_ref') ? { ref: q.get('tx_ref'), id: q.get('transaction_id'), status: q.get('status') } : null;
  if (q.has('verified') || resetToken || payReturn) history.replaceState(null, '', location.pathname + location.hash);
  if (q.get('verified') === '1') ctx.flash = 'Email verified. Sign in to enter the lab.';
  if (q.get('verified') === '0') ctx.flash = 'That verification link has expired. Sign in and we will send a new one.';

  const boot = await withLoader(['Booting secure environment…', 'Checking for an existing session…'], async () => {
    let cfg;
    try { cfg = await be.loadBackend(); } catch { return { mode: 'offline' }; }
    if (!cfg.configured) return { mode: 'setup' };
    try { return { mode: 'ready', user: await be.waitForUser() }; } catch { return { mode: 'offline' }; }
  }, 1400);

  if (boot.mode === 'setup') {
    let dev = null; try { dev = sessionStorage.getItem('cyberlab.devpreview'); } catch { /* ignore */ }
    if (dev) await authed(null); else await nav('setup');
    return;
  }
  if (boot.mode === 'offline') {
    let dev = null; try { dev = sessionStorage.getItem('cyberlab.devpreview'); } catch { /* ignore */ }
    if (dev) { await authed(null); return; }
    let last = null; try { last = JSON.parse(lsGet(LAST)); } catch { /* ignore */ }
    await nav('offline', last && last.uid ? last : null);
    return;
  }
  if (boot.user) { await authed(boot.user); return; }
  if (resetToken) { await nav('reset', resetToken); return; }
  await nav('gate');
}
