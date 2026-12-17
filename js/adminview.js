import { h, toast } from './ui.js';
import { LABS } from './labs/index.js';
import * as be from './auth/backend.js';
import { account } from './auth/session.js';
import { money } from './payview.js';
import { shareBlock } from './leaderboardcard.js';

const when = (iso) => { try { return new Date(iso).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' }); } catch { return ''; } };

const nf = (n) => Number(n || 0).toLocaleString();
function bars(rows, label) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return h('div', { class: 'stack' }, h('div', { class: 'small muted' }, label),
    h('div', { class: 'abars', role: 'img', 'aria-label': label }, rows.map((r) => h('div', { class: 'abar', title: `${r.day}: ${r.n}` }, h('i', { style: { height: `${Math.max(3, Math.round((r.n / max) * 100))}%` } })))),
    h('div', { class: 'row between small dim' }, h('span', {}, rows[0].day.slice(5)), h('span', {}, rows[rows.length - 1].day.slice(5))));
}
const tile = (label, value, sub, attr) => h('div', { class: 'atile', ...(attr ? { [attr]: '' } : {}) }, h('div', { class: 'small muted' }, label), h('b', { class: 'aval' }, nf(value)), sub ? h('div', { class: 'small dim' }, sub) : null);

export function adminView(root) {
  const wrap = h('div', { class: 'stack' });
  root.append(wrap);
  const u = account().user;
  if (!u || !u.admin) { wrap.append(h('div', { class: 'card' }, h('h1', {}, 'Not available'), h('p', { class: 'muted' }, 'This page is for admins only.'))); return; }
  const list = h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Loading…'));
  const statsBox = h('div', { class: 'stack', 'data-analytics': '' }, h('p', { class: 'muted' }, 'Loading analytics…'));
  async function loadStats() {
    try {
      const d = await be.adminStats();
      const title = (id) => (id === 'learn' ? 'Learn quizzes' : (LABS.find((l) => l.id === id) || {}).title || id);
      const maxStart = Math.max(1, ...d.labs.map((l) => l.started));
      statsBox.replaceChildren(
        h('div', { class: 'agrid' },
          tile('Online now', d.online.total, `${d.online.signed} signed in · last 5 min`, 'data-online'),
          tile('Registered', d.users.total, `${d.users.verified} verified`, 'data-registered'),
          tile('New today', d.users.today, `${d.users.d7} this week · ${d.users.d30} in 30 days`),
          tile('Visitors today', d.visitors.today, `${d.visitors.d7} this week`),
          tile('Unique page views today', d.views.today, `${nf(d.views.d7)} this week · ${nf(d.views.d30)} in 30 days · each page once per person per day`, 'data-views'),
          tile('Active students (7d)', d.visitors.students7, 'signed in and used the app'),
          tile('Certificates earned', d.certificates, `${d.money.payers} paid · ${d.money.pending} claims waiting`)),
        h('div', { class: 'card stack' }, bars(d.views.daily, 'Unique page views, last 14 days'), bars(d.visitors.daily, 'Visitors, last 14 days'), bars(d.users.daily, 'New sign-ups, last 14 days')),
        h('div', { class: 'card stack' }, h('b', {}, 'Most visited pages (7 days, people per page)'),
          d.top.length ? d.top.map((t) => h('div', { class: 'row between detail' }, h('span', { class: 'mono small' }, t.path), h('b', {}, nf(t.n)))) : h('p', { class: 'small muted' }, 'No views yet.')),
        h('div', { class: 'card stack' }, h('b', {}, 'Labs: students who started and finished'),
          d.labs.map((l) => h('div', { class: 'stack', style: { gap: '4px' } }, h('div', { class: 'row between small' }, h('span', {}, title(l.id)), h('span', { class: 'muted' }, `${l.started} started · ${l.done} finished`)),
            h('div', { class: 'abar-h' }, h('i', { style: { width: `${Math.round((l.started / maxStart) * 100)}%` } })))),
          d.sampled ? h('p', { class: 'small dim' }, 'Lab numbers use the first 5,000 students.') : null),
        h('div', { class: 'card stack', 'data-deletions': '' }, h('b', {}, `Deleted accounts: ${d.deletions.total}`),
          Object.entries(d.deletions.recent.reduce((m, x) => { const k = x.reason.split(':')[0]; m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]).map(([k, n]) => h('div', { class: 'row between small' }, h('span', {}, k), h('b', {}, String(n)))),
          d.deletions.recent.length ? d.deletions.recent.map((x) => h('div', { class: 'detail' }, h('div', { class: 'small dim' }, new Date(x.at).toLocaleDateString('en-GB')), h('div', {}, x.reason))) : h('p', { class: 'small muted' }, 'No one has deleted an account yet.')),
        h('p', { class: 'small dim' }, 'Visitors are counted with a random anonymous id kept in the browser. No names or emails are stored in these numbers. Online means active in the last 5 minutes.'));
    } catch (e) { statsBox.replaceChildren(h('div', { class: 'auth-err on' }, be.friendlyError(e) || 'Could not load analytics.')); }
  }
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
    h('h2', {}, 'Analytics'), statsBox,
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
  refresh.addEventListener('click', () => { load(); loadBoard(); loadStats(); });
  load(); loadBoard(); loadStats();
  const tm = setInterval(() => { if (!wrap.isConnected) clearInterval(tm); else loadStats(); }, 30000);
}
