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

export function registerServiceWorker() {
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* offline support is a bonus */ });
  }
}
