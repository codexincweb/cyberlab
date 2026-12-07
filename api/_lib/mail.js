import { sendMail } from './deps.js';
import { esc } from './security.js';

const wrap = (title, body, btn, url) => `<!doctype html><html><body style="margin:0;background:#070b10;font-family:Segoe UI,Arial,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#070b10;padding:28px 12px"><tr><td align="center">
<table width="480" cellpadding="0" cellspacing="0" style="max-width:480px;background:#0f1822;border:1px solid #2a4058;border-radius:14px;padding:26px">
<tr><td style="font:800 14px monospace;letter-spacing:4px;color:#34f5a5">CYBERLAB</td></tr>
<tr><td style="padding-top:14px;font:700 20px monospace;color:#e8eff6">${esc(title)}</td></tr>
<tr><td style="padding:12px 0 20px;font-size:15px;line-height:1.6;color:#9fb2c4">${body}</td></tr>
<tr><td><a href="${esc(url)}" style="display:inline-block;background:#34f5a5;color:#04140d;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px">${esc(btn)}</a></td></tr>
<tr><td style="padding-top:20px;font-size:12px;color:#5f7387;line-height:1.5">If the button does not work, copy this link into your browser:<br><span style="word-break:break-all;color:#58c7ff">${esc(url)}</span><br><br>If you did not ask for this, you can safely ignore this email. Codex Inc</td></tr>
</table></td></tr></table></body></html>`;

export const sendVerifyEmail = (to, name, url) => sendMail({ to, subject: 'Verify your CyberLab account', html: wrap(`Welcome, ${name}`, 'Confirm your email address to unlock the labs. This link works for 24 hours.', 'Verify my email', url) });
export const sendResetEmail = (to, name, url) => sendMail({ to, subject: 'Reset your CyberLab password', html: wrap('Reset your password', `Hi ${esc(name)}, use the button below to choose a new password. This link works for 1 hour and only once.`, 'Choose a new password', url) });
