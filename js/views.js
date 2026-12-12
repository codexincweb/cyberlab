import { h, icon, clear, progressBar, toast, shareText } from './ui.js';
import { store, levelInfo } from './store.js';
import { LABS } from './labs/index.js';
import { BADGES } from './badges.js';
import { APP } from './config.js';
import { CATEGORIES, ROTATE_MS, listFor, tipAt, slotOf, msToNext, tipShareText, drawTipCard } from './tips.js';
import { labsDone } from './game.js';
import { certPreview } from './certpreview.js';
import { account, onSync, signOut, needsPay, deleteAccount } from './auth/session.js';
import { deleteCommand } from './auth/policy.js';
import { money } from './payview.js';
import * as be from './auth/backend.js';
import { canInstall, install, isIOS, isStandalone } from './pwa.js';

const levelBar = (lv) => (lv.maxed ? progressBar(1, 1) : progressBar(lv.xp - lv.lo, lv.hi - lv.lo));

/** Shows the certificate state: locked with progress, ready to claim, or already issued. */
export function certCard(withPreview = false) {
  const done = LABS.filter((l) => store.solvedCount(l.id) >= l.total).length;
  const ready = labsDone();
  const issued = !!store.state.cert;
  const title = issued ? 'Your certificate' : ready ? 'Your certificate is ready' : 'Earn your certificate';
  const text = issued
    ? 'View, download or share your completion certificate.'
    : ready
      ? (needsPay() ? 'You finished every challenge. Tap to unlock your certificate.' : 'You finished every challenge. Add your name and download it.')
      : `Finish all ${LABS.length} labs to unlock a certificate you can show. ${done} of ${LABS.length} done.`;
  return h('a', { class: `card cert-card ${ready ? 'ready' : 'locked'}`, href: '#/certificate', style: { textDecoration: 'none', color: 'inherit' } },
    h('div', { class: 'row between' },
      h('div', { class: 'ico' }, icon(ready ? 'award' : 'lockclosed', 22)),
      h('span', { class: `chip ${ready ? 'good' : ''}` }, ready ? (issued ? 'View' : needsPay() ? 'Unlock' : 'Claim it') : `${done}/${LABS.length} labs`)),
    withPreview ? certPreview() : null,
    h('h3', {}, title),
    h('p', { class: 'small muted', style: { margin: 0 } }, text),
    ready ? null : progressBar(done, LABS.length));
}

function installCard() {
  if (isStandalone()) return null;
  if (canInstall()) {
    return h('div', { class: 'card row between' },
      h('div', { class: 'grow' }, h('b', {}, 'Install CyberLab'), h('p', { class: 'small muted' }, 'Add it to your home screen. It works offline.')),
      h('button', { class: 'btn primary', type: 'button', onClick: () => install() }, icon('download', 18), 'Install'));
  }
  if (isIOS()) {
    return h('div', { class: 'card' }, h('b', {}, 'Install on iPhone'), h('p', { class: 'small muted' }, 'Tap the Share button in Safari, then "Add to Home Screen". It will work offline.'));
  }
  return null;
}

