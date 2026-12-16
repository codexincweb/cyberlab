// Squads: the squads page (race, find, create), a squad's page (members, chat, battles) and the battle screen.
import { h, icon, toast } from './ui.js';
import { levelInfo } from './store.js';
import { rankAvatar } from './rankavatar.js';
import { account } from './auth/session.js';
import * as be from './auth/backend.js';
import { ago } from './social.js';
import { invitesCard } from './invites.js';
import { crestSvg, parseCrest, crestString, EMBLEMS, FRAMES, PATTERNS, COLORS as CREST_COLORS, lockedItems } from './crest.js';

const MSGS = {
  name_taken: 'That squad name is already taken.', bad_name: 'Use 3 to 20 letters or numbers for the name, and keep the words clean.',
  already_in_squad: 'You are already in a squad. Leave it first.', invite_only: 'This squad is invite only. Ask the leader for the invite link.',
  squad_full: 'This squad is full.', in_battle: 'That squad is in a battle right now.', too_small: 'Both squads need at least 3 members to battle.',
  blocked_words: 'Please keep the chat clean.', too_many: 'Slow down a little and try again.', forbidden: 'You cannot do that.', not_found: 'That was not found.',
  crest_locked: 'That crest item is still locked. Win more battles to unlock it.', battle_over: 'This battle is over.', not_pending: 'This challenge is no longer waiting.', empty: 'Write something first.', network: 'No connection. Try again.',
};
const fill = (el, ...kids) => el.replaceChildren(...kids.flat().filter((k) => k != null && k !== false));
const say = (e) => MSGS[e && e.code] || 'Something went wrong. Try again.';
const offline = () => h('div', { class: 'card' }, h('p', { class: 'muted' }, 'This page needs an internet connection and a signed-in account.'));
const myUid = () => { const u = account().user; return u && u.uid ? u.uid : null; };

export function crest(sq, size = 44) {
  const el = h('span', { class: 'sqcrest', style: { width: size + 'px', height: size + 'px' } });
  el.innerHTML = crestSvg(sq && sq.crest, sq && sq.color, size);
  return el;
}

/** The crest designer: a live preview, then emblem, frame, pattern and two colours. Items unlock as the squad wins battles. */
function crestEditor(initial, color, wins) {
  let c = parseCrest(initial, color);
  const preview = h('div', { class: 'crestprev', 'data-crest-preview': '' });
  const body = h('div', { class: 'stack' });
  const pick = (key, i) => { c = { ...c, [key]: i }; paint(); };
  const section = (label, list, key) => h('div', { class: 'stack tight' }, h('div', { class: 'small muted' }, label),
    h('div', { class: 'crestgrid' }, ...list.map((it, i) => {
      const locked = it.need > wins;
      const b = h('button', { class: `copt${c[key] === i ? ' sel' : ''}${locked ? ' locked' : ''}`, type: 'button', disabled: locked, 'aria-label': locked ? `${it.name}, locked. Win ${it.need} battle${it.need > 1 ? 's' : ''} to unlock` : it.name, 'data-crest-pick': `${key}${i}`, onClick: () => pick(key, i) },
        crest({ crest: crestString({ ...c, [key]: i }) }, 38), locked ? h('span', { class: 'lockbadge' }, icon('lock', 12), String(it.need)) : null);
      return b;
    })));
  const colours = (label, key) => h('div', { class: 'stack tight' }, h('div', { class: 'small muted' }, label),
    h('div', { class: 'row' }, ...CREST_COLORS.map((col, i) => h('button', { class: `swatch${c[key] === i ? ' sel' : ''}`, type: 'button', style: { background: col }, 'aria-label': `${label} ${i + 1}`, 'data-crest-pick': `${key}${i}`, onClick: () => pick(key, i) }))));
  function paint() {
    fill(preview, crest({ crest: crestString(c) }, 96));
    fill(body, section('Emblem', EMBLEMS, 'e'), section('Frame', FRAMES, 'f'), section('Pattern', PATTERNS, 'p'), colours('Main colour', 'c'), colours('Accent colour', 'a'),
      h('p', { class: 'small muted' }, 'Locked items open as your squad wins battles.'));
  }
  paint();
  return { node: h('div', { class: 'stack' }, h('div', { class: 'row', style: { justifyContent: 'center' } }, preview), body), get: () => crestString(c), locked: () => lockedItems(c, wins).length > 0 };
}
const leftText = (ms) => {
  if (ms <= 0) return 'ended';
  const m = Math.floor(ms / 60000); const d = Math.floor(m / 1440); const hr = Math.floor((m % 1440) / 60);
  return d ? `${d}d ${hr}h left` : hr ? `${hr}h ${m % 60}m left` : `${Math.max(1, m)}m left`;
};

