import { h, icon } from '../ui.js';
import { store } from '../store.js';
import { award } from '../game.js';
import { runQuery, SqlError } from '../lib/minisql.js';
import { challengeCard } from './challenge.js';

// Fake data that exists only inside this page.
const DB = {
  users: [
    { id: 1, username: 'amina', password: 'blue-kettle-91', role: 'student' },
    { id: 2, username: 'tunde', password: 'orange-drum-44', role: 'student' },
    { id: 3, username: 'admin', password: 'Zq7!vR2#mP9x', role: 'admin' },
    { id: 4, username: 'ngozi', password: 'green-lamp-07', role: 'staff' },
  ],
  products: [
    { name: 'Notebook', price: 800, hidden: 0 },
    { name: 'Ballpoint pen', price: 150, hidden: 0 },
    { name: 'USB flash drive', price: 3500, hidden: 0 },
    { name: 'Phone charger', price: 2500, hidden: 0 },
    { name: 'Staff discount pack', price: 0, hidden: 1 },
    { name: 'Unreleased tablet', price: 99999, hidden: 1 },
  ],
  secrets: [{ label: 'vault', flag: 'CYBERLAB{union_pulls_data_from_other_tables}' }],
};
export const XP = { s1: 20, s2: 20, s3: 25, s4: 35, s5: 40, s6: 30 };
const HIDDEN = DB.products.filter((p) => p.hidden).map((p) => p.name);
const PASSWORDS = DB.users.map((u) => u.password);
const FLAG = DB.secrets[0].flag;

const LOGIN_SQL = (u, p) => `SELECT id, username, role FROM users WHERE username = '${u}' AND password = '${p}'`;
const SEARCH_SQL = (q) => `SELECT name, price FROM products WHERE name LIKE '%${q}%' AND hidden = 0`;

// Shows the finished query with the student's text highlighted, so they can see where it landed.
function queryView(parts) {
  return h('pre', { class: 'cipher sqlq' }, parts.map((x) => (x.in ? h('mark', { class: 'sqlin' }, x.t) : x.t)));
}
const split = (tpl, vals) => { // tpl pieces alternate with user values
  const out = [];
  tpl.forEach((t, i) => { out.push({ t }); if (i < vals.length) out.push({ t: vals[i], in: true }); });
  return out;
};

const PROFILES = {
  amina: { name: 'Amina Yusuf', bio: 'Student at FUT Minna. Loves coffee and code.', friends: 312, posts: ['Finally finished my lab report!', 'Who is up for the study group tonight?'] },
  tunde: { name: 'Tunde Bakare', bio: 'Football, music and good food.', friends: 148, posts: ['Match day! Come on you Gunners.', 'New phone, who dis?'] },
  admin: { name: 'Site Administrator', bio: 'Manages the shop. Keep this account safe.', friends: 5, posts: ['Server backup finished.', 'Reminder: change passwords every 90 days.'] },
  ngozi: { name: 'Ngozi Eze', bio: 'Shop staff. Here to help.', friends: 87, posts: ['New stock arrived today.', 'Closing early on Friday.'] },
};
function profileView(username, role, bypassed) {
  const p = PROFILES[username] || { name: username, bio: 'No bio yet.', friends: 0, posts: [] };
  return h('div', { class: 'stack sqli-profile', 'data-profile': username },
    h('div', { class: 'card stack' },
      h('div', { class: 'row' }, h('div', { class: 'avatar-lg' }, p.name[0]),
        h('div', {}, h('b', {}, p.name), h('div', { class: 'small muted' }, `@${username} · ${role}`))),
      h('p', { class: 'small' }, p.bio),
      h('div', { class: 'small muted' }, `${p.friends} friends · ${p.posts.length} posts`),
      p.posts.map((t) => h('div', { class: 'hint' }, t))),
    bypassed
      ? h('div', { class: 'feedback bad access-alert', role: 'alert' }, h('strong', {}, 'ACCESS GAINED. '), `You are inside ${p.name}'s account and you never knew the password. A real attacker could read private messages, post as this person or change the password. This is what SQL injection can do.`)
      : h('div', { class: 'feedback good' }, 'Normal login with the correct password.'));
}

