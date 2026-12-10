import { h, icon } from './ui.js';
import * as be from './auth/backend.js';
import { levelInfo } from './store.js';

const left = (ms) => {
  const d = Math.floor(ms / 86400000); const hr = Math.floor((ms % 86400000) / 3600000);
  return d > 0 ? `${d}d ${hr}h` : `${Math.max(1, hr)}h`;
};

export function leaderboardView(root) {
  let range = 'week';
  const body = h('div', { class: 'stack' });
  const tabs = ['week', 'all'].map((r) => h('button', { class: 'btn small', type: 'button', 'data-range': r, onClick: () => { range = r; load(); } }, r === 'week' ? 'This week' : 'All time'));
  root.append(h('div', { class: 'stack' },
    h('a', { class: 'back', href: '#/' }, icon('back', 16), 'All labs'),
    h('div', {}, h('div', { class: 'eyebrow' }, 'Top 20'), h('h1', {}, 'Leaderboard')),
    h('div', { class: 'row' }, ...tabs),
    body));

  function load() {
    tabs.forEach((b) => b.classList.toggle('primary', b.dataset.range === range));
    body.replaceChildren(h('p', { class: 'muted' }, 'Loading the leaderboard…'));
    const asked = range;
    be.leaderboard(range).then((d) => {
      if (asked !== range) return;
      const rows = d.top.map((r) => h('div', { class: `lbrow${r.me ? ' me' : ''}`, 'data-me': r.me ? '1' : null },
        h('span', { class: `lbrank${r.rank <= 3 ? ' top' : ''}` }, String(r.rank)),
        h('span', { class: 'grow lbname' }, r.name, r.me ? h('span', { class: 'chip good' }, 'You') : null),
        range === 'all' ? h('span', { class: 'small muted' }, levelInfo(r.xp).rank) : null,
        h('b', { class: 'mono' }, `${r.xp} XP`)));
      const word = range === 'week' ? 'this week' : '';
      const note = d.me.rank
        ? h('div', { class: 'feedback good' }, `You are number ${d.me.rank} with ${d.me.xp} XP ${word}`.trim() + '.')
        : d.me.xp > 0
          ? h('div', { class: 'feedback' }, `You have ${d.me.xp} XP ${word}. Earn ${d.me.needed} more to enter the top 20.`.replace('  ', ' '))
          : h('div', { class: 'feedback' }, 'Solve a challenge to get on the board.');
      body.replaceChildren(note,
        range === 'week' ? h('p', { class: 'small muted' }, `XP earned this week. Resets in ${left(d.resetsInMs)}, every Monday.`) : null,
        h('div', { class: 'card stack lb' }, rows));
    }).catch(() => body.replaceChildren(h('div', { class: 'card' }, h('p', { class: 'muted' }, 'The leaderboard needs an internet connection and a signed-in account.'))));
  }
  load();
}
