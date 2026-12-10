import { h, icon, toast } from './ui.js';
import { levelInfo } from './store.js';

// Draws a shareable picture of the top 5 and offers Share / Download.
export function drawBoardCard(rows, title, sub) {
  const W = 1080, H = 1350;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#05080f'); g.addColorStop(1, '#0b1626');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(34,211,238,.08)'; x.lineWidth = 1;
  for (let i = 0; i < W; i += 54) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke(); }
  for (let j = 0; j < H; j += 54) { x.beginPath(); x.moveTo(0, j); x.lineTo(W, j); x.stroke(); }
  x.fillStyle = '#22d3ee'; x.font = '700 34px monospace'; x.textAlign = 'center';
  x.fillText('CYBERLAB', W / 2, 120);
  x.fillStyle = '#e6f1ff'; x.font = '800 78px sans-serif';
  x.fillText(title, W / 2, 230);
  x.fillStyle = '#7e93ad'; x.font = '500 34px sans-serif';
  x.fillText(sub, W / 2, 290);
  const medal = ['#facc15', '#cbd5e1', '#d9893b', '#22d3ee', '#22d3ee'];
  rows.slice(0, 5).forEach((r, i) => {
    const y = 360 + i * 148;
    x.fillStyle = 'rgba(255,255,255,.05)'; x.beginPath(); x.roundRect(80, y, W - 160, 124, 22); x.fill();
    x.strokeStyle = i === 0 ? '#facc15' : 'rgba(34,211,238,.35)'; x.lineWidth = i === 0 ? 3 : 2; x.stroke();
    x.fillStyle = medal[i]; x.font = '800 60px sans-serif'; x.textAlign = 'left'; x.fillText(String(r.rank || i + 1), 120, y + 82);
    x.fillStyle = '#e6f1ff'; x.font = '700 44px sans-serif';
    x.fillText(String(r.name).slice(0, 18), 214, y + 62);
    x.fillStyle = '#7e93ad'; x.font = '500 28px sans-serif'; x.fillText(levelInfo(r.xp).rank, 214, y + 100);
    x.fillStyle = '#22d3ee'; x.font = '700 44px monospace'; x.textAlign = 'right'; x.fillText(`${r.xp} XP`, W - 120, y + 80);
  });
  x.textAlign = 'center'; x.fillStyle = '#7e93ad'; x.font = '500 30px sans-serif';
  x.fillText('Hands-on cybersecurity labs. Think you can beat them?', W / 2, 1230);
  return c;
}

export async function shareBoard(canvas, text) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  const file = new File([blob], 'cyberlab-top5.png', { type: 'image/png' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cyberlab-top5.png';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Picture saved. Share it from your gallery.', 'ok');
}

// A preview plus a share button for a list of rows.
export function shareBlock(rows, title, sub, text) {
  const canvas = drawBoardCard(rows, title, sub);
  canvas.className = 'lbshare-img';
  const btn = h('button', { class: 'btn primary', type: 'button', 'data-share-board': '' }, icon('share', 16), 'Share card');
  btn.addEventListener('click', () => shareBoard(canvas, text));
  return h('div', { class: 'stack' }, canvas, btn);
}
