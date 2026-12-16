# CyberLab

Hands-on cybersecurity labs for students, by Codex Inc. A static, installable web app (PWA): no backend, no build step, no accounts, works offline.

## Quickest way to run it locally

In Git Bash, from this folder:

```bash
bash start.sh
```

It runs the logic tests, starts a local server on http://localhost:8090 and opens your browser. Use `bash start.sh 8123` for another port. Press Ctrl+C to stop.

## Accounts, Google sign-in and cloud sync (v4: Neon + Google + Brevo on Vercel)

Flow: loading screen, human check (slide-the-piece puzzle), sign in or sign up (Google, or email and a strong password), email verification, welcome tour from the black-hat mascot, then the lab. Progress is saved to the student's account in Neon and also kept on the device.

How it fits together: the website is static files. A small API in `api/` (it runs as one Vercel serverless function) talks to Neon, Google and Brevo. The browser never sees the database or any secret. Login is an HttpOnly session cookie.

Until the keys are added, the app shows "Sign-in is not configured" with a development-only preview button.

### Setup, step by step

**1. Neon (database)**
- In the Neon console open your project, then **SQL Editor**, paste all of `db/schema.sql` and run it.
- **Connection details**: copy the **pooled** connection string. That is `DATABASE_URL`.

**2. Google (sign-in)**
- https://console.cloud.google.com > create or pick a project > **APIs & Services > OAuth consent screen**: choose External, fill the app name, support email and developer email, and publish it to production (otherwise only test users can sign in).
- **Credentials > Create credentials > OAuth client ID > Web application**.
- **Authorized JavaScript origins**: add `http://localhost:8090` (local testing) and your live address, for example `https://cyberlab.vercel.app`.
- Leave **Authorized redirect URIs** empty (the pop-up flow does not use one).
- Copy the **Client ID** and **Client secret**.

**3. Brevo (emails)**
- https://app.brevo.com > **Senders, Domains & Dedicated IPs** > add and verify a sender (an email address or your domain). That address is `MAIL_FROM`.
- **SMTP & API > API keys > Generate a new API key**. That is `BREVO_API_KEY`.
- For good inbox delivery, authenticate your domain in Brevo (the DKIM and DMARC records). A free Gmail-address sender often lands in spam.

**4. Test on your laptop**
- Copy `.env.example` to `.env` and fill in the values (`APP_URL=http://localhost:8090`).
- Run `bash start.sh`. The first run also runs `npm install`.
- Sign up with an email (check the inbox for the link), then try Google.