export function home(root, cleanup) {
  const s = store.state;
  const lv = store.level();
  const wrap = h('div', { class: 'stack' });

  const hero = h('div', { class: 'card hero stack' },
    h('div', { class: 'eyebrow' }, APP.tagline),
    h('h1', {}, s.name ? `Welcome back, ${s.name}.` : 'Train like a defender.'),
    h('div', { class: 'rank' },
      h('div', { class: 'lvl' }, lv.level),
      h('div', { class: 'grow' },
        h('div', { class: 'row between' }, h('b', { class: 'mono' }, lv.rank), h('span', { class: 'small muted mono' }, lv.maxed ? `${lv.xp} XP · MAX` : `${lv.xp} / ${lv.hi} XP`)),
        levelBar(lv))),
    h('div', { class: 'row' },
      h('span', { class: 'chip warn' }, `${s.streak.count} day streak`),
      h('span', { class: 'chip' }, `${Object.keys(s.badges).length}/${BADGES.length} badges`)));
  wrap.append(hero);

  const tipEyebrow = h('div', { class: 'eyebrow' });
  const tipText = h('blockquote', {});
  let tipSlot = -1;
  const paintTip = () => {
    const slot = slotOf();
    if (slot === tipSlot) return;
    tipSlot = slot;
    const tip = tipAt(Date.now(), 'all');
    tipEyebrow.textContent = `${APP.tipsName} · ${CATEGORIES[tip.c]}`;
    tipText.textContent = `${tip.t}. ${tip.d}`;
  };
  paintTip();
  const tipTimer = setInterval(paintTip, 10000);
  cleanup.push(() => clearInterval(tipTimer));
  const cc = certCard();
  if (labsDone()) wrap.append(cc);
  wrap.append(h('a', { class: 'card tip', href: '#/tips', style: { textDecoration: 'none', color: 'inherit', display: 'block' } },
    tipEyebrow, tipText,
    h('span', { class: 'chip good' }, 'New tip every 5 minutes', icon('chevron', 12))));
  if (!labsDone()) wrap.append(cc);

  wrap.append(h('a', { class: 'card row between', href: '#/leaderboard', 'data-leaderboard': '', style: { textDecoration: 'none', color: 'inherit' } },
    h('div', { class: 'row' }, h('div', { class: 'ico' }, icon('star', 22)), h('div', {}, h('b', {}, 'Leaderboard'), h('div', { class: 'small muted' }, 'See the top 20 students by XP'))),
    icon('chevron', 18)));
  const grid = h('div', { class: 'labs' });
  for (const lab of LABS) {
    const n = store.solvedCount(lab.id);
    grid.append(h('a', { class: 'card lab-card', href: `#/lab/${lab.id}`, 'data-lab': lab.id },
      h('div', { class: 'row between' }, h('div', { class: 'ico' }, icon(lab.icon, 22)), h('span', { class: `chip ${n >= lab.total ? 'good' : ''}` }, `${n}/${lab.total}`)),
      h('h3', {}, lab.title), h('p', {}, lab.tagline), progressBar(n, lab.total)));
  }
  wrap.append(h('h2', {}, 'Labs'), grid);

  const inst = installCard();
  if (inst) wrap.append(inst);
  wrap.append(h('p', { class: 'small dim', style: { textAlign: 'center' } }, `${APP.name} by ${APP.brand}`));
  root.append(wrap);
}

export function labView(root, id, cleanup) {
  const lab = LABS.find((l) => l.id === id);
  if (!lab) { home(root, cleanup); return; }
  const chip = h('span', { class: 'chip' });
  const bar = h('div', { class: 'bar' });
  const paint = () => {
    const n = store.solvedCount(id);
    chip.textContent = `${n}/${lab.total} solved`;
    chip.className = 'chip' + (n >= lab.total ? ' good' : '');
    bar.style.width = Math.round((n / lab.total) * 100) + '%';
  };
  paint();
  cleanup.push(store.subscribe(paint));
  const body = h('div', {});
  root.append(h('div', { class: 'stack' },
    h('a', { class: 'back', href: '#/' }, icon('back', 16), 'All labs'),
    h('div', { class: 'row lab-head', 'data-lab': id },
      h('div', { class: 'ico' }, icon(lab.icon, 24)),
      h('div', { class: 'grow' }, h('h1', {}, lab.title), h('p', { class: 'muted', style: { margin: 0 } }, lab.tagline))),
    h('div', { class: 'row', 'data-lab': id }, h('div', { class: 'grow' }, h('div', { class: 'progress' }, bar)), chip),
    body));
  lab.render(body);
}

