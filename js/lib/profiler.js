// Builds a targeted wordlist from facts about a person (the same idea as tools such as CUPP).
// Pure functions, so they can be tested without a browser.
import { sha256 } from './sha256.js';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
const leet = (s) => s.replace(/a/gi, '@').replace(/e/gi, '3').replace(/i/gi, '1').replace(/o/gi, '0').replace(/s/gi, '$');
const SEPS = ['', '@', '_', '#', '!', '.', '-'];
const PAIR_SEPS = ['', '_', '@', '.', '-', '!', '#'];
const TAILS = ['', '!', '123'];
export const MAX_CANDIDATES = 150000;
export const MAX_TOKENS = 7;
const SYMS = ['@', '_', '!', '.', '-', '#'];

export function parseInput(text) {
  const parts = String(text || '').split(/[\s,;]+/).map((x) => x.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean).slice(0, MAX_TOKENS);
  const words = []; const nums = [];
  for (const x of parts) (/^\d+$/.test(x) ? nums : words).push(x.slice(0, 20));
  return { words: [...new Set(words.map((w) => w.toLowerCase()))], nums: [...new Set(nums)].slice(0, 8) };
}

// Ways to write a word: all lower case, first word capitalised, every word capitalised,
// or every word capitalised with short ones (initials such as "ph") in capitals.
const CAP_MODES = [
  (w, i) => w.toLowerCase(),
  (w, i) => (i === 0 ? cap(w) : w.toLowerCase()),
  (w) => cap(w),
  (w) => (w.length <= 2 ? w.toUpperCase() : cap(w)),
];

export function* candidates(words, nums) {
  const vars = (w) => [...new Set([w.toLowerCase(), cap(w), w.toUpperCase(), leet(w), cap(leet(w))])];
  let n = 0;
  // one word on its own, with an ending
  for (const w of words) for (const v of vars(w)) for (const t of TAILS) { if (n++ >= MAX_CANDIDATES) return; yield v + t; }
  // two to four pieces (words and numbers) in any order, joined with nothing, one symbol, or the same symbol everywhere
  const toks = [...words.map((t) => ({ t, w: true })), ...nums.map((t) => ({ t, w: false }))];
  const used = new Array(toks.length).fill(false);
  function* perms(len, cur) {
    if (cur.length === len) { yield cur.slice(); return; }
    for (let i = 0; i < toks.length; i++) { if (used[i]) continue; used[i] = true; cur.push(toks[i]); yield* perms(len, cur); cur.pop(); used[i] = false; }
  }
  for (let len = 2; len <= Math.min(4, toks.length); len++) {
    for (const seq of perms(len, [])) {
      const junctions = len - 1;
      const seps = [new Array(junctions).fill('')];
      for (const sy of SYMS) {
        for (let j = 0; j < junctions; j++) { const a = new Array(junctions).fill(''); a[j] = sy; seps.push(a); }
        if (junctions > 1) seps.push(new Array(junctions).fill(sy));
      }
      for (const mode of CAP_MODES) {
        let wi = 0;
        const parts = seq.map((x) => (x.w ? mode(x.t, wi++) : x.t));
        for (const sp of seps) {
          if (n++ >= MAX_CANDIDATES) return;
          let out = parts[0];
          for (let k = 1; k < parts.length; k++) out += sp[k - 1] + parts[k];
          yield out;
        }
      }
    }
  }
}

/** Tries each candidate against a SHA-256 hash. Async in chunks so the page never freezes. */
export async function crack(hash, words, nums, onProgress) {
  let tried = 0;
  const t0 = Date.now();
  for (const c of candidates(words, nums)) {
    tried++;
    if (sha256(c) === hash) return { found: c, tried, ms: Date.now() - t0 };
    if (tried % 4000 === 0) { if (onProgress) onProgress(tried); await new Promise((r) => setTimeout(r, 0)); }
  }
  return { found: null, tried, ms: Date.now() - t0 };
}
export const countCandidates = (words, nums) => { let n = 0; for (const _ of candidates(words, nums)) n++; return n; };

/** Which positions of the password are given away by a guess: any run of 4+ characters that really appears in it. */
export function matchMask(password, guess, minRun = 4) {
  const pw = String(password).toLowerCase(); const g = String(guess).toLowerCase();
  const out = new Array(pw.length).fill(false);
  for (let a = 0; a < pw.length; a++) for (let b = 0; b < g.length; b++) {
    let k = 0;
    while (a + k < pw.length && b + k < g.length && pw[a + k] === g[b + k]) k++;
    if (k >= minRun) for (let i = 0; i < k; i++) out[a + i] = true;
  }
  return out;
}
export const maskText = (password, mask) => Array.from(password).map((c, i) => (mask[i] ? c : '*')).join('');

/** Positional match: every character you typed that is correct at its own place is flagged. */
export function matchPositions(password, guess) {
  const g = String(guess || '').toLowerCase(); const p = String(password).toLowerCase();
  return Array.from(p, (c, i) => g[i] === c);
}
