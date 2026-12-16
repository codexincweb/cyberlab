// Creates an in-app notification and, if the student turned push on, wakes their phone.
import { repo } from './deps.js';
import { pushTo } from './push.js';

export const KINDS = {
  follow: 'started following you', cheer: 'cheered you on', mention: 'mentioned you in squad chat',
  squad_join: 'joined your squad', challenge: 'challenged your squad to a battle', accepted: 'accepted your battle challenge',
  squad_chat: 'sent a message in your squad chat', squad_invite: 'invited you to join a squad', invite_accepted: 'accepted your squad invite',
  act_level: 'reached a new rank', act_lab: 'finished a lab', act_hall: 'joined the Hall of Fame',
};
// Battle results are about the squad, not a person, so they read as plain sentences.
export const PLAIN = { won: 'Your squad won the battle', lost: 'Your squad lost the battle. Rematch time', draw: 'Your squad drew the battle',
  digest: 'Students are hitting new milestones on CyberLab today. See who is leading',
  nudge_join: 'Create a squad or join one, then challenge another squad to a battle',
  nudge_grow: 'Invite friends to your squad. You need 3 members to battle',
  nudge_battle: 'Your squad is ready. Challenge another squad to a battle' };
export const textFor = (kind, name) => PLAIN[kind] || `${name || 'A student'} ${KINDS[kind] || 'sent you a notification'}`;

export async function notifyUser(toId, kind, fromId) {
  try {
    if (toId === fromId || !(KINDS[kind] || PLAIN[kind])) return;
    if (await repo().notifyOnce(toId, kind, fromId)) await pushTo(toId);
  } catch (e) { console.error('notify failed', e && e.message); }
}

/** For busy things like chat: at most one per recipient in `seconds`, whoever sent it. */
export async function notifyThrottled(toId, kind, fromId, seconds) {
  try {
    if (toId === fromId || !KINDS[kind]) return;
    if (await repo().notifyThrottled(toId, kind, fromId, seconds)) await pushTo(toId);
  } catch (e) { console.error('notify failed', e && e.message); }
}
