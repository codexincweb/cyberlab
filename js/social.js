// Community screens: the People page (search, suggestions, activity feed) and public profiles.
import { h, icon, clear, toast, progressBar } from './ui.js';
import { levelInfo } from './store.js';
import { rankBadge, rankAvatar, stars, RANK_NAMES, RANK_COLORS } from './rankavatar.js';
import { LABS } from './labs/index.js';
import { BADGES } from './badges.js';
import { account } from './auth/session.js';
import * as be from './auth/backend.js';

export const myId = () => { const u = account().user; return u && u.uid ? u.uid : null; };
const offline = () => h('div', { class: 'card' }, h('p', { class: 'muted' }, 'This page needs an internet connection and a signed-in account.'));
const fmtJoined = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' }) : '');

export function ago(iso, now = Date.now()) {
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

const labTitle = (id) => { const l = LABS.find((x) => x.id === id); return l ? l.title : id; };
export function eventText(e) {
  if (e.kind === 'level') return `reached ${e.label}`;
  if (e.kind === 'lab') return `finished the ${labTitle(e.label)} lab`;
  if (e.kind === 'hall') return 'joined the Hall of Fame';
  return 'is making progress';
}

function followButton(p, onChange) {
  const b = h('button', { class: `btn small${p.following ? '' : ' primary'}`, type: 'button', 'data-follow': p.id }, p.following ? 'Following' : 'Follow');
  b.addEventListener('click', async (ev) => {
    ev.preventDefault();
    b.disabled = true;
    try {
      await be.socialDo(p.following ? 'unfollow' : 'follow', { id: p.id });
      p.following = !p.following;
      b.textContent = p.following ? 'Following' : 'Follow';
      b.classList.toggle('primary', !p.following);
      if (onChange) onChange(p);
    } catch (e) { toast(e.code === 'follow_limit' ? 'You are following the maximum number of students.' : 'Could not do that. Try again.', 'bad'); }
    b.disabled = false;
  });
  return b;
}

function personRow(p, { withFollow = true } = {}) {
  const lv = levelInfo(p.xp);
  return h('div', { class: 'prow', 'data-person': p.id },
    h('a', { class: 'plink', href: `#/u/${p.id}` }, rankAvatar(lv.level, 44),
      h('div', { class: 'grow' }, h('b', {}, p.name), h('div', { class: 'small muted' }, `${lv.rank} · ${p.xp} XP`))),
    withFollow && p.id !== myId() ? followButton(p) : null);
}

function cheerButton(userId, done, onDone) {
  const b = h('button', { class: 'btn small', type: 'button', 'data-cheer': userId, disabled: done || null }, icon('star', 16), done ? 'Cheered' : 'Cheer');
  b.addEventListener('click', async () => {
    b.disabled = true;
    try { await be.socialDo('cheer', { id: userId }); b.replaceChildren(icon('star', 16), 'Cheered'); toast('Cheer sent', 'ok'); if (onDone) onDone(); } catch (e) { b.disabled = false; toast(e.code === 'too_many' ? 'You have used all your cheers for today.' : 'Could not send. Try again.', 'bad'); }
  });
  return b;
}

// ---------------- People page ----------------
export function peopleView(root, cleanup) {
  let scope = 'following';
  const feedBox = h('div', { class: 'card stack', 'data-feed': '' });
  const sugBox = h('div', { class: 'card stack', 'data-people': '' });
  const resBox = h('div', { class: 'card stack', hidden: true, 'data-results': '' });
  const input = h('input', { class: 'input', type: 'search', maxlength: '20', placeholder: 'Find a student by name', 'aria-label': 'Find a student by name' });
  const tabs = ['following', 'all'].map((k) => h('button', { class: 'btn small', type: 'button', 'data-scope': k, onClick: () => { scope = k; loadFeed(); } }, k === 'following' ? 'Following' : 'Everyone'));

  root.append(h('div', { class: 'stack' },
    h('div', {}, h('div', { class: 'eyebrow' }, 'COMMUNITY'), h('h1', {}, 'People'), h('p', { class: 'muted' }, 'Meet other students, follow their progress and cheer them on.')),
    h('div', { class: 'row' }, h('a', { class: 'btn small', href: '#/leaderboard' }, icon('award', 16), 'Leaderboard'), h('a', { class: 'btn small primary', href: '#/squads', 'data-squads-link': '' }, icon('users', 16), 'Squads')),
    input, resBox,
    h('h2', {}, 'Activity'),
    h('div', { class: 'row' }, ...tabs), feedBox,
    h('h2', {}, 'Students to follow'), sugBox));

  let seq = 0;
  async function loadFeed() {
    tabs.forEach((b) => b.classList.toggle('primary', b.dataset.scope === scope));
    feedBox.replaceChildren(h('p', { class: 'muted' }, 'Loading activity…'));
    const asked = scope; const my = ++seq;
    try {
      const { items } = await be.socialGet({ action: 'feed', scope: asked });
      if (my !== seq) return;
      feedBox.replaceChildren(...(items.length ? items.map((e) => {
        const lv = levelInfo(e.user.xp);
        return h('div', { class: 'feeditem', 'data-feed-item': '' },
          h('a', { href: `#/u/${e.user.id}` }, rankAvatar(lv.level, 38)),
          h('div', { class: 'grow' }, h('a', { href: `#/u/${e.user.id}` }, e.user.name), ' ', eventText(e), h('div', { class: 'small muted' }, ago(e.at))),
          e.user.id !== myId() ? cheerButton(e.user.id, false) : null);
      }) : [h('p', { class: 'muted' }, asked === 'following' ? 'Nothing in the last 24 hours. Follow a few students below and their new milestones will show up here.' : 'No activity in the last 24 hours. Finish a lab or reach a new rank and you will be the first.')]));
    } catch { if (my === seq) feedBox.replaceChildren(offline()); }
  }
  async function loadPeople() {
    try {
      const { list } = await be.socialGet({ action: 'people' });
      sugBox.replaceChildren(...(list.length ? list.map((p) => personRow(p)) : [h('p', { class: 'muted' }, 'No other students yet. Invite your friends to join.')]));
    } catch { sugBox.replaceChildren(offline()); }
  }
  let timer = null; let sq = 0;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2) { resBox.hidden = true; return; }
    timer = setTimeout(async () => {
      const my = ++sq;
      try {
        const { list } = await be.socialGet({ action: 'search', q });
        if (my !== sq) return;
        resBox.hidden = false;
        resBox.replaceChildren(...(list.length ? list.map((p) => personRow(p)) : [h('p', { class: 'muted' }, 'No student found with that name.')]));
      } catch { /* ignore */ }
    }, 300);
  });
  cleanup.push(() => clearTimeout(timer));
  loadFeed(); loadPeople();
}

