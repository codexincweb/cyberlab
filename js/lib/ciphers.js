// Classic encodings and ciphers used by the Crypto Puzzles lab. Pure functions, no DOM.

export function caesar(text, shift) {
  const k = ((shift % 26) + 26) % 26;
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + k) % 26) + base);
  });
}
export const rot13 = (t) => caesar(t, 13);
export const reverse = (t) => Array.from(t).reverse().join('');

/** Vigenere over letters only; the key advances only on letters. */
export function vigenere(text, key, decrypt = false) {
  const ks = key.toUpperCase().replace(/[^A-Z]/g, '');
  if (!ks) return text;
  let i = 0;
  return text.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    const shift = ks.charCodeAt(i++ % ks.length) - 65;
    const k = decrypt ? 26 - shift : shift;
    return String.fromCharCode(((c.charCodeAt(0) - base + k) % 26) + base);
  });
}

const te = new TextEncoder();
const td = new TextDecoder('utf-8', { fatal: true });
const bytesToText = (bytes) => td.decode(bytes);

export function b64encode(text) {
  let bin = '';
  for (const b of te.encode(text)) bin += String.fromCharCode(b);
  return btoa(bin);
}
export function b64decode(text) {
  const clean = text.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 === 1) throw new Error('That does not look like valid Base64.');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytesToText(bytes);
}

export function hexEncode(text) {
  return Array.from(te.encode(text), (b) => b.toString(16).padStart(2, '0')).join(' ');
}
export function hexDecode(text) {
  const clean = text.replace(/0x/gi, '').replace(/[\s,:-]+/g, '');
  if (!clean || clean.length % 2 || /[^0-9a-f]/i.test(clean)) throw new Error('That does not look like valid hex (pairs of 0-9 and a-f).');
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return bytesToText(bytes);
}

export function binEncode(text) {
  return Array.from(te.encode(text), (b) => b.toString(2).padStart(8, '0')).join(' ');
}
export function binDecode(text) {
  const clean = text.replace(/\s+/g, '');
  if (!clean || clean.length % 8 || /[^01]/.test(clean)) throw new Error('Binary should be groups of 8 digits (0 and 1).');
  const bytes = new Uint8Array(clean.length / 8);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(clean.slice(i * 8, i * 8 + 8), 2);
  return bytesToText(bytes);
}
