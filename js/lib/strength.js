// A small, honest password-strength estimator (a tiny cousin of zxcvbn).
// It only knows a few hundred words, so real attackers will do BETTER than this
// on dictionary-style passwords. Treat results as a teaching estimate.
import { COMMON_LIST, WORDS } from '../data/wordlists.js';

const COMMON = new Map(COMMON_LIST.map((w, i) => [w, i]));
const DICT = new Set(WORDS);
const WORD_BITS = 12.9; // log2(7776), like a 7,776-word Diceware list
const WALKS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890', 'abcdefghijklmnopqrstuvwxyz'];

export const ATTACKS = [
  { id: 'online', label: 'Website login with lockouts (about 10 guesses/sec)', rate: 10 },
  { id: 'slow', label: 'Stolen database, slow hash such as bcrypt (about 10,000/sec)', rate: 1e4 },
  { id: 'fast', label: 'Stolen database, fast hash on a GPU rig (about 10 billion/sec)', rate: 1e10 },
];

const LEET = { '@': 'a', 4: 'a', 3: 'e', 1: 'i', '!': 'i', 0: 'o', $: 's', 5: 's', 7: 't', 8: 'b' };
const deleet = (s) => s.replace(/[@43!1$0578]/g, (c) => LEET[c] || c);

function poolSize(pw) {
  let n = 0;
  if (/[a-z]/.test(pw)) n += 26;
  if (/[A-Z]/.test(pw)) n += 26;
  if (/[0-9]/.test(pw)) n += 10;
  if (/[ -/:-@[-`{-~]/.test(pw)) n += 33;
  if (/[^\x00-\x7f]/.test(pw)) n += 100;
  return Math.max(n, 10);
}

function walkLen(lower, i) {
  let best = 0;
  for (const w of WALKS) {
    for (const s of [w, [...w].reverse().join('')]) {
      let len = 0;
      const start = s.indexOf(lower[i]);
      if (start < 0) continue;
      while (i + len < lower.length && start + len < s.length && s[start + len] === lower[i + len]) len++;
      best = Math.max(best, len);
    }
  }
  return best >= 3 ? best : 0;
}

export function analyzePassword(pw) {
  const lower = pw.toLowerCase();
  const norm = deleet(lower);
  if (COMMON.has(lower) || COMMON.has(norm)) {
    const rank = COMMON.has(lower) ? COMMON.get(lower) : COMMON.get(norm);
    return { bits: Math.max(1, Math.log2(rank + 2)), tokens: [{ text: pw, type: 'common' }], common: true };
  }
  const pool = Math.log2(poolSize(pw));
  // Long runs of letters are probably words we do not know, so they are charged
  // conservatively (about 3.2 bits per letter) instead of as fully random.
  const runLen = new Array(pw.length).fill(0);
  for (let s = 0; s < pw.length;) {
    if (/[a-z]/i.test(pw[s])) {
      let e = s;
      while (e < pw.length && /[a-z]/i.test(pw[e])) e++;
      for (let k = s; k < e; k++) runLen[k] = e - s;
      s = e;
    } else s++;
  }
  const tokens = [];
  let bits = 0;
  let i = 0;
  const push = (text, type) => {
    const last = tokens[tokens.length - 1];
    if (last && last.type === type && (type === 'rand' || type === 'repeat')) last.text += text;
    else tokens.push({ text, type });
  };
  while (i < pw.length) {
    let wl = 0;
    for (let len = Math.min(12, pw.length - i); len >= 4; len--) {
      if (DICT.has(norm.slice(i, i + len)) || COMMON.has(norm.slice(i, i + len))) { wl = len; break; }
    }
    if (wl) {
      const piece = pw.slice(i, i + wl);
      bits += WORD_BITS + (/[A-Z]/.test(piece) ? 1.5 : 0) + (piece.toLowerCase() !== norm.slice(i, i + wl) ? 2 : 0);
      push(piece, 'word');
      i += wl;
      continue;
    }
    const year = /^(19[5-9]\d|20[0-3]\d)/.exec(pw.slice(i));
    if (year) { bits += 6; push(year[0], 'year'); i += 4; continue; }
    const wk = walkLen(lower, i);
    if (wk) { bits += 3 + Math.log2(wk); push(pw.slice(i, i + wk), 'seq'); i += wk; continue; }
    if (i > 0 && pw[i] === pw[i - 1]) { bits += 1; push(pw[i], 'repeat'); i++; continue; }
    const prev = tokens[tokens.length - 1];
    if (prev && prev.type === 'word' && /[^a-z0-9]/i.test(pw[i])) { bits += 2; push(pw[i], 'sep'); i++; continue; }
    bits += runLen[i] >= 5 ? Math.min(pool, 3.2) : pool;
    push(pw[i], 'rand');
    i++;
  }
  return { bits: Math.round(bits * 10) / 10, tokens, common: false };
}

/** Average seconds to find the password: half the search space / guesses per second. */
export const secondsToCrack = (bits, rate) => 2 ** (bits - 1) / rate;

const plural = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`;
export function humanTime(sec) {
  if (sec < 0.001) return 'instantly';
  if (sec < 1) return 'under a second';
  if (sec < 60) return plural(Math.round(sec), 'second');
  const min = sec / 60;
  if (min < 60) return plural(Math.round(min), 'minute');
  const hr = min / 60;
  if (hr < 24) return plural(Math.round(hr), 'hour');
  const day = hr / 24;
  if (day < 30) return plural(Math.round(day), 'day');
  if (day < 365) return plural(Math.round(day / 30.4), 'month');
  const yr = day / 365;
  if (yr < 1000) return plural(Math.round(yr), 'year');
  if (yr < 1e6) return `${Math.round(yr / 1e3)} thousand years`;
  if (yr < 1e9) return `${Math.round(yr / 1e6)} million years`;
  if (yr < 1e12) return `${Math.round(yr / 1e9)} billion years`;
  return 'trillions of years';
}

export function rating(bits) {
  if (bits < 30) return { label: 'Very weak', tone: 'bad' };
  if (bits < 45) return { label: 'Weak', tone: 'bad' };
  if (bits < 55) return { label: 'Fair', tone: 'warn' };
  if (bits < 60) return { label: 'Good', tone: 'warn' };
  if (bits < 80) return { label: 'Strong', tone: 'good' };
  return { label: 'Excellent', tone: 'good' };
}
