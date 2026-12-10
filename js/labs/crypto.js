import { h, icon } from '../ui.js';
import { award, spendXp } from '../game.js';
import { store } from '../store.js';
import { caesar, rot13, reverse, vigenere, b64encode, b64decode, hexEncode, hexDecode, binEncode, binDecode } from '../lib/ciphers.js';

export const PUZZLES = [
  { id: 'p1', title: 'Caesar\'s message', level: 'Easy', tone: 'good', xp: 15,
    story: 'Julius Caesar shifted every letter of his military messages by a fixed number. Find the shift and read the message.',
    build: () => caesar('Welcome, agent. The flag is CYBERLAB{caesar_was_a_roman}', 7),
    flag: 'CYBERLAB{caesar_was_a_roman}',
    hints: ['There are only 25 possible shifts. The toolbox can try them all.', 'The right shift turns the text into readable English.'],
    learn: 'A Caesar cipher has only 25 keys, so a computer breaks it instantly. Secret alphabets are not security.' },
  { id: 'p2', title: 'Not encryption', level: 'Easy', tone: 'good', xp: 15,
    story: 'This looks scrambled, but it is only an encoding that anybody can reverse.',
    build: () => b64encode('Base64 is not encryption. The flag is CYBERLAB{anyone_can_read_base64}'),
    flag: 'CYBERLAB{anyone_can_read_base64}',
    hints: ['Letters, digits, + and /, often ending in = signs: that is Base64.', 'Use "Base64 → text".'],
    learn: 'Encoding is a format change, not secrecy. There is no key, so anyone can reverse it. You will see Base64 in emails, tokens and URLs.' },
  { id: 'p3', title: 'Hexadecimal', level: 'Medium', tone: 'cyan', xp: 20,
    story: 'Pairs of characters from 0-9 and a-f. Each pair is one byte.',
    build: () => hexEncode('Hex is just another way to write bytes. Flag: CYBERLAB{two_hex_digits_make_one_byte}'),
    flag: 'CYBERLAB{two_hex_digits_make_one_byte}',
    hints: ['Use "Hex → text".'],
    learn: 'Hex is how people read raw bytes: packet dumps, hashes, colours and memory. Being fluent in it makes you faster at everything else.' },
  { id: 'p4', title: 'Binary', level: 'Medium', tone: 'cyan', xp: 20,
    story: 'Computers only see 0s and 1s. Groups of 8 bits make a byte, and a byte can be a letter.',
    build: () => binEncode('Computers think in binary. Flag: CYBERLAB{eight_bits_make_a_byte}'),
    flag: 'CYBERLAB{eight_bits_make_a_byte}',
    hints: ['Use "Binary → text". The groups are already separated into 8 bits.'],
    learn: 'Text, images and programs are all bytes underneath. Encodings like ASCII and UTF-8 are just agreed rules for turning bytes into characters.' },
  { id: 'p5', title: 'The repeating key', level: 'Hard', tone: 'warn', xp: 30,
    story: 'Caesar used one shift. Vigenère uses a whole key word, so the shift changes letter by letter. The key is the capital city of Niger State.',
    build: () => vigenere('Repeating keys beat Caesar, but not forever. The flag is CYBERLAB{vigenere_needs_a_good_key}', 'MINNA'),
    flag: 'CYBERLAB{vigenere_needs_a_good_key}',
    hints: ['The key is a 5-letter word: the capital of Niger State.', 'Type the key in the toolbox and press "Vigenère decode".'],
    learn: 'A short or guessable key makes patterns repeat, and the cipher falls to frequency analysis. Modern encryption such as AES uses long random keys and carefully studied designs.' },
  { id: 'p6', title: 'Layer cake (boss)', level: 'Boss', tone: 'bad', xp: 40,
    story: 'Someone stacked three encodings. Work from the outside in. Identify what each layer looks like before you decode it.',
    build: () => hexEncode(b64encode(rot13('FINAL BOSS: CYBERLAB{layers_are_not_security}'))),
    flag: 'CYBERLAB{layers_are_not_security}',
    hints: ['The outer layer is hex. Decode it first and look at what you get.', 'The result looks like Base64. Decode that next. You will get scrambled letters, then one more step.'],
    learn: 'Stacking weak encodings does not make strong encryption. Each layer is trivially reversible once recognised. Real security comes from keys, not from obscurity.' },
];

