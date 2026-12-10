// Draws the completion certificate onto a canvas (A4 landscape, 2100x1485) with no images or fonts to load.
import { APP } from './config.js';
import { sha256 } from './lib/sha256.js';

export const CERT_W = 2100;
export const CERT_H = 1485;

const NAVY = '#0b1f3a';
const INK = '#14305c';
const GREEN = '#0b9b66';
const NEON = '#35f5a5';
const GOLD = '#b8892d';
const PAPER = '#fbf6e9';
const SERIF = 'Georgia, "Times New Roman", "Noto Serif", serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

/** A short reference code made from the name, date and XP. It is a label, not a verification system. */
export function certId(name, date, xp) {
  const h = sha256(`${name.toLowerCase()}|${date}|${xp}`).slice(0, 12).toUpperCase();
  return `CL-${h.slice(0, 4)}-${h.slice(4, 8)}-${h.slice(8, 12)}`;
}

export function formatDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

// ---------- small drawing helpers ----------
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Draws text one character at a time so letter-spacing works in every browser. */
function spaced(ctx, text, x, y, gap, align = 'center') {
  const chars = Array.from(text);
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let cx = align === 'center' ? x - total / 2 : align === 'left' ? x : x - total;
  ctx.textAlign = 'left';
  chars.forEach((c, i) => { ctx.fillText(c, cx, y); cx += widths[i] + gap; });
  return total;
}

function shield(ctx, cx, cy, s) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - s);
  ctx.lineTo(cx + 0.78 * s, cy - 0.72 * s);
  ctx.lineTo(cx + 0.78 * s, cy + 0.05 * s);
  ctx.bezierCurveTo(cx + 0.78 * s, cy + 0.5 * s, cx + 0.4 * s, cy + 0.85 * s, cx, cy + s);
  ctx.bezierCurveTo(cx - 0.4 * s, cy + 0.85 * s, cx - 0.78 * s, cy + 0.5 * s, cx - 0.78 * s, cy + 0.05 * s);
  ctx.lineTo(cx - 0.78 * s, cy - 0.72 * s);
  ctx.closePath();
}
function tick(ctx, cx, cy, s) {
  ctx.beginPath();
  ctx.moveTo(cx - 0.34 * s, cy + 0.04 * s);
  ctx.lineTo(cx - 0.08 * s, cy + 0.3 * s);
  ctx.lineTo(cx + 0.4 * s, cy - 0.26 * s);
}

