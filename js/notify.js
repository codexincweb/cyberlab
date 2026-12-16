// Notifications: the bell, the inbox page, and the switch for push alerts on this device.
import { h, icon, toast } from './ui.js';
import { levelInfo } from './store.js';
import { rankAvatar } from './rankavatar.js';
import { ago } from './social.js';
import * as be from './auth/backend.js';
import { invitesCard } from './invites.js';

/** Number on the app icon, like WhatsApp. Works for the installed app on phones and desktops that support it. */
function setIconBadge(n) {
  try {
    if (n > 0 && 'setAppBadge' in navigator) navigator.setAppBadge(n).catch(() => {});
    else if (n === 0 && 'clearAppBadge' in navigator) navigator.clearAppBadge().catch(() => {});
  } catch { /* not supported */ }
}

// ---- unread count shared by the bell and the Profile tab dot ----
let unread = 0;
const watchers = new Set();
const bells = new Set();
const setUnread = (n) => {
  unread = Math.max(0, Number(n) || 0);
  setIconBadge(unread);
  watchers.forEach((f) => f(unread));
  for (const b of [...bells]) { if (b.el.isConnected) b.paint(unread); else bells.delete(b); } // a bell from an earlier repaint is dropped
};
export const onUnread = (fn) => { watchers.add(fn); fn(unread); return () => watchers.delete(fn); };
export async function refreshUnread() {
  try { const m = await be.socialGet({ action: 'me' }); setUnread(m.unread); } catch { /* signed out or offline */ }
}

/** Starts the Profile tab dot. Call once after sign-in. */
export function watchUnread(tabLink) {
  onUnread((n) => tabLink && tabLink.classList.toggle('has-dot', n > 0));
  refreshUnread();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshUnread(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'cyberlab-push') refreshUnread(); });
}

/** The bell shown at the top of the Profile page. */
export function bellLink() {
  const badge = h('span', { class: 'bell-badge', hidden: true });
  const a = h('a', { class: 'bell', href: '#/notifications', 'aria-label': 'Notifications', 'data-bell': '' }, icon('bell', 22), badge);
  const paint = (n) => { badge.hidden = n < 1; badge.textContent = n > 9 ? '9+' : String(n); a.setAttribute('aria-label', n ? `Notifications, ${n} new` : 'Notifications'); };
  paint(unread);
  bells.add({ el: a, paint });
  refreshUnread();
  return a;
}

// ---- push alerts on this device ----
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const keyBytes = (b64) => { const pad = '='.repeat((4 - (b64.length % 4)) % 4); const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, (c) => c.charCodeAt(0)); };
async function currentSub() { try { const reg = await navigator.serviceWorker.ready; return await reg.pushManager.getSubscription(); } catch { return null; } }

export async function pushState() {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  return (Notification.permission === 'granted' && (await currentSub())) ? 'on' : 'off';
}
let lastReason = null;
const WHY = {
  no_public: 'The server cannot find VAPID_PUBLIC_KEY. Check the name in Vercel and that it is set for Production, then redeploy.',
  no_private: 'The server cannot find VAPID_PRIVATE_KEY. Check the name in Vercel and that it is set for Production, then redeploy.',
  bad_public: 'The public key looks wrong (it should be 65 bytes).',
  bad_private: 'The private key looks wrong (it should be 32 bytes).',
  mismatch: 'The public and private keys are not a pair. Copy both from the same generated pair.',
};
export const pushProblem = () => { const r = lastReason; return r && WHY[r.reason] ? `${WHY[r.reason]}${r.detail ? ` (got ${r.detail})` : ''}` : 'Push alerts are not set up on the server yet.'; };
export async function enablePush() {
  if (!pushSupported()) return 'unsupported';
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'blocked' : 'off';
  const { key, reason, detail } = await be.socialGet({ action: 'pushkey' });
  if (!key) { lastReason = { reason, detail }; return 'unavailable'; }
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    try { sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }); }
    catch { const old = await reg.pushManager.getSubscription(); if (old) await old.unsubscribe(); sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }); }
  }
  await be.socialDo('subscribe', { endpoint: sub.endpoint });
  return 'on';
}
export async function disablePush() {
  const sub = await currentSub();
  if (sub) { try { await be.socialDo('unsubscribe', { endpoint: sub.endpoint }); } catch { /* ignore */ } await sub.unsubscribe(); }
  return 'off';
}