export default {
  id: 'crypto',
  title: 'Crypto Puzzles',
  tagline: 'Six capture-the-flag puzzles, from Caesar to a layered boss.',
  icon: 'lock',
  total: PUZZLES.length,
  render(root) {
    // ---- toolbox ----
    const input = h('textarea', { class: 'input', rows: '4', spellcheck: 'false', autocapitalize: 'none', placeholder: 'Paste or send ciphertext here…', 'aria-label': 'Toolbox input' });
    const out = h('pre', { class: 'cipher out' }, 'Output appears here.');
    const shift = h('input', { class: 'input num', type: 'number', value: '3', min: '-25', max: '25', 'aria-label': 'Caesar shift' });
    const key = h('input', { class: 'input num', style: { width: '120px' }, type: 'text', placeholder: 'Key', autocapitalize: 'none', spellcheck: 'false', 'aria-label': 'Vigenère key' });
    let outOk = false;

    function run(fn) {
      try {
        out.textContent = fn(input.value);
        out.className = 'cipher out';
        outOk = true;
      } catch (e) {
        out.textContent = e instanceof TypeError ? 'The result is not readable text, so that was probably the wrong decoder.' : (e.message || 'That did not work.');
        out.className = 'cipher out err';
        outOk = false;
      }
    }
    const op = (label, fn) => h('button', { class: 'btn small', type: 'button', onClick: () => run(fn) }, label);
    const toolbox = h('div', { class: 'card stack' },
      h('div', { class: 'eyebrow' }, 'Toolbox'),
      h('h2', {}, 'Your decoder kit'),
      input,
      h('div', { class: 'ops' },
        op('Base64 → text', b64decode), op('Hex → text', hexDecode), op('Binary → text', binDecode), op('ROT13', rot13), op('Reverse', reverse)),
      h('div', { class: 'row' },
        h('span', { class: 'small muted' }, 'Caesar shift'), shift,
        op('Decode', (t) => caesar(t, -parseInt(shift.value || '0', 10))),
        op('Try all 25', (t) => Array.from({ length: 25 }, (_, i) => `${String(i + 1).padStart(2, ' ')}: ${caesar(t, -(i + 1))}`).join('\n'))),
      h('div', { class: 'row' }, key, op('Vigenère decode', (t) => vigenere(t, key.value, true))),
      out,
      h('button', { class: 'btn small ghost', type: 'button', onClick: () => { if (outOk) input.value = out.textContent; } }, icon('refresh', 14), 'Use output as input'));

    // ---- puzzles ----
    const firstOpen = PUZZLES.findIndex((p) => !store.isSolved('crypto', p.id));
    const cards = PUZZLES.map((p, i) => {
      const cipher = p.build();
      let hints = 0;
      const solved = () => store.isSolved('crypto', p.id);
      const d = h('details', { class: 'puzzle' + (solved() ? ' solved' : '') });
      if (i === firstOpen) d.open = true;
      const mark = h('span', { class: 'chip good', hidden: !solved() }, icon('check', 12), 'solved');
      const hintBox = h('div', { class: 'stack' });
      const learn = h('div', { class: 'feedback good', hidden: !solved() }, h('strong', {}, 'Why it matters. '), p.learn);
      const fb = h('div', { class: 'feedback', hidden: true });
      const flagIn = h('input', { class: 'input', type: 'text', placeholder: 'CYBERLAB{...}', autocapitalize: 'none', spellcheck: 'false', 'aria-label': `Flag for puzzle ${i + 1}` });

      const hintBtn = h('button', { class: 'btn small ghost', type: 'button' }, 'Need a hint? (−5 XP each)');
      hintBtn.addEventListener('click', () => {
        if (hints >= p.hints.length) return;
        if (!store.isSolved('crypto', p.id)) spendXp(5);
        hintBox.append(h('div', { class: 'hint' }, p.hints[hints]));
        hints++;
        if (hints >= p.hints.length) hintBtn.hidden = true;
      });

      function check() {
        const guess = flagIn.value.trim().replace(/\s+/g, '').toUpperCase();
        if (guess === p.flag.toUpperCase()) {
          const got = award('crypto', p.id, p.xp);
          d.classList.add('solved');
          mark.hidden = false;
          learn.hidden = false;
          fb.hidden = false;
          fb.className = 'feedback good';
          fb.textContent = got ? `Flag captured! +${got} XP` : 'Flag captured. (XP was already awarded.)';
        } else {
          fb.hidden = false;
          fb.className = 'feedback bad';
          fb.textContent = 'Not the flag yet. Flags look like CYBERLAB{some_words_here}. Decode the whole message and copy the flag exactly.';
        }
      }
      flagIn.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') check(); });

      d.append(
        h('summary', {}, h('span', { class: 'chip' }, `#${i + 1}`), h('span', { class: 'grow' }, p.title), h('span', { class: `chip ${p.tone}` }, p.level), mark),
        h('div', { class: 'inner' },
          h('p', { class: 'muted' }, p.story),
          h('pre', { class: 'cipher' }, cipher),
          h('div', { class: 'row' },
            h('button', { class: 'btn small', type: 'button', onClick: () => { input.value = cipher; input.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }, 'Send to toolbox'),
            hintBtn),
          hintBox,
          h('div', { class: 'row' }, h('div', { class: 'grow' }, flagIn), h('button', { class: 'btn primary', type: 'button', onClick: check }, icon('flag', 16), 'Submit')),
          fb, learn));
      return d;
    });

    root.append(h('div', { class: 'stack' },
      h('p', { class: 'muted' }, 'Each puzzle hides a flag in the form CYBERLAB{…}. Send the ciphertext to the toolbox, decode it, and submit the flag. Hints cost XP, so try first.'),
      toolbox, ...cards));
  },
};
