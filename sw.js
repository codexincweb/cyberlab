// Offline support. Bump VERSION whenever you change any file so phones fetch the update.
const VERSION = 'cyberlab-v37';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'css/styles.css',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  'js/app.js', 'js/badges.js', 'js/config.js', 'js/game.js', 'js/pwa.js', 'js/store.js', 'js/tips.js', 'js/ui.js', 'js/views.js',
  'js/auth/backend.js', 'js/auth/hacker.js', 'js/auth/loader.js', 'js/auth/onboarding.js', 'js/auth/policy.js', 'js/auth/puzzle.js', 'js/auth/screens.js', 'js/auth/session.js',
  'js/learn.js', 'js/certificate.js', 'js/certview.js', 'js/certpreview.js', 'js/payview.js', 'js/adminview.js',
  'js/data/emails.js', 'js/data/links.js', 'js/data/traffic.js', 'js/data/wordlists.js', 'js/data/learn.js',
  'js/lib/ciphers.js', 'js/lib/sha256.js', 'js/lib/strength.js', 'js/lib/url.js', 'js/lib/ascii.js', 'js/lib/pdf.js',
  'js/labs/index.js', 'js/labs/phishing.js', 'js/labs/links.js', 'js/labs/password.js', 'js/labs/traffic.js', 'js/labs/crypto.js', 'js/labs/sqli.js', 'js/labs/recon.js', 'js/labs/profiling.js', 'js/labs/challenge.js', 'js/leaderboard.js', 'js/leaderboardcard.js', 'js/analytics.js', 'js/info.js', 'js/avatar.js', 'js/rankavatar.js', 'js/comingsoon.js', 'js/social.js', 'js/squads.js', 'js/invites.js', 'js/crest.js', 'js/notify.js', 'js/deleteview.js', 'js/lib/minisql.js', 'js/lib/profiler.js',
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

// Push: the server sends an empty "wake up". We ask it what to show, so no personal text goes through the push service.
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let body = 'You have a new notification.'; let count = 0;
    try {
      const r = await fetch('/api/social?action=latest', { cache: 'no-store' });
      if (r.ok) { const j = await r.json(); if (j && j.item && j.item.text) body = j.item.text; count = Number(j && j.unread) || 0; }
    } catch { /* offline: show the generic text */ }
    try { if (count > 0 && self.navigator && self.navigator.setAppBadge) await self.navigator.setAppBadge(count); } catch { /* badge is a bonus */ }
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    wins.forEach((w) => w.postMessage({ type: 'cyberlab-push' }));
    await self.registration.showNotification('CyberLab', { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'cyberlab-social', renotify: true, data: { url: './#/notifications' } });
  })());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './#/notifications';
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) { if ('focus' in w) { await w.focus(); if ('navigate' in w) { try { await w.navigate(new URL(url, self.registration.scope).href); } catch { /* ignore */ } } return; } }
    await self.clients.openWindow(url);
  })());
});
