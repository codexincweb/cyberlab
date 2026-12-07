import { h, icon, mcq } from '../ui.js';
import { award } from '../game.js';
import { store } from '../store.js';
import { sha256 } from '../lib/sha256.js';
import { analyzePassword, ATTACKS, secondsToCrack, humanTime, rating } from '../lib/strength.js';
import { COMMON_LIST } from '../data/wordlists.js';

const ACCOUNTS = [
  ['amina', 'password123'],
  ['tunde', 'naija2020'],
  ['ngozi', 'Football!'],
  ['musa', 'P@ssw0rd'],
  ['zainab', 'mango-river-tablet-quiet-ladder'],
];

const TYPE_LABEL = { word: 'dictionary word', common: 'known password', year: 'year', seq: 'sequence', repeat: 'repeat', rand: 'random', sep: 'separator' };

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const leetA = (s) => s.replace(/a/g, '@').replace(/o/g, '0');
const leetB = (s) => s.replace(/a/g, '4').replace(/e/g, '3').replace(/i/g, '1').replace(/o/g, '0').replace(/s/g, '5');
const leetC = (s) => s.replace(/a/g, '@').replace(/e/g, '3').replace(/i/g, '!').replace(/o/g, '0').replace(/s/g, '$');
const SUFFIXES = [...new Set(['', '1', '12', '123', '1234', '12345', '!', '@', '#', '2019', '2020', '2021', '2022', '2023', '2024', '2025', '2026', ...Array.from({ length: 100 }, (_, i) => String(i))])];

// Everything a lazy attacker would try: common words, a few "clever" tweaks, common endings.
export function* candidates() {
  for (const w of COMMON_LIST) {
    const bases = [...new Set([w, cap(w), leetA(w), cap(leetA(w)), leetB(w), cap(leetB(w)), leetC(w), cap(leetC(w))])];
    for (const b of bases) for (const s of SUFFIXES) yield b + s;
  }
}

function strengthCard() {
  const input = h('input', { class: 'input grow', type: 'password', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'Type a made-up password…', 'aria-label': 'Password to test' });
  const showBtn = h('button', { class: 'btn small ghost', type: 'button' }, 'Show');
  showBtn.addEventListener('click', () => {
    const hidden = input.type === 'password';
    input.type = hidden ? 'text' : 'password';
    showBtn.textContent = hidden ? 'Hide' : 'Show';
  });
  const label = h('span', { class: 'chip' }, 'Type to test');
  const bar = h('div', { class: 'bar' });
  const attacks = h('div', { class: 'attacks' });
  const tokens = h('div', { class: 'tokens' });
  const note = h('p', { class: 'small muted' });
  const mission = h('div', { class: 'feedback' });

  function paintMission() {
    const done = store.isSolved('password', 'strength');
    mission.className = 'feedback' + (done ? ' good' : '');
    mission.replaceChildren(h('strong', {}, done ? 'Mission complete. ' : 'Mission: '),
      done ? 'You built a password that would hold out for over a year against a fast offline attack.' : 'build a password that would take over a year to crack against the fast offline attack (bottom row). Hint: length beats cleverness.');
  }

  function update() {
    const pw = input.value;
    if (!pw) {
      bar.style.width = '0%';
      label.className = 'chip';
      label.textContent = 'Type to test';
      attacks.replaceChildren();
      tokens.replaceChildren();
      note.textContent = '';
      return;
    }
    const a = analyzePassword(pw);
    const r = rating(a.bits);
    bar.style.width = Math.min(100, (a.bits / 80) * 100) + '%';
    bar.style.background = r.tone === 'bad' ? 'var(--bad)' : r.tone === 'warn' ? 'var(--warn)' : 'var(--good)';
    label.className = `chip ${r.tone}`;
    label.textContent = `${r.label} · about ${Math.round(a.bits)} bits`;
    attacks.replaceChildren(...ATTACKS.map((x) => h('div', { class: 'attack' }, h('span', {}, x.label), h('b', {}, humanTime(secondsToCrack(a.bits, x.rate))))));
    tokens.replaceChildren(...a.tokens.map((t) => h('span', { class: `token ${t.type}`, title: TYPE_LABEL[t.type] }, `${t.text} · ${TYPE_LABEL[t.type]}`)));
    note.textContent = a.common
      ? 'This is on lists of the most-leaked passwords. Attackers try these first, in seconds.'
      : 'Estimate only: it knows a few hundred common words, and real attackers know millions. Red chips are the predictable parts.';
    if (!a.common && secondsToCrack(a.bits, 1e10) > 365 * 86400) {
      award('password', 'strength', 20);
      paintMission();
    }
  }
  input.addEventListener('input', update);
  paintMission();

  return h('div', { class: 'card stack' },
    h('div', { class: 'eyebrow' }, 'Part 1'),
    h('h2', {}, 'Strength lab'),
    h('p', { class: 'muted small' }, 'Use made-up passwords only, never a real one. Everything runs on your device and nothing is sent anywhere.'),
    h('div', { class: 'row' }, input, showBtn),
    h('div', { class: 'row between' }, label),
    h('div', { class: 'meter' }, bar),
    attacks, tokens, note, mission);
}

