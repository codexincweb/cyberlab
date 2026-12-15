// Squad battle challenges: fictional social profiles the squads investigate.
// Everyone in the story is made up. The answers live only here on the server; the browser is never sent them.
// Each profile has three clue groups ("parts"). A squad member sees only the group that matches their slot,
// so the squad has to compare notes in chat to solve the combined findings.
export const NO_FLAG_NOTE = 'All people and places here are invented for training.';

const post = (text, when) => ({ kind: 'post', text, when });
const bio = (text) => ({ kind: 'bio', text });
const comment = (who, text) => ({ kind: 'comment', who, text });
const photo = (text) => ({ kind: 'photo', text });

export const CHALLENGES = [
  {
    id: 'tola', name: 'Tola Adeyemi', handle: '@tola.codes', tagline: 'Final-year student. Posts everything.',
    intro: 'Tola is locked out of nothing, but her accounts are very easy to guess. Find out why.',
    parts: [
      [post('Meet Biscuit! My goldfish turns three today. He has his own bowl, his own plant and his own playlist.', '2d ago'),
        photo('Photo: a small orange goldfish in a round bowl, caption "Biscuit, 3 years old".')],
      [bio('Born 14 March 2002. Coffee, code and chess. DMs open.'),
        post('Turning 23 soon. Still using the same password style I started with in secondary school: pet + year I was born. Do not tell anyone.', '5d ago')],
      [post('First day at Bright Stars Nursery was the best. Throwback to the tiny uniform!', '1w ago'),
        post('Coffee at Gidan Mangoro Cafe before class, same table as always. 7:30am, every morning.', '3d ago')],
    ],
    findings: [
      { id: 'pet', q: "What is the name of Tola's pet?", answers: ['biscuit'], points: 10 },
      { id: 'year', q: 'In what year was Tola born?', answers: ['2002'], points: 10 },
      { id: 'pass', q: 'What is her likely password? (pet name and birth year, all lowercase)', answers: ['biscuit2002'], points: 10 },
      { id: 'school', q: "What is the name of Tola's first school? (a common security-question answer)", answers: ['brightstars', 'brightstarsnursery'], points: 10 },
      { id: 'place', q: 'Where can a stranger find her every morning at 7:30?', answers: ['gidanmangoro', 'gidanmangorocafe'], points: 10 },
    ],
    defend: {
      q: 'What is the best way for Tola to fix this?',
      options: ['Use a long unique passphrase and turn on 2-step login', 'Change the password to biscuit2003', 'Hide only her last name', 'Delete the goldfish photos'],
      correct: 0, explain: 'A long, unique passphrase with 2-step login does not depend on anything a stranger can read about you.',
    },
  },
  {
    id: 'chidi', name: 'Chidi Okonkwo', handle: '@chidi_gunner', tagline: 'Football, food and first-year life.',
    intro: 'Chidi shares his whole life online. Work out what an attacker could learn from it.',
    parts: [
      [post('Arsenal till I die. Nothing beats match day with the boys. COYG!', '1d ago'),
        photo('Photo: a red football shirt with the number 7 on the back, caption "my lucky shirt".')],
      [bio('Lucky number 7. First year, studying Engineering. Hostel life.'),
        post('Everyone asks why I use the same password everywhere. It is my club plus my lucky number. Easy to remember!', '4d ago')],
      [post('Just got my room in Hostel 3B, Bosso campus. Third floor, window faces the football pitch.', '6d ago'),
        comment('Aunty Ngozi', 'Happy birthday dear! The whole Nwosu family is so proud of you. Eat well!')],
    ],
    findings: [
      { id: 'club', q: "Which football club does Chidi support?", answers: ['arsenal', 'arsenalfc'], points: 10 },
      { id: 'num', q: "What is Chidi's lucky number?", answers: ['7', 'seven'], points: 10 },
      { id: 'pass', q: 'What is his likely password? (club and lucky number, lowercase)', answers: ['arsenal7'], points: 10 },
      { id: 'hostel', q: 'Which hostel block does he live in?', answers: ['hostel3b', '3b'], points: 10 },
      { id: 'maiden', q: "What family name does a relative reveal (often a security-question answer)?", answers: ['nwosu'], points: 10 },
    ],
    defend: {
      q: 'Which habit exposed the most?',
      options: ['Posting facts that double as security-question answers', 'Supporting a football club', 'Having a student account', 'Using a phone with a case'],
      correct: 0, explain: 'Favourite club, lucky number and family names are exactly the facts that password hints and security questions ask for.',
    },
  },
  {
    id: 'zainab', name: 'Zainab Musa', handle: '@zee.designs', tagline: 'Designer. Traveller. Always online.',
    intro: 'Zainab posts about her trips and her phone. See how much that gives away.',
    parts: [
      [post('Lost my phone last week! New number ends 4471, text me the old gang!', '3d ago'),
        post('Trying to remember all my logins on the new phone. Why is this so hard?', '3d ago')],
      [bio('Ex-captain of the Lakeview Falcons. Design, chess and jollof. Proudly from Kaduna.'),
        post('Fun fact: my password is my team name plus the last four digits of my phone number. Do not copy it!', '5d ago')],
      [post('Off to Kano 20th to 27th December! The house will just have the dog and my cousin Aisha.', '1d ago'),
        comment('Aisha', "I'll water the plants. Rex misses you already!")],
    ],
    findings: [
      { id: 'digits', q: 'What are the last four digits of her new phone number?', answers: ['4471'], points: 10 },
      { id: 'team', q: "What is her team's name? (one word, no 'the')", answers: ['falcons', 'lakeviewfalcons'], points: 10 },
      { id: 'pass', q: 'What is her likely password? (team name and four digits, lowercase)', answers: ['falcons4471'], points: 10 },
      { id: 'trip', q: 'Which city is she travelling to?', answers: ['kano'], points: 10 },
      { id: 'dog', q: "What is her dog's name?", answers: ['rex'], points: 10 },
    ],
    defend: {
      q: 'What should Zainab do before her trip?',
      options: ['Stop announcing travel dates and empty-house details publicly', 'Post even more photos from the airport', 'Tell everyone her wifi password', 'Share her phone number again'],
      correct: 0, explain: 'Posting when the house is empty and who is in it tells strangers the best time to target her home and accounts.',
    },
  },
];

export const byId = (id) => CHALLENGES.find((c) => c.id === id) || null;
export const pickFor = (battleId) => CHALLENGES[Math.abs(Number(battleId) || 0) % CHALLENGES.length];
export const maxPoints = (c) => c.findings.reduce((s, f) => s + f.points, 0) + 10;
export const DEFEND_POINTS = 10;
export const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40);
export const isRight = (finding, answer) => { const a = norm(answer); return a.length > 0 && finding.answers.includes(a); };
