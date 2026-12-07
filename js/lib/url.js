// Breaks a URL into the parts a human should read. Pure, no DOM.
const SECOND_LEVEL = new Set(['com.ng', 'edu.ng', 'org.ng', 'gov.ng', 'net.ng', 'sch.ng', 'co.uk', 'org.uk', 'ac.uk', 'co.za', 'co.ke', 'com.au']);
const SHORTENERS = new Set(['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'cutt.ly', 'ow.ly', 'rb.gy']);
const BRANDS = ['futminna', 'savannabank', 'google', 'paypal', 'facebook', 'mailhaven', 'lagoontech', 'wikipedia'];

export function analyze(input) {
  let u;
  try { u = new URL(input); } catch { return { ok: false }; }
  const host = u.hostname;
  const isIP = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':');
  const labels = host.split('.');
  let domain = host;
  let sub = '';
  if (!isIP && labels.length > 2) {
    const n = SECOND_LEVEL.has(labels.slice(-2).join('.')) ? 3 : 2;
    domain = labels.slice(-n).join('.');
    sub = labels.slice(0, -n).join('.');
  }
  const userinfo = u.username ? u.username + (u.password ? ':' + u.password : '') : '';
  const scheme = u.protocol.replace(':', '');
  const rest = (u.port ? ':' + u.port : '') + u.pathname + u.search + u.hash;

  const flags = [];
  if (scheme === 'http') flags.push('Not encrypted: uses http instead of https');
  if (userinfo) flags.push('Contains "@": everything before it is ignored by the browser');
  if (isIP) flags.push('Uses a raw IP address instead of a name');
  if (host.includes('xn--')) flags.push('Punycode (xn--): may display look-alike letters from another alphabet');
  if (SHORTENERS.has(host)) flags.push('URL shortener: the destination is hidden');
  const owner = domain.split('.')[0];
  const brandInSub = BRANDS.find((b) => (sub + userinfo).includes(b) && !domain.includes(b));
  if (brandInSub) flags.push(`"${brandInSub}" appears in the subdomain/user part, but the real owner is ${domain}`);
  if (/[0-9]/.test(owner) && /[a-z][0-9]+[a-z]/i.test(owner)) flags.push('Digits mixed into the name: possible look-alike (0 for o, 1 for l)');

  return { ok: true, scheme, userinfo, host, sub, domain, isIP, rest, flags };
}