function hashCard() {
  const targets = new Map(ACCOUNTS.map(([u, p]) => [sha256(p), u]));
  const rows = new Map();
  const list = h('div', {});
  for (const [u, p] of ACCOUNTS) {
    const st = h('div', { class: 'st' }, 'not attacked yet');
    rows.set(u, st);
    list.append(h('div', { class: 'hashrow' }, h('b', {}, u), h('span', { class: 'hash' }, sha256(p)), st));
  }
  const stats = h('p', { class: 'small muted' });
  const slot = h('div', {});
  const btn = h('button', { class: 'btn primary', type: 'button' }, 'Run dictionary attack');

  btn.addEventListener('click', async () => {
    btn.disabled = true;
    btn.textContent = 'Attacking…';
    slot.replaceChildren();
    const t0 = performance.now();
    const gen = candidates();
    const found = new Set();
    let tries = 0;
    for (;;) {
      let done = false;
      for (let i = 0; i < 3000; i++) {
        const n = gen.next();
        if (n.done) { done = true; break; }
        tries++;
        const u = targets.get(sha256(n.value));
        if (u && !found.has(u)) {
          found.add(u);
          const st = rows.get(u);
          st.className = 'st cracked';
          st.textContent = `CRACKED: ${n.value} (guess #${tries.toLocaleString()})`;
        }
      }
      stats.textContent = `Tried ${tries.toLocaleString()} guesses in ${((performance.now() - t0) / 1000).toFixed(2)}s…`;
      if (done) break;
      await new Promise((r) => setTimeout(r));
    }
    for (const [u, st] of rows) if (!found.has(u)) { st.className = 'st safe'; st.textContent = 'survived: not in the guess list'; }
    const pa = analyzePassword(ACCOUNTS[4][1]);
    stats.textContent = `Tried ${tries.toLocaleString()} guesses in ${((performance.now() - t0) / 1000).toFixed(2)}s. Cracked ${found.size} of ${ACCOUNTS.length} accounts.`;
    btn.textContent = 'Run it again';
    btn.disabled = false;
    slot.replaceChildren(mcq({
      q: 'Why did zainab\'s account survive?',
      options: [
        'Her password was not a common word or a simple variation, so it was never in the guess list',
        'Her hash algorithm was stronger',
        'SHA-256 cannot be cracked',
        'She had a longer username',
      ],
      answer: 0,
      explain: `The attacker only tried predictable passwords. A long random-word passphrase is far outside any guess list; brute-forcing it would take about ${humanTime(secondsToCrack(pa.bits, 1e10))} even on a fast GPU rig.`,
      onDone: (ok) => { if (ok) award('password', 'hashes', 20); },
    }));
  });

  return h('div', { class: 'card stack' },
    h('div', { class: 'eyebrow' }, 'Part 2'),
    h('h2', {}, 'Crack the leaked hashes'),
    h('p', { class: 'muted small' }, 'A careless site stored these passwords as plain SHA-256 hashes, and its database leaked. A hash is one-way, but attackers just hash millions of likely passwords and compare. Run the attack and watch.'),
    h('div', {}, list), btn, stats, slot);
}

