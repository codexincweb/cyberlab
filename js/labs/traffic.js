import { h, clear, mcq, icon } from '../ui.js';
import { award } from '../game.js';
import { store } from '../store.js';
import { MISSIONS } from '../data/traffic.js';

export default {
  id: 'traffic',
  title: 'Traffic Analysis',
  tagline: 'Read packet captures like a SOC analyst and catch four attacks.',
  icon: 'radar',
  total: MISSIONS.length,
  render(root) {
    const states = new Map();
    let cur = Math.max(0, MISSIONS.findIndex((m) => !store.isSolved('traffic', m.id)));

    function show() {
      clear(root);
      const tabs = h('div', { class: 'tabs' }, MISSIONS.map((m, i) => h('button', {
        class: 'btn small tab' + (i === cur ? ' primary' : ''), type: 'button', onClick: () => { cur = i; show(); },
      }, store.isSolved('traffic', m.id) ? icon('check', 14) : null, `Mission ${i + 1}`)));
      root.append(h('div', { class: 'stack' }, tabs, mission(MISSIONS[cur])));
    }

    function mission(m) {
      const solved = store.isSolved('traffic', m.id);
      if (!states.has(m.id)) states.set(m.id, { flagged: new Set(solved ? m.evidence : []), stage: solved ? 'done' : 'evidence' });
      const st = states.get(m.id);

      const rows = new Map();
      const detail = h('pre', { class: 'pkt-detail' }, 'Tap a packet to inspect it. Use "Flag" to mark it as evidence.');
      const flagBtn = h('button', { class: 'btn small danger', type: 'button', hidden: true });
      const submit = h('button', { class: 'btn primary', type: 'button' });
      const msg = h('div', { class: 'feedback', hidden: true });
      const after = h('div', { class: 'stack' });
      let sel = null;

      const tbody = h('tbody');
      for (const p of m.packets) {
        const tr = h('tr', {},
          h('td', {}, p.n), h('td', {}, p.t.toFixed(3)), h('td', {}, p.src), h('td', {}, p.dst),
          h('td', { class: 'proto ' + p.proto.toLowerCase() }, p.proto), h('td', { class: 'info' }, p.info));
        tr.addEventListener('click', () => inspect(p));
        if (st.flagged.has(p.n)) tr.classList.add('flagged');
        rows.set(p.n, tr);
        tbody.append(tr);
      }

      function paintFlag() {
        if (!sel) return;
        flagBtn.hidden = st.stage !== 'evidence';
        flagBtn.textContent = st.flagged.has(sel.n) ? `Unflag packet ${sel.n}` : `Flag packet ${sel.n} as suspicious`;
      }
      function paintSubmit() {
        submit.hidden = st.stage !== 'evidence';
        submit.textContent = `Submit evidence (${st.flagged.size} flagged)`;
      }
      function inspect(p) {
        if (sel) rows.get(sel.n).classList.remove('sel');
        sel = p;
        rows.get(p.n).classList.add('sel');
        detail.textContent = [
          `Packet ${p.n}   t=${p.t.toFixed(3)}s`,
          `${p.src}  →  ${p.dst}   [${p.proto}]`,
          p.info,
          ...(p.detail.length ? ['', ...p.detail] : []),
        ].join('\n');
        paintFlag();
      }
      flagBtn.addEventListener('click', () => {
        if (!sel || st.stage !== 'evidence') return;
        if (st.flagged.has(sel.n)) { st.flagged.delete(sel.n); rows.get(sel.n).classList.remove('flagged'); }
        else { st.flagged.add(sel.n); rows.get(sel.n).classList.add('flagged'); }
        paintFlag();
        paintSubmit();
        msg.hidden = true;
      });

      function say(text, good) {
        msg.hidden = false;
        msg.className = 'feedback ' + (good ? 'good' : 'bad');
        msg.textContent = text;
      }

      submit.addEventListener('click', () => {
        const ev = new Set(m.evidence);
        const flagged = [...st.flagged];
        const hits = flagged.filter((n) => ev.has(n));
        const wrong = flagged.filter((n) => !ev.has(n));
        if (hits.length < m.min) { say(m.min > 1 ? `Flag at least ${m.min} suspicious packets first. Look at who talks to whom, how often, and in what order.` : 'Flag at least one suspicious packet first.', false); return; }
        if (wrong.length) { say(`Packet${wrong.length > 1 ? 's' : ''} ${wrong.join(', ')} look${wrong.length > 1 ? '' : 's'} like normal traffic. Re-read the Info column and try again.`, false); return; }
        st.stage = 'question';
        msg.hidden = true;
        paintSubmit();
        flagBtn.hidden = true;
        askQuestion();
      });

      function askQuestion() {
        after.replaceChildren();
        after.append(h('div', { class: 'feedback good' }, h('strong', {}, 'Evidence accepted. '), 'Now name what you found.'));
        after.append(mcq({
          ...m.question,
          onDone: (ok) => {
            if (ok) {
              award('traffic', m.id, m.xp);
              st.stage = 'done';
              after.append(h('div', { class: 'card tip stack' }, h('div', { class: 'eyebrow' }, 'Debrief'), h('p', {}, m.debrief),
                cur + 1 < MISSIONS.length ? h('button', { class: 'btn primary', type: 'button', onClick: () => { cur++; show(); } }, 'Next mission') : null));
              for (const n of m.evidence) rows.get(n).classList.add('ev');
            } else {
              after.append(h('button', { class: 'btn', type: 'button', onClick: askQuestion }, icon('refresh', 16), 'Try the question again'));
            }
          },
        }));
      }

      if (st.stage === 'done') {
        for (const n of m.evidence) rows.get(n).classList.add('ev');
        after.append(h('div', { class: 'card tip stack' }, h('div', { class: 'eyebrow' }, 'Solved'), h('p', {}, m.question.explain), h('p', { class: 'muted' }, m.debrief)));
      } else if (st.stage === 'question') {
        askQuestion();
      }

      paintSubmit();
      return h('div', { class: 'stack' },
        h('div', { class: 'card stack' }, h('div', { class: 'eyebrow' }, `Mission ${MISSIONS.indexOf(m) + 1} · ${m.xp} XP`), h('h2', {}, m.title), h('p', { class: 'muted' }, m.brief)),
        h('div', { class: 'card pad0' },
          h('div', { class: 'pkt-wrap' }, h('table', { class: 'pkt' },
            h('thead', {}, h('tr', {}, ['No.', 'Time', 'Source', 'Destination', 'Proto', 'Info'].map((c) => h('th', {}, c)))), tbody)),
          detail),
        h('div', { class: 'row' }, flagBtn, submit),
        msg, after);
    }

    show();
  },
};
