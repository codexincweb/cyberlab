import { APP } from './config.js';

// A new tip appears every 5 minutes. The tip is chosen from the clock, so everyone in a
// classroom or group chat sees the same tip at the same time. Add tips freely; keep them short.
export const ROTATE_MS = 5 * 60 * 1000;
export const CATEGORIES = { everyone: 'For everyone', dev: 'For developers' };

const E = (t, d) => ({ c: 'everyone', t, d });
const D = (t, d) => ({ c: 'dev', t, d });

export const EVERYONE = [
  E('Nobody needs your OTP', 'Your bank, telco or school will never ask for your PIN, OTP or full card number by call, SMS or DM. Anyone who asks is a fraudster.'),
  E('Protect your email first', 'Turn on 2-step verification for your email. Every other account can be reset through it, so it is the master key.'),
  E('Urgency is a trap', 'Scammers want you to act before you think: "24 hours", "last chance", "you have won". Pause, then verify through a second channel.'),
  E('Never share a WhatsApp code', 'If someone asks for the 6-digit code you just received, they are hijacking your account to scam your contacts. Do not send it, even to a friend.'),
  E('One password per account', 'Reuse turns one leak into many break-ins. Use a password manager, or a passphrase of 5 or more random words.'),
  E('Read the domain right to left', 'The real owner of a link is the part just before the first single slash, read from the end. futminna.edu.ng.fake-login.xyz belongs to fake-login.xyz.'),
  E('Update your phone', 'Security updates close holes that attackers are already using. Turn on automatic updates for your phone and your apps.'),
  E('Beware of APK links', 'Install apps from official stores only. "Loan", "betting" and "free data" APKs sent on WhatsApp or Telegram are a common way to get malware onto your phone.'),
  E('Watch for SIM-swap signs', 'If your phone suddenly loses network for no reason, call your telco and your bank immediately. Set a SIM PIN.'),
  E('Back up in threes', 'Keep 3 copies of what matters, on 2 different kinds of storage, with 1 copy somewhere else, such as the cloud. Ransomware and lost phones stop being disasters.'),
  E('Fees for free money = scam', 'Scholarships, grants and jobs that ask you to pay first are almost always fraud. Real opportunities do not charge you to receive money.'),
  E('Lock your screen', 'Use a PIN or biometric lock and enable Find My Device. A stolen unlocked phone is a stolen identity.'),
  E('Public Wi-Fi is shared', 'Avoid banking on public Wi-Fi. Use mobile data, or a VPN you trust, and only log in to https pages.'),
  E('Check app permissions', 'A torch app does not need your contacts or SMS. Deny permissions that do not match what the app does.'),
  E('Fake customer care', 'Scammers reply to your public complaints pretending to be support. Only use contact details from the official website or app.'),
  E('Report, do not just delete', 'Use "Report phishing" in your email app and tell your school ICT desk. Reporting protects the next student.'),
  E('Unknown USB = unknown risk', 'Do not plug in a flash drive you found or were handed. It can carry malware or act like a keyboard.'),
  E('Do not let strangers "help" at the ATM', 'Cover the keypad and never share your PIN. If a card is swallowed, call your bank from the number on its official site.'),
  E('Try passkeys', 'Passkeys replace passwords with a cryptographic key tied to your device, so there is nothing to phish. Turn them on wherever a site offers them.'),
  E('Check if you were breached', 'Search your email address at haveibeenpwned.com. If it shows up in a leak, change that password everywhere you reused it and turn on 2-step verification.'),
  E('Think before you scan', 'A QR code can hide a malicious link. Check the address your phone shows before opening it, and never scan codes from random stickers or unsolicited messages.'),
];