function loginDemo(onResult) {
  const u = h('input', { class: 'input', type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'Username', 'aria-label': 'Login username' });
  const p = h('input', { class: 'input', type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'Password', 'aria-label': 'Login password' });
  const q = h('div', {});
  const res = h('div', { class: 'feedback', hidden: true });
  const prof = h('div', {});
  const secure = h('input', { type: 'checkbox', 'aria-label': 'Use a parameterised query' });
  const btn = h('button', { class: 'btn primary', type: 'button' }, icon('lock', 16), 'Log in');
  function run() {
    const useSecure = secure.checked;
    const uv = u.value; const pv = p.value;
    q.replaceChildren(useSecure
      ? queryView([{ t: 'SELECT id, username, role FROM users WHERE username = ? AND password = ?' }])
      : queryView(split(["SELECT id, username, role FROM users WHERE username = '", "' AND password = '", "'"], [uv, pv])));
    res.hidden = false; prof.replaceChildren();
    let rows; let err = null;
    let vulnRows = null;
    try { vulnRows = runQuery(LOGIN_SQL(uv, pv), DB).rows; } catch { vulnRows = null; }
    if (useSecure) {
      const m = DB.users.filter((x) => x.username === uv && x.password === pv);
      rows = m.map((x) => [x.id, x.username, x.role]);
      q.append(h('p', { class: 'small muted' }, `Bound values: ? = "${uv}", ? = "${pv}". The database treats them as plain text, never as SQL.`));
    } else {
      try { rows = runQuery(LOGIN_SQL(uv, pv), DB).rows; } catch (e) { err = e instanceof SqlError ? e.message : 'Query failed.'; }
    }
    if (err) { res.className = 'feedback bad'; res.textContent = `Database error: ${err}`; }
    else if (rows.length) { res.className = 'feedback good'; res.textContent = `Logged in as ${rows[0][1]} (${rows[0][2]}). The query returned ${rows.length} of ${DB.users.length} accounts.`; }
    else { res.className = 'feedback bad'; res.textContent = 'Login failed: no account matched.'; }
    if (!err && rows && rows.length) {
      const legit = DB.users.some((x) => x.username === uv && x.password === pv);
      prof.replaceChildren(profileView(String(rows[0][1]), String(rows[0][2]), !legit));
    }
    onResult({ secure: useSecure, rows, err, vulnRows, user: uv, pass: pv });
  }
  btn.addEventListener('click', run);
  [u, p].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); }));
  const toggle = h('label', { class: 'row small' }, secure, ' Use a parameterised query (the fix)');
  return { el: h('div', { class: 'stack' }, u, p, btn, toggle, q, res, prof), secure };
}

function searchDemo(onResult) {
  const q = h('input', { class: 'input', type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', placeholder: 'Search products…', 'aria-label': 'Product search' });
  const view = h('div', {});
  const out = h('div', { class: 'feedback', hidden: true });
  const list = h('div', { class: 'stack small' });
  const btn = h('button', { class: 'btn primary', type: 'button' }, icon('eye', 16), 'Search');
  function run() {
    const v = q.value;
    view.replaceChildren(queryView(split(["SELECT name, price FROM products WHERE name LIKE '%", "%' AND hidden = 0"], [v])));
    out.hidden = false; list.replaceChildren();
    let r = null;
    try { r = runQuery(SEARCH_SQL(v), DB); } catch (e) { out.className = 'feedback bad'; out.textContent = `Database error: ${e instanceof SqlError ? e.message : 'Query failed.'}`; onResult({ rows: null }); return; }
    out.className = 'feedback good'; out.textContent = `${r.rows.length} result(s)`;
    for (const row of r.rows) list.append(h('div', { class: 'row between detail' }, h('span', {}, String(row[0])), h('b', { class: 'mono' }, String(row[1]))));
    onResult({ rows: r.rows });
  }
  btn.addEventListener('click', run);
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); });
  return h('div', { class: 'stack' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, q), btn), view, out, list);
}

