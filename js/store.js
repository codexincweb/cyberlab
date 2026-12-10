// Progress is always saved to localStorage first (fast, works offline). When a student is signed in,
// the session layer also syncs it to their account (see js/auth/session.js).
const GUEST_KEY = 'cyberlab.v1';
let KEY = GUEST_KEY;

const blank = () => ({ v: 1, xp: 0, spent: 0, name: '', labs: {}, badges: {}, streak: { count: 0, last: '' }, cert: null, onboarded: false });
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const clampInt = (n, lo, hi) => (Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.floor(n))) : lo);
export const cleanName = (n) => String(n == null ? '' : n).replace(/[<>\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);

// Used for both stored data and imported backups, so bad input can never break the app.
export function sanitize(raw) {
  const s = blank();
  if (!isObj(raw)) return s;
  s.xp = clampInt(raw.xp, 0, 1e6);
  s.spent = clampInt(raw.spent, 0, 1e6);
  s.name = typeof raw.name === 'string' ? raw.name.replace(/[<>]/g, '').slice(0, 40) : '';
  if (isObj(raw.labs)) {
    for (const [id, l] of Object.entries(raw.labs)) {
      if (!/^[a-z]{2,20}$/.test(id) || !isObj(l)) continue;
      const solved = {};
      if (isObj(l.solved)) for (const [k, v] of Object.entries(l.solved)) if (v === true && /^[\w-]{1,40}$/.test(k)) solved[k] = true;
      s.labs[id] = { solved, best: clampInt(l.best, 0, 100) };
    }
  }
  if (isObj(raw.badges)) for (const [k, v] of Object.entries(raw.badges)) if (v === true && /^[\w-]{1,30}$/.test(k)) s.badges[k] = true;
  if (isObj(raw.streak)) {
    s.streak.count = clampInt(raw.streak.count, 0, 10000);
    s.streak.last = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.streak.last)) ? raw.streak.last : '';
  }
  s.onboarded = raw.onboarded === true;
  if (isObj(raw.cert) && /^\d{4}-\d{2}-\d{2}$/.test(String(raw.cert.date)) && cleanName(raw.cert.name).length >= 2) {
    s.cert = { name: cleanName(raw.cert.name), date: raw.cert.date, xp: clampInt(raw.cert.xp, 0, 1e6) };
  }
  return s;
}

/** Combines two progress records without losing anything either side earned. */
export function mergeStates(a, b) {
  a = sanitize(a); b = sanitize(b);
  const m = blank();
  // XP is kept as earned-minus-spent, so hint costs survive a sync between devices.
  m.spent = Math.max(a.spent, b.spent);
  m.xp = Math.max(0, Math.max(a.xp + a.spent, b.xp + b.spent) - m.spent);
  m.name = a.name || b.name;
  for (const id of new Set([...Object.keys(a.labs), ...Object.keys(b.labs)])) {
    const la = a.labs[id] || { solved: {}, best: 0 };
    const lb = b.labs[id] || { solved: {}, best: 0 };
    m.labs[id] = { solved: { ...la.solved, ...lb.solved }, best: Math.max(la.best, lb.best) };
  }
  m.badges = { ...a.badges, ...b.badges };
  const later = a.streak.last > b.streak.last ? a.streak : b.streak.last > a.streak.last ? b.streak : (a.streak.count >= b.streak.count ? a.streak : b.streak);
  m.streak = { count: later.count, last: later.last };
  m.cert = a.cert && b.cert ? (a.cert.date <= b.cert.date ? a.cert : b.cert) : (a.cert || b.cert);
  m.onboarded = a.onboarded || b.onboarded;
  return m;
}

function readKey(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? sanitize(JSON.parse(raw)) : null;
  } catch { return null; /* private mode or corrupt data */ }
}

let state = readKey(KEY) || blank();

