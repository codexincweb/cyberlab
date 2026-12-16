import { h, icon } from './ui.js';

export const CONTACT_EMAIL = 'codexinc.web@gmail.com';
const UPDATED = '12 December 2026';

const mailCta = (subject, label = CONTACT_EMAIL) => h('a', {
  class: 'mail-cta', href: `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`, 'data-mail-cta': '', 'aria-label': `Send an email to ${CONTACT_EMAIL}`,
}, h('span', { class: 'mail-ico' }, icon('mail', 30)), h('span', { class: 'mail-txt' }, h('small', {}, 'Email us'), h('b', {}, label)));

const sec = (title, ...kids) => h('section', { class: 'info-sec stack' }, h('h2', {}, title), ...kids);
const p = (t) => h('p', {}, t);
const ul = (items) => h('ul', { class: 'info-list' }, items.map((t) => h('li', {}, t)));

const PAGES = {
  privacy: {
    title: 'Privacy Policy',
    eyebrow: `Last updated ${UPDATED}`,
    body: () => [
      p('CyberLab is a cybersecurity training app made by Codex Inc. This page explains what we collect, why, and the choices you have. We keep it short and plain.'),
      sec('What we collect',
        ul([
          'Account details: the name and email from your Google account, or the username and email you register with. Passwords are never stored. Only a one-way scrambled version is kept.',
          'Your progress: XP, solved challenges, badges, streak, the profile name you choose, and your certificate name and date.',
          'Leaderboard and Hall of Fame: your profile name and XP (or the date you finished) are shown to other students. Choose a profile name you are happy to share. It does not have to be your real name.',
          'Community profile: unless you switch it off in Profile, other students can open your profile and see your avatar, profile name, rank, XP, badges, lab progress, streak, the month you joined, and how many followers, following and cheers you have. Your email is never shown. Milestones such as reaching a new rank or finishing a lab can appear in the activity feed.',
          'Squads: if you join or create a squad, its members and other students can see the squad name, your profile name (or "Anonymous member" if your profile is hidden) and your XP this week. Squad chat can only be read by members of that squad and is deleted after 7 days. Battle answers are checked on our server and we keep which squad found what for the length of the battle record.',
          'Notifications: when someone follows you, cheers you on, or a student you follow reaches a milestone, and for squad invitations, squad chat messages, squad reminders and daily activity summaries, we keep a short note in your notification list for 60 days. If you turn on push alerts, we also store the address your browser gives us for sending alerts to that device. You can turn push alerts off in Notifications at any time, and the address is deleted.',
          'Anonymous usage counts: a random id kept in your browser, plus the names of the pages opened. This tells us how many people use CyberLab and which labs they like. It holds no name or email.',
          'Short-lived technical data: a sign-in cookie, and temporary counters, which include your network address, that protect against spam and password guessing. These are deleted automatically.',
        ])),
      sec('How we use it',
        ul([
          'To sign you in, save your progress and sync it between your devices.',
          'To build the leaderboards, the Hall of Fame and your certificate.',
          'To send the verification and password-reset emails you ask for.',
          'To count visitors and improve the labs.',
        ]),
        p('We do not sell your data. We do not show ads. We do not track you across other websites.')),
      sec('Who helps us run CyberLab',
        p('These services handle data on our behalf: Vercel (hosting), Neon (database), Brevo (emails) and Google (sign-in). Each has its own privacy policy.')),
      sec('The labs are safe',
        p('Everything in the labs happens inside the app, on practice targets and fictional people. Never use these techniques on a real system or person without permission.')),
      sec('Your choices',
        ul([
          'Delete your account yourself at any time: Profile, then Delete account at the bottom. This removes your account, progress, certificate, community profile and leaderboard spot for good.',
          'Change your profile name from the Profile page.',
          'Hide your community profile any time with the Visible switch on the Profile page.',
          'Ask for a copy of the data we hold about you, or to correct it.',
        ]),
        p(`For a copy or a correction, write to ${CONTACT_EMAIL} and we will deal with it as soon as we can.`)),
      sec('How long we keep things',
        p('Account and progress data are kept until you delete your account. Anonymous page counts are deleted automatically after about four months. Sign-in sessions and spam counters expire on their own.')),
      sec('Children',
        p('CyberLab is made for students. It is not meant for children under 13.')),
      sec('Changes',
        p('If we change this policy we will update the date at the top. We aim to handle personal data in line with the Nigeria Data Protection Act 2023.')),
      mailCta('CyberLab privacy question'),
    ],
  },
  partner: {
    title: 'Partnerships',
    eyebrow: 'Work with CyberLab',
    body: () => [
      p('CyberLab gives students hands-on cybersecurity practice they can do from a phone. We are open to working with people who want to grow that.'),
      sec('Our partners',
        h('div', { class: 'partners', 'data-partners': '' },
          ...[['Metadefenders', 'Licenses the CyberLab challenge certificate.'], ['OPSWAT Academy', 'Cybersecurity training partner.'], ['Dan Lanir', 'Signs the CyberLab certificate as Chief Executive Officer.']].map(([n, d]) =>
            h('div', { class: 'partner' }, h('b', {}, n), h('span', { class: 'small muted' }, d))))),
      sec('Who we work with',
        ul([
          'Universities, departments and student tech clubs that want a practical lab for their students.',
          'Cybersecurity communities and training programmes.',
          'Companies and organisations that want to sponsor challenges, badges or prizes.',
          'Certification and licensing bodies, like Metadefenders, which licenses our challenge certificate.',
        ])),
      sec('Ideas that work well',
        ul([
          'A class or club leaderboard for a semester challenge.',
          'A custom challenge written around your topic or product.',
          'A sponsored weekly challenge with a prize for the winner.',
          'Awareness campaigns, for example around #CyberAwareWednesday.',
        ])),
      sec('How to start',
        p('Send us a short email: who you are, what you have in mind, and how many students it would reach. We will reply and set up a call.')),
      mailCta('CyberLab partnership', 'Start a partnership'),
      h('p', { class: 'small muted center' }, CONTACT_EMAIL),
    ],
  },
  contact: {
    title: 'Contact us',
    eyebrow: 'CyberLab by Codex Inc',
    body: () => [
      p('Questions, feedback, bugs or something not working? Send us an email. We read every message.'),
      mailCta('CyberLab support'),
      sec('Write to us about',
        ul([
          'A problem with your account, certificate or progress.',
          'A bug or a challenge that does not work.',
          'Ideas for new labs.',
          'Partnerships and sponsorship.',
        ])),
      sec('Found a security problem?',
        p('If you find a real weakness in CyberLab itself, please tell us privately by email before sharing it anywhere. Include what you found and how to reproduce it. Thank you for helping keep students safe.')),
      sec('Helpful details to include',
        p('The email you signed up with, your profile name, the device and browser you use, and a screenshot if you can.')),
    ],
  },
};

