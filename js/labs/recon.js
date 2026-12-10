import { h, icon } from '../ui.js';
import { store } from '../store.js';
import { challengeCard } from './challenge.js';

// A made-up web server that lives inside this page. Paths map to a response.
const HDR = { Server: 'Apache/2.2.14 (Ubuntu)', 'X-Powered-By': 'PHP/5.3.3', 'X-Debug-Token': 'CYBERLAB{headers_talk_too}', 'Content-Type': 'text/html' };
const SITE = {
  '/': { status: 200, headers: HDR,
    view: ['NaijaMart', 'Your campus shop for books, pens and gadgets.', '[ Products ]  [ Login ]  [ Contact ]'],
    source: '<html>\n<head><title>NaijaMart</title></head>\n<body>\n<!-- dev note: remove before launch. test flag: CYBERLAB{view_source_reveals_secrets} -->\n<h1>NaijaMart</h1>\n<p>Your campus shop for books, pens and gadgets.</p>\n<a href="/products">Products</a> <a href="/login">Login</a>\n</body>\n</html>' },
  '/products': { status: 200, view: ['Products', 'Notebook  ₦800', 'Ballpoint pen  ₦150', 'USB flash drive  ₦3,500'], source: '<h1>Products</h1>…' },
  '/login': { status: 200, view: ['Login', 'Username: [        ]', 'Password: [        ]'], source: '<form action="/login" method="post">…</form>' },
  '/robots.txt': { status: 200, headers: { 'Content-Type': 'text/plain' }, view: ['User-agent: *', 'Disallow: /hr-portal/', 'Disallow: /cgi-bin/'], source: 'User-agent: *\nDisallow: /hr-portal/\nDisallow: /cgi-bin/' },
  '/hr-portal/': { status: 200, view: ['NaijaMart HR portal (internal)', 'Staff notice: payroll runs on the 28th.', 'Maintenance token: CYBERLAB{robots_txt_is_a_map}'], source: '<h1>HR portal</h1>…' },
  '/backup/': { status: 200, view: ['Index of /backup/', 'shop_db_2025.sql   2.1 MB', 'old_site.zip   9.4 MB'], source: '<h1>Index of /backup/</h1>…' },
  '/backup/shop_db_2025.sql': { status: 200, headers: { 'Content-Type': 'text/plain' }, view: ['-- MySQL dump', 'INSERT INTO users VALUES (1,"admin","...");', '-- note to self: vault key = CYBERLAB{backups_leak_everything}'], source: '-- MySQL dump…' },
  '/admin/': { status: 403, view: ['403 Forbidden', 'You do not have permission to open this folder.'], source: '' },
  '/uploads/': { status: 403, view: ['403 Forbidden'], source: '' },
  '/images/': { status: 200, view: ['Index of /images/', 'logo.png', 'banner.jpg'], source: '' },
  '/contact': { status: 200, view: ['Contact', 'Email: shop@naijamart.example'], source: '' },
  '/invoice?id=1042': { status: 200, view: ['Invoice #1042', 'Customer: You', 'Item: Notebook x2  ₦1,600', 'Status: Paid'], source: '' },
  '/invoice?id=1001': { status: 200, view: ['Invoice #1001', 'Customer: Dr. Halima Sani (CEO)', 'Item: Server hardware  ₦4,800,000', 'Internal reference: CYBERLAB{change_the_id_see_the_data}'], source: '' },
};
export const XP = { r1: 20, r2: 25, r3: 30, r4: 25, r5: 30 };
const WORDLIST = ['admin', 'login', 'backup', 'uploads', 'images', 'test', 'old', 'dev', 'config', 'private', 'tmp', 'cgi-bin', 'products', 'contact', 'api', 'secret'];
const KNOWN_DIRS = new Set(['/admin/', '/backup/', '/uploads/', '/images/']);

function fetchPath(raw) {
  let p = String(raw || '/').trim();
  if (!p.startsWith('/')) p = '/' + p;
  p = p.replace(/\/+$/, (m, off) => (off === 0 ? '/' : '')).toLowerCase();
  const hit = SITE[p] || SITE[p + '/'] ;
  if (hit) return { path: SITE[p] ? p : p + '/', ...hit, headers: hit.headers || { 'Content-Type': 'text/html' } };
  return { path: p, status: 404, headers: { 'Content-Type': 'text/html' }, view: ['404 Not Found', 'The page you asked for does not exist.'], source: '<h1>404</h1>' };
}