function guillocheBand(ctx, x, y, w, h, color, alpha, phase = 0) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.5;
  const lines = 16;
  const period = h * 1.7;
  for (let i = 0; i < lines; i++) {
    ctx.beginPath();
    for (let px = 0; px <= w; px += 3) {
      const t = (px / period) * Math.PI * 2 + phase;
      const py = y + h / 2 + Math.sin(t + (i * Math.PI * 2) / lines) * (h / 2 - 2);
      if (px === 0) ctx.moveTo(x + px, py); else ctx.lineTo(x + px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function rosette(ctx, cx, cy, R, n, color, alpha) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 2;
  for (let i = 0; i < n; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / n);
    ctx.beginPath();
    ctx.ellipse(0, -R * 0.5, R * 0.16, R * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  for (const k of [R, R * 0.62, R * 0.3]) { ctx.beginPath(); ctx.arc(0, 0, k, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
}

function frame(ctx, W, H) {
  // woven guilloche bands on all four sides
  const o = 86, b = 48;
  for (const [col, a, ph] of [[NAVY, 0.55, 0], [GOLD, 0.6, Math.PI / 3]]) {
    guillocheBand(ctx, o, o, W - 2 * o, b, col, a, ph);
    guillocheBand(ctx, o, H - o - b, W - 2 * o, b, col, a, ph);
    ctx.save();
    ctx.translate(o + b, o + b);
    ctx.rotate(Math.PI / 2);
    guillocheBand(ctx, 0, 0, H - 2 * (o + b), b, col, a, ph);
    ctx.restore();
    ctx.save();
    ctx.translate(W - o, o + b);
    ctx.rotate(Math.PI / 2);
    guillocheBand(ctx, 0, 0, H - 2 * (o + b), b, col, a, ph);
    ctx.restore();
  }
  // solid borders
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 16;
  ctx.strokeRect(46, 46, W - 92, H - 92);
  ctx.lineWidth = 3;
  ctx.strokeRect(78, 78, W - 156, H - 156);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 5;
  ctx.strokeRect(150, 150, W - 300, H - 300);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(164, 164, W - 328, H - 328);
  // corner ornaments
  const corners = [[150, 150, 0], [W - 150, 150, Math.PI / 2], [W - 150, H - 150, Math.PI], [150, H - 150, (3 * Math.PI) / 2]];
  ctx.strokeStyle = GOLD;
  for (const [x, y, a] of corners) {
    for (const [r, lw] of [[34, 3], [58, 2], [82, 1.5]]) {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(x, y, r, a, a + Math.PI / 2);
      ctx.stroke();
    }
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
  }
}

function sealGraphic(ctx, cx, cy, r, year) {
  // ribbon tails
  ctx.save();
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    const x0 = cx + dir * 12;
    const x1 = cx + dir * 70;
    ctx.moveTo(x0, cy + r - 40);
    ctx.lineTo(x1, cy + r - 40);
    ctx.lineTo(x1, cy + r + 46);
    ctx.lineTo((x0 + x1) / 2, cy + r + 22);
    ctx.lineTo(x0, cy + r + 46);
    ctx.closePath();
    ctx.fillStyle = NAVY;
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
  // scalloped medal
  ctx.beginPath();
  for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.01) {
    const rr = r * (1 + 0.04 * Math.cos(32 * a));
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r * 1.05);
  g.addColorStop(0, '#fbeaa8');
  g.addColorStop(0.55, '#d9b45a');
  g.addColorStop(1, '#9c6f1c');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#8a5f12';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,248,214,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(110,76,14,0.55)';
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.6, 0, Math.PI * 2); ctx.stroke();

  // text curved along the top of the ring
  ctx.save();
  ctx.fillStyle = '#5a3d08';
  ctx.font = `700 15px ${SANS}`;
  const text = 'ALL CHALLENGES COMPLETE';
  const radius = r * 0.73;
  const sp = 3.2;
  const chars = Array.from(text);
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, w) => a + w + sp, 0) - sp;
  let a = -total / radius / 2;
  chars.forEach((ch, i) => {
    const ang = (widths[i] + (i < chars.length - 1 ? sp : 0)) / radius;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a + widths[i] / radius / 2);
    ctx.fillText(ch, -widths[i] / 2, -radius + 5);
    ctx.restore();
    a += ang;
  });
  ctx.restore();

  // shield and year in the centre
  shield(ctx, cx, cy - 6, r * 0.36);
  ctx.fillStyle = NAVY;
  ctx.fill();
  tick(ctx, cx, cy - 6, r * 0.36);
  ctx.strokeStyle = '#f5d98a';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = '#5a3d08';
  ctx.font = `700 17px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(year, cx, cy + r * 0.58);
}

/** A hand-drawn style scribble used as the CEO's signature. */
function signature(ctx, cx, cy, s = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.07);
  ctx.scale(s, s);
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(-200, 22);
  ctx.bezierCurveTo(-170, -70, -105, -120, -78, -52);
  ctx.bezierCurveTo(-62, -8, -118, 26, -126, -14);
  ctx.bezierCurveTo(-134, -58, -44, -96, -14, -34);
  ctx.bezierCurveTo(6, 10, 34, -86, 66, -66);
  ctx.bezierCurveTo(98, -46, 58, 18, 92, 8);
  ctx.bezierCurveTo(128, -4, 140, -74, 172, -58);
  ctx.bezierCurveTo(204, -42, 126, 34, -150, 44);
  ctx.stroke();
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-170, 60);
  ctx.bezierCurveTo(-60, 52, 80, 56, 210, 36);
  ctx.stroke();
  ctx.restore();
}

/** The CODEX HACKLAB wordmark: a terminal-style plate with a prompt, neon HACK and a cursor. */
function wordmark(ctx, cx, cy) {
  // HACK and LAB sit tight together so the name reads as CODEX HACKLAB.
  const parts = [
    { t: '>', font: `800 40px ${MONO}`, color: NEON, after: 16 },
    { t: 'CODEX', font: `800 40px ${SANS}`, color: '#ffffff', after: 28 },
    { t: 'HACK', font: `800 40px ${MONO}`, color: NEON, after: 5 },
    { t: 'LAB', font: `800 40px ${SANS}`, color: '#ffffff', after: 0 },
  ];
  const sp = 5;
  let total = 0;
  for (const p of parts) {
    ctx.font = p.font;
    p.w = Array.from(p.t).reduce((a, c) => a + ctx.measureText(c).width + sp, 0) - sp;
    total += p.w + p.after;
  }
  const cursorW = 22;
  const padX = 34;
  const plateW = total + cursorW + 16 + padX * 2;
  const plateH = 78;
  const x0 = cx - plateW / 2;
  const y0 = cy - plateH / 2;

  const g = ctx.createLinearGradient(x0, y0, x0 + plateW, y0 + plateH);
  g.addColorStop(0, '#0b1f3a');
  g.addColorStop(1, '#15406b');
  rrect(ctx, x0, y0, plateW, plateH, 16);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();
  // faint scan lines
  ctx.save();
  rrect(ctx, x0, y0, plateW, plateH, 16);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let y = y0 + 4; y < y0 + plateH; y += 6) ctx.fillRect(x0, y, plateW, 1.5);
  ctx.restore();

  let x = x0 + padX;
  for (const p of parts) {
    ctx.font = p.font;
    ctx.fillStyle = p.color;
    const w = spaced(ctx, p.t, x, cy + 14, sp, 'left');
    x += w + p.after;
  }
  ctx.fillStyle = NEON;
  ctx.fillRect(x + 16, cy - 18, cursorW, 38);
}

function paper(ctx, W, H) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(255,255,255,0)');
  v.addColorStop(1, 'rgba(184,137,45,0.16)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}

/**
 * opts: { name, date: 'YYYY-MM-DD', xp, rank, labs: string[], id }
 */
export function drawCertificate(canvas, opts) {
  const W = CERT_W;
  const H = CERT_H;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const cx = W / 2;
  ctx.textBaseline = 'alphabetic';

  paper(ctx, W, H);
  rosette(ctx, cx, H / 2 + 30, 640, 48, GOLD, 0.11);
  rosette(ctx, cx, H / 2 + 30, 430, 36, GREEN, 0.09);
  frame(ctx, W, H);

  // emblem + organisation line
  shield(ctx, cx, 232, 36);
  ctx.fillStyle = NAVY;
  ctx.fill();
  tick(ctx, cx, 232, 36);
  ctx.strokeStyle = NEON;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.font = `700 26px ${MONO}`;
  spaced(ctx, `${APP.name.toUpperCase()}  ·  SECURITY TRAINING`, cx, 307, 9);

  // title
  ctx.fillStyle = NAVY;
  ctx.font = `700 132px ${SERIF}`;
  spaced(ctx, 'CERTIFICATE', cx, 440, 22);
  ctx.fillStyle = GOLD;
  ctx.font = `700 42px ${SANS}`;
  const sw = spaced(ctx, 'OF ACHIEVEMENT', cx, 503, 16);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + dir * (sw / 2 + 40), 490);
    ctx.lineTo(cx + dir * (sw / 2 + 330), 490);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + dir * (sw / 2 + 30), 490, 6, 0, Math.PI * 2);
    ctx.fillStyle = GOLD;
    ctx.fill();
  }

  // recipient
  ctx.fillStyle = INK;
  ctx.font = `italic 42px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText('This certifies that', cx, 575);

  let size = 138;
  ctx.font = `italic 700 ${size}px ${SERIF}`;
  while (ctx.measureText(opts.name).width > 1500 && size > 56) {
    size -= 4;
    ctx.font = `italic 700 ${size}px ${SERIF}`;
  }
  ctx.fillStyle = NAVY;
  ctx.textAlign = 'center';
  ctx.fillText(opts.name, cx, 712);

  const fl = ctx.createLinearGradient(cx - 780, 0, cx + 780, 0);
  fl.addColorStop(0, 'rgba(184,137,45,0)');
  fl.addColorStop(0.5, GOLD);
  fl.addColorStop(1, 'rgba(184,137,45,0)');
  ctx.strokeStyle = fl;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 780, 752);
  ctx.lineTo(cx + 780, 752);
  ctx.stroke();
  ctx.save();
  ctx.translate(cx, 752);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = GOLD;
  ctx.fillRect(-8, -8, 16, 16);
  ctx.restore();

  // citation
  ctx.fillStyle = INK;
  ctx.font = `400 37px ${SERIF}`;
  ctx.textAlign = 'center';
  const text = `has successfully completed all ${opts.labs.length} ${APP.name} security challenges, demonstrating practical skill in phishing analysis, password security, network traffic analysis, cryptography, SQL injection defence, web reconnaissance and password profiling.`;
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > 1500 && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  lines.slice(0, 4).forEach((l, i) => ctx.fillText(l, cx, 810 + i * 45));

  // one badge: the final badge earned
  const badge = String(opts.badge || 'Full-Stack Defender').toUpperCase();
  ctx.font = `800 30px ${SANS}`;
  const iconW = 44;
  let bw = 0;
  for (const c of Array.from(badge)) bw += ctx.measureText(c).width + 3;
  const pw = bw + iconW + 80;
  const px = cx - pw / 2;
  const py = 985;
  rrect(ctx, px, py - 34, pw, 68, 34);
  ctx.fillStyle = 'rgba(11,155,102,0.10)';
  ctx.fill();
  ctx.strokeStyle = GREEN;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(px + 28, py + 1);
  ctx.lineTo(px + 38, py + 11);
  ctx.lineTo(px + 54, py - 9);
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.font = `800 30px ${SANS}`;
  let tx = px + 28 + iconW + 10;
  for (const c of Array.from(badge)) { ctx.fillText(c, tx, py + 10); tx += ctx.measureText(c).width + 3; }
  ctx.textAlign = 'center';

  // left block: date, XP, id
  const lx = 520;
  const block = (label, value, y, font) => {
    ctx.fillStyle = GOLD;
    ctx.font = `700 20px ${MONO}`;
    spaced(ctx, label, lx, y, 5);
    ctx.fillStyle = NAVY;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.fillText(value, lx, y + 38);
  };
  block('DATE OF ISSUE', formatDate(opts.date), 1066, `600 31px ${SERIF}`);
  block('XP EARNED', `${opts.xp} XP  ·  ${opts.rank}`, 1154, `600 31px ${SERIF}`);
  block('CERTIFICATE ID', opts.id, 1242, `600 29px ${MONO}`);

  // centre seal
  sealGraphic(ctx, cx, 1138, 96, opts.date.slice(0, 4));

  // right block: signature, line, wordmark, title
  const sx = W - 520;
  signature(ctx, sx, 1100, 0.84);
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(sx - 270, 1160);
  ctx.lineTo(sx + 270, 1160);
  ctx.stroke();
  ctx.fillStyle = NAVY;
  ctx.font = `700 46px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(APP.ceo, sx, 1212);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = GOLD;
  ctx.font = `700 21px ${MONO}`;
  spaced(ctx, APP.ceoTitle.toUpperCase(), sx, 1282, 6);
}

export function canvasBlob(canvas, type = 'image/png', quality = 0.92) {
  return new Promise((res) => canvas.toBlob(res, type, quality));
}

const previewCache = new Map();
/** A small JPEG data URL of a certificate, for thumbnails. Cached so it is only drawn once per session. */
export function previewURL(opts, width = 720) {
  const key = [opts.name, opts.date, opts.xp, opts.rank, opts.id, width].join('|');
  if (previewCache.has(key)) return previewCache.get(key);
  const big = document.createElement('canvas');
  drawCertificate(big, opts);
  const small = document.createElement('canvas');
  small.width = width;
  small.height = Math.round((width * CERT_H) / CERT_W);
  const c = small.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(big, 0, 0, small.width, small.height);
  const url = small.toDataURL('image/jpeg', 0.82);
  previewCache.set(key, url);
  return url;
}