// ---------------- Public profile ----------------
export function publicProfileView(root, id, cleanup) {
  const wrap = h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Loading profile…'));
  root.append(h('div', { class: 'stack' }, h('a', { class: 'back', href: '#/people' }, icon('back', 16), 'People'), wrap));
  let list = null;
  be.socialGet({ action: 'profile', id }).then(({ profile: p }) => paint(p)).catch((e) => {
    wrap.replaceChildren(e.code === 'not_found'
      ? h('div', { class: 'card stack' }, h('b', {}, 'Profile not available'), h('p', { class: 'muted' }, 'This student does not exist or has hidden their profile.'))
      : offline());
  });

  function paint(p) {
    const lv = levelInfo(p.xp);
    const listBox = h('div', { class: 'card stack', hidden: true, 'data-connections': '' });
    const counts = { followers: h('b', {}, String(p.followers)), cheers: h('b', {}, String(p.cheers)) };
    const stat = (label, node, onClick) => h(onClick ? 'button' : 'div', { type: onClick ? 'button' : null, onClick }, node, h('span', {}, label));
    async function showList(kind) {
      listBox.hidden = false; listBox.replaceChildren(h('p', { class: 'muted' }, 'Loading…'));
      try {
        const r = await be.socialGet({ action: 'connections', id: p.id, kind });
        listBox.replaceChildren(h('b', {}, kind === 'followers' ? 'Followers' : 'Following'), ...(r.list.length ? r.list.map((x) => personRow(x)) : [h('p', { class: 'muted' }, 'No one yet.')]));
      } catch { listBox.replaceChildren(offline()); }
    }
    const actions = p.me
      ? h('div', { class: 'stack', style: { width: '100%' } }, h('div', { class: 'feedback' }, p.visible ? 'This is how other students see you.' : 'Your profile is hidden. Only you can see this page.'), h('a', { class: 'btn small', href: '#/profile' }, 'Edit my name and privacy'))
      : h('div', { class: 'row', style: { justifyContent: 'center' } },
        followButton({ id: p.id, following: p.iFollow }, (x) => { counts.followers.textContent = String(Number(counts.followers.textContent) + (x.following ? 1 : -1)); }),
        cheerButton(p.id, p.cheeredToday, () => { counts.cheers.textContent = String(Number(counts.cheers.textContent) + 1); }));
    const earned = new Set(p.badges);
    wrap.replaceChildren(
      h('div', { class: 'card pcard', 'data-profile': p.id },
        rankBadge(lv.level, 108),
        h('h1', {}, p.name),
        h('div', { class: 'row', style: { justifyContent: 'center' } },
          h('span', { class: 'chip', style: { color: RANK_COLORS[lv.level - 1] } }, `LV ${lv.level} · ${lv.rank}`),
          h('span', { class: 'chip' }, `${p.xp} XP`),
          p.hall ? h('span', { class: 'chip good' }, 'Hall of Fame') : null),
        h('p', { class: 'small muted' }, [p.streak > 0 ? `${p.streak}-day streak` : null, p.joined ? `Joined ${fmtJoined(p.joined)}` : null].filter(Boolean).join(' · ')),
        h('div', { class: 'pstats' },
          stat('Followers', counts.followers, () => showList('followers')),
          stat('Following', h('b', {}, String(p.following)), () => showList('following')),
          stat('Cheers', counts.cheers)),
        actions),
      listBox,
      h('h2', {}, `Badges · ${earned.size}/${BADGES.length}`),
      h('div', { class: 'badges' }, BADGES.map((b) => h('div', { class: `badge ${earned.has(b.id) ? 'on' : 'off'}` }, h('div', { class: 'ico' }, icon(b.icon, 22)), h('b', {}, b.name), h('span', {}, b.desc)))),
      h('h2', {}, 'Lab progress'),
      h('div', { class: 'card stack' }, LABS.map((l) => { const x = p.labs[l.id] || { solved: 0, total: l.total }; return h('div', { class: 'stack', style: { gap: '6px' } }, h('div', { class: 'row between' }, h('b', {}, l.title), h('span', { class: 'small muted mono' }, `${x.solved}/${x.total}`)), progressBar(x.solved, x.total)); })));
  }
}

