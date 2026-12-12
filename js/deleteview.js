import { h, icon } from './ui.js';
import { account, deleteAccount } from './auth/session.js';
import { deleteCommand, DELETE_REASONS, deleteReasonText } from './auth/policy.js';

/** The deletion dashboard: pick a reason, type the command, delete. */
export function deleteView(root) {
  const { user } = account();
  if (!user || !user.email || user.admin) { location.hash = '#/profile'; return; }
  const cmd = deleteCommand(user.email);
  let choice = '';
  const note = h('textarea', { class: 'input', rows: '3', maxlength: '300', placeholder: 'Tell us in a few words', 'aria-label': 'Other reason', 'data-del-note': '', hidden: true });
  const typed = h('input', { class: 'input mono', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'Type the command above here', 'aria-label': 'Type the delete command', 'data-del-confirm': '' });
  const btn = h('button', { class: 'btn danger', type: 'button', disabled: true, 'data-del-go': '' }, icon('trash', 18), 'Delete my account forever');
  const err = h('div', { class: 'auth-err', role: 'alert' });
  const ready = () => !!deleteReasonText(choice, note.value) && typed.value.trim() === cmd;
  const check = () => { btn.disabled = !ready(); };
  const options = DELETE_REASONS.map((r) => {
    const input = h('input', { type: 'radio', name: 'del-reason', value: r, 'data-reason': r });
    input.addEventListener('change', () => { choice = r; note.hidden = r !== 'Others'; if (r === 'Others') note.focus(); check(); });
    return h('label', { class: 'reason' }, input, h('span', {}, r));
  });
  note.addEventListener('input', check); typed.addEventListener('input', check);
  btn.addEventListener('click', async () => {
    if (!ready()) return;
    btn.disabled = true; err.classList.remove('on');
    try { await deleteAccount(choice, note.value.trim(), typed.value.trim()); }
    catch { err.textContent = 'Could not delete the account right now. Check your connection and try again.'; err.classList.add('on'); check(); }
  });
  root.append(h('div', { class: 'stack', 'data-delete-dashboard': '' },
    h('a', { class: 'back', href: '#/profile' }, icon('back', 16), 'Back to profile'),
    h('div', {}, h('div', { class: 'eyebrow danger-text' }, 'DELETION DASHBOARD'), h('h1', {}, 'Delete account')),
    h('div', { class: 'card stack danger-zone' },
      h('b', {}, 'This cannot be undone'),
      h('p', { class: 'small muted' }, `Your account (${user.email}), progress, badges, certificate and leaderboard spot will be deleted for good.`)),
    h('div', { class: 'card stack' },
      h('b', {}, '1. Why are you leaving?'),
      h('div', { class: 'reasons', role: 'radiogroup', 'aria-label': 'Reason for deleting' }, options), note),
    h('div', { class: 'card stack danger-zone' },
      h('b', {}, '2. Confirm'),
      h('div', { class: 'small muted' }, 'Type this command exactly:'),
      h('code', { class: 'delcmd mono', 'data-del-cmd': '' }, cmd),
      typed, err, btn)));
}