**5. Deploy on Vercel**
- Push the project to GitHub, then in Vercel choose **Add New > Project** and import the repo (no build settings needed).
- **Settings > Environment Variables**: add `DATABASE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `BREVO_API_KEY`, `MAIL_FROM`, `MAIL_FROM_NAME`, and `APP_URL` (your live address, no trailing slash). Redeploy.
- Add the live address to the Google client's **Authorized JavaScript origins**.
- GitHub Pages cannot run the API, so use Vercel for the whole site.

### Payments by manual bank transfer (v6, no payment provider needed)

Use this while you cannot get a payment provider verified. Students send the fee to your bank account and you approve them in an admin page.

**How it works**
1. The student sees the price, your bank details and a personal reference code such as `CL-7K3Q9X`.
2. They transfer the money and put the code in the transfer narration. They then tap **I have paid** and enter the name on the account they paid from.
3. You get an email (through Brevo) with the claim. Open **Profile > Payment claims (admin)**, check your bank app for a matching credit, and tap **Approve** (or **Reject**).
4. The student is emailed and the certificate unlocks.

**Setup**
1. Run the whole of `db/schema.sql` again in the Neon SQL Editor (it adds the `payment_claims` table; it is safe to repeat).
2. Add these to Vercel (and `.env` for local testing), then redeploy:

| Name | Value |
|---|---|
| `BANK_NAME` | Your bank, for example `Moniepoint` |
| `BANK_ACCOUNT_NUMBER` | The account students pay into |
| `BANK_ACCOUNT_NAME` | The name on that account |
| `ADMIN_EMAILS` | Your email (comma-separate more admins). Must be the verified email you sign in with |
| `PRICE_NGN` | Optional, default `1000` |

3. Sign in with the admin email. Admins are never paywalled, so you can test the whole app, and you will see the admin link on Profile.

Rules: manual mode runs only when `FLW_SECRET_KEY` is not set. If you later get Flutterwave approved, add its keys and the app switches to automatic payments.

**Keep it honest and safe**
- Approve only when you can see the money in your bank app. The reference code and sender name help you match it.
- Rejecting a claim lets the student send a new one.
- Only people listed in `ADMIN_EMAILS` can approve, and the server checks that on every call.
- Refund and support: put a contact in `js/config.js` (`support`) so it shows on the payment page.

### Payments with Flutterwave (v5)

The labs, Learn articles and Security Tips are free. A student pays a one-time fee (default NGN 1,000) only after finishing every challenge, when they tap the certificate. The server refuses payments until the stored progress shows all labs complete. Payments switch on only when `FLW_SECRET_KEY` (or the bank details) is set, so without it the certificate is free.

**Setup**
1. Create a Flutterwave account at https://flutterwave.com and open **Settings > API keys**. Use the **test** keys first, with the test mode switch on.
2. Copy the **Secret key** (`FLWSECK_TEST-...` for test, `FLWSECK-...` for live). Never share it or put it in the code.
3. **Settings > Webhooks**: set the URL to `https://YOUR-SITE/api/pay/webhook`, type a secret hash of your choice (a long random string), and tick the charge-completed event. Use that same string as `FLW_WEBHOOK_HASH`.
4. In `db/schema.sql` the new `payments` table is at the bottom. Run the whole file again in the Neon SQL Editor (it is safe to repeat).
5. Add to Vercel (and `.env` for local testing): `FLW_SECRET_KEY`, `FLW_WEBHOOK_HASH`, and optionally `PRICE_NGN` (a whole number of naira, default 1000).
6. Test with Flutterwave's test cards, then switch to live keys and redeploy.

**How it stays safe**
- The price, currency and "paid" decision live on the server. The browser only gets sent to Flutterwave's checkout page and comes back with a reference.
- When the student returns, the server asks Flutterwave directly whether that transaction really succeeded, for the right amount, in NGN, with our own reference, for the student who is logged in. Anything else is ignored.
- The webhook covers students who close the tab before returning. It is accepted only with your secret hash and is re-verified with Flutterwave.
- Unpaid accounts cannot store lab progress or a certificate on the server.

**Honest limits**
- The labs are static code in the browser. The certificate payment rule is enforced on the server from the progress saved to the account.
- Refunds, disputes and receipts are handled in your Flutterwave dashboard. Decide a refund policy before launch and put a support contact in `js/config.js` (`support`) so it shows on the payment page.
- Check Flutterwave's rules for your business type, and whether your certificate wording fits them. It is described everywhere as a participation certificate, not an accredited qualification.

### Publishing in one command

From Git Bash in the project folder: `bash push.sh "what changed"`. It runs the tests, refuses to push if `.env` would be included, commits, and pushes. Vercel redeploys on its own after each push.

### Security notes (read these)

- Passwords are stored only as salted scrypt hashes. Session tokens and email links are stored only as SHA-256 hashes. Every database query is parameterised.
- The password rules run in the browser and again on the server. Login and sign-up errors are generic so nobody can discover which emails have accounts. The server also rate-limits by IP and account.
- All state-changing calls need a custom header and a same-origin check (CSRF defence). `vercel.json` adds HSTS, `X-Frame-Options`, and other headers.
- The human-check puzzle is a speed bump for lazy scripts. A determined attacker can read its answer from the page. If you get bot sign-ups, add Cloudflare Turnstile or reCAPTCHA and verify it in `api/auth/[action].js`.
- Progress and XP are sent by the student's own browser, so a technical student can edit their own record. The certificate is a participation certificate and says so.
- Sign-in is by email. The username is the display name.
- "Keep me signed in" is off by default (12-hour session) so shared university computers are safe. Ticked, it lasts 30 days.
- Never commit `.env`. It is in `.gitignore`. If a secret leaks, rotate it in Neon, Google or Brevo.

