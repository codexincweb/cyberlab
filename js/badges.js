const solved = (s, id) => (s.labs[id] ? Object.keys(s.labs[id].solved).length : 0);
const totalSolved = (s) => Object.keys(s.labs).reduce((n, id) => n + solved(s, id), 0);
const complete = (s, labs, id) => {
  const l = labs.find((x) => x.id === id);
  return !!l && solved(s, id) >= l.total;
};

export const BADGES = [
  { id: 'first', name: 'First Blood', desc: 'Solve your first challenge', icon: 'flag', test: (s) => totalSolved(s) >= 1 },
  { id: 'phish', name: 'Phish Hunter', desc: 'Triage every email in the Phishing Inbox', icon: 'mail', test: (s, l) => complete(s, l, 'phishing') },
  { id: 'links', name: 'Link Detective', desc: 'Judge every link correctly', icon: 'link', test: (s, l) => complete(s, l, 'links') },
  { id: 'password', name: 'Password Pro', desc: 'Finish the Password Lab', icon: 'key', test: (s, l) => complete(s, l, 'password') },
  { id: 'traffic', name: 'Packet Sniffer', desc: 'Solve every traffic mission', icon: 'radar', test: (s, l) => complete(s, l, 'traffic') },
  { id: 'crypto', name: 'Code Breaker', desc: 'Capture every crypto flag', icon: 'lock', test: (s, l) => complete(s, l, 'crypto') },
  { id: 'all', name: 'Full-Stack Defender', desc: 'Complete all five labs', icon: 'shield', test: (s, l) => l.length > 0 && l.every((x) => solved(s, x.id) >= x.total) },
  { id: 'streak3', name: 'On a Roll', desc: 'Train 3 days in a row', icon: 'refresh', test: (s) => s.streak.count >= 3 },
  { id: 'xp250', name: 'Rising Star', desc: 'Earn 250 XP', icon: 'star', test: (s) => s.xp >= 250 },
  { id: 'reader', name: 'Bookworm', desc: 'Ace both Learn quizzes', icon: 'book', test: (s) => solved(s, 'learn') >= 6 },
  { id: 'cert', name: 'Certified', desc: 'Earn your completion certificate', icon: 'award', test: (s) => !!s.cert },
  { id: 'owl', name: 'Night Owl', desc: 'Earn XP between midnight and 4am', icon: 'eye', test: (s) => new Date().getHours() < 4 && totalSolved(s) >= 1 },
];
