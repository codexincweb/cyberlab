// Creates an in-app notification and, if the student turned push on, wakes their phone.
import { repo } from './deps.js';
import { pushTo } from './push.js';

export const KINDS = { follow: 'started following you', cheer: 'cheered you on' };
export const textFor = (kind, name) => `${name || 'A student'} ${KINDS[kind] || 'sent you a notification'}`;

export async function notifyUser(toId, kind, fromId) {
  try {
    if (toId === fromId || !KINDS[kind]) return;
    if (await repo().notifyOnce(toId, kind, fromId)) await pushTo(toId);
  } catch (e) { console.error('notify failed', e && e.message); }
}