/** Runs `fn` now and then every `ms` while the page is visible. Stops when the student leaves the page. */
function poll(fn, ms, cleanup) {
  let stop = false; let busy = false;
  const run = async () => { if (stop || busy || document.hidden) return; busy = true; try { await fn(); } catch { /* try again next tick */ } busy = false; };
  run();
  const t = setInterval(run, ms);
  cleanup.push(() => { stop = true; clearInterval(t); });
  return run;
}

async function act(btn, fn, okMsg) {
  if (btn) btn.disabled = true;
  try { const r = await fn(); if (okMsg) toast(okMsg, 'ok'); return r; } catch (e) { toast(say(e), 'bad'); return null; } finally { if (btn) btn.disabled = false; }
}

// ---------------- squads home ----------------
function squadRow(s, onJoin) {
  const join = !s.full && s.open && onJoin ? h('button', { class: 'btn small primary', type: 'button', 'data-join': s.id, onClick: (ev) => { ev.preventDefault(); onJoin(s, ev.currentTarget); } }, 'Join') : null;
  return h('div', { class: 'prow', 'data-squad': s.id },
    h('a', { class: 'plink', href: `#/squad/${s.id}` }, crest(s, 44),
      h('div', { class: 'grow' }, h('b', {}, s.name), h('div', { class: 'small muted' }, `${s.members}/8 members · ${s.xp} XP this week${s.open === false ? ' · invite only' : ''}`))),
    join, s.full ? h('span', { class: 'chip' }, 'Full') : null);
}

