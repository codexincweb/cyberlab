import { h, icon, clear, mcq, progressBar } from './ui.js';
import { ARTICLES } from './data/learn.js';
import { award } from './game.js';
import { store } from './store.js';
import { sha256 } from './lib/sha256.js';
import { describe, poolSize, keyspaceBits, formatPow10, nthGuess, guessIndex, guessCount } from './lib/ascii.js';
import { ATTACKS, humanTime, secondsToCrack } from './lib/strength.js';

const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const LOWER_DIGITS = LOWER + '0123456789';

// ---------- interactive widgets ----------
function charTable() {
  const rows = [
    ['Control codes', '0–31 and 127', '33', 'Not typed in passwords. 10 is "new line".'],
    ['Space', '32', '1', 'Counts as a printable character'],
    ['Digits', '48–57', '10', '0 1 2 … 9'],
    ['Uppercase', '65–90', '26', 'A B C … Z'],
    ['Lowercase', '97–122', '26', 'a b c … z'],
    ['Symbols', '33–47, 58–64, 91–96, 123–126', '32', '! " # $ % & ( ) * + … ~'],
  ];
  return h('div', { class: 'card scrollx' },
    h('table', { class: 'pwtable' },
      h('tr', {}, ['Group', 'Codes', 'Count', 'Examples'].map((c) => h('th', {}, c))),
      ...rows.map((r) => h('tr', {}, r.map((c) => h('td', {}, c))))),
    h('p', { class: 'small muted' }, 'Printable total: 26 + 26 + 10 + 32 + 1 space = 95 characters.'));
}

