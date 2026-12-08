// Starts the real API handlers on an in-memory database with fake email and fake Google. Used by the e2e tests only.
import { createServer } from '../server/dev.mjs';
import { setDeps } from '../api/_lib/deps.js';
import { createMemoryRepo } from '../api/_lib/repo-memory.js';

export async function startTestServer(port) {
  const repo = createMemoryRepo();
  const mails = [];
  // fake Flutterwave: mode 'ok' | 'cancel' | 'pending' | 'underpay'
  const flw = { mode: 'ok', inits: [], txs: new Map(), next: 5000 };
  setDeps({
    repo,
    sendMail: async (m) => { mails.push(m); },
    flwInit: async (payload) => {
      flw.inits.push(payload);
      if (flw.mode === 'cancel') return `${payload.redirect_url}?status=cancelled&tx_ref=${payload.tx_ref}`;
      const id = ++flw.next;
      flw.txs.set(String(id), { id, tx_ref: payload.tx_ref, currency: payload.currency, amount: flw.mode === 'underpay' ? payload.amount - 500 : payload.amount, status: flw.mode === 'pending' ? 'pending' : 'successful' });
      return `${payload.redirect_url}?status=successful&tx_ref=${payload.tx_ref}&transaction_id=${id}`;
    },
    flwVerify: async (id) => { const t = flw.txs.get(String(id)); return t ? { status: 'success', data: { ...t } } : { status: 'error', message: 'No transaction was found' }; },
    googleExchange: async (code) => {
      if (!code.startsWith('fake-google-code-')) throw new Error('bad code');
      const who = code.slice('fake-google-code-'.length);
      return { sub: `g-${who}`, email: `${who}@gmail.com`, email_verified: who !== 'unverified', name: `${who[0].toUpperCase()}${who.slice(1)} Google` };
    },
  });
  const server = createServer();
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  return { server, repo, mails, flw, close: () => server.close() };
}
