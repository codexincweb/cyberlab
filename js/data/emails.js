// Every brand, bank, telco and person below is fictional. Domains ending in
// futminna.edu.ng are used only to make the examples relatable for FUT Minna students.
export const EMAILS = [
  {
    id: 'e1', phish: true, fromName: 'Savanna Bank Security', addr: 'security@savanna-bank-alerts.com', time: '07:52',
    subject: 'URGENT: Account restricted. Verify within 24 hours',
    body: [
      'Dear Customer,',
      'We detected unusual sign-in activity on your account. For your protection your account has been RESTRICTED and will be permanently closed in 24 hours unless you confirm your identity.',
      'Click below and enter your card number, PIN and OTP to restore access.',
    ],
    links: [{ text: 'Restore access now', url: 'http://savannabank.verify-session.xyz/login' }],
    flags: [
      'The sender domain is savanna-bank-alerts.com. The bank\'s real domain is savannabank.com.ng. Attackers register look-alike domains.',
      'Panic plus a deadline ("closed in 24 hours"). Urgency is the number one phishing lever.',
      '"Dear Customer": a real bank knows your name.',
      'The link\'s real owner is verify-session.xyz ("savannabank" is just a subdomain label) and it uses http, not https.',
      'It asks for your PIN and OTP. No bank ever asks for these by email, call, SMS or DM.',
    ],
  },
  {
    id: 'e2', phish: false, fromName: 'Savanna Bank', addr: 'statements@savannabank.com.ng', time: '09:05',
    subject: 'Your November e-statement is ready',
    body: [
      'Hello,',
      'Your e-statement for November is now available in the Savanna app and in Internet Banking.',
      'For your security we never ask for sign-in details in emails. Open the app, or type savannabank.com.ng yourself, to view it.',
    ],
    links: [{ text: 'savannabank.com.ng/statements', url: 'https://www.savannabank.com.ng/statements' }],
    flags: [
      'The sender domain exactly matches the bank\'s real domain (savannabank.com.ng).',
      'No threat, no deadline, no prize.',
      'It asks for nothing: no PIN, OTP, password or card number.',
      'The link goes to the same real domain over https.',
      'Even so, the safest habit is to open the app or type the address yourself.',
    ],
  },
  {
    id: 'e3', phish: true, fromName: 'ICT Directorate', addr: 'ict-support@futminna-portal.com', time: '10:18',
    subject: 'Your student portal password expires today',
    body: [
      'Dear Student,',
      'Our records show your portal password expires in 24 hours. Failure to renew will block you from course registration and result checking.',
      'Sign in with your matric number and CURRENT password to renew.',
    ],
    links: [{ text: 'Renew password', url: 'https://futminna-portal.com/renew' }],
    flags: [
      'Sender and link use futminna-portal.com. The school\'s real domain ends in futminna.edu.ng. The ".edu.ng" part matters.',
      'A threat to block registration and results: pressure aimed squarely at students.',
      'It wants your CURRENT password in order to "renew" it. Real systems never need that.',
      'Generic greeting: "Dear Student".',
    ],
  },
  {
    id: 'e4', phish: false, fromName: 'Dr. Bello (MTH 201)', addr: 'a.bello@futminna.edu.ng', time: '11:30',
    subject: 'MTH 201: Assignment 3 moved to Friday',
    body: [
      'Hello class,',
      'Assignment 3 is now due Friday at 12:00 instead of Thursday. Submit it in the usual way. Nothing else changes.',
      'Please check the department notice board for the updated timetable.',
      'Regards, Dr. Bello',
    ],
    links: [],
    flags: [
      'The sender is on the official domain futminna.edu.ng.',
      'It asks you to do nothing risky: no link, no password, no payment.',
      'The content matches a normal, expected course message.',
      'If you are ever unsure, confirm with a coursemate or in class. Verify through a second channel.',
    ],
  },
  {
    id: 'e5', phish: true, fromName: 'Global Youth Excellence Grant', addr: 'selection.committee@gyeg-foundation.org', time: '12:44',
    subject: 'CONGRATULATIONS! You were selected for a $5,000 scholarship grant',
    body: [
      'Dear Winner,',
      'You were randomly selected from 2,000,000 applicants to receive a $5,000 Global Youth Excellence Grant. You did not even need to apply!',
      'To release your funds, pay a refundable processing fee of N15,000 within 48 hours or your award goes to the next candidate.',
      'Reply with your full name, phone number, BVN and bank details.',
    ],
    links: [],
    flags: [
      'You "won" something you never applied for.',
      'Pay-to-receive: real scholarships never charge a fee to release money. This is advance-fee fraud.',
      'It asks for your BVN and bank details, which is identity theft in progress.',
      'A deadline (48 hours) to stop you thinking it through.',
      'Generic "Dear Winner" from an organisation you have never heard of.',
    ],
  },
  {
    id: 'e6', phish: true, fromName: 'Glowtel Promo', addr: 'promo@glowtel-rewards.top', time: '13:02',
    subject: 'You won 50GB free data! Claim in 30 minutes',
    body: [
      'Glowtel Loyalty Reward',
      'Your number was picked for 50GB FREE data. This offer expires in 30 minutes.',
      'Enter your SIM details and the verification code we just sent to your phone to claim.',
    ],
    links: [{ text: 'Claim 50GB now', url: 'http://glowtel-claim.top/win?id=88213' }],
    flags: [
      'A random .top domain, nothing to do with the telco\'s real website.',
      'An unexpected prize plus a 30-minute timer.',
      '"The code we sent to your phone" is an OTP. Handing it over lets them take over your account.',
      'The link uses http, not https.',
    ],
  },
  {
    id: 'e7', phish: false, fromName: 'Mailhaven Accounts', addr: 'no-reply@accounts.mailhaven.com', time: '14:15',
    subject: 'New sign-in to your Mailhaven account',
    body: [
      'Hi,',
      'We noticed a new sign-in from a Windows device near Abuja, Nigeria at 07:41.',
      'If this was you, you do not need to do anything.',
      'If it was not you, secure your account: open mailhaven.com in your browser, go to Security, and change your password.',
    ],
    links: [{ text: 'Review activity', url: 'https://accounts.mailhaven.com/security/activity' }],
    flags: [
      'The sender is a subdomain of mailhaven.com, which is the real owner domain.',
      'It says "no action needed" if it was you. There is no pressure.',
      'It tells you to go to the site yourself instead of demanding a click.',
      'The link resolves to the same real domain over https.',
      'Lesson: legitimate security alerts exist. The safe response is still to open the app or site directly.',
    ],
  },
  {
    id: 'e8', phish: true, fromName: 'Prof. Adamu (HOD)', addr: 'prof.adamu.office@gmail.com', time: '15:40',
    subject: 'Quick favour. Are you available?',
    body: [
      'Hi, I am in a meeting and cannot take calls. I need you to urgently buy 5 recharge cards of N20,000 each for a visiting guest.',
      'Send me the card codes (a photo is fine). I will refund you this evening. Please keep this between us for now.',
    ],
    links: [],
    flags: [
      'An authority figure writing from a free Gmail address instead of the official school address.',
      '"Cannot take calls" is there to stop you verifying.',
      'Recharge and gift card codes are untraceable cash. That is an unusual thing to ask for.',
      '"Keep this between us" stops other people from warning you.',
      'This is a classic impersonation scam (business email compromise).',
    ],
  },
  {
    id: 'e9', phish: true, fromName: 'Accounts Dept', addr: 'accounts@supplier-docs.net', time: '16:22',
    subject: 'Payment receipt #33821 attached',
    attach: 'Receipt_33821.html',
    body: [
      'Hello,',
      'Please find your payment receipt attached. Open the file and sign in with your email account to view the full receipt.',
    ],
    links: [],
    flags: [
      'An .html attachment that asks you to sign in is a fake login page delivered as a file. It dodges link scanners.',
      'You were not expecting any payment or receipt.',
      'It asks for your email password to "view" a receipt. Receipts never need that.',
      'An unknown sender domain and a vague greeting.',
    ],
  },
  {
    id: 'e10', phish: false, fromName: 'Lagoon Tech Careers', addr: 'careers@lagoontech.ng', time: '17:05',
    subject: 'We received your internship application',
    body: [
      'Hi there,',
      'Thanks for applying for the Junior Developer Intern role. Your application was received and our team will review it within two weeks.',
      'You can check status any time at lagoontech.ng/careers. We never ask for payment or banking details during recruitment.',
    ],
    links: [{ text: 'lagoontech.ng/careers', url: 'https://lagoontech.ng/careers' }],
    flags: [
      'You did apply, so the email matches something you actually did.',
      'The sender domain matches the company site shown in the link.',
      'It says outright that it will never ask for money, and it asks for nothing.',
      'No urgency and a realistic timeline.',
    ],
  },
];