function asciiExplorer() {
  const input = h('input', { class: 'input', type: 'text', value: 'Minna2026!', maxlength: '16', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', 'aria-label': 'Made-up password to inspect' });
  const body = h('div', { class: 'scrollx' });
  const note = h('p', { class: 'small muted' });
  function paint() {
    const rows = describe(input.value, 16);
    body.replaceChildren(h('table', { class: 'pwtable' },
      h('tr', {}, ['Char', 'Dec', 'Hex', 'Binary', 'Type'].map((c) => h('th', {}, c))),
      ...rows.map((r) => h('tr', {},
        h('td', {}, r.ch === ' ' ? '␣' : r.ch), h('td', {}, String(r.code)), h('td', {}, r.hex), h('td', {}, r.bin), h('td', {}, r.kind)))));
    const wide = rows.find((r) => r.kind === 'non-ASCII');
    note.textContent = wide
      ? `"${wide.ch}" is outside ASCII, so UTF-8 stores it in ${wide.bytes} bytes. Tools can still guess it, but it widens the search a little, not hugely.`
      : rows.length ? `${rows.length} character${rows.length === 1 ? '' : 's'}: every one is just a number between 32 and 126.` : 'Type something to see its codes.';
  }
  input.addEventListener('input', paint);
  paint();
  return h('div', { class: 'card stack' }, input, body, note);
}

function charsetCalc() {
  const opts = { lower: true, upper: true, digits: true, symbols: false };
  let len = 8;
  const out = h('div', { class: 'stack' });
  const lenLabel = h('b', { class: 'mono' }, String(len));
  const range = h('input', { type: 'range', min: '4', max: '20', value: String(len), 'aria-label': 'Password length', class: 'range' });
  const boxes = [
    ['lower', 'a–z (26)'], ['upper', 'A–Z (26)'], ['digits', '0–9 (10)'], ['symbols', 'Symbols + space (33)'],
  ].map(([k, label]) => {
    const cb = h('input', { type: 'checkbox', checked: opts[k] });
    cb.addEventListener('change', () => { opts[k] = cb.checked; paint(); });
    return h('label', { class: 'check' }, cb, label);
  });
  function paint() {
    const pool = poolSize(opts);
    lenLabel.textContent = String(len);
    if (!pool) { out.replaceChildren(h('p', { class: 'muted' }, 'Pick at least one character set.')); return; }
    const bits = keyspaceBits(pool, len);
    out.replaceChildren(
      h('div', { class: 'row between' }, h('span', { class: 'muted' }, 'Character set size'), h('b', { class: 'mono' }, String(pool))),
      h('div', { class: 'row between' }, h('span', { class: 'muted' }, `Possible passwords (${pool}^${len})`), h('b', {}, formatPow10(bits))),
      h('div', { class: 'attacks' }, ATTACKS.map((a) => h('div', { class: 'attack' }, h('span', {}, a.label), h('b', {}, humanTime(secondsToCrack(bits, a.rate)))))));
  }
  range.addEventListener('input', () => { len = Number(range.value); paint(); });
  paint();
  return h('div', { class: 'card stack' },
    h('div', { class: 'row' }, boxes),
    h('div', { class: 'row between' }, h('span', {}, 'Length'), lenLabel),
    range, out,
    h('p', { class: 'small muted' }, 'Time to find a completely random password by brute force, on average. Real attacks try likely passwords first, so human-chosen ones fall much sooner.'));
}

function bruteDemo() {
  const input = h('input', { class: 'input', type: 'text', maxlength: '4', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'e.g. cat', 'aria-label': 'Made-up password, up to 4 letters' });
  const sel = h('select', { class: 'input', 'aria-label': 'Character set' },
    h('option', { value: 'lower' }, 'a–z (26 characters, up to 4 long)'),
    h('option', { value: 'mix' }, 'a–z + 0–9 (36 characters, up to 3 long)'));
  const btn = h('button', { class: 'btn primary', type: 'button' }, 'Crack it');
  const hashLine = h('div', { class: 'statusbar' }, 'Target hash will appear here.');
  const status = h('div', { class: 'feedback', hidden: true });
  const first = Array.from({ length: 6 }, (_, i) => nthGuess(i, LOWER)).join(', ');
  let running = false;

  btn.addEventListener('click', async () => {
    if (running) return;
    const charset = sel.value === 'mix' ? LOWER_DIGITS : LOWER;
    const maxLen = sel.value === 'mix' ? 3 : 4;
    const text = input.value.trim().toLowerCase();
    status.hidden = false;
    status.className = 'feedback';
    if (!text) { status.textContent = 'Type a made-up password first.'; return; }
    if (text.length > maxLen) { status.textContent = `For a phone-friendly demo, use at most ${maxLen} characters with this set.`; return; }
    if (guessIndex(text, charset) < 0) { status.textContent = sel.value === 'mix' ? 'Use only letters a–z and digits 0–9.' : 'Use only letters a–z.'; return; }

    const target = sha256(text);
    hashLine.textContent = `SHA-256(${'•'.repeat(text.length)}) = ${target}`;
    running = true;
    btn.disabled = true;
    const t0 = performance.now();
    const total = guessCount(charset.length, maxLen);
    let n = 0;
    let found = null;
    while (found === null && n < total && input.isConnected) {
      const stop = Math.min(n + 4000, total);
      for (; n < stop; n++) {
        const g = nthGuess(n, charset);
        if (sha256(g) === target) { found = g; break; }
      }
      status.textContent = `Tried ${n.toLocaleString()} guesses… last guess: ${nthGuess(Math.max(0, n - 1), charset)}`;
      await new Promise((r) => setTimeout(r));
    }
    running = false;
    btn.disabled = false;
    if (found === null) return;
    const secs = Math.max((performance.now() - t0) / 1000, 0.001);
    const rate = Math.round((n + 1) / secs);
    status.className = 'feedback bad';
    status.replaceChildren(
      h('strong', {}, `Cracked: "${found}" `),
      `after ${(n + 1).toLocaleString()} guesses in ${secs.toFixed(2)} s on this device (about ${rate.toLocaleString()} guesses per second). A fast GPU rig does roughly 10 billion SHA-256 guesses per second. Now try a longer password in the calculator above to see how that changes.`);
  });

  return h('div', { class: 'card stack' },
    h('div', { class: 'row' }, h('div', { class: 'grow' }, input), h('div', { class: 'grow' }, sel)),
    btn, hashLine, status,
    h('p', { class: 'small muted' }, `In ASCII order the counting goes: ${first} … z, then aa, ab, ac … just like an odometer. Lowercase letters are the codes 97 to 122.`));
}

const WIDGETS = { charTable, asciiExplorer, charsetCalc, bruteDemo };

// ---------- article blocks ----------
function renderBlock(b) {
  switch (b.t) {
    case 'h': return h('h2', {}, b.x);
    case 'p': return h('p', {}, b.x);
    case 'ul': return h('ul', { class: 'bul' }, b.items.map((x) => h('li', {}, x)));
    case 'code': return h('pre', { class: 'cipher sqlq' }, b.x);
    case 'note': return h('div', { class: 'callout' }, h('strong', {}, 'Note. '), b.x);
    case 'timeline':
      return h('div', { class: 'timeline' }, b.items.map(([y, x]) => h('div', { class: 'tl-item' }, h('div', { class: 'tl-year' }, y), h('div', { class: 'tl-text' }, x))));
    case 'cards':
      return h('div', { class: 'cards' }, b.items.map(([t, x]) => h('div', { class: 'card' }, h('h3', {}, t), h('p', { class: 'small muted', style: { margin: 0 } }, x))));
    case 'widget': return (WIDGETS[b.name] || (() => h('div')))();
    default: return null;
  }
}

const quizDone = (a) => a.quiz.filter((q) => store.isSolved('learn', q.id)).length;

export function learnIndex(root) {
  root.append(h('div', { class: 'stack' },
    h('div', {}, h('div', { class: 'eyebrow' }, 'Learn'), h('h1', {}, 'Read, then test yourself'), h('p', { class: 'muted' }, 'Short stories and explainers that make the labs make sense. Each ends with a quiz that earns XP.')),
    ...ARTICLES.map((a) => h('a', { class: 'card lab-card learn-card', href: `#/learn/${a.id}`, style: { '--c': 'var(--cyan)' } },
      h('div', { class: 'row between' }, h('div', { class: 'ico' }, icon(a.icon, 22)), h('span', { class: `chip ${quizDone(a) === a.quiz.length ? 'good' : ''}` }, `${quizDone(a)}/${a.quiz.length} quiz`)),
      h('h3', {}, a.title), h('p', {}, a.blurb),
      h('div', { class: 'row' }, h('span', { class: 'chip' }, icon('clock', 12), `${a.minutes} min read`)),
      progressBar(quizDone(a), a.quiz.length)))));
}

export function articleView(root, id) {
  const a = ARTICLES.find((x) => x.id === id);
  if (!a) { learnIndex(root); return; }
  const quiz = h('div', { class: 'card stack' }, h('div', { class: 'eyebrow' }, 'Check yourself · +5 XP each'), h('h2', {}, 'Quick quiz'));
  for (const q of a.quiz) quiz.append(mcq({ q: q.q, options: q.options, answer: q.answer, explain: q.explain, onDone: (ok) => { if (ok) award('learn', q.id, 5); } }));
  root.append(h('div', { class: 'stack article' },
    h('a', { class: 'back', href: '#/learn' }, icon('back', 16), 'All articles'),
    h('div', {}, h('div', { class: 'eyebrow' }, `${a.minutes} min read`), h('h1', {}, a.title)),
    ...a.blocks.map(renderBlock),
    quiz,
    h('div', { class: 'card stack' }, h('h3', {}, 'Sources'),
      h('ul', { class: 'bul small' }, a.sources.map((s) => h('li', {}, h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title)))))));
}
