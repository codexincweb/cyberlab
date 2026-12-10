import { h, icon } from '../ui.js';
import { store } from '../store.js';
import { sha256 } from '../lib/sha256.js';
import { parseInput, crack, countCandidates, MAX_CANDIDATES } from '../lib/profiler.js';
import { challengeCard } from './challenge.js';

// Everyone here is made up. The passwords are built from details in their public profiles.
export const PEOPLE = [
  { id: 'p1', name: 'Amaka Obi', handle: '@amaka.obi', level: 'Easy', tone: 'good', xp: 30, password: 'Bruno2005',
    hints: ['Look at her dog and her birthday.', 'Try the dog\'s name with a capital letter, then the year she was born.'],
    bio: '300L student at FUT Minna. Dog mum. Coffee first.',
    facts: [['Born', '14 March 2005'], ['City', 'Minna'], ['Studies', 'Computer Science']],
    posts: ['Happy birthday to me! 20 years today 🎂', 'Bruno learned a new trick today. Best dog ever 🐶', 'Exam week. Pray for me.'],
    lesson: 'A pet name plus a birth year is one of the most common passwords in the world, and both are on her public profile.' },
  { id: 'p2', name: 'Tunde Bakare', handle: '@tundeb_', level: 'Medium', tone: 'cyan', xp: 35, password: 'Arsenal7!',
    hints: ['Think about his team and his favourite player\'s shirt number.', 'Team name with a capital letter, the number, then a symbol at the end.'],
    bio: 'Football addict. Gunner for life. Gamer. DMs open.',
    facts: [['Born', '1 December 2001'], ['City', 'Ilorin'], ['Favourite player', 'Bukayo Saka, number 7']],
    posts: ['Saka again!!! Number 7 is a different class 🔴', 'My Arsenal jersey just arrived, size L', 'Who is watching the derby tonight?'],
    lesson: 'Fans give away a team and a shirt number all the time. Add a symbol and an attacker still tries it in minutes.' },
  { id: 'p3', name: 'Zainab Musa', handle: '@zee.musa', level: 'Medium', tone: 'cyan', xp: 40, password: 'Ibrahim@1206',
    hints: ['Her husband\'s name and the anniversary date.', 'Write the date as day then month with no slash (12 June is 1206). Try a symbol between the two.'],
    bio: 'Wife, nurse and plant lover 🌿',
    facts: [['Anniversary', '12 June (wedding in 2020)'], ['City', 'Abuja'], ['Works', 'Nurse, general hospital']],
    posts: ['Happy anniversary to my husband Ibrahim! 12/06 forever ❤️', 'Night shift again. Send tea.', 'My monstera finally grew a new leaf'],
    lesson: 'A partner\'s name and a special date written as day-and-month (1206) are easy to turn into a guess.' },
  { id: 'p4', name: 'Chinedu Eze', handle: '@chinedu_eze', level: 'Hard', tone: 'warn', xp: 45, password: 'Kelechi_4471',
    hints: ['His daughter and his business line.', 'Use only the last four digits of the phone number, with a separator after the name.'],
    bio: 'Founder, Eze Tech. Dad of one. Building in Lagos.',
    facts: [['Daughter', 'Kelechi, born 2018'], ['City', 'Lagos'], ['Business phone', '0803 555 4471']],
    posts: ['Proud dad of Kelechi 💛', 'Customer support line is 0803 555 4471, call us!', 'We are hiring developers. DM me.'],
    lesson: 'Business details such as a phone number are public on purpose, and attackers use them too. Last four digits plus a child\'s name is a classic mistake.' },
  { id: 'p5', name: 'Dr. Halima Sani', handle: '@dr.halimasani', level: 'Boss', tone: 'bad', xp: 50, password: 'Maryam!Kano1980',
    hints: ['Two personal words and a year, joined by a symbol.', 'Her late mother\'s name, then her hometown, then her birth year. Try a ! between the words.'],
    bio: 'Professor of public health. Born and raised in Kano. Mother of three.',
    facts: [['Born', '1980, Kano'], ['Mother', 'Maryam Sani (late)'], ['Hometown', 'Kano']],
    posts: ['Remembering my mother Maryam today. She taught me everything 🤍', 'Back in Kano for the holidays. Nothing beats home.', 'Keynote at the health summit next week!'],
    lesson: 'Even a longer password falls when it is two personal words and a year. A random passphrase that has nothing to do with your life is far safer.' },
];
const hashOf = (p) => sha256(p.password);

