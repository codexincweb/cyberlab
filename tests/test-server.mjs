// Starts the real API handlers on an in-memory database with fake email and fake Google. Used by the e2e tests only.
import { createServer } from '../server/dev.mjs';
import { setDeps } from '../api/_lib/deps.js';
import { createMemoryRepo } from '../api/_lib/repo-memory.js';

export async function startTestServer(port) {
  const repo = createMemoryRepo();
  const mails = [];
  setDeps({
    repo,
    sendMail: async (m) => { mails.push(m); },
    googleExchange: async (code) => {
      if (!code.startsWith('fake-google-code-')) throw new Error('bad code');
      const who = code.slice('fake-google-code-'.length);
      return { sub: `g-${who}`, email: `${who}@gmail.com`, email_verified: who !== 'unverified', name: `${who[0].toUpperCase()}${who.slice(1)} Google` };
    },
  });
  const server = createServer();
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  return { server, repo, mails, close: () => server.close() };
}
