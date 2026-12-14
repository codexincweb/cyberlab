let deferred = null;
const subs = new Set();
const ping = () => subs.forEach((f) => f());

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; ping(); });
window.addEventListener('appinstalled', () => { deferred = null; ping(); });

export const onInstallChange = (fn) => { subs.add(fn); return () => subs.delete(fn); };
export const canInstall = () => !!deferred;
export const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

export async function install() {
  if (!deferred) return false;
  deferred.prompt();
  const choice = await deferred.userChoice;
  deferred = null;
  ping();
  return choice.outcome === 'accepted';
}

// ---- automatic updates ----
// The browser looks for a new sw.js whenever the app is opened. We also ask again every time the app comes back to the
// screen and every 30 minutes, so people who leave it open still get the new version. When it takes over we tell the app.
let updateReady = false;
const updateSubs = new Set();
export const onUpdateReady = (fn) => { updateSubs.add(fn); if (updateReady) fn(); return () => updateSubs.delete(fn); };

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator && /^https?:$/.test(location.protocol))) return;
  const hadController = !!navigator.serviceWorker.controller; // false on the very first visit, when there is nothing to replace
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || updateReady) return;
    updateReady = true;
    updateSubs.forEach((f) => f());
  });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const check = () => { try { reg.update().catch(() => {}); } catch { /* ignore */ } };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    setInterval(check, 30 * 60 * 1000);
    check();
  }).catch(() => { /* offline support is a bonus */ });
}
