// Article content for the Learn tab. Block types: h, p, ul, note, timeline, cards, widget, table.
// Facts about John the Ripper were checked against the Openwall project page, the author's bio and Wikipedia
// (see `sources`). Where those sources say nothing (for example the origin of the name), the text says so.

export const ARTICLES = [
  {
    id: 'john',
    title: 'The story of John the Ripper',
    blurb: 'How a 1996 Unix tool became the best-known password auditor, and what it teaches defenders.',
    icon: 'clock',
    minutes: 6,
    blocks: [
      { t: 'p', x: 'If you work in security you will hear one tool name again and again: John the Ripper. It is a password cracker, and defenders and attackers both know it. Here is where it came from and why it still matters.' },

      { t: 'h', x: 'The problem it was born into' },
      { t: 'p', x: 'Passwords are never supposed to be stored as plain text. Systems store a hash instead: a one-way scramble of the password. On many early Unix systems those hashes sat in a file that every user on the machine could read. You cannot reverse a hash, but you can guess a password, hash the guess, and compare. If the two match, you have found the password.' },
      { t: 'p', x: 'That idea was already being used in the 1980s and 90s. In 1988 the Morris worm spread partly by guessing passwords from a built-in word list. In 1991 Alec Muffett released Crack, an earlier Unix password-guessing tool. The ground was ready for something faster and more flexible.' },

      { t: 'h', x: 'The beginning: 1996' },
      { t: 'p', x: 'John the Ripper was created by Alexander Peslyak, who is better known online as Solar Designer. His own biography dates the start of the project to 1996, and the first public release is listed as 1996. It began as a tool for Unix, with the goal of finding weak passwords on Unix systems.' },
      { t: 'p', x: 'In 1999 Peslyak formally founded the Openwall Project, which focuses on free software for information security. John the Ripper has lived there ever since, as free and open source software.' },
      { t: 'note', x: 'About the name: it clearly echoes "Jack the Ripper". The sources checked for this article do not explain why the name was chosen, so be careful with any neat origin story you read elsewhere.' },

      { t: 'h', x: 'Timeline' },
      { t: 'timeline', items: [
        ['1988', 'The Morris worm guesses passwords from a built-in word list.'],
        ['1991', 'Crack, an earlier Unix password cracker, is released by Alec Muffett.'],
        ['1996', 'Alexander Peslyak (Solar Designer) starts John the Ripper, first as a Unix tool.'],
        ['1999', 'The Openwall Project is formally founded.'],
        ['2006', 'An independent survey ranks John the Ripper the 10th most popular security tool.'],
        ['2019', 'Version 1.9.0 and the community "jumbo" release 1.9.0-jumbo-1 are published.'],
        ['Today', 'Open source (GNU GPL) with its code on GitHub. A paid "Pro" edition also exists.'],
      ] },

      { t: 'h', x: 'What it grew into' },
      { t: 'p', x: 'What started on Unix now runs on many systems, including Windows, macOS, DOS, BeOS and OpenVMS. The "jumbo" version supports hundreds of hash and cipher types, from website and database passwords to encrypted archives, documents, disk images and Wi-Fi captures.' },
      { t: 'p', x: 'Its real strength is that it combines several ways of guessing in one tool, and it can recognise many hash formats automatically.' },

      { t: 'h', x: 'How it guesses' },
      { t: 'cards', items: [
        ['Wordlist mode', 'Takes words from a list, hashes each one the same way the target did, and compares. It can also mutate words, for example by capitalising or adding digits. The Password Lab\'s dictionary attack is a small version of this.'],
        ['Single crack mode', 'Uses details about the account itself, such as the username or full name, as the first guesses. People often build passwords out of their own names.'],
        ['Incremental mode', 'Tries every possible combination, favouring characters that are used most often. It can find passwords that are in no list, but it is slow. See the ASCII article for the maths.'],
        ['Mask mode', 'Generates guesses from a pattern, for example "a capital letter, five lowercase letters, then two digits". Handy when you know how people on a system tend to build passwords.'],
        ['Other modes', 'Markov and "subsets" modes rank guesses by how likely they are. There is also an experimental regular-expression mode, and modes can be stacked together.'],
      ] },

      { t: 'h', x: 'Why defenders use it' },
      { t: 'p', x: 'The project describes John the Ripper as a tool for password security auditing and password recovery. A system administrator with permission can run it against their own hashes to find weak passwords before an attacker does, then force those users to choose better ones.' },
      { t: 'ul', items: [
        'Use long, random passwords or passphrases. Every extra character multiplies the work.',
        'Never reuse a password. A cracked one should unlock one account, not ten.',
        'If you build systems, store passwords with a slow, salted hash such as bcrypt, scrypt or Argon2. Fast unsalted hashes are exactly what tools like this are built to attack.',
        'Check your own systems regularly, and only with written permission.',
      ] },
      { t: 'note', x: 'Stay legal. Running a password cracker against accounts or systems you do not own, or are not authorised to test, can be a crime under Nigerian law (the Cybercrimes Act) and under the laws of most countries. Practise on your own test data, like the sample accounts in the Password Lab.' },

      { t: 'p', x: 'Other tools followed, such as Hashcat, which can use graphics cards to guess far faster. The lesson stays the same: attackers do not "break" strong passwords, they simply try likely ones first. Make yours unlikely.' },
    ],
    quiz: [
      { id: 'j1', q: 'Who created John the Ripper, and when did the project start?', options: ['Alexander Peslyak (Solar Designer), in 1996', 'Alec Muffett, in 1991', 'Robert Morris, in 1988', 'A team at Microsoft, in 2006'], answer: 0, explain: 'Peslyak, known as Solar Designer, started the project in 1996 and later founded the Openwall Project. Crack (1991) and the Morris worm (1988) came earlier.' },
      { id: 'j2', q: 'Which mode takes words from a list and can also mutate them, such as adding digits?', options: ['Wordlist mode', 'Incremental mode', 'Regex mode', 'Nothing does this'], answer: 0, explain: 'Wordlist mode hashes each candidate word and compares it with the target hash, optionally applying mutations like capitalisation or appended digits.' },
      { id: 'j3', q: 'What is the legitimate use of a tool like this?', options: ['Auditing password strength on systems you are authorised to test', 'Testing any website you like for fun', 'Recovering a friend\'s account without asking', 'Nothing, it is illegal everywhere'], answer: 0, explain: 'It is a security auditing and recovery tool. The key word is authorised: using it on accounts you do not own or have permission to test can be a crime.' },
    ],
    sources: [
      { title: 'John the Ripper password cracker (Openwall)', url: 'https://www.openwall.com/john/' },
      { title: 'John the Ripper (Wikipedia)', url: 'https://en.wikipedia.org/wiki/John_the_Ripper' },
      { title: 'Alexander Peslyak\'s bio (Openwall wiki)', url: 'https://openwall.info/wiki/people/solar/bio' },
      { title: 'Solar Designer (Wikipedia)', url: 'https://en.wikipedia.org/wiki/Solar_Designer' },
    ],
  },

  {
    id: 'ascii',
    title: 'ASCII and how passwords get cracked',
    blurb: 'Why characters are just numbers, and how that turns password guessing into simple counting.',
    icon: 'code',
    minutes: 7,
    blocks: [
      { t: 'p', x: 'Computers do not store letters. They store numbers. ASCII, the American Standard Code for Information Interchange, is the table that says which number means which character. Once you see passwords as lists of numbers, password cracking stops being magic and becomes counting.' },

      { t: 'h', x: 'What ASCII is' },
      { t: 'p', x: 'ASCII was first published in 1963 and gives each of 128 characters a number from 0 to 127. Numbers 0 to 31 (and 127) are control codes such as "new line", and are not typed in passwords. The 95 printable characters run from 32 (the space) to 126 (the tilde, ~). UTF-8, the encoding used on most of the web, keeps the same numbers for these first 128 characters.' },
      { t: 'widget', name: 'charTable' },

      { t: 'h', x: 'Try it: see your characters as numbers' },
      { t: 'p', x: 'Type a made-up password below. Never type a real one. Each character becomes a number, shown in decimal, hex and binary. Notice that "A" is 65 and "a" is 97, a difference of exactly 32. That is a single bit, which is why changing case is such a cheap trick for software.' },
      { t: 'widget', name: 'asciiExplorer' },

      { t: 'h', x: 'How cracking tools use ASCII' },
      { t: 'ul', items: [
        'They choose a character set, which is just a range of ASCII codes: for example 97 to 122 for lowercase letters, or 48 to 57 for digits.',
        'Incremental (brute-force) mode counts through the set like a car odometer: a, b, c, ... z, aa, ab, ... It is simple counting in base 26, base 36 or base 95, depending on the set.',
        'Masks are shorthand for ranges. A pattern such as "one capital, five lowercase, two digits" tells the tool exactly which range to use for each position, and shrinks the search a lot.',
        'Rules mutate words from a list: flip the first letter to a capital, add a year, swap a for @ or o for 0. Because these swaps are well known, "P@ssw0rd" is not clever, it is a common guess.',
        'Hashing works on bytes, not on "letters". The same ASCII bytes always give the same hash, which is why identical passwords look identical in a leaked database, and why unique salts matter.',
      ] },

      { t: 'h', x: 'Try it: crack a made-up password by counting' },
      { t: 'p', x: 'This demo does what incremental mode does, on a tiny scale. Type a made-up password of up to 4 lowercase letters. The page hashes it with SHA-256, then counts through every possibility in order until a guess produces the same hash. Nothing leaves your device.' },
      { t: 'widget', name: 'bruteDemo' },

      { t: 'h', x: 'Why length beats cleverness' },
      { t: 'p', x: 'The number of possible passwords is the size of the character set raised to the power of the length. A bigger set helps a little. More length helps enormously, because every extra character multiplies the work again.' },
      { t: 'widget', name: 'charsetCalc' },
      { t: 'p', x: 'Compare 12 random lowercase letters (about 9.5 × 10¹⁶ possibilities) with 8 characters drawn from all 95 printable ones (about 6.6 × 10¹⁵). The longer, simpler password is already roughly 14 times harder to guess by brute force. A passphrase of several random words goes further still.' },
      { t: 'note', x: 'These are worst-case brute-force numbers for completely random passwords. Real people pick predictable ones, so real attacks start with wordlists and rules and often finish long before brute force would. Human-chosen passwords are usually far weaker than their length suggests.' },

      { t: 'h', x: 'What to do about it' },
      { t: 'ul', items: [
        'Use a password manager to create long random passwords, or a passphrase of 5 or more unrelated words.',
        'Never reuse passwords, and turn on 2-step verification so a cracked password alone is not enough.',
        'If you build a system: use a slow salted hash (bcrypt, scrypt or Argon2), allow long passwords and every printable character, and never store or log passwords in plain text.',
        'Only test passwords and systems you own. Guessing other people\'s passwords is a crime.',
      ] },
    ],
    quiz: [
      { id: 'a1', q: 'How many printable ASCII characters are there (the space through the tilde)?', options: ['95', '128', '26', '256'], answer: 0, explain: '26 lowercase + 26 uppercase + 10 digits + 32 symbols + the space = 95. ASCII has 128 codes in total, but 33 of them are control codes you cannot type.' },
      { id: 'a2', q: 'Which has the larger search space: 12 random lowercase letters, or 8 random characters from all 95 printable ones?', options: ['12 lowercase letters (about 9.5 × 10¹⁶)', '8 characters from 95 (about 6.6 × 10¹⁵)', 'They are exactly equal', 'It depends on the hash algorithm'], answer: 0, explain: '26¹² is about 9.5 × 10¹⁶, while 95⁸ is about 6.6 × 10¹⁵. Length multiplies the work faster than a bigger character set does.' },
      { id: 'a3', q: 'What does a hash function actually process?', options: ['Bytes, such as the ASCII codes of the characters', 'The meaning of the word', 'Only the first letter', 'Images of the characters'], answer: 0, explain: 'A hash function only sees bytes. That is why the same password always gives the same hash, and why attackers can hash guesses and compare.' },
    ],
    sources: [
      { title: 'ASCII (Wikipedia)', url: 'https://en.wikipedia.org/wiki/ASCII' },
      { title: 'John the Ripper password cracker (Openwall)', url: 'https://www.openwall.com/john/' },
    ],
  },

  {
    id: 'sqli',
    title: 'SQL injection: how one quote breaks a login',
    blurb: 'Why mixing user input into a database query is dangerous, and the simple fix that stops it.',
    icon: 'code',
    minutes: 6,
    blocks: [
      { t: 'p', x: 'Most websites keep their data in a database and talk to it with SQL, a language for asking questions such as "find the user with this name". SQL injection happens when a website pastes what a visitor types straight into that question. The visitor can then change the question itself.' },

      { t: 'h', x: 'A login, step by step' },
      { t: 'p', x: 'Imagine a login form that builds its query like this, using whatever was typed into the two boxes:' },
      { t: 'code', x: "SELECT * FROM users\nWHERE username = 'amina' AND password = 'secret'" },
      { t: 'p', x: 'Now a visitor types admin\'-- as the username and anything as the password. The finished query becomes:' },
      { t: 'code', x: "SELECT * FROM users\nWHERE username = 'admin'--' AND password = 'x'" },
      { t: 'p', x: 'The quote closed the username early, and the two dashes turned the rest of the line, including the password check, into a comment. The database now only checks for a user called admin. The website never asked for the password at all.' },

      { t: 'h', x: 'What attackers can do with it' },
      { t: 'ul', items: [
        'Log in without a password, often as the first account in the table (frequently an administrator).',
        'Read data that was never meant to be shown, such as hidden records or other tables, using UNION SELECT.',
        'Change or delete data on databases that allow it.',
        'Learn how the database is built from error messages that show too much.',
      ] },
      { t: 'note', x: 'SQL injection is a well-known problem, and injection flaws have long been listed in the OWASP Top 10 list of web application risks. It is old, but it still appears in real applications.' },

      { t: 'h', x: 'The fix: parameterised queries' },
      { t: 'p', x: 'The reliable defence is to keep the query and the data apart. With a parameterised (also called prepared) query, the SQL is written first with placeholders, and the values are sent to the database separately:' },
      { t: 'code', x: "SELECT * FROM users\nWHERE username = ? AND password = ?" },
      { t: 'p', x: 'Now a quote typed by a visitor is just a character inside a value. It cannot close anything or start a new command. You can try this in the SQL Injection Lab by switching the login form to a parameterised query.' },

      { t: 'h', x: 'Other layers that help' },
      { t: 'ul', items: [
        'Give the website\'s database account only the permissions it needs, so a bug cannot reach every table.',
        'Store passwords as salted hashes, never as plain text, so a leaked table is not a list of passwords.',
        'Show visitors a plain error message and keep the technical details in private logs.',
        'Validate input (for example, an ID must be a number), but treat this as an extra layer, not the main defence.',
      ] },
      { t: 'note', x: 'Only practise attacks on systems you built or have written permission to test. The labs in this app use made-up data for exactly that reason.' },
    ],
    quiz: [
      { id: 's1', q: 'What makes a login vulnerable to SQL injection?', options: ['User input is pasted straight into the SQL query', 'The password is too short', 'The site does not use HTTPS', 'The username is case sensitive'], answer: 0, explain: 'When input and SQL code are mixed in one string, the visitor can change the meaning of the query. HTTPS and password length do not fix that.' },
      { id: 's2', q: 'What does -- do in an injected username such as admin\'-- ?', options: ['Starts a comment, so the rest of the query is ignored', 'Deletes the admin account', 'Encrypts the password', 'Adds two to the username'], answer: 0, explain: 'In SQL, -- begins a comment. Everything after it, including the password check, is thrown away.' },
      { id: 's3', q: 'Which is the main defence against SQL injection?', options: ['Parameterised (prepared) queries', 'Hiding the login page', 'Using a longer password for the database', 'Blocking the word SELECT'], answer: 0, explain: 'Parameterised queries send data separately from the SQL, so input can never become code. Blocking words is easy to bypass.' },
    ],
    sources: [
      { title: 'SQL Injection (OWASP)', url: 'https://owasp.org/www-community/attacks/SQL_Injection' },
      { title: 'SQL Injection Prevention Cheat Sheet (OWASP)', url: 'https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html' },
      { title: 'SQL injection (Wikipedia)', url: 'https://en.wikipedia.org/wiki/SQL_injection' },
    ],
  },
];
