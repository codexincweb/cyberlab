// Squad invitations: the "You're invited" card with Accept and Reject, shown on the Squads page and in Notifications.
import { h, toast } from './ui.js';
import * as be from './auth/backend.js';
import { crestSvg } from './crest.js';

const crestEl = (sq, size) => { const el = h('span', { class: 'sqcrest', style: { width: size + 'px', height: size + 'px' } }); el.innerHTML = crestSvg(sq.crest, sq.color, size); return el; };
const FAIL = { already_in_squad: 'You are already in a squad. Leave it first.', squad_full: 'That squad is full now.', in_battle: 'That squad is in a battle right now. Try again after it ends.', not_found: 'This invitation is no longer available.' };

/** Returns a card element (or null when there is nothing waiting). `onChange` runs after an answer. */
export async function invitesCard(onChange) {
  let list = [];
  try { list = (await be.socialGet({ action: 'sq_invites' })).list; } catch { return null; }
  if (!list.length) return null;
  const rows = list.map((i) => {
    const row = h('div', { class: 'invite', 'data-invite-row': i.squad.id });
    const answer = async (accept) => {
      row.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      try {
        await be.socialDo(accept ? 'sq_invite_accept' : 'sq_invite_decline', { id: i.squad.id });
        toast(accept ? `You joined ${i.squad.name}` : 'Invitation declined', accept ? 'ok' : '');
        if (accept) location.hash = `#/squad/${i.squad.id}`;
        else row.remove();
        if (onChange) onChange(accept);
      } catch (e) { toast(FAIL[e && e.code] || 'Something went wrong. Try again.', 'bad'); row.querySelectorAll('button').forEach((b) => { b.disabled = false; }); }
    };
    row.append(h('div', { class: 'row nowrap' }, crestEl(i.squad, 48),
      h('div', { class: 'grow' }, h('b', {}, `You're invited to join ${i.squad.name}`), h('div', { class: 'small muted' }, `${i.from} invited you · ${i.squad.members}/${i.squad.max} members. Join to take on other squads in battle challenges.`))),
    h('div', { class: 'row' },
      h('button', { class: 'btn small primary', type: 'button', 'data-invite-accept': i.squad.id, onClick: () => answer(true) }, 'Accept'),
      h('button', { class: 'btn small danger', type: 'button', 'data-invite-reject': i.squad.id, onClick: () => answer(false) }, 'Reject')));
    return row;
  });
  return h('div', { class: 'card stack invites', 'data-invites': '' }, h('div', { class: 'eyebrow' }, 'SQUAD INVITATIONS'), ...rows);
}