## The eight labs

| Lab | What students do | XP |
|---|---|---|
| Phishing Inbox | Triage 10 emails (6 phishing, 4 real), inspect sender and link, get a breakdown of every red flag | 100 |
| Link Inspector | Judge 12 URLs; each answer shows the URL split into scheme, subdomain and real owner | 96 |
| Password Lab | Strength meter with crack-time estimates, a live dictionary attack on leaked SHA-256 hashes, salting demo, quiz | 85 |
| Traffic Analysis | Flag evidence in 4 fictional packet captures: cleartext login, port scan, DNS beaconing, ARP spoofing | 100 |
| Crypto Puzzles | 6 capture-the-flag puzzles (Caesar, Base64, hex, binary, Vigenere, layered boss) with a built-in decoder toolbox | 140 |

Plus levels and ranks, 12 badges, a daily streak, and a downloadable completion certificate (see below).

- **SQL Injection Lab**: a fake login and a fake shop search that run on a tiny in-page SQL engine (`js/lib/minisql.js`). Six challenges: admin bypass, always-true condition, hidden products, UNION to read users, UNION to read a secrets table, and switching to a parameterised query. 170 XP.
- **Web Recon**: a made-up website with a practice browser (page, source, headers) and a directory scanner. Five flags: robots.txt, page source, forgotten backup, headers, IDOR. 130 XP.
- **PPA Lab (Profiling Password Attack)**: five fictional people, unlocked one after another. Each starts with their public profile and a "Crack this user's password" button, which opens the lab through a loading screen. The password shows as a hidden pattern; any run of 4+ correct characters in a guess appears in its place, and the student works out the rest. A wordlist attack (`js/lib/profiler.js`) against a SHA-256 hash is also available. 200 XP.

## What's new in v2

