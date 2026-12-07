// ASCII helpers for the Learn section. Pure functions, no DOM.

// Printable ASCII is 95 characters: 26 + 26 + 10 + 32 symbols + the space.
export const SETS = { lower: 26, upper: 26, digits: 10, symbols: 33 };

export function kindOf(code) {
  if (code < 32 || code === 127) return 'control';
  if (code === 32) return 'space';
  if (code >= 48 && code <= 57) return 'digit';
  if (code >= 65 && code <= 90) return 'uppercase';
  if (code >= 97 && code <= 122) return 'lowercase';
  if (code <= 126) return 'symbol';
  return 'non-ASCII';
}

const enc = new TextEncoder();

/** One row per character: code in decimal, hex and binary, plus its kind. */
export function describe(text, limit = 16) {
  return Array.from(text).slice(0, limit).map((ch) => {
    const code = ch.codePointAt(0);
    return {
      ch,
      code,
      hex: code.toString(16).toUpperCase().padStart(2, '0'),
      bin: code.toString(2).padStart(8, '0'),
      kind: kindOf(code),
      bytes: enc.encode(ch).length,
    };
  });
}

export function poolSize(opts) {
  return (opts.lower ? SETS.lower : 0) + (opts.upper ? SETS.upper : 0) + (opts.digits ? SETS.digits : 0) + (opts.symbols ? SETS.symbols : 0);
}

export const keyspaceBits = (pool, len) => (pool > 1 ? len * Math.log2(pool) : 0);

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = (n) => String(n).split('').map((d) => SUP[d]).join('');

/** 2^bits written like "2.1 × 10¹¹" (or a plain number when it is small). */
export function formatPow10(bits) {
  const l = bits * Math.log10(2);
  let exp = Math.floor(l);
  let mant = 10 ** (l - exp);
  if (exp < 6) return Math.round(2 ** bits).toLocaleString('en-US');
  if (mant >= 9.95) { mant = 1; exp += 1; }
  return `${mant.toFixed(1)} × 10${sup(exp)}`;
}

/** Bijective counting: 0 -> "a", 25 -> "z", 26 -> "aa" ... exactly how an odometer-style brute force walks. */
export function nthGuess(n, charset) {
  const k = charset.length;
  let s = '';
  let v = n + 1;
  while (v > 0) {
    v -= 1;
    s = charset[v % k] + s;
    v = Math.floor(v / k);
  }
  return s;
}

/** Inverse of nthGuess. Returns -1 if the text uses a character outside the charset. */
export function guessIndex(text, charset) {
  const k = charset.length;
  let idx = 0;
  for (const ch of text) {
    const p = charset.indexOf(ch);
    if (p < 0) return -1;
    idx = idx * k + (p + 1);
  }
  return idx - 1;
}

/** How many guesses exist with 1..len characters. */
export function guessCount(k, len) {
  let total = 0;
  for (let i = 1; i <= len; i++) total += k ** i;
  return total;
}