export default {
  id: 'sqli',
  title: 'SQL Injection Lab',
  tagline: 'Break a fake login and a fake shop search, then learn the fix.',
  icon: 'code',
  total: 6,
  render(root) {
    const cards = {};
    const cardOf = (c) => challengeCard({ lab: 'sqli', noSubmit: true, hintCost: 5, ...c }, false);
    const solveOnce = (id, msg) => { const c = cards[id]; if (c && !c.isSolved()) c.markSolved(msg); };

    const login = loginDemo(({ secure, rows, vulnRows, user, pass }) => {
      if (secure) {
        if (vulnRows && vulnRows.length && !(rows && rows.length)) solveOnce('s6', 'Blocked! The same text that broke the login before is now just a harmless string.');
        return;
      }
      if (!rows) return;
      if (rows[0] && rows[0][1] === 'admin' && pass !== DB.users[2].password) solveOnce('s1', 'You are logged in as admin without the password.');
      if (rows.length === DB.users.length) solveOnce('s2', 'The condition is always true, so every account matched.');
    });
    const search = searchDemo(({ rows }) => {
      if (!rows) return;
      const names = rows.map((r) => String(r[0]));
      if (HIDDEN.some((n) => names.includes(n))) solveOnce('s3', 'Hidden products revealed.');
      if (rows.some((r) => PASSWORDS.includes(String(r[1])))) solveOnce('s4', 'You pulled passwords out of the users table through the search box.');
      if (rows.some((r) => String(r[0]) === FLAG || String(r[1]) === FLAG)) solveOnce('s5', 'You read the secrets table.');
    });

    const defs = [
      { id: 's1', n: 1, title: 'Log in as admin', level: 'Easy', tone: 'good', xp: 20,
        story: 'The login box builds its query by pasting your text straight into SQL. You do not know the admin password. Log in as admin anyway. Use the Login form below.',
        hints: ['A single quote closes the text value early. Whatever comes after can be your own SQL.', 'The characters -- turn the rest of the line into a comment, which removes the password check.'],
        learn: 'Because the app mixes data and code, a quote lets the attacker rewrite the query. A comment (--) then deletes the part they do not want, like the password check.' },
      { id: 's2', n: 2, title: 'The always-true trick', level: 'Easy', tone: 'good', xp: 20,
        story: 'Make the login query match every account at once, so it returns all 4 users, not just one. Use the Login form.',
        hints: ['You need a condition that is true for every row, such as one that compares 1 to 1.', 'Remember AND binds tighter than OR. Commenting out the rest with -- keeps it simple.'],
        learn: 'A tautology such as OR 1=1 makes a WHERE clause true for every row. Logins built this way often let the attacker in as the first user in the table, which is frequently an admin.' },
      { id: 's3', n: 3, title: 'Reveal hidden products', level: 'Medium', tone: 'cyan', xp: 25,
        story: 'The shop search only shows products where hidden = 0. Two products are hidden from customers. Make the search show them. Use the Product search.',
        hints: ['The query ends with AND hidden = 0. You need to get rid of that part or make the whole condition true.', 'Close the LIKE text with a quote, add OR 1=1, then comment out the rest.'],
        learn: 'Filters written in the same query as user input can be switched off by that input. The "hidden" check only protects you if the input cannot touch the query.' },
      { id: 's4', n: 4, title: 'UNION: steal the users table', level: 'Hard', tone: 'warn', xp: 35,
        story: 'The search runs on the products table, but UNION SELECT can glue the result of a second query on to it. Make the search show usernames and passwords from the users table. The search returns 2 columns, and a UNION must return the same number.',
        hints: ['Try: zzz\' UNION SELECT username, password FROM users --', 'If you get a column-count error, make both SELECTs return exactly two columns.'],
        learn: 'UNION lets an attacker read any table the database account can reach. This is why apps should never store plain-text passwords, and why the database login the website uses should have as few permissions as possible.' },
      { id: 's5', n: 5, title: 'Find the vault (boss)', level: 'Boss', tone: 'bad', xp: 40,
        story: 'The developers left a table called secrets with two columns, label and flag. Pull the flag out through the product search.',
        hints: ['Use UNION SELECT with the columns label and flag, from the table secrets.', 'End with -- so the rest of the original query is ignored.'],
        learn: 'Once an attacker knows (or guesses) table names, everything in the database is in reach. Error messages that show query details make this much easier, so production apps should hide them.' },
      { id: 's6', n: 6, title: 'Patch it: parameterised queries', level: 'Defender', tone: 'good', xp: 30,
        story: 'Now defend. Tick "Use a parameterised query" on the Login form, then send an attack that worked before (for example the admin trick). It should fail.',
        hints: ['First do an attack with the box unticked and see it work, then tick the box and send the same text again.'],
        learn: 'With a parameterised (prepared) query the SQL is fixed first and your values are sent separately as data. A quote is just a character, so the injection has nothing to break. This is the main defence, together with least-privilege database accounts and hidden error details.' },
    ];
    for (const d of defs) cards[d.id] = cardOf(d);
    const first = defs.findIndex((d) => !store.isSolved('sqli', d.id));
    if (first >= 0) cards[defs[first].id].el.open = true;

    root.append(h('div', { class: 'stack' },
      h('p', { class: 'muted' }, 'This lab has a login form and a shop search. What you type goes straight into a SQL query, and the query is shown so you can watch your input change it.'),
      h('div', { class: 'card stack' }, h('h2', {}, 'Login form'), login.el),
      h('div', { class: 'card stack' }, h('h2', {}, 'Product search'), search),
      ...defs.map((d) => cards[d.id].el),
      h('p', { class: 'small dim' }, icon('shield', 14), ' For educational purposes only. Everything here runs inside this lab on made-up data. Never use these techniques on a real system.')));
  },
};