export function squadsView(root, cleanup) {
  const invBox = h('div', { class: 'stack', 'data-inv': '' });
  const mineBox = h('div', { class: 'stack', 'data-mine': '' });
  const raceBox = h('div', { class: 'card stack', 'data-race': '' }, h('p', { class: 'muted' }, 'Loading…'));
  const findBox = h('div', { class: 'card stack', 'data-find': '' });
  const input = h('input', { class: 'input', type: 'search', maxlength: '20', placeholder: 'Find a squad by name', 'aria-label': 'Find a squad by name' });
  const resetChip = h('span', { class: 'chip' });
  root.append(h('div', { class: 'stack' },
    h('a', { class: 'back', href: '#/people' }, icon('back', 16), 'People'),
    h('div', {}, h('div', { class: 'eyebrow' }, 'TEAM UP'), h('h1', {}, 'Squads'), h('p', { class: 'muted' }, 'Join a squad, climb the weekly race and battle other squads.')),
    invBox, mineBox, h('div', { class: 'row between' }, h('h2', {}, 'Weekly race'), resetChip), raceBox,
    h('h2', {}, 'Find a squad'), input, findBox));

  async function join(s, btn) {
    const r = await act(btn, () => be.socialDo('sq_join', { id: s.id }), `You joined ${s.name}`);
    if (r) location.hash = `#/squad/${s.id}`;
  }
  function createForm() {
    let open = true;
    const name = h('input', { class: 'input', maxlength: '20', placeholder: 'Squad name (3 to 20 characters)', 'aria-label': 'Squad name', 'data-sq-name': '' });
    const motto = h('input', { class: 'input', maxlength: '40', placeholder: 'Motto (optional)', 'aria-label': 'Motto' });
    const ed = crestEditor('', '', 0);
    const vis = h('select', { class: 'input', 'aria-label': 'Who can join' }, h('option', { value: 'open' }, 'Open: anyone can join'), h('option', { value: 'invite' }, 'Invite only: join with a link'));
    vis.addEventListener('change', () => { open = vis.value === 'open'; });
    const go = h('button', { class: 'btn primary', type: 'button', 'data-sq-create': '' }, 'Create squad');
    go.addEventListener('click', async () => {
      const r = await act(go, () => be.socialDo('sq_create', { name: name.value, motto: motto.value, crest: ed.get(), open }), 'Squad created');
      if (r) location.hash = `#/squad/${r.squad.id}`;
    });
    return h('details', { class: 'card' }, h('summary', {}, h('b', {}, 'Create a squad')), h('div', { class: 'stack', style: { marginTop: '12px' } }, h('div', { class: 'small muted' }, 'Design your crest'), ed.node, name, motto, vis, go));
  }

  async function loadHome() {
    const d = await be.socialGet({ action: 'sq_home' });
    resetChip.textContent = `resets in ${leftText(d.resetIn).replace(' left', '')}`;
    const sig = JSON.stringify(d.mine ? [d.mine.id, d.mine.name, d.mine.crest, d.mine.members, d.mine.xp, d.mine.rank, d.mine.myBattle] : null);
    if (sig !== mineBox.dataset.sig && !(mineBox.querySelector('details[open]') || mineBox.contains(document.activeElement))) { mineBox.dataset.sig = sig; paintMine(d); }
    paintRace(d);
    const card = d.mine ? null : await invitesCard(() => loadHome());
    if (!d.mine && !(invBox.contains(document.activeElement))) fill(invBox, card); else if (d.mine) fill(invBox);
  }
  function paintMine(d) {
    if (d.mine) {
      const m = d.mine;
      fill(mineBox, h('a', { class: 'card squadhead', href: `#/squad/${m.id}`, 'data-my-squad': m.id }, crest(m, 56),
        h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, 'YOUR SQUAD'), h('b', {}, m.name), h('div', { class: 'small muted' }, `${m.members}/8 members · ${m.xp} XP this week${m.rank ? ` · #${m.rank}` : ''}`)),
        m.myBattle ? h('span', { class: 'chip warn' }, 'Battle') : icon('back', 16, 'flip')));
    } else fill(mineBox, createForm());
  }
  function paintRace(d) {
    fill(raceBox, ...(d.race.length ? d.race.map((s) => h('a', { class: `prow racerow${s.mine ? ' mine' : ''}`, href: `#/squad/${s.id}`, 'data-race-row': s.id },
      h('b', { class: 'rankno' }, `#${s.rank}`), crest(s, 38),
      h('div', { class: 'grow' }, h('b', {}, s.name), h('div', { class: 'small muted' }, `${s.members} members`)), h('b', { class: 'mono' }, `${s.xp} XP`)))
      : [h('p', { class: 'muted' }, 'No squads yet. Be the first to create one.')]));
  }
  async function loadFind(q) {
    const { list } = await be.socialGet({ action: 'sq_list', q });
    const hasSquad = !!mineBox.querySelector('[data-my-squad]');
    fill(findBox, ...(list.length ? list.map((s) => squadRow(s, hasSquad ? null : join)) : [h('p', { class: 'muted' }, q ? 'No squad with that name.' : 'No squads yet.')]));
  }
  poll(async () => { try { await loadHome(); } catch { fill(raceBox, offline()); } }, 30000, cleanup);
  poll(async () => { try { if (document.activeElement !== input) await loadFind(input.value.trim().toLowerCase()); } catch { fill(findBox, offline()); } }, 60000, cleanup);
  let timer = null;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => loadFind(input.value.trim().toLowerCase()).catch(() => {}), 300); });
}

