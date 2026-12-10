import { h, toast } from './ui.js';
import * as be from './auth/backend.js';
import { account } from './auth/session.js';
import { money } from './payview.js';
import { shareBlock } from './leaderboardcard.js';

const when = (iso) => { try { return new Date(iso).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }); } catch { return ''; } };

export function adminView(root) {
  const wrap = h('div', { class: 'stack' });
  root.append(wrap);
  const u = account().user;
  if (!u || !u.admin) { wrap.append(h('div', { class: 'card' }, h('h1', {}, 'Not available'), h('p', { class: 'muted' }, 'This page is for admins only.'))); return; }
  const list = h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Loading…'));
  const boardBox = h('div', { class: 'card stack', 'data-board-share': '' }, h('b', {}, 'Share the leaderboard'), h('p', { class: 'small muted' }, 'Loading…'));
  let brange = 'all';
  async function loadBoard() {
    const tabs = ['all', 'week'].map((r) => h('button', { class: `btn small${r === brange ? ' primary' : ''}`, type: 'button', 'data-brange': r, onClick: () => { brange = r; loadBoard(); } }, r === 'all' ? 'All time' : 'This week'));
    try {
      const d = await be.leaderboard(brange);
      const top = d.top.slice(0, 5);
      boardBox.replaceChildren(h('b', {}, 'Share the leaderboard'), h('div', { class: 'row' }, ...tabs),
        shareBlock(top, 'TOP 5 DEFENDERS', brange === 'all' ? 'All-time leaderboard' : 'This week', brange === 'all' ? 'The CyberLab all-time top 5.' : 'The CyberLab top 5 this week.'));
    } catch { boardBox.replaceChildren(h('b', {}, 'Share the leaderboard'), h('p', { class: 'small muted' }, 'Could not load the leaderboard.')); }
  }
  const refresh = h('button', { class: 'btn small', type: 'button' }, 'Refresh');
  wrap.append(h('div', { class: 'row between' }, h('div', {}, h('div', { class: 'eyebrow' }, 'Admin'), h('h1', {}, 'Admin dashboard')), refresh),
    boardBox,
    h('h2', {}, 'Payment claims'),
    h('p', { class: 'small muted' }, 'Only approve a claim after you see a matching credit in your bank app: right amount, and the reference code in the description or the sender name.'), list);

  async function act(fn, ref, done) {
    try { await fn(ref); toast(done, 'ok'); load(); } catch (e) { toast(be.friendlyError(e) || 'Action failed', 'bad'); }
  }
  async function load() {
    try {
      const claims = await be.adminClaims();
      if (!claims.length) { list.replaceChildren(h('div', { class: 'card' }, h('p', { class: 'muted' }, 'No pending claims.'))); return; }
      list.replaceChildren(...claims.map((c) => {
        const approve = h('button', { class: 'btn primary small', type: 'button', 'data-approve': c.ref }, 'Approve');
        const reject = h('button', { class: 'btn small danger', type: 'button', 'data-reject': c.ref }, 'Reject');
        approve.addEventListener('click', () => { if (confirm(`Approve ${c.ref} for ${c.name}? Only do this if the money is in your account.`)) act(be.adminApprove, c.ref, 'Approved. Student unlocked.'); });
        reject.addEventListener('click', () => { if (confirm(`Reject ${c.ref}? The student can send a new claim.`)) act(be.adminReject, c.ref, 'Rejected.'); });
        return h('div', { class: 'card stack claim', 'data-claim': c.ref },
          h('div', { class: 'row between' }, h('b', { class: 'mono' }, c.ref), h('span', { class: 'chip warn' }, money(c.amount, c.currency))),
          h('div', {}, h('div', {}, c.name, ' · ', h('span', { class: 'muted' }, c.email)),
            h('div', { class: 'small muted' }, `Paid from: ${c.sender}`), c.note ? h('div', { class: 'small muted' }, `Note: ${c.note}`) : null,
            h('div', { class: 'small dim' }, when(c.at))),
          h('div', { class: 'row' }, approve, reject));
      }));
    } catch (e) { list.replaceChildren(h('div', { class: 'auth-err on' }, be.friendlyError(e) || 'Could not load claims.')); }
  }
  refresh.addEventListener('click', () => { load(); loadBoard(); });
  load(); loadBoard();
}
