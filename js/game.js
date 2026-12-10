import { store } from './store.js';
import { toast } from './ui.js';
import { BADGES } from './badges.js';

let labs = [];
export const registerLabs = (list) => { labs = list; };

/** True once every challenge in every lab has been solved. This unlocks the certificate. */
export const labsDone = () => labs.length > 0 && labs.every((l) => store.solvedCount(l.id) >= l.total);
export const labsLeft = () => labs.filter((l) => store.solvedCount(l.id) < l.total);

export function checkBadges() {
  for (const b of BADGES) {
    if (!store.hasBadge(b.id) && b.test(store.state, labs)) {
      store.giveBadge(b.id);
      toast(`Badge unlocked: ${b.name}`, 'badge');
      if (b.id === 'all') toast('Certificate unlocked! Tap to claim it', 'badge', '#/certificate');
    }
  }
}

/** Give XP for an item, once. Replaying a solved item is free practice. */
export function award(labId, itemId, xp) {
  const got = store.solve(labId, itemId, xp);
  if (got) toast(`+${got} XP`, 'xp');
  checkBadges();
  return got;
}

/** Takes XP for a hint, right away. */
export function spendXp(n) {
  const d = store.spend(n);
  if (d) toast(`−${d} XP`, 'xp');
  return d;
}

/** Record a session score (0-100) for a lab. */
export function finish(labId, pct) {
  store.setBest(labId, pct);
  checkBadges();
}