function saltCard() {
  const rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');
  const users = [['kemi', 'password123', rnd()], ['bola', 'password123', rnd()]];
  const short = (x) => x.slice(0, 16) + '…';
  const salted = h('div', { class: 'stack', hidden: true },
    h('table', { class: 'pwtable' },
      h('tr', {}, h('th', {}, 'user'), h('th', {}, 'salt'), h('th', {}, 'SHA-256(salt + password)')),
      ...users.map(([u, p, s]) => h('tr', {}, h('td', {}, u), h('td', {}, s), h('td', {}, short(sha256(s + p)))))),
    h('p', { class: 'small muted' }, 'Same password, different hashes. Pre-computed tables no longer work, and each account must be attacked separately.'));
  const btn = h('button', { class: 'btn', type: 'button' }, 'Add a random salt');
  btn.addEventListener('click', () => { salted.hidden = false; btn.hidden = true; });

  return h('div', { class: 'card stack' },
    h('div', { class: 'eyebrow' }, 'Part 3'),
    h('h2', {}, 'Salting'),
    h('table', { class: 'pwtable' },
      h('tr', {}, h('th', {}, 'user'), h('th', {}, 'SHA-256(password), no salt')),
      ...users.map(([u, p]) => h('tr', {}, h('td', {}, u), h('td', {}, short(sha256(p)))))),
    h('p', { class: 'small muted' }, 'Two different users, identical hashes.'),
    mcq({
      q: 'What does an attacker learn from kemi and bola having the same hash?',
      options: [
        'They share the same password, so cracking one cracks both',
        'Nothing, hashes are random',
        'They are the same person',
        'The site is using bcrypt',
      ],
      answer: 0,
      explain: 'Identical hashes mean identical passwords. A unique random salt per user fixes that. Best practice is a slow, salted password hash such as bcrypt, scrypt or Argon2, not plain SHA-256.',
      onDone: (ok) => { if (ok) award('password', 'salt', 15); },
    }),
    btn, salted);
}

function quizCard() {
  const qs = [
    { id: 'q1', q: 'Which password is the hardest to crack?', answer: 2, options: ['P@ssw0rd!', 'Minna2026', 'river-lantern-goat-sunrise-pepper', 'Qwerty123456'],
      explain: 'Length and randomness win. Five random words give far more possibilities than a short "clever" password, and the leet-speak variants in the other options are already in attacker lists.' },
    { id: 'q2', q: 'What is the safest way to manage dozens of accounts?', answer: 1, options: ['Reuse one strong password everywhere', 'A password manager with a unique password per account', 'Write them in a notes app called "passwords"', 'Use your birthday plus the site name'],
      explain: 'If one site leaks a reused password, attackers try it everywhere (credential stuffing). Unique passwords contain the damage.' },
    { id: 'q3', q: 'Which second factor for 2-step verification is the strongest?', answer: 2, options: ['A security question', 'An SMS code', 'An authenticator app or hardware security key', 'Your mother\'s maiden name'],
      explain: 'SMS can be redirected through SIM-swap fraud and security questions can be researched. Authenticator apps and security keys are much harder to steal. Never share an OTP with anyone.' },
  ];
  const card = h('div', { class: 'card stack' }, h('div', { class: 'eyebrow' }, 'Part 4'), h('h2', {}, 'Quick quiz'));
  for (const q of qs) card.append(mcq({ q: q.q, options: q.options, answer: q.answer, explain: q.explain, onDone: (ok) => { if (ok) award('password', q.id, 10); } }));
  return card;
}

export default {
  id: 'password',
  title: 'Password Lab',
  tagline: 'Test strength, crack weak hashes, learn why salting matters.',
  icon: 'key',
  total: 6,
  render(root) {
    root.append(h('div', { class: 'stack' }, strengthCard(), hashCard(), saltCard(), quizCard(),
      h('p', { class: 'small dim' }, icon('shield', 14), ' This lab only attacks the sample accounts above. Never test other people\'s accounts or systems without written permission.')));
  },
};
