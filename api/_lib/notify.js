// Creates an in-app notification and, if the student turned push on, wakes their phone.
import { repo } from './deps.js';
import { pushTo } from './push.js';

export const KINDS = {
  follow: 'started following you', cheer: 'cheered you on', mention: 'mentioned you in squad chat',
  squad_join: 'joined your squad', challenge: 'challenged your squad to a battle', accepted: 'accepted your battle challenge',
};
// Battle results are about the squad, not a person, so they read as plain sentences.
export const PLAIN = { won: 'Your squad won the battle', lost: 'Your squad lost the battle. Rematch time', draw: 'Your squad drew the battle' };
export const textFor = (kind, name) => PLAIN[kind] || `${name || 'A student'} ${KINDS[kind] || 'sent you a notification'}`;

export async function notifyUser(toId, kind, fromId) {
  try {
    if (toId === fromId || !(KINDS[kind] || PLAIN[kind])) return;
    if (await repo().notifyOnce(toId, kind, fromId)) await pushTo(toId);
  } catch (e) { console.error('notify failed', e && e.message); }
}