function browser(onVisit) {
  const addr = h('input', { class: 'input grow mono', type: 'text', value: '/', autocapitalize: 'none', spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Address' });
  const page = h('pre', { class: 'cipher', style: { minHeight: '90px' } });
  const status = h('span', { class: 'chip' }, '—');
  let mode = 'page'; let cur = null;
  const tabs = ['page', 'source', 'headers'].map((m) => h('button', { class: 'btn small', type: 'button', 'data-mode': m, onClick: () => { mode = m; paint(); } }, m === 'page' ? 'Page' : m === 'source' ? 'View source' : 'Headers'));
  function paint() {
    if (!cur) return;
    status.textContent = `${cur.status}`;
    status.className = `chip ${cur.status === 200 ? 'good' : cur.status === 403 ? 'warn' : 'bad'}`;
    page.textContent = mode === 'page' ? cur.view.join('\n') : mode === 'source' ? (cur.source || '(no source for this response)') : Object.entries(cur.headers).map(([k, v]) => `${k}: ${v}`).join('\n');
    tabs.forEach((b) => b.classList.toggle('primary', b.dataset.mode === mode));
  }
  function go(p) {
    cur = fetchPath(p ?? addr.value);
    mode = 'page';
    addr.value = cur.path;
    onVisit(cur);
    paint();
  }
  addr.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  const el = h('div', { class: 'card stack' },
    h('div', { class: 'eyebrow' }, 'Practice target'), h('h2', {}, 'naijamart.example'),
    h('div', { class: 'row' }, h('span', { class: 'mono small' }, 'https://naijamart.example'), addr, h('button', { class: 'btn primary', type: 'button', onClick: () => go() }, 'Go')),
    h('div', { class: 'row' }, status, ...tabs),
    page);
  go('/');
  return { el, go };
}

function scanner(onFound, goTo) {
  const out = h('pre', { class: 'cipher', style: { minHeight: '60px' } }, 'Press "Run scan" to try a small wordlist against the site.');
  const btn = h('button', { class: 'btn primary', type: 'button' }, icon('radar', 16), 'Run scan');
  btn.addEventListener('click', () => {
    const lines = WORDLIST.map((w) => {
      const r = fetchPath(`/${w}/`);
      const r2 = r.status === 404 ? fetchPath(`/${w}`) : r;
      const s = r2.status;
      return { w, s, path: r2.path };
    });
    out.textContent = lines.map((l) => `/${l.w}`.padEnd(14) + (l.s === 404 ? '404 not found' : `${l.s} ${l.s === 200 ? 'FOUND' : 'exists but forbidden'}`)).join('\n');
    lines.filter((l) => l.s === 200 && KNOWN_DIRS.has(l.path)).forEach((l) => onFound(l.path));
  });
  return h('div', { class: 'card stack' }, h('div', { class: 'eyebrow' }, 'Tool'), h('h2', {}, 'Directory scanner'),
    h('p', { class: 'small muted' }, 'Real recon tools guess folder names from a wordlist and note which ones the server answers. This one tries 16 common names.'), btn, out,
    h('div', { class: 'small muted' }, 'Anything marked FOUND can be opened in the browser above.'));
}

export default {
  id: 'recon',
  title: 'Web Recon',
  tagline: 'Hunt for secrets a website leaks: robots.txt, source, folders, headers and IDs.',
  icon: 'radar',
  total: 5,
  render(root) {
    const cards = {};
    const flagCheck = (flag) => (g) => g.trim().replace(/\s+/g, '').toUpperCase() === flag.toUpperCase();
    const defs = [
      { id: 'r1', n: 1, title: 'The map in robots.txt', level: 'Easy', tone: 'good', xp: 20, flag: 'CYBERLAB{robots_txt_is_a_map}',
        story: 'Sites use a file called robots.txt to tell search engines which folders to skip. Read it on the target, open the folder it hides, and submit the flag you find.',
        hints: ['Type /robots.txt in the address bar.', 'Open the folder listed after Disallow (it ends with a slash).'],
        learn: 'robots.txt is public and only a request to search engines, not a lock. Listing a private folder there points people straight at it. Protect private pages with real access control.' },
      { id: 'r2', n: 2, title: 'Read the page source', level: 'Easy', tone: 'good', xp: 25, flag: 'CYBERLAB{view_source_reveals_secrets}',
        story: 'Developers sometimes leave notes in the HTML. Anything in the page source is visible to every visitor. Look at the home page source.',
        hints: ['Go to / and tap "View source".', 'Comments in HTML are written between <!-- and -->.'],
        learn: 'Comments, API keys and test accounts left in front-end code are public. Review code before launch and keep secrets on the server.' },
      { id: 'r3', n: 3, title: 'Find the forgotten backup', level: 'Medium', tone: 'cyan', xp: 30, flag: 'CYBERLAB{backups_leak_everything}',
        story: 'Nothing links to it and robots.txt does not mention it, but a backup folder exists. Use the directory scanner to find it, then open the file inside.',
        hints: ['Run the scan and look for a folder called backup.', 'Open /backup/ and then the .sql file inside it.'],
        learn: 'Old backups and test copies left on a web server often contain passwords and customer data. Scanners find them in seconds, so keep backups off the public web.' },
      { id: 'r4', n: 4, title: 'Headers that talk too much', level: 'Medium', tone: 'cyan', xp: 25, flag: 'CYBERLAB{headers_talk_too}',
        story: 'Every response comes with headers. They can reveal the server software, its version, and sometimes debug information. Check the home page headers and submit the debug token.',
        hints: ['Open the "Headers" tab on the browser.', 'Look for a header with "Debug" in its name.'],
        learn: 'Headers like Server and X-Powered-By tell attackers exactly which old, vulnerable version to target. Hide version details and never ship debug headers to production.' },
      { id: 'r5', n: 5, title: 'Change the number (IDOR)', level: 'Hard', tone: 'warn', xp: 30, flag: 'CYBERLAB{change_the_id_see_the_data}',
        story: 'Your invoice is at /invoice?id=1042. The server shows whatever number you ask for without checking that it belongs to you. Find the invoice that belongs to the CEO and submit its internal reference.',
        hints: ['Type /invoice?id=1042 in the address bar, then try other numbers.', 'Low numbers like 1001 are usually the oldest, and the most important, records.'],
        learn: 'This is an insecure direct object reference. If the server never checks who owns record 1001, anyone can read it by counting. Always check ownership on the server, not just in the link.' },
    ];
    for (const d of defs) cards[d.id] = challengeCard({ lab: 'recon', ...d, check: flagCheck(d.flag), wrongText: 'Not the flag yet. Flags look like CYBERLAB{some_words_here}. Copy it exactly.' });
    const first = defs.findIndex((d) => !store.isSolved('recon', d.id));
    if (first >= 0) cards[defs[first].id].el.open = true;

    const br = browser(() => {});
    const sc = scanner(() => {}, (p) => br.go(p));
    root.append(h('div', { class: 'stack' },
      h('p', { class: 'muted' }, 'Recon means gathering information before anything else. Use the practice browser to visit pages, view their source and headers, then submit the flags you find.'),
      h('details', { class: 'card stack', 'data-howto': '' }, h('summary', {}, h('b', {}, 'How this lab works (read first)')),
        h('div', { class: 'stack small', style: { marginTop: '8px' } },
          h('div', {}, '1. The box called "Practice target" is a pretend website that lives inside this page. Type a path such as /robots.txt in its address bar and press Go.'),
          h('div', {}, '2. Use the Page, View source and Headers buttons to look at the same response in three ways.'),
          h('div', {}, '3. Each challenge below hides a flag that looks like CYBERLAB{some_words}. Find it on the pretend site, copy it exactly, and paste it into that challenge.'),
          h('div', {}, '4. Stuck? Open a challenge and use its hint. Each hint costs 5 XP.'))),
      br.el, sc, ...defs.map((d) => cards[d.id].el)));
  },
};
