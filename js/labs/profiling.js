import { h, icon } from '../ui.js';
import { store } from '../store.js';
import { sha256 } from '../lib/sha256.js';
import { parseInput, crack, countCandidates, MAX_CANDIDATES, matchPositions } from '../lib/profiler.js';
import { award, spendXp } from '../game.js';
import { withLoader } from '../auth/loader.js';

// Everyone here is made up. The passwords are built from details in their public profiles.
export const PEOPLE = [
  { id: 'p1', name: 'Amaka Obi', handle: '@amaka.obi', level: 'Easy', tone: 'good', xp: 30, password: 'Bru2005',
    bio: '300L student at FUT Minna. Dog mum. Coffee first.',
    facts: [['Born', '14 March 2005'], ['City', 'Minna'], ['Studies', 'Computer Science']],
    posts: ['Happy birthday to me! 20 years today 🎂', 'Bruno learned a new trick today. Best dog ever 🐶', 'Exam week. Pray for me.'],
    lesson: 'A pet name plus a birth year is one of the most common passwords in the world, and both are on her public profile.' },
  { id: 'p2', name: 'Tunde Bakare', handle: '@tundeb_', level: 'Medium', tone: 'cyan', xp: 35, password: 'ars7sak01',
    bio: 'Football addict. Gunner for life. Gamer. DMs open.',
    facts: [['Born', '1 December 2001'], ['City', 'Ilorin'], ['Favourite player', 'Bukayo Saka, number 7']],
    posts: ['Saka again!!! Number 7 is a different class 🔴', 'My Arsenal jersey just arrived, size L', 'Who is watching the derby tonight?'],
    lesson: 'Fans give away a team and a shirt number all the time. Add a symbol and an attacker still tries it in minutes.' },
  { id: 'p3', name: 'Zainab Musa', handle: '@zee.musa', level: 'Medium', tone: 'cyan', xp: 40, password: 'Ibr@1206abu',
    bio: 'Wife, nurse and plant lover 🌿',
    facts: [['Anniversary', '12 June (wedding in 2020)'], ['City', 'Abuja'], ['Works', 'Nurse, general hospital']],
    posts: ['Happy anniversary to my husband Ibrahim! 12/06 forever ❤️', 'Night shift again. Send tea.', 'My monstera finally grew a new leaf'],
    lesson: 'A partner\'s name and a special date written as day-and-month (1206) are easy to turn into a guess.' },
  { id: 'p4', name: 'Chinedu Eze', handle: '@chinedu_eze', level: 'Hard', tone: 'warn', xp: 45, password: 'Kel_4471_Lag',
    bio: 'Founder, Eze Tech. Dad of one. Building in Lagos.',
    facts: [['Daughter', 'Kelechi, born 2018'], ['City', 'Lagos'], ['Business phone', '0803 555 4471']],
    posts: ['Proud dad of Kelechi 💛', 'Customer support line is 0803 555 4471, call us!', 'We are hiring developers. DM me.'],
    lesson: 'Business details such as a phone number are public on purpose, and attackers use them too. Last four digits plus a child\'s name is a classic mistake.' },
  { id: 'p5', name: 'Dr. Halima Sani', handle: '@dr.halimasani', level: 'Boss', tone: 'bad', xp: 50, password: 'Mar!Kan1980PH',
    bio: 'Professor of public health. Born and raised in Kano. Mother of three.',
    facts: [['Born', '1980, Kano'], ['Mother', 'Maryam Sani (late)'], ['Hometown', 'Kano'], ['Field', 'Public health (PH)']],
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

const hintKey = (id) => 'cyberlab.ppa.hint.' + id;
const hintUsed = (id) => { try { return sessionStorage.getItem(hintKey(id)) === '1'; } catch { return false; } };
const loadMask = (id, len) => { try { const a = JSON.parse(sessionStorage.getItem('cyberlab.ppa.' + id) || '[]'); return Array.from({ length: len }, (_, i) => a[i] === true); } catch { return new Array(len).fill(false); } };
const saveMask = (id, m) => { try { sessionStorage.setItem('cyberlab.ppa.' + id, JSON.stringify(m)); } catch { /* optional */ } };

export default {
  id: 'profiling',
  title: 'PPA Lab',
  tagline: 'Profiling Password Attack: study a person, then work out their password.',
  icon: 'user',
  total: PEOPLE.length,
  render(root) {
    const list = h('div', { class: 'stack' });
    const started = new Set();
    
    function header(p, i, chip) {
      return h('div', { class: 'row between' },
        h('div', { class: 'row' }, h('span', { class: 'chip' }, `#${i + 1}`), h('b', {}, p.name)),
        chip);
    }

    function workspace(p, i, repaint) {
      const mask = loadMask(p.id, p.password.length);
      const grid = h('div', { class: 'mask', 'aria-label': 'Password pattern' });
      const fb = h('div', { class: 'feedback', hidden: true });
      const paint = () => grid.replaceChildren(...Array.from(p.password).map((c, k) => h('b', { class: mask[k] ? 'on' : '' }, mask[k] ? c : '*')));
      paint();
      function crackedNow(msg) {
        const got = award('profiling', p.id, p.xp);
        started.delete(p.id);
        try { sessionStorage.removeItem('cyberlab.ppa.' + p.id); sessionStorage.removeItem(hintKey(p.id)); } catch { /* optional */ }
        repaint(p.id, got ? `${msg} +${got} XP` : msg);
      }
      function reveal(text) {
        const m = matchPositions(p.password, text);
        let fresh = 0;
        m.forEach((v, k) => { if (v && !mask[k]) { mask[k] = true; fresh++; } });
        saveMask(p.id, mask); paint();
        return fresh;
      }
      const guess = h('input', { class: 'input', type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'Type a guess. Letters in the right place show up.', 'aria-label': `Guess for ${p.name}` });
      function tryGuess() {
        const g = guess.value;
        if (!g) return;
        if (g === p.password) { crackedNow(`You cracked ${p.name}'s password.`); return; }
        fb.hidden = false;
        const fresh = reveal(g);
        if (mask.every(Boolean)) { fb.className = 'feedback'; fb.textContent = 'Every character is showing, but the capital letters are not right yet.'; return; }
        if (fresh) { fb.className = 'feedback good'; fb.textContent = `Part of it is right. ${mask.filter(Boolean).length} of ${mask.length} characters are showing.`; }
        else { fb.className = 'feedback bad'; fb.textContent = 'No new character is in the right place.'; }
      }
      guess.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryGuess(); });

      // wordlist attack
      const kw = h('textarea', { class: 'input', rows: '2', spellcheck: 'false', autocapitalize: 'none', placeholder: 'Short pieces from the profile (3 letters of a name, a year...), separated by spaces. Up to 7.', 'aria-label': `Keywords for ${p.name}` });
      const info = h('div', { class: 'small muted' });
      const out = h('pre', { class: 'cipher', hidden: true });
      const run = h('button', { class: 'btn primary', type: 'button' }, icon('radar', 16), 'Build wordlist and attack');
      kw.addEventListener('input', () => {
        const { words, nums } = parseInput(kw.value);
        info.textContent = words.length || nums.length ? `${words.length} word(s), ${nums.length} number(s) → about ${Math.min(countCandidates(words, nums), MAX_CANDIDATES).toLocaleString()} guesses.` : '';
      });
      run.addEventListener('click', async () => {
        const { words, nums } = parseInput(kw.value);
        out.hidden = false;
        if (!words.length && !nums.length) { out.textContent = 'Type some keywords first.'; return; }
        run.disabled = true; out.textContent = 'Attacking…';
        const r = await crack(hashOf(p), words, nums, (n) => { out.textContent = `Attacking… ${n.toLocaleString()} guesses`; });
        run.disabled = false;
        if (r.found) { out.textContent = `CRACKED after ${r.tried.toLocaleString()} guesses: ${r.found}`; crackedNow(`You cracked ${p.name}'s password from their public profile.`); }
        else { out.textContent = `Not found after ${r.tried.toLocaleString()} guesses.`; }
      });

      const hintBtn = h('button', { class: 'btn small ghost', type: 'button' }, 'One hint: reveal 3 characters (−5 XP)');
      const syncHint = () => { hintBtn.hidden = hintUsed(p.id) || mask.filter((x) => !x).length <= 2; };
      hintBtn.addEventListener('click', () => {
        const hidden = mask.map((v, k) => (v ? -1 : k)).filter((k) => k >= 0);
        const n = Math.min(3, hidden.length - 2);
        if (n <= 0 || hintUsed(p.id)) { syncHint(); return; }
        spendXp(5);
        try { sessionStorage.setItem(hintKey(p.id), '1'); } catch { /* optional */ }
        for (let c = 0; c < n; c++) { const j = Math.floor(Math.random() * hidden.length); mask[hidden[j]] = true; hidden.splice(j, 1); }
        saveMask(p.id, mask); paint(); syncHint();
        fb.hidden = false; fb.className = 'feedback good'; fb.textContent = `${n} characters revealed. ${mask.filter(Boolean).length} of ${mask.length} showing.`;
      });
      syncHint();

      return h('div', { class: 'stack' },
        profileCard(p),
        h('div', { class: 'card stack' },
          h('div', { class: 'eyebrow' }, 'Target password'),
          grid,
          h('div', { class: 'small muted', style: { textAlign: 'center' } }, `${p.password.length} characters`),
          h('div', { class: 'row' }, h('div', { class: 'grow' }, guess), h('button', { class: 'btn primary', type: 'button', onClick: tryGuess }, icon('flag', 16), 'Try')),
          fb,
          h('details', {}, h('summary', { class: 'small' }, 'Wordlist attack'),
            h('div', { class: 'stack', style: { marginTop: '8px' } }, h('div', { class: 'small muted' }, 'How it works: you give the tool short pieces from the profile (3 letters of a name, a year, an initial). It joins them in many orders, with or without symbols, and checks each guess against the stored hash below. Example: pieces `abc 2020 xy` can become Abc2020, abc_2020xy, 2020!Abc and so on.'), h('div', { class: 'small muted' }, 'Stored hash (SHA-256):'), h('pre', { class: 'cipher mono' }, hashOf(p)), kw, info, run, out)),
          h('div', { class: 'row' }, hintBtn)));
    }

    function paint(justSolved, msg) {
      const cards = PEOPLE.map((p, i) => {
        const done = store.isSolved('profiling', p.id);
        const prevDone = i === 0 || store.isSolved('profiling', PEOPLE[i - 1].id);
        const repaint = (id, m) => paint(id, m);
        if (done) {
          return h('div', { class: 'card stack ppa solved', 'data-person': p.id },
            header(p, i, h('span', { class: 'chip good' }, icon('check', 12), 'cracked')),
            h('div', { class: 'mask' }, ...Array.from(p.password).map((c) => h('b', { class: 'on' }, c))),
            justSolved === p.id ? h('div', { class: 'feedback good' }, msg) : null,
            h('div', { class: 'feedback good' }, h('strong', {}, 'Why it worked. '), p.lesson),
            justSolved === p.id && i + 1 < PEOPLE.length ? h('div', { class: 'feedback' }, `${PEOPLE[i + 1].name} is now unlocked.`) : null);
        }
        if (!prevDone) {
          return h('div', { class: 'card stack ppa locked', 'data-person': p.id },
            header(p, i, h('span', { class: 'chip' }, icon('lockclosed', 12), 'Locked')),
            h('p', { class: 'small muted' }, `Crack ${PEOPLE[i - 1].name}'s password to unlock this profile.`));
        }
        if (started.has(p.id)) {
          return h('div', { class: 'card stack ppa', 'data-person': p.id, 'data-open': '1' },
            header(p, i, h('span', { class: `chip ${p.tone}` }, p.level)), workspace(p, i, repaint));
        }
        const go = h('button', { class: 'btn primary block', type: 'button', 'data-start': p.id }, icon('radar', 16), "Crack this user's password");
        go.addEventListener('click', async () => {
          go.disabled = true;
          await withLoader(['Loading profiling lab...', 'Collecting public information...', 'Preparing the attack console...'], async () => {}, 1500, { spinner: true, name: 'PPA LAB' });
          started.add(p.id); paint();
        });
        return h('div', { class: 'card stack ppa', 'data-person': p.id },
          header(p, i, h('span', { class: `chip ${p.tone}` }, p.level)), profileCard(p), go);
      });
      list.replaceChildren(...cards);
      const focus = justSolved ? PEOPLE.findIndex((x) => x.id === justSolved) : -1;
      if (focus >= 0 && list.children[Math.min(focus + 1, PEOPLE.length - 1)]) list.children[Math.min(focus + 1, PEOPLE.length - 1)].scrollIntoView({ block: 'start', behavior: 'smooth' });
    }

    paint();
    root.append(h('div', { class: 'stack' },
      h('p', { class: 'muted' }, 'Real attackers study what a person shares online, then build guesses from it. Open each profile, read it, and work out the password. Every person here is fictional.'),
      list));
  },
};