// ---------------- one squad ----------------
export function squadView(root, id, tab, cleanup) {
  const code = tab && !['chat', 'battle', 'members'].includes(tab) ? tab : '';
  let current = ['chat', 'battle'].includes(tab) ? tab : 'members';
  let squad = null;
  const head = h('div', { class: 'card stack', 'data-squad-head': '' }, h('p', { class: 'muted' }, 'Loading…'));
  const tabs = h('div', { class: 'row tabs2' });
  const body = h('div', { class: 'stack' });
  root.append(h('div', { class: 'stack' }, h('a', { class: 'back', href: '#/squads' }, icon('back', 16), 'Squads'), head, tabs, body));
  let chatStop = null;

  function inviteLink() { return `${location.origin}${location.pathname}#/squad/${squad.id}/${squad.code}`; }
  function paintHead() {
    const s = squad;
    const actions = [];
    if (s.isMember) {
      if (s.code) actions.push(h('button', { class: 'btn small', type: 'button', 'data-invite': '', onClick: async () => {
        const text = `Join my CyberLab squad "${s.name}": ${inviteLink()}`;
        try { if (navigator.share) { await navigator.share({ text }); return; } await navigator.clipboard.writeText(text); toast('Invite link copied', 'ok'); } catch { toast(inviteLink(), ''); }
      } }, icon('users', 16), 'Invite'));
      actions.push(h('button', { class: 'btn small danger', type: 'button', 'data-leave': '', onClick: async (ev) => {
        if (!confirm(`Leave ${s.name}?`)) return;
        if (await act(ev.currentTarget, () => be.socialDo('sq_leave'), 'You left the squad')) location.hash = '#/squads';
      } }, 'Leave'));
    } else if (s.me.squadId == null && s.members < s.max && (s.open || s.invited)) {
      actions.push(h('button', { class: 'btn primary', type: 'button', 'data-join-squad': '', onClick: async (ev) => {
        if (await act(ev.currentTarget, () => be.socialDo('sq_join', { id: s.id, code }), `You joined ${s.name}`)) load();
      } }, 'Join squad'));
    } else if (s.me.leader) {
      actions.push(h('button', { class: 'btn primary', type: 'button', 'data-challenge': '', onClick: async (ev) => {
        const r = await act(ev.currentTarget, () => be.socialDo('bt_challenge', { id: s.id }), 'Challenge sent');
        if (r) location.hash = `#/battle/${r.battle}`;
      } }, icon('shield', 16), 'Challenge to a battle'));
    }
    const rec = s.record;
    fill(head, 
      h('div', { class: 'row' }, crest(s, 60), h('div', { class: 'grow' }, h('h1', { style: { marginBottom: '2px' } }, s.name), s.motto ? h('div', { class: 'muted small' }, `"${s.motto}"`) : null)),
      h('div', { class: 'row' },
        h('span', { class: 'chip' }, `${s.members}/${s.max} members`), h('span', { class: 'chip cyan' }, `${s.xp} XP this week`),
        s.rank ? h('span', { class: 'chip warn' }, `Rank #${s.rank} of ${s.total}`) : null,
        h('span', { class: 'chip good' }, `${rec.won}W ${rec.lost}L ${rec.draw}D`), s.open ? null : h('span', { class: 'chip' }, 'Invite only')),
      actions.length ? h('div', { class: 'row' }, ...actions) : null,
      s.isLeader ? settings(s) : null);
  }
  function settings(s) {
    let open = s.open;
    const motto = h('input', { class: 'input', maxlength: '40', value: s.motto, 'aria-label': 'Motto' });
    const vis = h('select', { class: 'input', 'aria-label': 'Who can join' }, h('option', { value: 'open' }, 'Open'), h('option', { value: 'invite' }, 'Invite only'));
    vis.value = s.open ? 'open' : 'invite'; vis.addEventListener('change', () => { open = vis.value === 'open'; });
    const ed = crestEditor(s.crest, s.color, s.wins || 0);
    const save = h('button', { class: 'btn small primary', type: 'button', 'data-save-squad': '', onClick: async (ev) => { if (await act(ev.currentTarget, () => be.socialDo('sq_edit', { motto: motto.value, crest: ed.get(), open }), 'Saved')) load(true); } }, 'Save');
    return h('details', {}, h('summary', { class: 'small', 'data-settings': '' }, 'Squad settings and crest (leader)'), h('div', { class: 'stack', style: { marginTop: '10px' } }, ed.node, motto, vis, save));
  }
  function paintTabs() {
    fill(tabs, );
    if (!squad.isMember) return;
    for (const [k, label] of [['members', 'Members'], ['chat', 'Chat'], ['battle', 'Battles']]) {
      tabs.append(h('button', { class: `btn small${current === k ? ' primary' : ''}`, type: 'button', 'data-tab': k, onClick: () => { current = k; paintTabs(); paintBody(); if (k !== 'chat') load(); } }, label, k === 'battle' && squad.myBattle ? ' •' : ''));
    }
  }
  function invitePanel() {
    const input = h('input', { class: 'input', type: 'search', maxlength: '24', placeholder: 'Search a student by name', 'aria-label': 'Search a student to invite', 'data-invite-search': '' });
    const results = h('div', { class: 'stack' });
    let timer = null;
    async function run() {
      const q = input.value.trim();
      if (q.length < 2) { fill(results); return; }
      try {
        const { list } = await be.socialGet({ action: 'sq_find', q });
        fill(results, ...(list.length ? list.map((p) => {
          const btn = h('button', { class: 'btn small primary', type: 'button', 'data-invite-send': p.id, disabled: p.inSquad || p.invited, onClick: async () => {
            btn.disabled = true;
            try { await be.socialDo('sq_invite', { id: p.id }); toast(`Invitation sent to ${p.name}`, 'ok'); btn.textContent = 'Invited'; } catch (e) { toast(say(e), 'bad'); btn.disabled = false; }
          } }, p.inSquad ? 'In a squad' : p.invited ? 'Invited' : 'Invite');
          return h('div', { class: 'prow' }, h('div', { class: 'plink' }, rankAvatar(p.level, 36), h('div', { class: 'grow' }, h('b', {}, p.name))), btn);
        }) : [h('p', { class: 'small muted' }, 'No student found with that name.')]));
      } catch { fill(results, h('p', { class: 'small muted' }, 'Could not search right now.')); }
    }
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 300); });
    return h('details', { class: 'card', 'data-invite-panel': '' }, h('summary', {}, h('b', {}, 'Invite students')),
      h('div', { class: 'stack', style: { marginTop: '10px' } }, h('p', { class: 'small muted' }, 'They get a notification and can accept or reject. You can also share the invite link.'), input, results));
  }
  function membersBox() {
    return h('div', { class: 'stack' }, squad.members < squad.max ? invitePanel() : null, membersList());
  }
  function membersList() {
    return h('div', { class: 'card stack', 'data-members': '' }, ...squad.list.map((m) => {
      const row = h('div', { class: 'prow' },
        m.id ? h('a', { class: 'plink', href: `#/u/${m.id}` }, rankAvatar(m.level, 40), memberText(m)) : h('div', { class: 'plink' }, rankAvatar(1, 40), memberText(m)),
        m.kickId ? h('button', { class: 'btn small danger', type: 'button', 'data-kick': m.kickId, onClick: async (ev) => { if (confirm(`Remove ${m.name} from the squad?`) && await act(ev.currentTarget, () => be.socialDo('sq_kick', { id: m.kickId }), 'Removed')) load(); } }, 'Remove') : null);
      return row;
    }));
  }
  const memberText = (m) => h('div', { class: 'grow' }, h('b', {}, m.name), m.leader ? h('span', { class: 'chip warn', style: { marginLeft: '8px' } }, 'Leader') : null, h('div', { class: 'small muted' }, `${m.week} XP this week`));

  function battlesBox() {
    const box = h('div', { class: 'stack', 'data-battles': '' });
    const live = squad.battles.filter((b) => b.status === 'pending' || b.status === 'active');
    if (live.length) box.append(...live.map((b) => h('a', { class: 'card squadhead', href: `#/battle/${b.id}`, 'data-battle': b.id },
      h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, b.status === 'active' ? 'BATTLE LIVE' : (b.incoming ? 'CHALLENGE RECEIVED' : 'CHALLENGE SENT')), h('b', {}, `${squad.name} vs ${b.versus ? b.versus.name : 'a squad'}`),
        b.status === 'active' ? h('div', { class: 'small muted' }, `${b.mine} to ${b.theirs} points`) : null), icon('back', 16, 'flip'))));
    else box.append(h('div', { class: 'card' }, h('p', { class: 'muted' }, squad.canBattle ? 'No battle right now. The squad leader can challenge another squad from that squad\'s page.' : `You need at least ${squad.minBattle} members before you can battle.`),
      h('a', { class: 'btn small', href: '#/squads' }, 'Find a squad to challenge')));
    const past = squad.battles.filter((b) => b.status === 'done');
    if (past.length) box.append(h('h3', {}, 'Past battles'), h('div', { class: 'card stack' }, ...past.map((b) => h('a', { class: 'prow', href: `#/battle/${b.id}` },
      h('div', { class: 'grow' }, h('b', {}, `vs ${b.versus ? b.versus.name : 'a squad'}`), h('div', { class: 'small muted' }, `${b.mine} to ${b.theirs}`)), h('span', { class: `chip ${b.result === 'won' ? 'good' : b.result === 'lost' ? 'bad' : ''}` }, b.result)))));
    return box;
  }

  function paintBody() {
    if (chatStop) { chatStop(); chatStop = null; }
    if (!squad.isMember || current === 'members') { fill(body, membersBox()); return; }
    if (current === 'battle') { fill(body, battlesBox()); return; }
    const c = chatBox(squad.id, squad.isLeader); fill(body, c.node); chatStop = c.stop;
  }

  async function load(force = false) {
    try {
      const d = await be.socialGet({ action: 'sq_get', id, ...(code ? { code } : {}) });
      const editing = head.querySelector('details[open]') || head.contains(document.activeElement);
      const sig = JSON.stringify(d.squad);
      if (squad && sig === head.dataset.sig && !force) return;
      if (squad && editing && !force) { squad = d.squad; if (current !== 'chat') paintBody(); return; } // never rebuild the header under someone's finger
      head.dataset.sig = sig; squad = d.squad; paintHead(); paintTabs();
      if (!body.hasChildNodes() || current !== 'chat') paintBody();
    } catch (e) { fill(head, h('p', { class: 'muted' }, e && e.code === 'not_found' ? 'This squad no longer exists.' : 'This page needs an internet connection and a signed-in account.')); }
  }
  load();
  poll(async () => { if (squad && current !== 'chat') await load(); }, 20000, cleanup);
  cleanup.push(() => { if (chatStop) chatStop(); });
}

