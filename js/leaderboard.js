import { h, icon } from './ui.js';
import * as be from './auth/backend.js';
import { levelInfo } from './store.js';

export function leaderboardView(root) {
  const body = h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Loading the leaderboard…'));
  root.append(h('div', { class: 'stack' },
    h('a', { class: 'back', href: '#/' }, icon('back', 16), 'All labs'),
    h('div', {}, h('div', { class: 'eyebrow' }, 'Top 20'), h('h1', {}, 'Leaderboard')),
    body));
  be.leaderboard().then((d) => {
    const rows = d.top.map((r) => h('div', { class: `lbrow${r.me ? ' me' : ''}`, 'data-me': r.me ? '1' : null },
      h('span', { class: `lbrank${r.rank <= 3 ? ' top' : ''}` }, String(r.rank)),
      h('span', { class: 'grow lbname' }, r.name, r.me ? h('span', { class: 'chip good' }, 'You') : null),
      h('span', { class: 'small muted' }, levelInfo(r.xp).rank),
      h('b', { class: 'mono' }, `${r.xp} XP`)));
    const note = d.me.rank
      ? h('div', { class: 'feedback good' }, `You are number ${d.me.rank} with ${d.me.xp} XP.`)
      : d.me.xp > 0
        ? h('div', { class: 'feedback' }, `You have ${d.me.xp} XP. Earn ${d.me.needed} more to enter the top 20.`)
        : h('div', { class: 'feedback' }, 'Solve a challenge to get on the board.');
    body.replaceChildren(note, h('div', { class: 'card stack lb' }, rows));
  }).catch(() => body.replaceChildren(h('div', { class: 'card' }, h('p', { class: 'muted' }, 'The leaderboard needs an internet connection and a signed-in account.'))));
}