function profileCard(p) {
  return h('div', { class: 'card stack' },
    h('div', { class: 'row between' }, h('div', {}, h('b', {}, p.name), h('div', { class: 'small muted' }, p.handle)), h('span', { class: 'chip' }, 'Public profile')),
    h('p', { class: 'muted' }, p.bio),
    h('div', { class: 'stack small' }, p.facts.map(([k, v]) => h('div', { class: 'row between detail' }, h('span', { class: 'muted' }, k), h('b', {}, v)))),
    h('div', { class: 'stack small' }, p.posts.map((x) => h('div', { class: 'hint' }, x))));
}

export default {
  id: 'profiling',
  title: 'Profile Cracker',
  tagline: 'Study five made-up people and work out their passwords from what they share online.',
  icon: 'user',
  total: PEOPLE.length,
  render(root) {
    const cards = [];
    PEOPLE.forEach((p, i) => {
      let ref = null;
      const kw = h('textarea', { class: 'input', rows: '2', spellcheck: 'false', autocapitalize: 'none', placeholder: 'Keywords and numbers from the profile, separated by spaces (for example: name pet 1999)', 'aria-label': `Keywords for ${p.name}` });
      const info = h('div', { class: 'small muted' }, 'Pick the words and numbers you think they used. The tool mixes them with capitals, symbols and endings.');
      const out = h('pre', { class: 'cipher', hidden: true });
      const run = h('button', { class: 'btn primary', type: 'button' }, icon('radar', 16), 'Build wordlist and attack');
      kw.addEventListener('input', () => {
        const { words, nums } = parseInput(kw.value);
        info.textContent = words.length || nums.length ? `${words.length} word(s), ${nums.length} number(s) → about ${Math.min(countCandidates(words, nums), MAX_CANDIDATES).toLocaleString()} guesses.` : 'Pick the words and numbers you think they used. The tool mixes them with capitals, symbols and endings.';
      });
      run.addEventListener('click', async () => {
        const { words, nums } = parseInput(kw.value);
        out.hidden = false;
        if (!words.length && !nums.length) { out.textContent = 'Type some keywords first.'; return; }
        run.disabled = true; out.textContent = 'Attacking…';
        const r = await crack(hashOf(p), words, nums, (n) => { out.textContent = `Attacking… ${n.toLocaleString()} guesses`; });
        run.disabled = false;
        if (r.found) { out.textContent = `CRACKED after ${r.tried.toLocaleString()} guesses: ${r.found}`; ref.markSolved(`You cracked ${p.name}'s password from their public profile.`); }
        else out.textContent = `Not found after ${r.tried.toLocaleString()} guesses. Read the profile again for other words or numbers.`;
      });
      const body = h('div', { class: 'stack' },
        profileCard(p),
        h('div', { class: 'card stack' },
          h('div', { class: 'eyebrow' }, 'Target'), h('div', { class: 'small muted' }, 'Stored password hash (SHA-256):'),
          h('pre', { class: 'cipher mono' }, hashOf(p)),
          kw, info, run, out,
          h('div', { class: 'small muted' }, 'Or type your best guess in the box below and press Submit.')));
      ref = challengeCard({ lab: 'profiling', id: p.id, n: i + 1, title: p.name, level: p.level, tone: p.tone, xp: p.xp, story: 'Read what they share, then find their password.', hints: p.hints, learn: p.lesson, body, placeholder: 'Their password', hintCost: 5, check: (g) => g === p.password, wrongText: 'Wrong password. Look again at the profile: names, dates, places and numbers.' });
      cards.push(ref);
    });
    const first = PEOPLE.findIndex((p) => !store.isSolved('profiling', p.id));
    if (first >= 0) cards[first].el.open = true;
    root.append(h('div', { class: 'stack' },
      h('p', { class: 'muted' }, 'This is how real attackers profile a target: they read public profiles, collect names, dates and numbers, build a custom wordlist and test it against a stolen hash. Every person here is fictional.'),
      ...cards.map((c) => c.el)));
  },
};