- **Security Tips** (was #CyberAwareWednesday): a new tip every **5 minutes**, chosen from the clock so everyone sees the same tip at the same time. 21 tips for everyday users and 18 for developers, with All / Everyday / Developers filters, a live countdown, and a one-tap shareable image. The home screen card updates by itself too.
- **Learn tab**: two illustrated articles, each ending in a 3-question quiz worth XP.
  - *The story of John the Ripper*: how it began in 1996, the timeline, how its cracking modes work, and why defenders use it. Facts are sourced (links at the end of the article); where the sources are silent, such as the origin of the name, the article says so.
  - *ASCII and how passwords get cracked*: an ASCII chart, a live character-to-number explorer, a character-set calculator, and a brute-force counter demo that really cracks a made-up 3-4 letter password with SHA-256 on the device.
- **Completion certificate**: unlocks when every challenge in all 8 labs is solved (1,021 XP in total from the labs, and the Learn quizzes add 45 more). The student enters their name and gets a designed A4 landscape certificate with a guilloche border, gold seal, signature and the **Dan Lanir** name under "Chief Executive Officer". Download as **PDF** or **PNG**, or share. It is drawn entirely in code, so it works offline.

### Changing the certificate
- Signatory name and title: `ceo` and `ceoTitle` in `js/config.js`.
- Colours, wording, signature scribble and wordmark: `js/certificate.js` (`signature()` and `wordmark()` are the two designed pieces).
- The certificate ID is a reference code built from the name, date and XP. It is **not** a verification system, and the certificate says it is a participation certificate for a self-paced simulation, not an accredited qualification. If you later want certificates employers can verify, that needs a small backend that stores issued IDs.

## Deploy from a phone (no laptop)

**Netlify Drop (fastest):** open app.netlify.com/drop in your browser, then upload the unzipped folder (or the zip, if your browser offers it). You get a live HTTPS link.

**GitHub Pages:** create a repo, upload all files (keep the folder structure), then Settings, Pages, deploy from the `main` branch root.

**Vercel / Cloudflare Pages:** import the repo, framework preset "Other", no build command, output directory `/`.

It must be served over **HTTPS** (all of the above do this) for install-to-home-screen and offline mode to work. Opening `index.html` straight from storage will not run, because it uses ES modules.

## Customise

- `js/config.js`: app name, brand, hashtag.
- `js/tips.js`: add tips to the `EVERYONE` or `DEV` lists. `ROTATE_MS` sets how often the tip changes (default 5 minutes).
- `js/data/learn.js`: edit or add Learn articles and quiz questions.
- `js/data/emails.js`, `links.js`, `traffic.js`: add scenarios. Keep them fictional.
- `js/labs/crypto.js`: add puzzles to `PUZZLES`.
- `css/styles.css`: colours are variables at the top.

**After any change, bump `VERSION` in `sw.js`** (it is `cyberlab-v26` in this release, so use `cyberlab-v29` next). Otherwise phones that already installed the app keep showing the old cached files. If you add a new file, add it to the `ASSETS` list in `sw.js` too.

## Tests

```
node tests/logic.test.mjs
```

Checks SHA-256 against known vectors, every cipher round trip, that all 6 crypto puzzles are solvable with the toolbox, URL parsing against every link answer, traffic mission data, that the password lab's sample accounts crack or survive as the lesson says, the 5-minute tip rotation, the ASCII and keyspace maths quoted in the articles, that the PDF writer produces a structurally valid file, and the certificate and store rules. Needs only Node 18+.

## Safety and privacy

- Everything is a simulation. All brands, banks, telcos and people are fictional; packet captures use reserved documentation IP ranges.
- The password lab only attacks its own sample accounts. Students are told to use made-up passwords; nothing typed is stored or sent.
- Progress is stored only in the student's browser (localStorage). A backup can be copied and restored from the Profile page.
- A strict Content-Security-Policy is set in `index.html` (no inline scripts, no third-party requests), and the UI is built without `innerHTML` on dynamic data.
- The strength estimator is a teaching model with a few hundred words; real attackers use far bigger lists. It says so in the app.

## Structure

```
index.html  manifest.webmanifest  sw.js
css/styles.css
js/app.js (router)  views.js  ui.js  store.js  game.js  badges.js  tips.js  pwa.js  config.js
js/learn.js  certview.js  certificate.js
js/labs/    phishing  links  password  traffic  crypto
js/lib/     sha256  ciphers  url  strength  ascii  pdf
js/data/    emails  links  traffic  wordlists  learn
icons/      tests/
```

## Push to GitHub (from Git Bash, in the project folder)

```
git init
git add .
git commit -m "CyberLab v2: security tips, learn section, certificate"
git branch -M main
git remote add origin https://github.com/YOURUSERNAME/cyberlab.git
git push -u origin main
```

Then in the repo go to Settings, Pages, deploy from the `main` branch root. If the repo already exists from v1, skip `git init` and `git remote add`, and just `git add .`, `git commit` and `git push`. Remember to keep the bumped `VERSION` in `sw.js`.

## Leaderboard
Two boards, both top 20 by XP, showing the profile name a student set (or their account username). No emails are ever shown.

- **All time**: never more than 20 rows. When someone is pushed out, their row is deleted automatically (their account, progress and certificate are not touched).
- **This week**: XP earned since Monday 00:00 (Lagos time). Last week's rows are deleted automatically when the new week starts.
- Made-up names (top score 250 XP) keep both boards populated until real students pass them. They are removed first.
- Scores are capped on the server by the challenges a student's saved progress shows as solved, so an edited XP number cannot jump the queue.

**Run the `leaderboard` and `weekly` tables from `db/schema.sql` in the Neon SQL Editor before using it.**


## v13 changes
- PPA Lab: short, abbreviated passwords (for example `Bru2005`). The hint now reveals 3 random characters of the hidden pattern for 5 XP; two characters always stay hidden.
- Every hint in every lab now deducts 5 XP straight away (never below 0).
- All-time leaderboard shows only the top 5 in a card. Students inside the top 5 get a Share button; the admin dashboard always has the shareable top-5 card (all time or this week).
- Onboarding message is signed `CYBOT // hacker`.
- If old generic names remain in the all-time board, run `DELETE FROM leaderboard WHERE is_seed;` once in Neon.

## v15: analytics
- New table set (run `db/schema.sql` once in Neon): `presence`, `daily_views`, `daily_visitors`. They hold only a random anonymous id and page names, and old rows delete themselves.
- Admin dashboard now shows: online now, registered, new sign-ups, visitors, page views, active students, certificates, top pages, 14-day charts and lab start/finish counts.

## v19: free certificate
- The certificate is free. Payments are off unless the environment variable `PAYMENTS_ENABLED=true` is set. Bank or Flutterwave details alone no longer turn them on, so you can leave those variables in Vercel.
- To bring payments back later, set `PAYMENTS_ENABLED=true` in Vercel and redeploy.

## v20: Hall of Fame
- Students who solve every challenge leave both leaderboards and, once they make their certificate, join the Hall of Fame (new tab on the Leaderboard page). Run the new `hall` table from `db/schema.sql` once in Neon.

## v22: info pages
- Privacy Policy, Partnerships and Contact pages (`js/info.js`), linked from the footer on every screen, including before sign-in. The email button uses codexinc.web@gmail.com.

## v23: delete account
- Profile has a Delete account card: a required reason, plus the student must type the exact SQL-style command shown (`DELETE FROM users WHERE email = ...;`). Run the new `deleted_accounts` table from `db/schema.sql` once in Neon. The admin dashboard shows the reasons. Partnerships page now lists Metadefenders, OPSWAT Academy and Dan Lanir.

## v25: Hall of Fame cards
- Each Hall of Fame student gets a card with the hooded-hacker picture as a round profile photo (`js/avatar.js`).


## v26: community and rank avatars
- Six rank avatars (`js/rankavatar.js`): Rookie, Observer, Analyst, Defender, Hunter, Architect. Stars sit under each one: Rookie none lit, Architect all five.
- People tab (`#/people`): search, students to follow, activity feed (Following / Everyone).
- Public profiles (`#/u/<id>`): avatar, rank, XP, badges, lab progress, streak, followers, following, cheers. No emails.
- Follow, cheer (once per student per day, 40 a day), and a Visible switch on the Profile page.
- API: `api/social.js` (one function, now 6 of 12). Logic in `api/_lib/social.js`.
- **Run `db/schema.sql` again in Neon** (new tables: profiles, follows, cheers, activity). Existing students get a profile automatically.

## v27: Elite Hacker Lab teaser
- Home page shows one locked "Elite Hacker Lab · Coming soon" card under the labs (`js/comingsoon.js`). When the new labs go live, replace it with a "Proceed to the next CyberLab challenge" button.

## v28: notifications
- Bell with unread count at the top of Profile, a red dot on the Profile tab, and the inbox at `#/notifications` (follows and cheers, with a Follow back button).
- Push alerts (optional per device): the server sends an empty push signed with VAPID keys (`api/_lib/push.js`, no extra packages); the service worker then asks `/api/social?action=latest` what to show.
- Vercel environment variables: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, optional `VAPID_SUBJECT` (default `mailto:codexinc.web@gmail.com`). Without them the inbox still works and push stays off.
- **Run `db/schema.sql` again in Neon** (tables: notifications, push_subs).
- Make a key pair (no install needed):
  `node -e "const c=require('crypto');const k=c.generateKeyPairSync('ec',{namedCurve:'P-256'}).privateKey.export({format:'jwk'});const b=s=>Buffer.from(s,'base64url');console.log('VAPID_PUBLIC_KEY='+Buffer.concat([Buffer.from([4]),b(k.x),b(k.y)]).toString('base64url'));console.log('VAPID_PRIVATE_KEY='+k.d)"`

## v29: automatic updates, icon badge, alerts pop-up
- `sw.js` VERSION must change with every release. The app now re-checks for a new version whenever it comes back on screen and every 30 minutes. When the new version takes over, a bar says "A new version is ready" with an Update button, and the page reloads by itself on the next page change (`js/pwa.js`, `js/app.js`).
- Icon badge: the unread count is set on the installed app icon with the Badging API (`js/notify.js`, and in `sw.js` when a push arrives). Android may show a dot instead of a number, and it only works for the installed app.
- "Turn on alerts" pop-up (`maybeAskForAlerts`): shown a few seconds after opening the app, at most 3 times, 3 days apart, never inside a lab. Browsers do not allow notifications to be switched on without the person tapping Allow.
- Students on a version older than v29 get automatic updates only after they open the app once or twice more; after that it is automatic.

## Activity feed
People-tab activity only shows the last 24 hours; older rows are deleted automatically.

## Staying signed in
Sign-in lasts 30 days by default (email and Google). The cookie is renewed while the app is used. Students only get a short 12-hour session if they untick "Keep me signed in" on the sign-in screen.

## Squads (v33)
Run the "Squads (v33)" block of `db/schema.sql` in the Neon SQL editor once (tables: squads, squad_members, squad_messages, squad_reacts, battles, battle_findings). No new Vercel function: squads use `api/social.js` (actions `sq_*`, `bt_*`) and `api/_lib/squads.js`.
- Squads of 1 to 8; one squad per student; open or invite-only (invite link carries a secret code).
- Weekly race = sum of members' weekly XP (Lagos week, resets Monday).
- Battles need 3+ members on both sides, last 3 days, same fictional profile for both squads. Challenges live in `api/_lib/challenges.js`; add more profiles there (answers never leave the server). First squad to collect every point wins at once; otherwise higher score at the end wins, ties go to whoever got there first.
- Squad chat: 300 characters, 7-day history, leaders can delete messages.

## Crests, activity alerts and reminders (v34)
- Run `ALTER TABLE squads ADD COLUMN IF NOT EXISTS crest text NOT NULL DEFAULT '';` in Neon (also at the end of `db/schema.sql`).
- Squad crests: `js/crest.js` (emblem, frame, pattern, two colours). Some items need battle wins (`need` in the lists); the server checks this.
- Followers get a notification (and a push if enabled) when someone they follow reaches a new rank, finishes a lab or joins the Hall of Fame.
- Daily reminder run: `api/cron.js`, started by Vercel Cron at 16:00 UTC (17:00 Lagos), see `vercel.json`. Add `CRON_SECRET` (any random string of 16+ characters) to the Vercel environment variables, then redeploy. Without it the job refuses to run.
  - Tuesday and Friday: squad nudges (no squad: create or join; leader of a small squad: invite friends; leader of a ready squad: challenge a squad).
  - Other days: a digest push when students were active in the last 24 hours.
  - At most one reminder push per student per day. Only students who turned push on are included.

## Squad invitations and chat alerts (v36)
- Run the "Squad invitations (v36)" block at the end of `db/schema.sql` in Neon (table `squad_invites`).
- Any squad member can search a student and send an invitation. The student gets a notification plus an "You're invited" card (Squads page and Notifications) with Accept and Reject. Invitations last 7 days, max 10 waiting per squad. Accepting works even for invite-only squads.
- Chat messages notify the other squad members (at most one per person every 10 minutes; @mentions notify separately).
