// Builds a targeted wordlist from facts about a person (the same idea as tools such as CUPP).
// Pure functions, so they can be tested without a browser.
import { sha256 } from './sha256.js';

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
const leet = (s) => s.replace(/a/gi, '@').replace(/e/gi, '3').replace(/i/gi, '1').replace(/o/gi, '0').replace(/s/gi, '$');
const SEPS = ['', '@', '_', '#', '!', '.', '-'];
const PAIR_SEPS = ['', '_', '@', '.', '-', '!', '#'];
const TAILS = ['', '!', '123'];
export const MAX_CANDIDATES = 120000;

export function parseInput(text) {
  const parts = String(text || '').split(/[\s,;]+/).map((x) => x.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean).slice(0, 14);
  const words = []; const nums = [];
  for (const x of parts) (/^\d+$/.test(x) ? nums : words).push(x.slice(0, 20));
  return { words: [...new Set(words.map((w) => w.toLowerCase()))], nums: [...new Set(nums)].slice(0, 8) };
}

export function* candidates(words, nums) {
  const vars = (w) => [...new Set([w.toLowerCase(), cap(w), w.toUpperCase(), leet(w), cap(leet(w))])];
  const lite = (w) => [...new Set([w.toLowerCase(), cap(w)])];
  let n = 0;
  const out = function* (s) { for (const t of TAILS) { if (n >= MAX_CANDIDATES) return; n++; yield s + t; } };
  for (const w of words) {
    for (const v of vars(w)) {
      yield* out(v);
      for (const num of nums) for (const sep of SEPS) { yield* out(v + sep + num); yield* out(num + sep + v); }
    }
  }
  for (const a of words) for (const b of words) {
    if (a === b) continue;
    for (const va of lite(a)) for (const vb of lite(b)) for (const sep of PAIR_SEPS) {
      yield* out(va + sep + vb);
      for (const num of nums) for (const s2 of ['', ...PAIR_SEPS.slice(1)]) { yield* out(va + sep + vb + s2 + num); }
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