const listeners = new Set();
let saveHook = null;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
  if (saveHook) saveHook();
}
function emit() { listeners.forEach((fn) => fn(state)); }
function lab(id) { return (state.labs[id] ||= { solved: {}, best: 0 }); }
const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function touchStreak() {
  const now = new Date();
  const today = ymd(now);
  if (state.streak.last === today) return;
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  state.streak.count = state.streak.last === ymd(y) ? state.streak.count + 1 : 1;
  state.streak.last = today;
}

const RANKS = ['Rookie', 'Observer', 'Analyst', 'Defender', 'Hunter', 'Architect'];
// XP needed to reach each level. The last level is reached by finishing (almost) everything.
export const THRESHOLDS = [0, 80, 250, 480, 750, 1000];
export function levelInfo(xp) {
  let level = 1;
  THRESHOLDS.forEach((t, i) => { if (xp >= t) level = i + 1; });
  const maxed = level === THRESHOLDS.length;
  const lo = THRESHOLDS[level - 1];
  const hi = maxed ? lo : THRESHOLDS[level];
  return { level, rank: RANKS[level - 1], xp, lo, hi, maxed, pct: maxed ? 100 : Math.round(((xp - lo) / (hi - lo)) * 100) };
}

export const store = {
  get state() { return state; },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  level() { return levelInfo(state.xp); },
  isSolved(labId, itemId) { return !!(state.labs[labId] && state.labs[labId].solved[itemId]); },
  solvedCount(labId) { return state.labs[labId] ? Object.keys(state.labs[labId].solved).length : 0; },
  best(labId) { return state.labs[labId] ? state.labs[labId].best : 0; },
  /** Gives XP once per item. Returns the XP actually awarded (0 if already solved). */
  solve(labId, itemId, xp) {
    const l = lab(labId);
    if (l.solved[itemId]) return 0;
    l.solved[itemId] = true;
    state.xp += xp;
    touchStreak();
    save();
    emit();
    return xp;
  },
  /** Takes XP away (hints). Never goes below zero. Returns what was actually taken. */
  spend(n) {
    const d = Math.max(0, Math.min(Math.floor(n), state.xp));
    if (!d) return 0;
    state.xp -= d; state.spent += d;
    save(); emit();
    return d;
  },
  setBest(labId, pct) {
    const l = lab(labId);
    if (pct > l.best) l.best = clampInt(pct, 0, 100);
    touchStreak();
    save();
    emit();
  },
  hasBadge(id) { return !!state.badges[id]; },
  giveBadge(id) { state.badges[id] = true; save(); emit(); },
  setName(name) { state.name = cleanName(name); save(); emit(); },
  /** Issues (or re-names) the certificate. The issue date and XP are frozen the first time. */
  setCert(name) {
    const clean = cleanName(name);
    if (clean.length < 2) return null;
    state.cert = { name: clean, date: state.cert ? state.cert.date : ymd(new Date()), xp: state.cert ? state.cert.xp : state.xp };
    if (!state.name) state.name = clean;
    save();
    emit();
    return state.cert;
  },
  /** Switch to one signed-in student's own storage slot (so two accounts never share progress on a shared PC). */
  use(uid) {
    KEY = `cyberlab.u.${String(uid).replace(/[^\w-]/g, '').slice(0, 64)}`;
    state = readKey(KEY) || blank();
    emit();
  },
  peekGuest() { return readKey(GUEST_KEY); },
  clearGuest() { try { localStorage.removeItem(GUEST_KEY); } catch { /* ignore */ } },
  /** Replaces the current progress (used after a cloud merge). */
  replaceWith(next) { state = sanitize(next); save(); emit(); },
  onSave(fn) { saveHook = fn; },
  markOnboarded() { state.onboarded = true; save(); emit(); },
  exportJSON() { return JSON.stringify(state); },
  importJSON(text) {
    try {
      const next = sanitize(JSON.parse(text));
      state = next;
      save();
      emit();
      return true;
    } catch { return false; }
  },
  reset() { state = blank(); save(); emit(); },
};
