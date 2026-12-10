// Anonymous usage counting: a random id kept in this browser, the page name, nothing else.
let vid = '';
try { vid = localStorage.getItem('cyberlab.vid') || ''; } catch { /* private mode */ }
if (!/^[a-z0-9]{12,40}$/.test(vid)) {
  vid = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');
  try { localStorage.setItem('cyberlab.vid', vid); } catch { /* optional */ }
}
const send = (view) => {
  if (!navigator.onLine) return;
  fetch('/api/stats', {
    method: 'POST', credentials: 'same-origin', keepalive: true,
    headers: { 'X-CyberLab': '1', 'Content-Type': 'application/json' },
    body: JSON.stringify({ vid, view, path: (location.hash || '#/').slice(1) }),
  }).catch(() => {});
};
// A refresh must not count again: each page is counted once per browser session.
const seen = new Set();
try { JSON.parse(sessionStorage.getItem('cyberlab.seen') || '[]').forEach((x) => seen.add(x)); } catch { /* optional */ }
function countable() {
  const p = (location.hash || '#/').slice(1).split('?')[0];
  if (/^\/admin/.test(p) || seen.has(p)) return false;
  seen.add(p);
  try { sessionStorage.setItem('cyberlab.seen', JSON.stringify([...seen].slice(-60))); } catch { /* optional */ }
  return true;
}
let started = false;
export function startAnalytics() {
  if (started) return; started = true;
  send(countable());
  window.addEventListener('hashchange', () => send(countable()));
  setInterval(() => { if (document.visibilityState === 'visible') send(false); }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') send(false); });
}
