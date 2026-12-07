import { h, icon, toast } from './ui.js';
import { store, levelInfo, cleanName } from './store.js';
import { LABS } from './labs/index.js';
import { labsDone, checkBadges } from './game.js';
import { drawCertificate, certId, canvasBlob, CERT_W, CERT_H } from './certificate.js';
import { certPreview } from './certpreview.js';
import { jpegToPdf } from './lib/pdf.js';
import { APP } from './config.js';

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function lockedView(wrap) {
  const left = LABS.filter((l) => store.solvedCount(l.id) < l.total);
  const done = LABS.length - left.length;
  wrap.append(
    h('div', {}, h('div', { class: 'eyebrow' }, 'Certificate'), h('h1', {}, 'Finish every challenge to unlock it')),
    certPreview(),
    h('div', { class: 'card stack' },
      h('p', { class: 'muted' }, `Solve every challenge in all ${LABS.length} labs and you can put your name on a certificate to download, print and show. ${done} of ${LABS.length} labs complete.`),
      ...LABS.map((l) => {
        const n = store.solvedCount(l.id);
        const ok = n >= l.total;
        return h('a', { class: 'row between certrow', href: `#/lab/${l.id}`, 'data-lab': l.id, style: { textDecoration: 'none', color: 'inherit' } },
          h('div', { class: 'row' }, h('span', { class: ok ? 'res ok' : 'res dim' }, icon(ok ? 'check' : 'chevron', 18)), h('b', {}, l.title)),
          h('span', { class: `chip ${ok ? 'good' : ''}` }, `${n}/${l.total}`));
      }),
      left.length ? h('a', { class: 'btn primary', href: `#/lab/${left[0].id}` }, `Continue: ${left[0].title}`) : null));
}

export function certificateView(root) {
  const wrap = h('div', { class: 'stack' });
  root.append(wrap);
  if (!labsDone()) { lockedView(wrap); return; }

  const existing = store.state.cert;
  const input = h('input', { class: 'input', type: 'text', maxlength: '40', autocomplete: 'name', placeholder: 'Your full name as it should appear', 'aria-label': 'Name for the certificate', value: (existing && existing.name) || store.state.name || '' });
  const canvas = h('canvas', { class: 'certcanvas', role: 'img', hidden: true });
  const actions = h('div', { class: 'stack', hidden: true });
  const createBtn = h('button', { class: 'btn primary', type: 'button' }, existing ? 'Update name' : 'Create my certificate');
  let current = existing;

  const base = () => `CyberLab-Certificate-${(current.name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '')) || 'student'}`;

  function render(cert) {
    current = cert;
    const lv = levelInfo(cert.xp);
    drawCertificate(canvas, {
      name: cert.name,
      date: cert.date,
      xp: cert.xp,
      rank: lv.rank,
      labs: LABS.map((l) => l.title),
      id: certId(cert.name, cert.date, cert.xp),
    });
    canvas.setAttribute('aria-label', `Certificate of achievement awarded to ${cert.name}`);
    canvas.hidden = false;
    actions.hidden = false;
    createBtn.textContent = 'Update name';
  }

  createBtn.addEventListener('click', () => {
    const name = cleanName(input.value);
    if (name.length < 2) { toast('Enter your full name first', 'bad'); input.focus(); return; }
    const cert = store.setCert(name);
    if (!cert) return;
    render(cert);
    checkBadges();
    toast('Certificate ready', 'ok');
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') createBtn.click(); });

  async function downloadPng() {
    const blob = await canvasBlob(canvas, 'image/png');
    if (blob) saveBlob(blob, `${base()}.png`);
  }
  async function downloadPdf() {
    const jpg = await canvasBlob(canvas, 'image/jpeg', 0.93);
    if (!jpg) return;
    const bytes = new Uint8Array(await jpg.arrayBuffer());
    saveBlob(new Blob([jpegToPdf(bytes, CERT_W, CERT_H)], { type: 'application/pdf' }), `${base()}.pdf`);
  }
  async function share() {
    const blob = await canvasBlob(canvas, 'image/png');
    if (!blob) return;
    const file = new File([blob], `${base()}.png`, { type: 'image/png' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], text: `I completed every ${APP.name} security challenge! ${APP.hashtag}` });
        return;
      }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    await downloadPng();
    toast('Image saved. Attach it to your post.', 'ok');
  }

  actions.append(
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', type: 'button', onClick: downloadPdf }, icon('download', 18), 'Download PDF'),
      h('button', { class: 'btn', type: 'button', onClick: downloadPng }, icon('download', 18), 'Download PNG'),
      h('button', { class: 'btn', type: 'button', onClick: share }, icon('share', 18), 'Share')),
    h('p', { class: 'small muted' }, 'The certificate ID is a reference code made from your name, date and XP. This is a certificate of participation for a self-paced simulation, not an accredited qualification, so please describe it honestly when you share it.'));

  wrap.append(
    h('div', {}, h('div', { class: 'eyebrow' }, 'Certificate unlocked'), h('h1', {}, 'You finished every challenge')),
    h('div', { class: 'card stack' },
      h('p', { class: 'muted' }, 'Type your name exactly as you want it printed. Check the spelling before you share it.'),
      input, createBtn),
    canvas, actions);

  if (existing) render(existing);
}
