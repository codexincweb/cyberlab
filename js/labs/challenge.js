// Shared card for "find the answer, submit it, earn XP" challenges (used by the newer hacking labs).
import { h, icon } from '../ui.js';
import { award } from '../game.js';
import { store } from '../store.js';

/**
 * spec: { lab, id, n, title, level, tone, xp, story, hints[], learn, body?: Node, check(guess)=>bool,
 *         placeholder, wrongText, hintCost }
 * Returns { el, markSolved(extra) } so a lab can also solve it from its own tools.
 */
export function challengeCard(spec, open = false) {
  const { lab, id, n, title, level, tone, xp, story, hints = [], learn, body, placeholder = 'CYBERLAB{...}', hintCost = 5 } = spec;
  let used = 0;
  const solved = () => store.isSolved(lab, id);
  const d = h('details', { class: 'puzzle' + (solved() ? ' solved' : ''), 'data-challenge': id });
  d.open = open;
  const mark = h('span', { class: 'chip good', hidden: !solved() }, icon('check', 12), 'solved');
  const hintBox = h('div', { class: 'stack' });
  const why = h('div', { class: 'feedback good', hidden: !solved() }, h('strong', {}, 'Why it matters. '), learn);
  const fb = h('div', { class: 'feedback', hidden: true });
  const input = h('input', { class: 'input', type: 'text', placeholder, autocapitalize: 'none', spellcheck: 'false', autocomplete: 'off', 'aria-label': `Answer for challenge ${n}` });
  const hintBtn = h('button', { class: 'btn small ghost', type: 'button' }, `Need a hint? (−${hintCost} XP each)`);
  hintBtn.hidden = !hints.length;
  hintBtn.addEventListener('click', () => {
    if (used >= hints.length) return;
    hintBox.append(h('div', { class: 'hint' }, hints[used++]));
    if (used >= hints.length) hintBtn.hidden = true;
  });

  function markSolved(msg) {
    const reward = Math.max(5, xp - hintCost * used);
    const got = award(lab, id, reward);
    d.classList.add('solved');
    mark.hidden = false; why.hidden = false; fb.hidden = false;
    fb.className = 'feedback good';
    fb.textContent = msg || (got ? `Correct! +${got} XP` : 'Correct. (XP was already awarded.)');
    if (got && msg) fb.textContent = `${msg} +${got} XP`;
  }
  function submit() {
    const guess = input.value.trim();
    if (!guess) return;
    if (spec.check(guess)) markSolved();
    else { fb.hidden = false; fb.className = 'feedback bad'; fb.textContent = spec.wrongText || 'Not quite. Check it again and copy it exactly.'; }
  }
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });

  d.append(
    h('summary', {}, h('span', { class: 'chip' }, `#${n}`), h('span', { class: 'grow' }, title), h('span', { class: `chip ${tone}` }, level), mark),
    h('div', { class: 'inner' },
      h('p', { class: 'muted' }, story),
      body || null,
      spec.noSubmit ? null : h('div', { class: 'row' }, h('div', { class: 'grow' }, input), h('button', { class: 'btn primary', type: 'button', onClick: submit }, icon('flag', 16), 'Submit')),
      h('div', { class: 'row' }, hintBtn),
      hintBox, fb, why));
  return { el: d, markSolved, isSolved: solved };
}
