// Squad crests: a squad designs its own emblem from a frame, an emblem, a pattern and two colours.
// The same file is used by the server to check a crest and by the app to draw it.
// A crest is stored as five small numbers, e.g. "3.1.0.8.2" (emblem.frame.colour.accent.pattern).
export const COLORS = ['#38bdf8', '#a78bfa', '#34d399', '#fb923c', '#fbbf24', '#f472b6', '#f87171', '#2dd4bf', '#818cf8', '#a3e635', '#e2e8f0', '#94a3b8'];

// need = number of battles the squad must have won before it can use the item.
export const EMBLEMS = [
  { name: 'Shield', need: 0, d: 'M12 4 6 6.5v5c0 3.6 2.4 6.2 6 7.5 3.6-1.3 6-3.9 6-7.5v-5L12 4Z' },
  { name: 'Lock', need: 0, d: 'M7 11h10v8H7zM9 11V8a3 3 0 0 1 6 0v3M12 14v2' },
  { name: 'Bolt', need: 0, d: 'M13 3 6 13h5l-1 8 7-10h-5l1-8Z' },
  { name: 'Eye', need: 0, d: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z' },
  { name: 'Skull', need: 0, d: 'M12 4a7 7 0 0 0-7 7c0 2 .8 3.4 2 4.4V19h10v-3.6c1.2-1 2-2.4 2-4.4a7 7 0 0 0-7-7ZM9 11h.01M15 11h.01M10 19v-2M14 19v-2' },
  { name: 'Key', need: 0, d: 'M8 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 12h9M18 12v3M21 12v2' },
  { name: 'Bug', need: 0, d: 'M9 7a3 3 0 0 1 6 0v1H9V7ZM7 11h10v3a5 5 0 0 1-10 0v-3ZM4 11l3 1M20 11l-3 1M4 18l3-2M20 18l-3-2M12 8v12' },
  { name: 'Radar', need: 0, d: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 12 18 6' },
  { name: 'Wolf', need: 1, d: 'M4 4l4 3h8l4-3v8c0 4-3.5 7-8 8-4.5-1-8-4-8-8V4ZM9 12h2M13 12h2M11 16h2' },
  { name: 'Chip', need: 1, d: 'M7 7h10v10H7zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4' },
  { name: 'Flame', need: 2, d: 'M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9Z' },
  { name: 'Crown', need: 3, d: 'M4 17 3 7l5 4 4-6 4 6 5-4-1 10H4ZM4 20h16' },
];
export const FRAMES = [
  { name: 'Shield', need: 0, d: 'M24 3 6 9v14c0 11 7 18 18 22 11-4 18-11 18-22V9L24 3Z' },
  { name: 'Circle', need: 0, d: 'M24 3a21 21 0 1 0 0 42 21 21 0 0 0 0-42Z' },
  { name: 'Hexagon', need: 0, d: 'M24 3 42 13.5v21L24 45 6 34.5v-21L24 3Z' },
  { name: 'Square', need: 0, d: 'M10 4h28a6 6 0 0 1 6 6v28a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V10a6 6 0 0 1 6-6Z' },
  { name: 'Diamond', need: 1, d: 'M24 2 46 24 24 46 2 24 24 2Z' },
  { name: 'Octagon', need: 2, d: 'M16 3h16l13 13v16L32 45H16L3 32V16L16 3Z' },
];
export const PATTERNS = [
  { name: 'Plain', need: 0, d: '' },
  { name: 'Stripes', need: 0, d: 'M0 12 12 0M0 24 24 0M0 36 36 0M0 48 48 0M12 48 48 12M24 48 48 24M36 48 48 36' },
  { name: 'Dots', need: 0, d: 'M12 12h.01M24 12h.01M36 12h.01M12 24h.01M24 24h.01M36 24h.01M12 36h.01M24 36h.01M36 36h.01', dots: true },
  { name: 'Grid', need: 0, d: 'M16 0v48M32 0v48M0 16h48M0 32h48' },
  { name: 'Circuit', need: 1, d: 'M0 14h14v10h12v10h22M10 48V34h10M34 0v12h14' },
  { name: 'Rays', need: 2, d: 'M24 24V0M24 24h24M24 24v24M24 24H0M24 24 44 4M24 24l20 20M24 24 4 44M24 24 4 4' },
];

const clamp = (v, n) => { const x = Number(v); return Number.isInteger(x) && x >= 0 && x < n ? x : 0; };

/** Reads a crest string. Anything odd becomes the plain default, so a bad value can never break the page. */
export function parseCrest(str, fallbackColor) {
  const p = String(str || '').split('.');
  if (p.length !== 5 || p.some((x) => !/^\d{1,2}$/.test(x))) {
    const c = COLORS.indexOf(fallbackColor); return { e: 0, f: 0, c: c < 0 ? 0 : c, a: 10, p: 0 };
  }
  return { e: clamp(p[0], EMBLEMS.length), f: clamp(p[1], FRAMES.length), c: clamp(p[2], COLORS.length), a: clamp(p[3], COLORS.length), p: clamp(p[4], PATTERNS.length) };
}
export const crestString = (c) => `${c.e}.${c.f}.${c.c}.${c.a}.${c.p}`;
export const crestColor = (c) => COLORS[c.c];

/** Items the squad may not use yet, given the battles it has won. */
export function lockedItems(c, wins) {
  const out = [];
  if (EMBLEMS[c.e].need > wins) out.push('emblem');
  if (FRAMES[c.f].need > wins) out.push('frame');
  if (PATTERNS[c.p].need > wins) out.push('pattern');
  return out;
}

let uid = 0;
/** The crest as an SVG string. Every number comes from the lists above, so nothing here is user text. */
export function crestSvg(str, fallbackColor, size = 48) {
  const c = parseCrest(str, fallbackColor);
  const id = `cr${++uid}`; const main = COLORS[c.c]; const acc = COLORS[c.a];
  const pat = PATTERNS[c.p];
  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" role="img" aria-label="Squad crest" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="${id}"><path d="${FRAMES[c.f].d}"/></clipPath></defs>`
    + `<path d="${FRAMES[c.f].d}" fill="${main}" fill-opacity="0.2"/>`
    + (pat.d ? `<g clip-path="url(#${id})"><path d="${pat.d}" fill="none" stroke="${main}" stroke-opacity="0.45" stroke-width="${pat.dots ? 3.4 : 1.6}" stroke-linecap="round"/></g>` : '')
    + `<path d="${FRAMES[c.f].d}" fill="none" stroke="${main}" stroke-width="2.6" stroke-linejoin="round"/>`
    + `<g transform="translate(12 12)"><path d="${EMBLEMS[c.e].d}" fill="none" stroke="${acc}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
}