/** The six avatars as a ladder, with the student's current one highlighted. Used on the Profile page. */
export function rankLadder(level) {
  return h('div', { class: 'ladder', 'data-ladder': '' }, RANK_NAMES.map((n, i) => h('div', { class: `step${i + 1 === level ? ' now' : ''}${i + 1 > level ? ' locked' : ''}` },
    rankAvatar(i + 1, 56), stars(i, 11), h('small', { class: 'mono' }, n))));
}

/** Card for the Profile page: shows the student's community numbers and the on/off switch for their public profile. */
export function communityCard() {
  const box = h('div', { class: 'card stack', 'data-community': '' }, h('b', {}, 'Community'), h('p', { class: 'small muted' }, 'Loading…'));
  be.socialGet({ action: 'me' }).then((m) => {
    let visible = m.visible;
    const sw = h('button', { class: 'btn small', type: 'button', role: 'switch', 'data-visibility': '' });
    const paintSw = () => { sw.textContent = visible ? 'Visible: on' : 'Visible: off'; sw.setAttribute('aria-checked', String(visible)); sw.classList.toggle('primary', visible); };
    paintSw();
    sw.addEventListener('click', async () => {
      sw.disabled = true;
      try { await be.socialDo('visibility', { visible: !visible }); visible = !visible; paintSw(); toast(visible ? 'Your profile is visible' : 'Your profile is hidden', 'ok'); } catch { toast('Could not save. Try again.', 'bad'); }
      sw.disabled = false;
    });
    box.replaceChildren(
      h('div', { class: 'row between' }, h('b', {}, 'Community'), sw),
      h('p', { class: 'small muted' }, 'When on, other students can open your profile and see your avatar, name, rank, XP, badges and lab progress. Never your email. Your name can still appear on the leaderboards.'),
      h('div', { class: 'row' },
        h('span', { class: 'chip' }, `${m.followers} followers`), h('span', { class: 'chip' }, `${m.following} following`), h('span', { class: 'chip' }, `${m.cheers} cheers`)),
      h('div', { class: 'row' }, h('a', { class: 'btn small', href: `#/u/${m.id}` }, 'View my public profile'), h('a', { class: 'btn small', href: '#/people' }, icon('users', 16), 'Find students')));
  }).catch(() => box.replaceChildren(h('b', {}, 'Community'), h('p', { class: 'small muted' }, 'Connect to the internet to see your community settings.')));
  return box;
}
