// "Firewall gate": slide a missing circuit piece into its gap. No third-party service.
// HONEST NOTE: this is a client-side speed bump that stops lazy scripts and casual abuse.
// A determined attacker can read the answer from the page. For real bot protection, turn on
// a CAPTCHA service such as Cloudflare Turnstile or reCAPTCHA later - see README.
import { h } from '../ui.js';

const W = 300; const H = 150; const S = 38; const TAB = 8; const PW = S + TAB; const TOL = 3;
let until = 0;
export const humanValid = () => Date.now() < until;
export const markHuman = () => { until = Date.now() + 10 * 60 * 1000; };

function rnd(n) { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; }

function piecePath(ctx, x, y) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + S, y);
  ctx.lineTo(x + S, y + S * 0.36);
  ctx.arc(x + S + TAB * 0.55, y + S * 0.5, TAB * 0.62, -Math.PI * 0.65, Math.PI * 0.65, false); // tab on the right
  ctx.lineTo(x + S, y + S * 0.64);
  ctx.lineTo(x + S, y + S);
  ctx.lineTo(x, y + S);
  ctx.closePath();
}

function drawBoard() {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#0a1a22'); grad.addColorStop(1, '#0d2a26');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < 16; i++) {
    let x = rnd(W); let y = rnd(H);
    g.strokeStyle = `rgba(${40 + rnd(40)}, ${150 + rnd(90)}, ${120 + rnd(60)}, ${0.35 + rnd(40) / 100})`;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 3; k++) { if (k % 2) y += rnd(70) - 35; else x += rnd(90) - 45; g.lineTo(x, y); }
    g.stroke();
    g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(x, y, 3 + rnd(3), 0, 7); g.fill();
  }
  g.font = '10px ui-monospace, Menlo, Consolas, monospace';
  for (let i = 0; i < 9; i++) {
    g.fillStyle = `rgba(88, 199, 255, ${0.25 + rnd(30) / 100})`;
    g.fillText(`0x${(rnd(0xfff) + 0x100).toString(16).toUpperCase()}`, rnd(W - 34), 12 + rnd(H - 14));
  }
  return c;
}

export function mountPuzzle(box, onPass) {
  let tx; let ty; let board; let attempts = 0;
  let first = 0; let moves = 0; let busy = false; let dead = false;

  const canvas = h('canvas', { class: 'pz-canvas', width: W, height: H, role: 'img', 'aria-label': 'Circuit board with a missing piece' });
  const piece = h('canvas', { class: 'pz-piece', width: PW + 6, height: S + 6, 'aria-hidden': 'true' });
  const slider = h('input', { class: 'pz-slider', type: 'range', min: '0', max: String(W - PW), step: '1', value: '0', 'aria-label': 'Slide the piece to fill the gap. Use arrow keys, then press Enter to check.' });
  const status = h('div', { class: 'pz-status mono', role: 'status', 'aria-live': 'polite' }, 'Slide the piece into the gap');
  const stage = h('div', { class: 'pz-stage' }, canvas, piece);
  box.append(stage, h('div', { class: 'pz-track' }, slider, h('span', { class: 'pz-hint mono' }, 'slide to fit  ›››')), status);

  function build() {
    board = drawBoard();
    tx = 90 + rnd(W - PW - 100);
    ty = 14 + rnd(H - S - 28);
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, W, H);
    g.drawImage(board, 0, 0);
    piecePath(g, tx, ty);
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fill();
    g.strokeStyle = 'rgba(52,245,165,.9)'; g.lineWidth = 1.5; g.stroke();
    const p = piece.getContext('2d');
    p.clearRect(0, 0, piece.width, piece.height);
    p.save();
    p.translate(3, 3);
    piecePath(p, 0, 0);
    p.clip();
    p.drawImage(board, -tx, -ty);
    p.restore();
    p.save(); p.translate(3, 3); piecePath(p, 0, 0);
    p.strokeStyle = '#34f5a5'; p.lineWidth = 2; p.shadowColor = '#34f5a5'; p.shadowBlur = 6; p.stroke(); p.restore();
    piece.style.top = `${((ty - 3) / H) * 100}%`;
    piece.style.width = `${((PW + 6) / W) * 100}%`;
    slider.value = '0';
    place();
    first = 0; moves = 0;
  }
  const place = () => { piece.style.left = `${((Number(slider.value) - 3) / W) * 100}%`; };

  function say(t, kind = '') { status.textContent = t; status.className = `pz-status mono ${kind}`; }

  function check() {
    if (busy || dead) return;
    const v = Number(slider.value);
    const human = moves >= 3 && first && Date.now() - first >= 350;
    if (Math.abs(v - tx) <= TOL && human) {
      busy = true;
      stage.classList.add('ok');
      say('Human verified ✓', 'ok');
      slider.disabled = true;
      setTimeout(() => { if (!dead) onPass(); }, 700);
    } else if (v > 0) {
      attempts += 1;
      stage.classList.add('shake');
      setTimeout(() => stage.classList.remove('shake'), 400);
      say(attempts >= 3 ? 'Not quite. New board generated.' : 'Not quite. Try again.', 'bad');
      build();
    }
  }

  slider.addEventListener('input', () => { if (!first) first = Date.now(); moves++; place(); });
  slider.addEventListener('pointerup', check);
  slider.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
  build();
  return { destroy() { dead = true; } };
}