// ---------------- squad chat ----------------
const REACTS = [['fire', 'Fire'], ['flag', 'Flag'], ['clap', 'Clap']];
const REACT_ICON = { fire: '\u{1F525}', flag: '\u{1F6A9}', clap: '\u{1F44F}' };
function chatBox(squadId, isLeader) {
  const list = h('div', { class: 'chatlist', 'data-chat': '', role: 'log', 'aria-live': 'polite' }, h('p', { class: 'muted small' }, 'Loading…'));
  const input = h('input', { class: 'input', maxlength: '300', placeholder: 'Message your squad. Use @name to mention someone.', 'aria-label': 'Message', 'data-chat-input': '' });
  const send = h('button', { class: 'btn primary', type: 'button', 'data-chat-send': '' }, 'Send');
  const node = h('div', { class: 'card stack' }, list, h('div', { class: 'row nowrap' }, input, send),
    h('p', { class: 'small muted' }, 'Only your squad can read this. Messages disappear after 7 days. Never share passwords.'));
  let sig = ''; let stopped = false; let busy = false;
  async function refresh() {
    if (stopped || document.hidden) return;
    const d = await be.socialGet({ action: 'sq_chat', id: squadId });
    const s = JSON.stringify(d.items.map((m) => [m.id, m.counts, m.reacted]));
    if (s === sig) return; sig = s;
    const near = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
    fill(list, ...(d.items.length ? d.items.map((m) => h('div', { class: `msg${m.mine ? ' mine' : ''}`, 'data-msg': m.id },
      h('div', { class: 'small muted' }, h('b', {}, m.mine ? 'You' : m.user.name), ' · ', ago(m.at)),
      h('div', { class: 'msgbody' }, m.body),
      h('div', { class: 'row msgacts' },
        ...REACTS.map(([k, label]) => h('button', { class: `react${m.reacted.includes(k) ? ' on' : ''}`, type: 'button', 'aria-label': label, 'data-react': k, onClick: async () => { try { await be.socialDo('sq_react', { msg: m.id, kind: k }); sig = ''; refresh(); } catch (e) { toast(say(e), 'bad'); } } }, REACT_ICON[k], m.counts[k] ? ` ${m.counts[k]}` : '')),
        (m.mine || isLeader) ? h('button', { class: 'react', type: 'button', 'aria-label': 'Delete message', 'data-unsend': m.id, onClick: async () => { try { await be.socialDo('sq_unsend', { msg: m.id }); sig = ''; refresh(); } catch (e) { toast(say(e), 'bad'); } } }, icon('trash', 14)) : null)))
      : [h('p', { class: 'muted small' }, 'No messages yet. Say hello and share the clues you find.')]));
    if (near || d.items.length) list.scrollTop = list.scrollHeight;
  }
  async function post() {
    const text = input.value.trim();
    if (!text || busy) return;
    busy = true; send.disabled = true;
    try { await be.socialDo('sq_send', { id: squadId, text }); input.value = ''; sig = ''; await refresh(); } catch (e) { toast(say(e), 'bad'); }
    busy = false; send.disabled = false; input.focus();
  }
  send.addEventListener('click', post);
  input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); post(); } });
  const run = async () => { try { await refresh(); } catch { /* next tick */ } };
  run();
  const t = setInterval(run, 4000);
  return { node, stop: () => { stopped = true; clearInterval(t); } };
}