function pushCard() {
  const box = h('div', { class: 'card stack', 'data-push': '' });
  const paint = async () => {
    const st = await pushState();
    const btn = (label, fn, primary) => h('button', { class: `btn small${primary ? ' primary' : ''}`, type: 'button', 'data-push-btn': st, onClick: async (e) => {
      e.currentTarget.disabled = true;
      try { const r = await fn(); if (r === 'unavailable') toast(pushProblem(), 'bad'); else if (r === 'blocked') toast('Notifications are blocked. Allow them in your browser settings.', 'bad'); } catch { toast('Could not change that. Try again.', 'bad'); }
      paint();
    } }, label);
    const [title, text, action] = {
      unsupported: ['Push alerts', 'This browser cannot show push alerts. On iPhone, add CyberLab to your Home Screen first, then open it from there.', null],
      blocked: ['Push alerts are blocked', 'Allow notifications for CyberLab in your browser or phone settings, then come back here.', null],
      off: ['Get alerts on this device', 'Know straight away when someone follows you, invites you to a squad or messages your squad, even when CyberLab is closed.', btn('Turn on push alerts', enablePush, true)],
      on: ['Push alerts are on', 'This device will be alerted about follows, cheers, squad invitations, squad chat and battles.', btn('Turn off', disablePush, false)],
    }[st];
    box.replaceChildren(...[h('b', {}, title), h('p', { class: 'small muted' }, text), action].filter(Boolean));
  };
  paint();
  return box;
}

const TEXT = { follow: 'started following you', cheer: 'cheered you on', mention: 'mentioned you in squad chat', squad_join: 'joined your squad', squad_chat: 'sent a message in your squad chat', squad_invite: 'invited you to join a squad', invite_accepted: 'accepted your squad invite', act_level: 'reached a new rank', act_lab: 'finished a lab', act_hall: 'joined the Hall of Fame', challenge: 'challenged your squad to a battle', accepted: 'accepted your battle challenge' };
const PLAIN = { won: 'Your squad won the battle', lost: 'Your squad lost the battle. Time for a rematch', draw: 'Your squad drew the battle',
  digest: 'Students are hitting new milestones on CyberLab today. See who is leading', nudge_join: 'Create a squad or join one, then challenge another squad to a battle',
  nudge_grow: 'Invite friends to your squad. You need 3 members to battle', nudge_battle: 'Your squad is ready. Challenge another squad to a battle' };
const textOf = (n) => TEXT[n.kind] || '';
const SQUAD_KINDS = new Set(['squad_chat', 'squad_invite', 'invite_accepted', 'mention', 'squad_join', 'challenge', 'accepted', 'won', 'lost', 'draw', 'nudge_join', 'nudge_grow', 'nudge_battle']);
const PEOPLE_KINDS = new Set(['act_level', 'act_lab', 'act_hall', 'digest']);

