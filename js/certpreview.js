import { h, icon } from './ui.js';
import { store, levelInfo, ymd } from './store.js';
import { LABS } from './labs/index.js';
import { labsDone } from './game.js';
import { certId, previewURL } from './certificate.js';
import { BADGES } from './badges.js';

/**
 * A thumbnail of the certificate.
 * - locked: a blurred, generic sample with a lock on top (no personal details)
 * - unlocked, not yet issued: a clear sample
 * - issued: the student's real certificate
 */
export function certPreview() {
  const done = LABS.filter((l) => store.solvedCount(l.id) >= l.total).length;
  const locked = !labsDone();
  const cert = store.state.cert;
  const labs = LABS.map((l) => l.title);
  const badge = (BADGES.find((b) => b.id === 'all') || {}).name;
  let opts;
  if (cert && !locked) {
    opts = { name: cert.name, date: cert.date, xp: cert.xp, rank: levelInfo(cert.xp).rank, labs, badge, id: certId(cert.name, cert.date, cert.xp) };
  } else {
    const name = locked ? 'Your Name Here' : (store.state.name || 'Your Name Here');
    opts = { name, date: ymd(new Date()), xp: store.state.xp, rank: levelInfo(store.state.xp).rank, labs, badge, id: 'CL-XXXX-XXXX-XXXX' };
  }
  const img = h('img', { class: 'cert-thumb-img', alt: locked ? 'Locked sample certificate' : 'Certificate preview', width: 720, height: 509 });
  const box = h('div', { class: `cert-thumb${locked ? ' locked' : ''}` },
    img,
    locked
      ? h('div', { class: 'cert-lock' },
        icon('lockclosed', 30),
        h('b', {}, 'Locked'),
        h('span', {}, `Finish all ${LABS.length} labs to unlock · ${done}/${LABS.length} done`))
      : null);
  // draw after the page has painted so navigation stays instant
  setTimeout(() => { img.src = previewURL(opts); img.classList.add('on'); }, 30);
  return box;
}
