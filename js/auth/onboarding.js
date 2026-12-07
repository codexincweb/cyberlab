import { h } from '../ui.js';
import { hackerIcon, throwMessage } from './hacker.js';
import { APP } from '../config.js';

const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const messages = (name) => [
  { title: `Welcome, ${name}.`, text: 'Identity confirmed. Human verified. You are inside CyberLab. Most people only read about cybersecurity. You are about to practise it.' },
  { title: 'Why the black hat?', text: 'I think like an attacker so you can learn to stop one. Every trick in these labs is a safe simulation. Never use these skills on any system you do not own or have written permission to test.' },
  { title: 'Your five missions', text: 'Phishing Inbox, Link Inspector, Password Lab, Traffic Analysis and Crypto Puzzles. Solve challenges to earn XP and climb from Rookie to Architect.' },
  { title: 'Read the stories', text: 'The Learn tab tells the history of John the Ripper and how ASCII is used to crack passwords. The Tips tab drops a fresh security tip every five minutes, for everyone and for developers.' },
  { title: 'Earn your certificate', text: `Finish all five labs and you can claim a certificate signed by ${APP.ceo}. Your progress is saved to your account, so you can pick up on any device.` },
];

/** Shows the welcome sequence. Resolves when the student taps "Enter the lab" or skips. */
export function runOnboarding(root, name) {
  return new Promise((resolve) => {
    const list = messages(name);
    let i = 0; let timer = 0;
    const hacker = hackerIcon();
    const title = h('h2', { class: 'ob-title mono' });
    const text = h('p', { class: 'ob-text', 'aria-live': 'polite' });
    const dots = h('div', { class: 'ob-dots', 'aria-hidden': 'true' }, list.map(() => h('i')));
    const next = h('button', { class: 'btn primary', type: 'button' });
    const skip = h('button', { class: 'btn ghost small', type: 'button', onClick: finish }, 'Skip intro');
    const bubble = h('div', { class: 'ob-bubble' }, h('div', { class: 'ob-from mono' }, 'CODEX // hacker'), title, text);
    root.replaceChildren(h('div', { class: 'ob' },
      h('div', { class: 'ob-stage' }, hacker, bubble),
      dots,
      h('div', { class: 'row between' }, skip, next)));

    function finish() { clearInterval(timer); resolve(); }

    function show() {
      const m = list[i];
      clearInterval(timer);
      title.textContent = m.title;
      bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
      throwMessage(hacker);
      [...dots.children].forEach((d, k) => d.className = k === i ? 'on' : k < i ? 'seen' : '');
      next.textContent = i === list.length - 1 ? 'Enter the lab' : 'Next';
      if (reduce()) { text.textContent = m.text; return; }
      text.textContent = '';
      let n = 0;
      timer = setInterval(() => {
        n += 2;
        text.textContent = m.text.slice(0, n);
        if (n >= m.text.length) clearInterval(timer);
      }, 18);
      next.dataset.full = m.text;
    }

    next.addEventListener('click', () => {
      if (text.textContent.length < list[i].text.length) { clearInterval(timer); text.textContent = list[i].text; return; } // first tap completes the typing
      if (i === list.length - 1) { finish(); return; }
      i += 1; show();
    });
    show();
    next.focus();
  });
}