const ROUTES = { '#/privacy': 'privacy', '#/partner': 'partner', '#/contact': 'contact' };
let overlay = null;
let lastRoute = '#/';

function close() {
  if (overlay) { overlay.remove(); overlay = null; }
  document.body.classList.remove('info-open');
}

function show(key) {
  const page = PAGES[key];
  close();
  const back = h('button', { class: 'back', type: 'button', 'data-info-close': '' }, icon('back', 16), 'Back');
  back.addEventListener('click', () => { location.hash = lastRoute === location.hash || !lastRoute ? '#/' : lastRoute; });
  overlay = h('div', { class: 'info-page', role: 'dialog', 'aria-label': page.title, 'data-info': key },
    h('div', { class: 'info-wrap stack' }, back,
      h('div', {}, h('div', { class: 'eyebrow' }, page.eyebrow), h('h1', {}, page.title)),
      ...page.body(), infoLinks(key)));
  document.body.append(overlay);
  document.body.classList.add('info-open');
  overlay.scrollTop = 0;
  document.title = `${page.title} · CyberLab`;
}

/** The little row of links shown at the bottom of every info page. */
function infoLinks(active) {
  return h('nav', { class: 'info-nav', 'aria-label': 'More information' },
    ...[['privacy', 'Privacy Policy'], ['partner', 'Partnerships'], ['contact', 'Contact']].filter(([k]) => k !== active).map(([k, t]) => h('a', { href: `#/${k}` }, t)));
}

function sync() {
  const key = ROUTES[location.hash];
  if (key) show(key);
  else { if (overlay) { close(); } lastRoute = location.hash || '#/'; }
}

export function startInfo() {
  lastRoute = ROUTES[location.hash] ? '#/' : (location.hash || '#/');
  window.addEventListener('hashchange', sync);
  sync();
}
