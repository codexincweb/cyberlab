import { h, icon, clear, shuffle, progressBar } from '../ui.js';
import { award, finish } from '../game.js';
import { analyze } from '../lib/url.js';
import { LINKS } from '../data/links.js';

const XP = 8;

export function anatomy(a) {
  const line = h('div', { class: 'anatomy' },
    h('span', { class: 'seg-scheme' }, a.scheme + '://'),
    a.userinfo ? h('span', { class: 'seg-user' }, a.userinfo + '@') : null,
    a.sub ? h('span', { class: 'seg-sub' }, a.sub + '.') : null,
    h('span', { class: 'seg-domain' }, a.domain),
    h('span', { class: 'seg-rest' }, a.rest));
  const legend = h('div', { class: 'legend' },
    h('span', { class: 'seg-scheme' }, 'scheme'),
    a.userinfo ? h('span', { class: 'seg-user' }, 'ignored by browser') : null,
    a.sub ? h('span', { class: 'seg-sub' }, 'subdomain (owner picks it)') : null,
    h('span', { class: 'seg-domain' }, 'REAL OWNER'),
    h('span', { class: 'seg-rest' }, 'path'));
  return h('div', {}, line, legend);
}

export default {
  id: 'links',
  title: 'Link Inspector',
  tagline: 'Read a URL like an attacker builds it. 12 links, safe or suspicious?',
  icon: 'link',
  total: LINKS.length,
  render(root) {
    let order = shuffle(LINKS);
    let idx = 0;
    let right = 0;

    function view(choice = null) {
      clear(root);
      if (idx >= order.length) { root.append(results()); return; }
      const item = order[idx];
      const a = analyze(item.url);
      const wrap = h('div', { class: 'stack' });
      wrap.append(
        h('div', { class: 'row between' }, h('span', { class: 'chip' }, `Link ${idx + 1} of ${order.length}`), h('span', { class: 'chip good' }, `${right} correct`)),
        progressBar(idx, order.length),
        h('div', { class: 'card stack' },
          h('p', { class: 'muted small' }, 'You received this link. Would you trust it?'),
          h('div', { class: 'urlbar' }, icon('link', 18), h('span', {}, item.url))));

      if (choice === null) {
        wrap.append(h('div', { class: 'decide' },
          h('button', { class: 'btn good', type: 'button', onClick: () => answer(item, true) }, icon('check', 18), 'Safe'),
          h('button', { class: 'btn danger', type: 'button', onClick: () => answer(item, false) }, icon('alert', 18), 'Suspicious')));
      } else {
        const ok = choice === item.safe;
        wrap.append(
          h('div', { class: `feedback ${ok ? 'good' : 'bad'}` },
            h('strong', {}, `${ok ? 'Correct' : 'Not quite'}: this link is ${item.safe ? 'SAFE' : 'SUSPICIOUS'}.`),
            h('p', { class: 'small' }, item.why)),
          h('div', { class: 'card stack' }, h('h3', {}, 'Anatomy'), a.ok ? anatomy(a) : null,
            a.ok && a.flags.length ? h('ul', { class: 'small' }, a.flags.map((f) => h('li', {}, f))) : null),
          h('button', { class: 'btn primary block', type: 'button', onClick: () => { idx++; view(); } }, idx + 1 >= order.length ? 'See results' : 'Next link'));
      }
      root.append(wrap);
    }

    function answer(item, choseSafe) {
      if (choseSafe === item.safe) { right++; award('links', item.id, XP); }
      view(choseSafe);
    }

    function results() {
      finish('links', Math.round((right / order.length) * 100));
      return h('div', { class: 'card tip stack' },
        h('div', { class: 'eyebrow' }, 'Round complete'),
        h('h2', {}, `${right} of ${order.length} correct`),
        h('p', {}, 'The golden rule: read the host from right to left. The owner is the part just before the first single slash, ending at the public suffix (.com, .com.ng, .edu.ng). Everything to the left is just labels the owner chose.'),
        h('p', { class: 'small muted' }, 'XP is awarded the first time you judge each link correctly. Replays are free practice.'),
        h('button', { class: 'btn primary', type: 'button', onClick: () => { order = shuffle(LINKS); idx = 0; right = 0; view(); } }, icon('refresh', 18), 'Practice again'));
    }

    view();
  },
};
