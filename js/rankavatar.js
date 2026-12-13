// One avatar per rank, used as the student's profile picture. Static, trusted markup (no user data goes in here).
// Stars sit under the avatar: Rookie has none lit, each level lights one more, and the Architect has all five.
export const RANK_NAMES = ['Rookie', 'Observer', 'Analyst', 'Defender', 'Hunter', 'Architect'];
export const RANK_COLORS = ['#94a3b8', '#38bdf8', '#a78bfa', '#34d399', '#fb923c', '#fbbf24'];

const HOOD = 'M22 62C19 30 34 12 50 12C66 12 81 30 78 62C71 53 62 49 50 49C38 49 29 53 22 62Z';
const SHOULDERS = 'M8 100C10 76 28 66 50 66C72 66 90 76 92 100Z';
const FACE = '<ellipse cx="50" cy="52" rx="17" ry="14" fill="#070d18"/>';

function art(level) {
  const c = RANK_COLORS[level - 1];
  const base = (hood, trim) => `<path d="${SHOULDERS}" fill="${hood}"/><path d="M36 68L50 80L64 68" fill="none" stroke="${trim}" stroke-width="2.5" stroke-linecap="round"/><path d="${HOOD}" fill="${hood}"/>${FACE}`;
  switch (level) {
    case 1: // Rookie: plain grey hoodie, two small eyes, a learner tag
      return `${base('#475569', '#94a3b8')}<rect x="41" y="49" width="6" height="5" rx="2" fill="#e2e8f0"/><rect x="53" y="49" width="6" height="5" rx="2" fill="#e2e8f0"/><rect x="40" y="82" width="20" height="11" rx="3" fill="#94a3b8"/><path d="M44 86h12M44 89.5h8" stroke="#334155" stroke-width="2" stroke-linecap="round"/>`;
    case 2: // Observer: a visor with one watching eye
      return `${base('#0e3a5c', '#38bdf8')}<rect x="32" y="46" width="36" height="12" rx="6" fill="#06192b" stroke="#38bdf8" stroke-width="2"/><circle cx="50" cy="52" r="4.2" fill="#7dd3fc"/><circle cx="50" cy="52" r="1.8" fill="#06192b"/><path d="M14 22l8 4M86 22l-8 4M50 4v8" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>`;
    case 3: // Analyst: round glasses and a magnifier
      return `${base('#3b2a73', '#a78bfa')}<circle cx="42" cy="52" r="7" fill="#1e1546" stroke="#c4b5fd" stroke-width="2.4"/><circle cx="58" cy="52" r="7" fill="#1e1546" stroke="#c4b5fd" stroke-width="2.4"/><path d="M49 52h2" stroke="#c4b5fd" stroke-width="2.4"/><circle cx="42" cy="52" r="2.4" fill="#ddd6fe"/><circle cx="58" cy="52" r="2.4" fill="#ddd6fe"/><circle cx="74" cy="80" r="9" fill="rgba(196,181,253,.22)" stroke="#ddd6fe" stroke-width="3"/><path d="M80.5 86.5L90 96" stroke="#ddd6fe" stroke-width="4" stroke-linecap="round"/>`;
    case 4: // Defender: helmet and a shield on the chest
      return `${base('#0f4d3a', '#34d399')}<path d="M24 47C23 24 34 11 50 11C66 11 77 24 76 47L68 43C64 31 58 26 50 26C42 26 36 31 32 43Z" fill="#34d399"/><path d="M50 11v15" stroke="#065f46" stroke-width="3"/><rect x="39" y="50" width="6" height="4" rx="1.5" fill="#d1fae5"/><rect x="55" y="50" width="6" height="4" rx="1.5" fill="#d1fae5"/><path d="M50 74l14 5v9c0 7-6 11-14 14c-8-3-14-7-14-14v-9z" fill="#34d399" stroke="#d1fae5" stroke-width="2"/><path d="M44 87l4.5 4.5L57 83" fill="none" stroke="#064e3b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 5: // Hunter: sharp hood, red slit eyes, crosshair
      return `<circle cx="50" cy="50" r="40" fill="none" stroke="#fb923c" stroke-width="1.6" opacity=".55"/><path d="M50 2v18M50 80v18M2 50h18M80 50h18" stroke="#fb923c" stroke-width="1.6" opacity=".55"/>${base('#5a2410', '#fb923c')}<path d="M40 18L50 2L60 18Z" fill="#5a2410"/><path d="M38 50l9 3-9 2zM62 50l-9 3 9 2z" fill="#ff4d2e"/><circle cx="43" cy="52.5" r="9" fill="#ff4d2e" opacity=".14"/><circle cx="57" cy="52.5" r="9" fill="#ff4d2e" opacity=".14"/><path d="M36 82l28 0M42 87l16 0" stroke="#fb923c" stroke-width="2.4" stroke-linecap="round"/>`;
    default: // Architect: crown, gold trim, blueprint grid and a star
      return `<g stroke="#fbbf24" stroke-width=".8" opacity=".3"><path d="M0 25h100M0 50h100M0 75h100M25 0v100M50 0v100M75 0v100"/></g><circle cx="50" cy="50" r="45" fill="none" stroke="#fde68a" stroke-width="1.4" stroke-dasharray="3 4" opacity=".7"/>${base('#4a3608', '#fbbf24')}<path d="M26 56C24 40 30 30 36 25M74 56C76 40 70 30 64 25" fill="none" stroke="#fbbf24" stroke-width="2.4" stroke-linecap="round"/><path d="M30 26L34 8L42 18L50 4L58 18L66 8L70 26Z" fill="#fbbf24" stroke="#fde68a" stroke-width="1.6" stroke-linejoin="round"/><circle cx="50" cy="12" r="2" fill="#fff7d6"/><rect x="36" y="49" width="28" height="7" rx="3.5" fill="#1a1204" stroke="#fbbf24" stroke-width="1.6"/><circle cx="44" cy="52.5" r="1.9" fill="#fde68a"/><circle cx="56" cy="52.5" r="1.9" fill="#fde68a"/><path d="M50 74l2.6 5.4 5.9.9-4.3 4.2 1 5.9L50 87.5l-5.2 2.9 1-5.9-4.3-4.2 5.9-.9z" fill="#fbbf24" stroke="#fff7d6" stroke-width="1.2" stroke-linejoin="round"/>`;
  }
}

const STAR = 'M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z';

/** Five stars. `lit` of them are gold. */
export function stars(lit, size = 14) {
  const s = document.createElement('span');
  s.className = 'stars';
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', `${lit} of 5 stars`);
  s.innerHTML = Array.from({ length: 5 }, (_, i) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${STAR}" class="${i < lit ? 'sl' : 'sd'}"/></svg>`).join('');
  return s;
}

