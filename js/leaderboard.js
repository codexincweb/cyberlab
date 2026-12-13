import { h, icon } from './ui.js';
import * as be from './auth/backend.js';
import { levelInfo } from './store.js';
import { shareBlock } from './leaderboardcard.js';
import { hackerAvatar } from './avatar.js';
import { rankAvatar } from './rankavatar.js';

const left = (ms) => {
  const d = Math.floor(ms / 86400000); const hr = Math.floor((ms % 86400000) / 3600000);
  return d > 0 ? `${d}d ${hr}h` : `${Math.max(1, hr)}h`;
};

// A gold crest: shield, check mark and laurel. Static, trusted markup.
const CREST = `<svg viewBox="0 0 120 120" width="120" height="120" aria-hidden="true"><defs><linearGradient id="gd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fde68a"/><stop offset="1" stop-color="#d4a017"/></linearGradient></defs>
<g fill="none" stroke="url(#gd)" stroke-width="3" stroke-linecap="round"><path d="M22 86C8 70 8 44 20 28"/><path d="M98 86c14-16 14-42 2-58"/><path d="M16 60l-8-3M16 46l-8-5M20 74l-8-1M104 60l8-3M104 46l8-5M100 74l8-1"/></g>
<path d="M60 18l30 11v26c0 20-12 35-30 42-18-7-30-22-30-42V29z" fill="url(#gd)"/><path d="M60 26l22 8v21c0 15-9 26-22 32-13-6-22-17-22-32V34z" fill="#0b1626"/>
<path d="M48 58l9 9 17-19" fill="none" stroke="#fde68a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="60" cy="10" r="4" fill="#fde68a"/></svg>`;
const crest = () => { const s = document.createElement('span'); s.className = 'crest'; s.innerHTML = CREST; return s; };
const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' });

export function leaderboardView(root) {
  let range = 'week';
  const body = h('div', { class: 'stack' });
  const tabs = ['week', 'all', 'hall'].map((r) => h('button', { class: 'btn small', type: 'button', 'data-range': r, onClick: () => { range = r; load(); } }, r === 'week' ? 'This week' : r === 'all' ? 'All time' : 'Hall of Fame'));
  root.append(h('div', { class: 'stack' },
    h('a', { class: 'back', href: '#/' }, icon('back', 16), 'All labs'),
    h('div', {}, h('div', { class: 'eyebrow' }, 'Weekly top 20 · All-time top 5'), h('h1', {}, 'Leaderboard')),
    h('div', { class: 'row' }, ...tabs),
    body));

  function load() {
    tabs.forEach((b) => b.classList.toggle('primary', b.dataset.range === range));
    body.replaceChildren(h('p', { class: 'muted' }, 'Loading the leaderboard…'));
    const asked = range;
    be.leaderboard(range).then((d) => {
      if (asked !== range) return;
      if (asked === 'hall') {
        const note = d.me.certified
          ? h('div', { class: 'feedback good', 'data-hall-me': '' }, 'You are in the Hall of Fame. Well done.')
          : d.me.done
            ? h('div', { class: 'feedback' }, 'You solved every challenge. Create your certificate to join the Hall of Fame. ', h('a', { href: '#/certificate' }, 'Get my certificate'))
            : h('div', { class: 'feedback' }, 'Solve every challenge in every lab and make your certificate to join.');
        body.replaceChildren(
          h('div', { class: 'card stack hallhead' }, crest(), h('div', { class: 'eyebrow' }, 'HALL OF FAME'), h('h2', {}, 'Certified Full-Stack Defenders'),
            h('p', { class: 'small muted' }, `${d.count} ${d.count === 1 ? 'student has' : 'students have'} solved every challenge. They have left the leaderboards so others can catch up.`)),
          note,
          d.list.length
            ? h('div', { class: 'hallgrid', 'data-hall': '' }, d.list.map((r) => h('div', { class: `hallcard${r.me ? ' me' : ''}${r.n === 1 ? ' first' : ''}`, 'data-hall-card': '' },
              hackerAvatar(84, r.n === 1),
              h('b', { class: 'hallname' }, r.id ? h('a', { href: `#/u/${r.id}` }, r.name) : r.name),
              h('span', { class: 'hallrole' }, 'Certified Full-Stack Defender'),
              h('span', { class: 'small muted' }, `#${r.n} · ${fmtDate(r.at)}`),
              r.me ? h('span', { class: 'chip good' }, 'You') : null)))
            : h('div', { class: 'card' }, h('p', { class: 'muted' }, 'No one yet. Be the first name on the wall.')));
        return;
      }
      const rows = d.top.map((r) => h('div', { class: `lbrow${r.me ? ' me' : ''}`, 'data-me': r.me ? '1' : null },
        h('span', { class: `lbrank${r.rank <= 3 ? ' top' : ''}` }, String(r.rank)),
        h('span', { class: 'grow lbname' },
          r.id ? h('a', { href: `#/u/${r.id}`, 'data-profile-link': r.id }, rankAvatar(levelInfo(r.xp).level, 30), r.name) : h('span', { class: 'lbname' }, rankAvatar(levelInfo(r.xp).level, 30), r.name),
          r.me ? h('span', { class: 'chip good' }, 'You') : null),
        range === 'all' ? h('span', { class: 'small muted' }, levelInfo(r.xp).rank) : null,
        h('b', { class: 'mono' }, `${r.xp} XP`)));
      const word = range === 'week' ? 'this week' : '';
      const note = d.hall
        ? h('div', { class: 'feedback good' }, 'You solved every challenge, so you are in the Hall of Fame and not ranked here. Others can now catch up.')
        : d.me.rank
        ? h('div', { class: 'feedback good' }, `You are number ${d.me.rank} with ${d.me.xp} XP ${word}`.trim() + '.')
        : d.me.xp > 0
          ? h('div', { class: 'feedback' }, `You have ${d.me.xp} XP ${word}. Earn ${d.me.needed} more to enter the top ${range === 'all' ? 5 : 20}.`.replace('  ', ' '))
          : h('div', { class: 'feedback' }, 'Solve a challenge to get on the board.');
      body.replaceChildren(note,
        range === 'week' ? h('p', { class: 'small muted' }, `XP earned this week. Resets in ${left(d.resetsInMs)}, every Monday.`) : null,
        h('div', { class: 'card stack lb' }, rows),
        range === 'all' && d.me.rank && d.me.rank <= 5
          ? h('div', { class: 'stack' }, h('div', { class: 'feedback good' }, 'You are in the top 5. Share your spot.'), shareBlock(d.top, 'TOP 5 DEFENDERS', 'All-time leaderboard', `I am number ${d.me.rank} on the CyberLab all-time leaderboard with ${d.me.xp} XP.`))
          : null);
    }).catch(() => body.replaceChildren(h('div', { class: 'card' }, h('p', { class: 'muted' }, 'The leaderboard needs an internet connection and a signed-in account.'))));
  }
  load();
}
