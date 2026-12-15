import { h, icon, clear, $ } from './ui.js';
import { store } from './store.js';
import { LABS } from './labs/index.js';
import { registerLabs, labsDone } from './game.js';
import { home, labView, tipsView, profileView } from './views.js';
import { learnIndex, articleView } from './learn.js';
import { certificateView } from './certview.js';
import { payView } from './payview.js';
import { adminView } from './adminview.js';
import { leaderboardView } from './leaderboard.js';
import { needsPay } from './auth/session.js';
import { registerServiceWorker, onUpdateReady } from './pwa.js';
import { APP } from './config.js';
import { startSession, account } from './auth/session.js';
import { startAnalytics } from './analytics.js';
import { startInfo } from './info.js';
import { deleteView } from './deleteview.js';
import { peopleView, publicProfileView } from './social.js';
import { squadsView, squadView, battleView } from './squads.js';
import { notificationsView, watchUnread, maybeAskForAlerts } from './notify.js';

registerLabs(LABS);

const topbar = $('#topbar');
const tabbar = $('#tabbar');
const root = $('#app');

function boot() {
  // ---- chrome ----
  const pill = h('a', { class: 'xp-pill', href: '#/profile', 'aria-label': 'Open profile' });
  const certPill = h('a', { class: 'cert-pill', href: '#/certificate', 'aria-label': 'Your certificate is ready', title: 'Your certificate is ready', hidden: true }, icon('award', 18));
  topbar.append(
    h('a', { class: 'logo', href: '#/', 'aria-label': `${APP.name} home` }, icon('shield', 22), APP.name.toUpperCase(), h('span', { class: 'cursor' })),
    h('div', { class: 'toprow' }, certPill, pill));
  function paintPill() {
    certPill.hidden = !labsDone();
    const lv = store.level();
    pill.replaceChildren(`LV ${lv.level}`, h('b', {}, `${lv.xp} XP`));
  }
  paintPill();
  store.subscribe(paintPill);

  const TABS = [['#/', 'Labs', 'home'], ['#/learn', 'Learn', 'book'], ['#/people', 'People', 'users'], ['#/tips', 'Tips', 'bulb'], ['#/profile', 'Profile', 'user']];
  tabbar.append(...TABS.map(([href, label, ic]) => h('a', { href, 'data-href': href }, icon(ic, 22), label)));
  function paintTabs(path) {
    const active = path.startsWith('#/learn') ? '#/learn'
      : (path.startsWith('#/people') || path.startsWith('#/squad') || path.startsWith('#/battle') || path.startsWith('#/u/') || path.startsWith('#/leaderboard')) ? '#/people'
      : path.startsWith('#/tips') ? '#/tips'
        : (path.startsWith('#/profile') || path.startsWith('#/certificate') || path.startsWith('#/notifications')) ? '#/profile' : '#/';
    tabbar.querySelectorAll('a').forEach((a) => {
      if (a.dataset.href === active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  // ---- router ----
  let cleanup = [];
  function render() {
    cleanup.forEach((fn) => fn());
    cleanup = [];
    const hash = location.hash || '#/';
    clear(root);
    paintTabs(hash);
    let m;
    let title = APP.name;
    if (hash === '#/leaderboard') { leaderboardView(root); title = `Leaderboard · ${APP.name}`; }
    else if (hash === '#/notifications') { notificationsView(root); title = `Notifications · ${APP.name}`; }
    else if (hash === '#/squads') { squadsView(root, cleanup); title = `Squads · ${APP.name}`; }
    else if ((m = hash.match(/^#\/squad\/([0-9a-fA-F-]{36})(?:\/([a-z0-9]+))?$/))) { squadView(root, m[1].toLowerCase(), m[2] || '', cleanup); title = `Squad · ${APP.name}`; }
    else if ((m = hash.match(/^#\/battle\/(\d+)$/))) { battleView(root, m[1], cleanup); title = `Battle · ${APP.name}`; }
    else if (hash === '#/people') { peopleView(root, cleanup); title = `People · ${APP.name}`; }
    else if ((m = hash.match(/^#\/u\/([0-9a-fA-F-]{36})$/))) { publicProfileView(root, m[1].toLowerCase(), cleanup); title = `Student · ${APP.name}`; }
    else if (hash === '#/delete') { deleteView(root); title = `Delete account · ${APP.name}`; }
    else if (hash === '#/admin') { adminView(root); title = `Admin · ${APP.name}`; }
    else if (hash === '#/pay') { if (labsDone() && needsPay()) payView(root); else location.hash = '#/certificate'; title = `Unlock · ${APP.name}`; }
    else if ((m = hash.match(/^#\/lab\/([a-z]+)$/))) {
      labView(root, m[1], cleanup);
      const lab = LABS.find((l) => l.id === m[1]);
      if (lab) title = `${lab.title} · ${APP.name}`;
    } else if ((m = hash.match(/^#\/learn\/([a-z]+)$/))) { articleView(root, m[1]); title = `Learn · ${APP.name}`; }
    else if (hash === '#/learn') { learnIndex(root); title = `Learn · ${APP.name}`; }
    else if (hash === '#/certificate') { certificateView(root, cleanup); title = `Certificate · ${APP.name}`; }
    else if (hash === '#/tips') { tipsView(root, cleanup); title = `${APP.tipsName} · ${APP.name}`; }
    else if (hash === '#/profile') { profileView(root, cleanup); title = `Profile · ${APP.name}`; }
    else home(root, cleanup);
    document.title = title;
    window.scrollTo(0, 0);
    root.animate && root.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
  }
  window.addEventListener('hashchange', render);
  render();
  if (account().user) {
    watchUnread(tabbar.querySelector('a[data-href="#/profile"]'));
    // Ask once things have settled, and never in the middle of a lab.
    setTimeout(() => { if (!/^#\/(lab|learn|certificate|delete)/.test(location.hash)) maybeAskForAlerts(); }, window.__cyberlabAskDelay ?? 8000);
  }
}

// A new version took over in the background: tell the student, and switch to it when they move to another page.
onUpdateReady(() => {
  if (document.querySelector('[data-update]')) return;
  const bar = h('div', { class: 'sheetbar update', 'data-update': '', role: 'status' },
    h('div', { class: 'grow' }, h('b', {}, 'A new version is ready'), h('p', { class: 'small muted' }, 'Tap Update to get the latest CyberLab. It also updates by itself when you open another page.')),
    h('button', { class: 'btn small primary', type: 'button', 'data-update-now': '', onClick: () => location.reload() }, 'Update'));
  document.body.append(bar);
  window.addEventListener('hashchange', () => location.reload(), { once: true });
});

registerServiceWorker();
startAnalytics();
startInfo();
startSession({ enterApp: boot });