export function tipsView(root, cleanup) {
  let filter = 'all';
  try {
    const f = localStorage.getItem('cyberlab.tipfilter');
    if (f === 'all' || f === 'everyone' || f === 'dev') filter = f;
  } catch { /* storage may be unavailable */ }
  let skip = 0;
  let shownSlot = slotOf();
  let tip = tipAt(Date.now(), filter, skip);

  const canvas = h('canvas', { class: 'tipcard', role: 'img' });
  const cat = h('span', { class: 'chip' });
  const countdown = h('span', { class: 'chip cyan mono' });
  const bar = h('div', { class: 'bar' });
  const list = h('div', { class: 'card stack' });
  const chipBtns = [['all', 'All'], ['everyone', 'Everyday'], ['dev', 'Developers']].map(([k, label]) => {
    const b = h('button', { type: 'button' }, label);
    b.addEventListener('click', () => {
      filter = k;
      skip = 0;
      try { localStorage.setItem('cyberlab.tipfilter', k); } catch { /* ignore */ }
      paintAll();
    });
    return [k, b];
  });

  function drawTip() {
    tip = tipAt(Date.now(), filter, skip);
    drawTipCard(canvas, tip);
    canvas.setAttribute('aria-label', `Shareable card: ${tip.t}. ${tip.d}`);
    cat.textContent = CATEGORIES[tip.c];
    cat.className = `chip ${tip.c === 'dev' ? 'cyan' : 'good'}`;
  }
  function paintList() {
    list.replaceChildren(h('h2', {}, 'All tips'));
    listFor(filter).forEach((t) => list.append(h('div', { class: 'row between tiprow' },
      h('div', { class: 'grow' },
        h('div', { class: 'row' }, h('b', {}, t.t), h('span', { class: `chip ${t.c === 'dev' ? 'cyan' : 'good'}` }, t.c === 'dev' ? 'Dev' : 'Everyone')),
        h('p', { class: 'small muted', style: { margin: 0 } }, t.d)),
      h('button', { class: 'btn small ghost', type: 'button', 'aria-label': `Share: ${t.t}`, onClick: () => shareText(tipShareText(t), APP.name) }, icon('share', 16)))));
  }
  function paintAll() {
    chipBtns.forEach(([k, b]) => { b.className = `btn small${k === filter ? ' primary' : ''}`; b.setAttribute('aria-pressed', String(k === filter)); });
    drawTip();
    paintList();
    tick();
  }
  function tick() {
    const now = Date.now();
    const left = msToNext(now);
    const sec = Math.ceil(left / 1000);
    countdown.textContent = `Next tip in ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    bar.style.width = `${Math.round((1 - left / ROTATE_MS) * 100)}%`;
    const slot = slotOf(now);
    if (slot !== shownSlot) { shownSlot = slot; skip = 0; drawTip(); }
  }

  const toBlob = () => new Promise((res) => canvas.toBlob(res, 'image/png'));
  async function download() {
    const blob = await toBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: 'security-tip.png' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  async function shareImage() {
    const blob = await toBlob();
    if (!blob) return;
    const file = new File([blob], 'security-tip.png', { type: 'image/png' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: tipShareText(tip) }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    await download();
    toast('Image saved. Attach it to your post.', 'ok');
  }

  root.append(h('div', { class: 'stack' },
    h('div', {}, h('div', { class: 'eyebrow' }, APP.hashtag), h('h1', {}, APP.tipsName), h('p', { class: 'muted' }, 'A fresh tip every 5 minutes, for everyday users and for developers. Everyone sees the same tip at the same time.')),
    h('div', { class: 'row chips' }, chipBtns.map(([, b]) => b)),
    h('div', { class: 'row between' }, cat, countdown),
    h('div', { class: 'progress' }, bar),
    canvas,
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', type: 'button', onClick: shareImage }, icon('share', 18), 'Share image'),
      h('button', { class: 'btn', type: 'button', onClick: download }, icon('download', 18), 'Save PNG'),
      h('button', { class: 'btn', type: 'button', onClick: () => shareText(tipShareText(tip), APP.name) }, 'Share text'),
      h('button', { class: 'btn ghost', type: 'button', onClick: () => { skip += 1; drawTip(); } }, icon('refresh', 18), 'Next tip now')),
    list));

  paintAll();
  const timer = setInterval(tick, 1000);
  cleanup.push(() => clearInterval(timer));
}

const SYNC_LABEL = { local: ['Local only', ''], saving: ['Saving…', 'warn'], synced: ['Synced', 'good'], offline: ['Offline, will sync', 'warn'] };
function accountCard() {
  const { user, status } = account();
  if (!user) return null;
  const [label, tone] = SYNC_LABEL[status] || SYNC_LABEL.local;
  return h('div', { class: 'card stack', 'data-account': '' },
    h('div', { class: 'row between' },
      h('div', {}, h('b', {}, user.name || 'Signed in'), h('div', { class: 'small muted' }, user.email || 'Offline session')),
      h('span', { class: `chip ${tone}`, 'data-sync': status }, label)),
    user.admin ? h('a', { class: 'btn small', href: '#/admin', 'data-admin-link': '' }, 'Admin dashboard') : null,
    h('button', { class: 'btn small danger', type: 'button', onClick: () => signOut() }, 'Sign out'));
}

/** The delete-account card. Built once per visit so what the student types survives screen refreshes. */
function dangerCard() {
  const { user } = account();
  if (!user || !user.email || user.admin) return null;
  const cmd = deleteCommand(user.email);
  const reason = h('textarea', { class: 'input', rows: '3', maxlength: '500', placeholder: 'Why do you want to delete your account? (required)', 'aria-label': 'Reason for deleting', 'data-del-reason': '' });
  const typed = h('input', { class: 'input mono', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'Type the command above to confirm', 'aria-label': 'Type the delete command', 'data-del-confirm': '' });
  const btn = h('button', { class: 'btn danger', type: 'button', disabled: true, 'data-del-go': '' }, icon('trash', 18), 'Delete my account forever');
  const err = h('div', { class: 'auth-err', role: 'alert' });
  const ready = () => reason.value.trim().length >= 3 && typed.value.trim() === cmd;
  const check = () => { btn.disabled = !ready(); };
  reason.addEventListener('input', check); typed.addEventListener('input', check);
  btn.addEventListener('click', async () => {
    if (!ready()) return;
    btn.disabled = true; err.classList.remove('on');
    try { await deleteAccount(reason.value.trim(), typed.value.trim()); }
    catch (e) { err.textContent = 'Could not delete the account right now. Check your connection and try again.'; err.classList.add('on'); check(); }
  });
  return h('div', { class: 'card stack danger-zone', 'data-danger': '' },
    h('b', {}, 'Delete account'),
    h('p', { class: 'small muted' }, 'This permanently deletes your account, progress, badges, certificate and leaderboard spot. It cannot be undone.'),
    h('div', { class: 'small muted' }, 'To confirm, type this command exactly:'),
    h('code', { class: 'delcmd mono', 'data-del-cmd': '' }, cmd),
    reason, typed, err, btn);
}

export function profileView(root, cleanup) {
  const wrap = h('div', { class: 'stack' });
  root.append(wrap);
  const danger = dangerCard();
  const paint = () => {
    const s = store.state;
    const lv = levelInfo(s.xp);
    clear(wrap);
    const nameIn = h('input', { class: 'input grow', type: 'text', maxlength: '40', placeholder: 'Your name (optional)', 'aria-label': 'Your name', value: s.name });
    const backup = h('textarea', { class: 'input', rows: '3', 'aria-label': 'Backup data', placeholder: 'Paste a backup here to restore it…' });
    wrap.append(
      h('h1', {}, 'Profile'),
      h('div', { class: 'card stack' },
        h('div', { class: 'rank' },
          h('div', { class: 'lvl' }, lv.level),
          h('div', { class: 'grow' }, h('b', { class: 'mono' }, lv.rank), h('div', { class: 'small muted mono' }, lv.maxed ? `${lv.xp} XP · top rank reached` : `${lv.xp} XP · next level at ${lv.hi}`), levelBar(lv))),
        h('div', { class: 'row' },
          nameIn,
          h('button', { class: 'btn', type: 'button', onClick: () => { store.setName(nameIn.value.trim()); toast('Saved', 'ok'); } }, 'Save')),
        h('button', { class: 'btn', type: 'button', onClick: () => shareText(`I'm a Level ${lv.level} ${lv.rank} on ${APP.name} with ${lv.xp} XP. ${APP.hashtag}`, APP.name) }, icon('share', 18), 'Share my rank')),
      ...[accountCard()].filter(Boolean),
      certCard(true),
      h('h2', {}, 'Badges'),
      h('div', { class: 'badges' }, BADGES.map((b) => h('div', { class: `badge ${s.badges[b.id] ? 'on' : 'off'}` }, h('div', { class: 'ico' }, icon(b.icon, 22)), h('b', {}, b.name), h('span', {}, b.desc)))),
      h('h2', {}, 'Lab progress'),
      h('div', { class: 'card stack' }, LABS.map((l) => h('div', { class: 'stack', 'data-lab': l.id, style: { gap: '6px' } },
        h('div', { class: 'row between' }, h('b', {}, l.title), h('span', { class: 'small muted mono' }, `${store.solvedCount(l.id)}/${l.total}`)),
        progressBar(store.solvedCount(l.id), l.total)))),
      h('h2', {}, 'Your data'),
      h('div', { class: 'card stack' },
        h('p', { class: 'small muted' }, account().user ? 'Your progress is saved on this device and synced to your account. A manual backup is still handy.' : 'Progress is saved only on this device. Copy a backup to move it to another computer.'),
        h('div', { class: 'row' },
          h('button', { class: 'btn small', type: 'button', onClick: () => shareText(store.exportJSON(), `${APP.name} backup`) }, 'Copy backup'),
          h('button', { class: 'btn small', type: 'button', onClick: () => { if (store.importJSON(backup.value)) toast('Backup restored', 'ok'); else toast('That backup is not valid', 'bad'); } }, 'Restore'),
          h('button', { class: 'btn small danger', type: 'button', onClick: () => { if (confirm('Erase all progress on this device?')) { store.reset(); toast('Progress erased'); } } }, 'Reset')),
        backup));
    const inst = installCard();
    if (inst) wrap.append(inst);
    if (danger) wrap.append(danger);
  };
  paint();
  cleanup.push(store.subscribe(paint));
  cleanup.push(onSync(paint));
}
