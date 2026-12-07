import { h, icon, clear, shuffle } from '../ui.js';
import { award, finish } from '../game.js';
import { EMAILS } from '../data/emails.js';

const XP = 10;

export default {
  id: 'phishing',
  title: 'Phishing Inbox',
  tagline: 'Triage 10 emails. Report the fakes, keep the real ones.',
  icon: 'mail',
  total: EMAILS.length,
  render(root) {
    let inbox = shuffle(EMAILS);
    let answers = new Map(); // id -> { correct }
    let openId = null;

    function view() {
      clear(root);
      root.append(openId ? emailView(EMAILS.find((e) => e.id === openId)) : listView());
      window.scrollTo(0, 0);
    }

    function listView() {
      const wrap = h('div', { class: 'stack' });
      wrap.append(h('p', { class: 'muted' }, 'You are the security analyst for a student mailbox. Open each email, inspect the sender and the links, then decide: report it as phishing, or mark it safe. Not everything is a trap.'));
      const list = h('div', { class: 'card pad0 inbox' });
      for (const e of inbox) {
        const a = answers.get(e.id);
        list.append(h('button', { class: 'mail-row' + (a ? ' done' : ''), type: 'button', onClick: () => { openId = e.id; view(); } },
          h('span', { class: 'dot' }),
          h('div', { class: 'meta' }, h('b', {}, e.fromName), h('span', {}, e.subject)),
          a ? h('span', { class: 'res ' + (a.correct ? 'ok' : 'no') }, icon(a.correct ? 'check' : 'x', 18)) : null,
          h('span', { class: 'time' }, e.time)));
      }
      wrap.append(list);
      if (answers.size === EMAILS.length) wrap.append(results());
      return wrap;
    }

    function results() {
      const right = [...answers.values()].filter((a) => a.correct).length;
      const msg = right === EMAILS.length ? 'Flawless. Nothing gets past you.'
        : right >= 8 ? 'Sharp work. Re-read the ones you missed.'
          : right >= 6 ? 'Decent, but a few slipped through. Slow down and inspect sender and links.'
            : 'Attackers are counting on speed. Open each email slowly and check the sender and link domains first.';
      return h('div', { class: 'card tip stack' },
        h('div', { class: 'eyebrow' }, 'Inbox cleared'),
        h('h2', {}, `${right} of ${EMAILS.length} correct`),
        h('p', {}, msg),
        h('p', { class: 'small muted' }, 'XP is awarded the first time you get each email right. Replays are free practice.'),
        h('button', { class: 'btn primary', type: 'button', onClick: () => { inbox = shuffle(EMAILS); answers = new Map(); openId = null; view(); } }, icon('refresh', 18), 'Practice again'));
    }

    function emailView(e) {
      const a = answers.get(e.id);
      let showAddr = !!a;
      const wrap = h('div', { class: 'stack' });
      wrap.append(h('button', { class: 'back', type: 'button', onClick: () => { openId = null; view(); } }, icon('back', 16), 'Inbox'));

      const status = h('div', { class: 'statusbar', 'aria-live': 'polite' }, 'Tap a link to preview where it really goes.');
      const addr = h('div', { class: 'addr', hidden: !showAddr }, `<${e.addr}>`);
      const addrBtn = h('button', { class: 'btn small ghost', type: 'button', hidden: showAddr, onClick: () => { addr.hidden = false; addrBtn.hidden = true; } }, icon('eye', 16), 'Show sender address');

      const body = h('div', { class: 'body' }, e.body.map((p) => h('p', {}, p)));
      for (const l of e.links) {
        body.append(h('button', { class: 'fakelink', type: 'button', onClick: () => { status.textContent = '→ ' + l.url; } }, l.text));
        body.append(h('br'));
      }
      if (e.attach) body.append(h('div', { class: 'attach' }, icon('paperclip', 16), e.attach));

      wrap.append(h('div', { class: 'card email' },
        h('div', { class: 'subject' }, e.subject),
        h('div', { class: 'from' },
          h('div', { class: 'avatar' }, e.fromName[0]),
          h('div', { class: 'grow' }, h('b', {}, e.fromName), addr),
          addrBtn),
        body),
      status);

      if (!a) {
        wrap.append(h('div', { class: 'decide' },
          h('button', { class: 'btn danger', type: 'button', onClick: () => decide(e, 'phish') }, icon('alert', 18), 'Report phishing'),
          h('button', { class: 'btn good', type: 'button', onClick: () => decide(e, 'safe') }, icon('check', 18), 'Looks safe')));
      } else {
        wrap.append(h('div', { class: `feedback ${a.correct ? 'good' : 'bad'}` },
          h('strong', {}, `${a.correct ? 'Correct' : 'Not quite'}: this email is ${e.phish ? 'PHISHING' : 'LEGITIMATE'}.`),
          h('ul', {}, e.flags.map((f) => h('li', {}, f)))),
        h('button', { class: 'btn primary block', type: 'button', onClick: next }, answers.size === EMAILS.length ? 'See results' : 'Next email'));
      }
      return wrap;
    }

    function decide(e, choice) {
      const correct = (choice === 'phish') === e.phish;
      answers.set(e.id, { correct });
      if (correct) award('phishing', e.id, XP);
      if (answers.size === EMAILS.length) {
        finish('phishing', Math.round(([...answers.values()].filter((x) => x.correct).length / EMAILS.length) * 100));
      }
      view();
    }

    function next() {
      const n = inbox.find((e) => !answers.has(e.id));
      openId = n ? n.id : null;
      view();
    }

    view();
  },
};