export function notificationsView(root) {
  const list = h('div', { class: 'card stack', 'data-notifications': '' }, h('p', { class: 'muted' }, 'Loading…'));
  const invites = h('div', { class: 'stack' });
  root.append(h('div', { class: 'stack' },
    h('a', { class: 'back', href: '#/profile' }, icon('back', 16), 'Profile'),
    h('div', {}, h('div', { class: 'eyebrow' }, 'COMMUNITY'), h('h1', {}, 'Notifications')),
    invites, pushCard(), list));
  invitesCard().then((c) => { if (c) invites.append(c); }).catch(() => {});
  be.socialGet({ action: 'notifications' }).then(({ items }) => {
    list.replaceChildren(...(items.length ? items.map((n) => {
      const lv = levelInfo(n.from ? n.from.xp : 0);
      const who = n.from ? h('a', { href: `#/u/${n.from.id}` }, n.from.name) : h('span', {}, 'A student');
      const back = n.kind === 'follow' && n.from && !n.from.following ? followBack(n.from) : null;
      return h('div', { class: `prow notif${n.read ? '' : ' new'}`, 'data-notif': n.kind },
        n.from ? h('a', { href: `#/u/${n.from.id}` }, rankAvatar(lv.level, 44)) : rankAvatar(1, 44),
        h('div', { class: 'grow' }, h('div', {}, PLAIN[n.kind] ? h('b', {}, PLAIN[n.kind]) : [h('b', {}, who), ' ', textOf(n)]), h('div', { class: 'small muted' }, ago(n.at)), SQUAD_KINDS.has(n.kind) ? h('a', { class: 'small', href: '#/squads' }, 'Open squads') : null, PEOPLE_KINDS.has(n.kind) ? h('a', { class: 'small', href: '#/people' }, 'See the activity') : null),
        back);
    }) : [h('p', { class: 'muted' }, 'Nothing yet. When someone follows you or cheers you on, it will show up here.')]));
    if (items.some((n) => !n.read)) be.socialDo('read').then(() => setUnread(0)).catch(() => {});
    else setUnread(0);
  }).catch(() => list.replaceChildren(h('p', { class: 'muted' }, 'This page needs an internet connection and a signed-in account.')));
}

function followBack(from) {
  const b = h('button', { class: 'btn small primary', type: 'button', 'data-followback': from.id }, 'Follow back');
  b.addEventListener('click', async () => {
    b.disabled = true;
    try { await be.socialDo('follow', { id: from.id }); b.textContent = 'Following'; b.classList.remove('primary'); } catch { b.disabled = false; toast('Could not follow. Try again.', 'bad'); }
  });
  return b;
}

// ---- the "turn on alerts" pop-up ----
// Browsers never allow an app to switch notifications on by itself: the person must tap Allow.
// So we ask kindly, at a calm moment, explain why, and only show the browser prompt after they tap our button.
const ASK_KEY = 'cyberlab.alertsAsk';
const readAsk = () => { try { return JSON.parse(localStorage.getItem(ASK_KEY)) || { n: 0, last: 0 }; } catch { return { n: 0, last: 0 }; } };
const writeAsk = (v) => { try { localStorage.setItem(ASK_KEY, JSON.stringify(v)); } catch { /* private mode */ } };

export async function maybeAskForAlerts(now = Date.now()) {
  try {
    const a = readAsk();
    if (a.n >= 3 || now - a.last < 3 * 86400000) return false;      // at most 3 times, 3 days apart
    if (!pushSupported() || (await pushState()) !== 'off') return false;
    const { key } = await be.socialGet({ action: 'pushkey' });
    if (!key) return false;
    if (document.querySelector('[data-ask]')) return false;
    const close = () => bar.remove();
    const bar = h('div', { class: 'sheetbar', 'data-ask': '', role: 'dialog', 'aria-label': 'Turn on alerts' },
      h('div', { class: 'row' }, h('div', { class: 'ico' }, icon('bell', 22)), h('div', { class: 'grow' }, h('b', {}, 'Never miss a follow'), h('p', { class: 'small muted' }, 'Turn on alerts and CyberLab tells you the moment someone follows you or cheers you on.'))),
      h('div', { class: 'row' },
        h('button', { class: 'btn small primary', type: 'button', 'data-ask-yes': '', onClick: async () => {
          writeAsk({ n: 99, last: Date.now() }); close();
          try { const r = await enablePush(); if (r === 'on') toast('Alerts are on', 'ok'); else if (r === 'blocked') toast('Notifications are blocked. Allow them in your browser settings.', 'bad'); else if (r === 'unavailable') toast(pushProblem(), 'bad'); } catch { toast('Could not turn on alerts. Try again from Notifications.', 'bad'); }
        } }, 'Turn on alerts'),
        h('button', { class: 'btn small', type: 'button', 'data-ask-no': '', onClick: () => { writeAsk({ n: a.n + 1, last: Date.now() }); close(); } }, 'Not now')));
    document.body.append(bar);
    return true;
  } catch { return false; }
}