// ---------------- battle ----------------
export function battleView(root, id, cleanup) {
  const box = h('div', { class: 'stack' }, h('div', { class: 'card' }, h('p', { class: 'muted' }, 'Loading battle…')));
  root.append(h('div', { class: 'stack' }, h('a', { class: 'back', href: '#/squads' }, icon('back', 16), 'Squads'), box));
  let data = null; let skew = 0; let typing = false;
  const clock = h('span', { class: 'chip warn', 'data-clock': '' });
  const tick = () => { if (data && data.endsAt) clock.textContent = leftText(Date.parse(data.endsAt) - (Date.now() + skew)); };
  const t = setInterval(tick, 20000); cleanup.push(() => clearInterval(t));

  const partView = (p) => h('div', { class: `clue ${p.kind}` },
    p.kind === 'comment' ? h('b', { class: 'small' }, `${p.who} commented`) : h('span', { class: 'eyebrow' }, p.kind === 'bio' ? 'Bio' : p.kind === 'photo' ? 'Photo' : 'Post'),
    h('p', {}, p.text), p.when ? h('div', { class: 'small muted' }, p.when) : null);

  function side(sq, score, max) {
    return h('div', { class: 'vs' }, crest(sq, 46), h('b', {}, sq.name), h('div', { class: 'bigscore mono' }, String(score)),
      h('div', { class: 'progress' }, h('div', { class: 'bar', style: { width: `${Math.round((score / max) * 100)}%`, background: sq.color } })));
  }
  function render() {
    const b = data;
    const head = h('div', {}, h('div', { class: 'eyebrow' }, 'SQUAD BATTLE'), h('h1', {}, `${b.mine.name} vs ${b.theirs.name}`));
    if (b.status === 'pending') {
      fill(box, head, h('div', { class: 'card stack', 'data-pending': '' },
        h('p', {}, b.incoming ? `${b.theirs.name} challenged your squad. A battle lasts 3 days and both squads get the same fictional profile to investigate.` : `Waiting for ${b.theirs.name} to accept. The challenge expires after 24 hours.`),
        b.isLeader ? h('div', { class: 'row' },
          b.incoming ? h('button', { class: 'btn primary', type: 'button', 'data-accept': '', onClick: async (ev) => { if (await act(ev.currentTarget, () => be.socialDo('bt_accept', { id }), 'Battle started')) refresh(); } }, 'Accept') : null,
          h('button', { class: 'btn danger', type: 'button', 'data-decline': '', onClick: async (ev) => { if (await act(ev.currentTarget, () => be.socialDo('bt_decline', { id }))) refresh(); } }, b.incoming ? 'Decline' : 'Cancel challenge'))
          : h('p', { class: 'small muted' }, 'Only the squad leader can answer the challenge.')));
      return;
    }
    if (b.status === 'declined' || b.status === 'expired') { fill(box, head, h('div', { class: 'card' }, h('p', { class: 'muted' }, b.status === 'declined' ? 'This challenge was declined or cancelled.' : 'This challenge expired.'), h('a', { class: 'btn small', href: '#/squads' }, 'Back to squads'))); return; }
    const done = b.status === 'done';
    const banner = done ? h('div', { class: `card banner ${b.winner}`, 'data-result': b.winner }, h('b', {}, b.winner === 'mine' ? 'Your squad won!' : b.winner === 'theirs' ? `${b.theirs.name} won this one` : 'It ended in a draw'), h('p', { class: 'small muted' }, 'The full profile and answers are shown below so everyone can learn from it.')) : null;
    const score = h('div', { class: 'card stack', 'data-score': '' },
      h('div', { class: 'vsrow' }, side(b.mine, b.score.mine, b.max), h('b', { class: 'mono' }, 'VS'), side(b.theirs, b.score.theirs, b.max)),
      h('div', { class: 'row between' }, done ? h('span', { class: 'chip' }, 'Finished') : clock, h('span', { class: 'small muted' }, `Findings: you ${b.found.mine}/${b.found.total} · them ${b.found.theirs}/${b.found.total}`)),
      done ? null : h('p', { class: 'small muted' }, 'First squad to collect every point wins at once. Otherwise the higher score wins when time runs out, and a tie goes to the squad that got there first.'));
    const p = b.profile;
    const clues = h('div', { class: 'card stack', 'data-profile': '' },
      h('div', { class: 'row' }, h('div', { class: 'avatar-fake' }, p.name.charAt(0)), h('div', { class: 'grow' }, h('b', {}, p.name), h('div', { class: 'small muted' }, `${p.handle} · ${p.tagline}`))),
      h('p', { class: 'small' }, p.intro),
      done ? h('p', { class: 'small muted' }, 'All clues') : h('p', { class: 'small muted' }, `Your clues (group ${p.slot + 1} of ${p.partCount}). Your squadmates see different ones, so compare notes in squad chat.`),
      ...p.parts.flatMap((part, i) => [done ? h('div', { class: 'small muted' }, `Group ${i + 1}`) : null, ...part.map(partView)]));
    const finds = b.findings.map((f) => {
      const input = h('input', { class: 'input', maxlength: '40', placeholder: 'Your answer', 'aria-label': f.q, 'data-answer': f.id });
      input.addEventListener('focus', () => { typing = true; }); input.addEventListener('blur', () => { typing = false; });
      const go = h('button', { class: 'btn small primary', type: 'button', 'data-submit': f.id }, 'Submit');
      const submit = async () => {
        if (!input.value.trim()) return;
        go.disabled = true;
        try {
          const r = await be.socialDo('bt_answer', { id, finding: f.id, text: input.value });
          if (r.correct) { toast(r.already ? 'Your squad already found that' : `Correct! +${f.points} points`, 'ok'); typing = false; refresh(); } else { toast('Not quite. Check the clues again.', 'bad'); input.select(); }
        } catch (e) { toast(say(e), 'bad'); }
        go.disabled = false;
      };
      go.addEventListener('click', submit); input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); submit(); } });
      return h('div', { class: `card find${f.done ? ' done' : ''}`, 'data-finding': f.id },
        h('div', { class: 'row between' }, h('b', { class: 'grow' }, f.q), h('span', { class: `chip ${f.done ? 'good' : ''}` }, `${f.points} pts`)),
        f.done ? h('div', { class: 'small' }, '✓ ', h('b', {}, f.answer), f.by ? h('span', { class: 'muted' }, ` found by ${f.by}`) : null)
          : done ? h('div', { class: 'small muted' }, `Answer: ${f.answer}`)
            : h('div', { class: 'row nowrap' }, input, go));
    });
    const d = b.defend;
    const defendCard = h('div', { class: `card stack find${d.done ? ' done' : ''}`, 'data-defend': '' },
      h('div', { class: 'row between' }, h('div', { class: 'grow' }, h('div', { class: 'eyebrow' }, 'DEFEND'), h('b', {}, d.q)), h('span', { class: `chip ${d.done ? 'good' : ''}` }, `${d.points} pts`)),
      ...d.options.map((o, i) => d.done || done
        ? h('div', { class: `defopt${i === d.correct ? ' right' : ''}` }, o)
        : h('button', { class: 'btn block optbtn', type: 'button', 'data-defend-opt': String(i), onClick: async (ev) => {
          const r = await act(ev.currentTarget, () => be.socialDo('bt_defend', { id, choice: i }));
          if (r) { if (r.correct) { toast(`Correct! +${r.points} points`, 'ok'); refresh(); } else toast('Not the best fix. Think about what a stranger could still read.', 'bad'); }
        } }, o)),
      d.explain ? h('p', { class: 'small muted' }, d.explain) : null);
    const chatLink = b.mine.id ? h('a', { class: 'btn small', href: `#/squad/${b.mine.id}/chat` }, 'Open squad chat') : null;
    const keep = typing ? document.activeElement : null;
    const val = keep && keep.value;
    fill(box, head, banner, score, clues, chatLink, h('h2', {}, 'Findings'), ...finds, defendCard);
    if (keep && keep.dataset && keep.dataset.answer) { const n = box.querySelector(`[data-answer="${keep.dataset.answer}"]`); if (n) { n.value = val; n.focus(); } }
    tick();
  }
  async function refresh() {
    const d = await be.socialGet({ action: 'bt_get', id });
    data = d.battle; skew = Date.parse(data.now) - Date.now();
    const sig = `${data.status}|${data.found ? data.found.mine : 0}|${data.found ? data.found.theirs : 0}|${data.score ? data.score.mine : 0}|${data.score ? data.score.theirs : 0}`;
    if (sig === box.dataset.sig) { tick(); return; }
    box.dataset.sig = sig;
    render();
  }
  poll(async () => { try { await refresh(); } catch (e) { fill(box, h('div', { class: 'card' }, h('p', { class: 'muted' }, e && e.code === 'forbidden' ? 'Only members of the two squads can see this battle.' : 'This page needs an internet connection and a signed-in account.'))); } }, 6000, cleanup);
}
