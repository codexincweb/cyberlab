// Offline support. Bump VERSION whenever you change any file so phones fetch the update.
const VERSION = 'cyberlab-v28';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'css/styles.css',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  'js/app.js', 'js/badges.js', 'js/config.js', 'js/game.js', 'js/pwa.js', 'js/store.js', 'js/tips.js', 'js/ui.js', 'js/views.js',
  'js/auth/backend.js', 'js/auth/hacker.js', 'js/auth/loader.js', 'js/auth/onboarding.js', 'js/auth/policy.js', 'js/auth/puzzle.js', 'js/auth/screens.js', 'js/auth/session.js',
  'js/learn.js', 'js/certificate.js', 'js/certview.js', 'js/certpreview.js', 'js/payview.js', 'js/adminview.js',
  'js/data/emails.js', 'js/data/links.js', 'js/data/traffic.js', 'js/data/wordlists.js', 'js/data/learn.js',
  'js/lib/ciphers.js', 'js/lib/sha256.js', 'js/lib/strength.js', 'js/lib/url.js', 'js/lib/ascii.js', 'js/lib/pdf.js',
  'js/labs/index.js', 'js/labs/phishing.js', 'js/labs/links.js', 'js/labs/password.js', 'js/labs/traffic.js', 'js/labs/crypto.js', 'js/labs/sqli.js', 'js/labs/recon.js', 'js/labs/profiling.js', 'js/labs/challenge.js', 'js/leaderboard.js', 'js/leaderboardcard.js', 'js/analytics.js', 'js/info.js', 'js/avatar.js', 'js/rankavatar.js', 'js/comingsoon.js', 'js/social.js', 'js/deleteview.js', 'js/lib/minisql.js', 'js/lib/profiler.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()));
});

// Cache-first for our own files, falling back to the network; pages fall back to the cached shell.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Never cache API calls or the email-link endpoints: sign-in state must always come from the server.
  if (new URL(req.url).pathname.startsWith('/api/')) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