export const DEV = [
  D('Never commit secrets', 'API keys, .env files and service-account JSON do not belong in Git. Use .gitignore and environment variables. If a key leaks, rotate it at once: deleting the commit is not enough, because history and forks keep it.'),
  D('Hash passwords properly', 'Store passwords with bcrypt, scrypt or Argon2 and a unique salt per user. Never plain SHA-256 or MD5, and never reversible encryption. The Password Lab shows why.'),
  D('Parameterise every query', 'Prepared statements stop SQL injection. Never build a query by joining strings that contain user input, even for "internal" tools.'),
  D('Validate on the server', 'Front-end checks are for user experience only. Attackers skip your UI and call your API directly, so re-check every input, role and price on the server.'),
  D('Lock down your Firebase rules', 'Test-mode rules like "allow read, write: if true" expose your whole database to the internet. Write rules by user id and role, and test them with the emulator before launch.'),
  D('Escape output, stop XSS', 'Do not insert user text with innerHTML. Use textContent or your framework\'s escaping, and add a Content-Security-Policy as a second layer.'),
  D('Secure your cookies', 'Set session cookies HttpOnly, Secure and SameSite. Anything stored in localStorage can be read by a single injected script.'),
  D('Rate-limit logins and OTPs', 'Slow down repeated attempts and add a lockout or delay. This blunts brute force and credential stuffing. Add MFA for anything sensitive.'),
  D('Update your dependencies', 'Run npm audit or enable Dependabot, commit your lockfile, and delete packages you no longer use. Most breaches come through a library, not your own code.'),
  D('Least privilege everywhere', 'Give each API key, service account and database user only the permissions it needs. A read-only key cannot delete your data.'),
  D('HTTPS everywhere', 'Redirect all http traffic to https and send an HSTS header. Free certificates are available from Let\'s Encrypt and from most hosts.'),
  D('Do not log secrets', 'Keep passwords, tokens, OTPs and card data out of logs and error messages. Show users a generic error and keep the details server-side.'),
  D('Protect your GitHub account', 'Turn on 2FA or a passkey, and review which apps have access to your repos. If your account is taken over, attackers can ship malicious code under your name.'),
  D('A JWT is signed, not secret', 'The payload is only Base64 (see Crypto Puzzle 2), so anyone can read it. Never put secrets inside. Always verify the signature and expiry, and fix the allowed algorithm.'),
  D('Treat uploads as hostile', 'Check type and size on the server, rename files, store them outside the web root, and never execute them. Do not trust the file extension.'),
  D('Review code before you paste it', 'Snippets from forums and AI tools can contain insecure patterns. Read, test and understand them first, and never paste secrets or private data into a prompt.'),
  D('Fail closed', 'If an authorisation check errors or times out, deny access. A broken check that defaults to "allow" is an open door.'),
  D('Have a breach plan', 'Know how to rotate keys, restore from backup and notify users before something goes wrong. Publish a security contact so researchers can reach you.'),
];

function interleave(a, b) {
  const out = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i]) out.push(a[i]);
    if (b[i]) out.push(b[i]);
  }
  return out;
}
export const TIPS = interleave(EVERYONE, DEV);

export const slotOf = (now = Date.now()) => Math.floor(now / ROTATE_MS);
export const msToNext = (now = Date.now()) => ROTATE_MS - (now % ROTATE_MS);
export const listFor = (filter) => (filter === 'everyone' ? EVERYONE : filter === 'dev' ? DEV : TIPS);

/** The tip for a moment in time. `skip` previews upcoming tips without waiting. */
export function tipAt(now = Date.now(), filter = 'all', skip = 0) {
  const list = listFor(filter);
  return list[(slotOf(now) + skip) % list.length];
}

export function tipShareText(tip) {
  const url = /^https?:/.test(location.protocol) ? `\n\nPractise it free: ${location.origin}${location.pathname}` : '';
  return `${APP.hashtag}\n\n${tip.t}: ${tip.d}${url}`;
}

function wrapLines(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

/** Draws a shareable 1080x1350 tip card onto a canvas. */
export function drawTipCard(canvas, tip) {
  const W = 1080, H = 1350, pad = 84;
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  const sans = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  const mono = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#071018');
  g.addColorStop(1, '#0a2a26');
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(88,199,255,0.07)';
  c.lineWidth = 2;
  for (let x = 0; x <= W; x += 60) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
  for (let y = 0; y <= H; y += 60) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }

  c.fillStyle = '#34f5a5';
  c.fillRect(pad, 110, 140, 10);
  c.font = `700 46px ${mono}`;
  c.fillText(APP.tipsName.toUpperCase(), pad, 190);

  const label = (CATEGORIES[tip.c] || '').toUpperCase();
  c.font = `700 30px ${mono}`;
  const lw = c.measureText(label).width + 44;
  c.strokeStyle = tip.c === 'dev' ? '#58c7ff' : '#34f5a5';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(pad + 30, 226);
  c.lineTo(pad + lw - 30, 226);
  c.arc(pad + lw - 30, 256, 30, -Math.PI / 2, Math.PI / 2);
  c.lineTo(pad + 30, 286);
  c.arc(pad + 30, 256, 30, Math.PI / 2, (3 * Math.PI) / 2);
  c.closePath();
  c.stroke();
  c.fillStyle = tip.c === 'dev' ? '#58c7ff' : '#34f5a5';
  c.fillText(label, pad + 22, 267);

  c.fillStyle = '#e8eff6';
  c.font = `800 84px ${sans}`;
  let y = 420;
  for (const l of wrapLines(c, tip.t, W - pad * 2)) { c.fillText(l, pad, y); y += 100; }

  y += 30;
  c.fillStyle = '#b9c9d8';
  let size = 58;
  let lines;
  const room = H - 230 - y;
  for (; size >= 34; size -= 2) {
    c.font = `500 ${size}px ${sans}`;
    lines = wrapLines(c, tip.d, W - pad * 2);
    if (lines.length * size * 1.45 <= room) break;
  }
  for (const l of lines) { c.fillText(l, pad, y); y += size * 1.45; }

  c.fillStyle = '#1d2c3c';
  c.fillRect(pad, H - 170, W - pad * 2, 2);
  c.fillStyle = '#34f5a5';
  c.font = `700 40px ${mono}`;
  c.fillText(APP.name, pad, H - 100);
  c.fillStyle = '#8fa3b6';
  c.font = `500 34px ${sans}`;
  c.fillText(`by ${APP.brand}`, pad, H - 52);
}