/** The round profile picture for a level (1 to 6). */
export function rankAvatar(level, size = 64) {
  const lv = Math.min(6, Math.max(1, Math.floor(Number(level)) || 1));
  const s = document.createElement('span');
  s.className = `ravatar r${lv}`;
  s.style.width = s.style.height = `${size}px`;
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', `${RANK_NAMES[lv - 1]} avatar`);
  s.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="rg${lv}" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="${RANK_COLORS[lv - 1]}" stop-opacity=".38"/><stop offset="1" stop-color="#050a14"/></radialGradient></defs><rect width="100" height="100" fill="url(#rg${lv})"/>${art(lv)}</svg>`;
  return s;
}

/** Avatar with its stars underneath, and optionally the rank name. */
export function rankBadge(level, size = 64, { name = false } = {}) {
  const lv = Math.min(6, Math.max(1, Math.floor(Number(level)) || 1));
  const w = document.createElement('span');
  w.className = 'rbadge';
  w.append(rankAvatar(lv, size), stars(lv - 1, Math.max(10, Math.round(size / 6))));
  if (name) { const n = document.createElement('b'); n.className = 'rname mono'; n.textContent = RANK_NAMES[lv - 1]; n.style.color = RANK_COLORS[lv - 1]; w.append(n); }
  return w;
}
