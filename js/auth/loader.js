import { h, icon } from '../ui.js';

let el = null;

/**
 * Full-screen "secure channel" loading screen. Shows on every auth page change and every request,
 * for at least `min` ms so it never flashes.
 */
export async function withLoader(lines, task = async () => {}, min = 900, opts = {}) {
  hide();
  const steps = [].concat(lines);
  const log = h('div', { class: 'boot-log mono', 'aria-hidden': 'true' });
  const fill = h('i');
  el = h('div', { class: 'boot', role: 'status', 'aria-live': 'polite' },
    h('div', { class: 'boot-core' },
      h('div', { class: 'boot-logo' }, icon('shield', 44), opts.spinner ? h('i', { class: 'boot-ring' }) : null, opts.spinner ? h('i', { class: 'boot-ring two' }) : null),
      h('div', { class: 'boot-name mono' }, opts.name || 'CYBERLAB'),
      h('div', { class: 'boot-bar' }, fill),
      log,
      h('span', { class: 'sr-only' }, steps[steps.length - 1])));
  document.body.append(el);
  const mine = el;
  requestAnimationFrame(() => { fill.style.width = '88%'; fill.style.transitionDuration = `${min}ms`; });
  const per = min / (steps.length + 1);
  steps.forEach((s, i) => setTimeout(() => {
    if (!mine.isConnected) return;
    const line = h('div', {}, h('span', { class: 'prompt' }, '>'), ` ${s}`);
    log.append(line);
    while (log.children.length > 3) log.firstChild.remove();
  }, per * i));
  const started = Date.now();
  let result; let err = null;
  try { result = await task(); } catch (e) { err = e; }
  const wait = Math.max(0, min - (Date.now() - started));
  await new Promise((r) => setTimeout(r, wait));
  fill.style.transitionDuration = '120ms';
  fill.style.width = '100%';
  await new Promise((r) => setTimeout(r, 140));
  mine.classList.add('out');
  setTimeout(() => mine.remove(), 260);
  if (el === mine) el = null;
  if (err) throw err;
  return result;
}

function hide() { if (el) { el.remove(); el = null; } }
