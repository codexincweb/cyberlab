// All database access lives here (Neon Postgres over HTTPS). Every query is parameterised.
export function createNeonRepo(url) {
  if (!url) throw new Error('DATABASE_URL is not set');
  // The driver is loaded on first use, so the site still starts (and says "not configured") before npm install.
  let driver = null;
  const sql = async (strings, ...vals) => {
    driver ||= import('@neondatabase/serverless').then((m) => m.neon(url));
    return (await driver)(strings, ...vals);
  };
  const one = async (p) => (await p)[0] || null;
  return {
    findUserByEmail: (email) => one(sql`SELECT id, email, username, pw_hash, google_sub, email_verified FROM users WHERE email = ${email}`),
    findUserByGoogle: (sub) => one(sql`SELECT id, email, username, pw_hash, google_sub, email_verified FROM users WHERE google_sub = ${sub}`),
    findUserById: (id) => one(sql`SELECT id, email, username, pw_hash, google_sub, email_verified FROM users WHERE id = ${id}`),
    createUser: ({ email, username, pwHash, googleSub, verified }) => one(sql`
      INSERT INTO users (email, username, pw_hash, google_sub, email_verified)
      VALUES (${email}, ${username}, ${pwHash}, ${googleSub}, ${verified})
      ON CONFLICT (email) DO NOTHING
      RETURNING id, email, username, pw_hash, google_sub, email_verified`),
    markVerified: (id) => sql`UPDATE users SET email_verified = true WHERE id = ${id}`,
    linkGoogle: (id, sub) => sql`UPDATE users SET google_sub = ${sub}, email_verified = true WHERE id = ${id}`,
    setPassword: (id, hash) => sql`UPDATE users SET pw_hash = ${hash} WHERE id = ${id}`,

    createSession: (tokenHash, userId, expiresAt) => sql`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (${tokenHash}, ${userId}, ${expiresAt})`,
    getSessionUser: (tokenHash) => one(sql`
      SELECT u.id, u.email, u.username, u.google_sub, u.email_verified
      FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ${tokenHash} AND s.expires_at > now()`),
    deleteSession: (tokenHash) => sql`DELETE FROM sessions WHERE token_hash = ${tokenHash}`,
    deleteUserSessions: (userId) => sql`DELETE FROM sessions WHERE user_id = ${userId}`,
    purgeExpired: async () => { await sql`DELETE FROM sessions WHERE expires_at < now()`; await sql`DELETE FROM email_tokens WHERE expires_at < now()`; await sql`DELETE FROM rate_hits WHERE reset_at < now()`; },

    createEmailToken: (tokenHash, userId, kind, expiresAt) => sql`INSERT INTO email_tokens (token_hash, user_id, kind, expires_at) VALUES (${tokenHash}, ${userId}, ${kind}, ${expiresAt})`,
    peekEmailToken: async (tokenHash, kind) => {
      const row = await one(sql`SELECT user_id FROM email_tokens WHERE token_hash = ${tokenHash} AND kind = ${kind} AND used = false AND expires_at > now()`);
      return row ? row.user_id : null;
    },
    /** Marks the token used and returns the user id, or null if it is wrong, used or expired. */
    consumeEmailToken: async (tokenHash, kind) => {
      const row = await one(sql`UPDATE email_tokens SET used = true WHERE token_hash = ${tokenHash} AND kind = ${kind} AND used = false AND expires_at > now() RETURNING user_id`);
      return row ? row.user_id : null;
    },

    /** Counts a hit in a rolling window and returns the new count. */
    rateHit: async (key, windowSec) => {
      const row = await one(sql`
        INSERT INTO rate_hits (key, count, reset_at) VALUES (${key}, 1, now() + (${windowSec}::int * interval '1 second'))
        ON CONFLICT (key) DO UPDATE SET
          count = CASE WHEN rate_hits.reset_at < now() THEN 1 ELSE rate_hits.count + 1 END,
          reset_at = CASE WHEN rate_hits.reset_at < now() THEN now() + (${windowSec}::int * interval '1 second') ELSE rate_hits.reset_at END
        RETURNING count`);
      return Number(row.count);
    },
    clearHits: (key) => sql`DELETE FROM rate_hits WHERE key = ${key}`,

    createPayment: (txRef, userId, amount, currency) => sql`INSERT INTO payments (tx_ref, user_id, amount, currency) VALUES (${txRef}, ${userId}, ${amount}, ${currency})`,
    getPayment: (txRef) => one(sql`SELECT tx_ref, user_id, amount, currency, status FROM payments WHERE tx_ref = ${txRef}`),
    /** Atomically flips pending -> paid. Returns true only for the call that did it. */
    markPaymentPaid: async (txRef, flwId) => !!(await one(sql`UPDATE payments SET status = 'paid', flw_id = ${String(flwId)}, paid_at = now() WHERE tx_ref = ${txRef} AND status = 'pending' RETURNING tx_ref`)),
    hasPaid: async (userId) => !!(await one(sql`SELECT 1 AS ok FROM payments WHERE user_id = ${userId} AND status = 'paid' LIMIT 1`)),

    findPendingManualPayment: (userId) => one(sql`SELECT tx_ref, amount, currency FROM payments WHERE user_id = ${userId} AND status = 'pending' AND tx_ref LIKE 'CL-______' ORDER BY created_at DESC LIMIT 1`),
    upsertClaim: (txRef, userId, sender, note) => sql`
      INSERT INTO payment_claims (tx_ref, user_id, sender_name, note) VALUES (${txRef}, ${userId}, ${sender}, ${note})
      ON CONFLICT (tx_ref) DO UPDATE SET sender_name = EXCLUDED.sender_name, note = EXCLUDED.note, claimed_at = now()`,
    getClaim: (txRef) => one(sql`SELECT tx_ref, sender_name, note, claimed_at FROM payment_claims WHERE tx_ref = ${txRef}`),
    listClaims: () => sql`
      SELECT c.tx_ref, c.sender_name, c.note, c.claimed_at, u.email, u.username, p.amount, p.currency
      FROM payment_claims c JOIN payments p ON p.tx_ref = c.tx_ref JOIN users u ON u.id = c.user_id
      WHERE p.status = 'pending' ORDER BY c.claimed_at ASC LIMIT 100`,
    deleteClaim: (txRef) => sql`DELETE FROM payment_claims WHERE tx_ref = ${txRef}`,

    lbCount: async () => Number((await one(sql`SELECT count(*)::int AS n FROM leaderboard`)).n),
    lbMin: async () => { const r = await one(sql`SELECT min(xp)::int AS m FROM leaderboard`); return r && r.m != null ? r.m : 0; },
    lbHas: async (userId) => !!(await one(sql`SELECT 1 AS ok FROM leaderboard WHERE user_id = ${userId}`)),
    lbSeed: async (seeds) => { for (let i = 0; i < seeds.length; i++) await sql`INSERT INTO leaderboard (id, user_id, username, xp, is_seed) VALUES (${'seed-' + i}, NULL, ${seeds[i][0]}, ${seeds[i][1]}, true) ON CONFLICT (id) DO NOTHING`; },
    lbUpsert: (userId, username, xp) => sql`
      INSERT INTO leaderboard (id, user_id, username, xp, is_seed) VALUES (${'u:' + userId}, ${userId}, ${username}, ${xp}, false)
      ON CONFLICT (id) DO UPDATE SET username = EXCLUDED.username, xp = EXCLUDED.xp, updated_at = now()`,
    lbTrim: (limit) => sql`DELETE FROM leaderboard WHERE id NOT IN (SELECT id FROM leaderboard ORDER BY xp DESC, is_seed ASC, updated_at ASC LIMIT ${limit})`,
    lbTop: (limit) => sql`SELECT user_id, username, xp FROM leaderboard ORDER BY xp DESC, is_seed ASC, updated_at ASC LIMIT ${limit}`,

    wkCount: async (week) => Number((await one(sql`SELECT count(*)::int AS n FROM weekly WHERE week = ${week}`)).n),
    wkPurge: (week) => sql`DELETE FROM weekly WHERE week <> ${week}`,
    wkSeed: async (week, seeds) => { for (let i = 0; i < seeds.length; i++) await sql`INSERT INTO weekly (id, user_id, username, week, xp, is_seed) VALUES (${'seed-' + i}, NULL, ${seeds[i][0]}, ${week}, ${seeds[i][1]}, true) ON CONFLICT (id) DO UPDATE SET username = EXCLUDED.username, week = EXCLUDED.week, xp = EXCLUDED.xp, is_seed = true`; },
    wkAdd: (userId, username, week, delta) => sql`
      INSERT INTO weekly (id, user_id, username, week, xp, is_seed) VALUES (${'u:' + userId}, ${userId}, ${username}, ${week}, ${delta}, false)
      ON CONFLICT (id) DO UPDATE SET username = EXCLUDED.username, updated_at = now(),
        xp = CASE WHEN weekly.week = EXCLUDED.week THEN weekly.xp + EXCLUDED.xp ELSE EXCLUDED.xp END, week = EXCLUDED.week`,
    wkTrimSeeds: (week, limit) => sql`DELETE FROM weekly WHERE is_seed AND id NOT IN (SELECT id FROM weekly WHERE week = ${week} ORDER BY xp DESC, is_seed ASC, updated_at ASC LIMIT ${limit})`,
    wkTop: (week, limit) => sql`SELECT user_id, username, xp FROM weekly WHERE week = ${week} ORDER BY xp DESC, is_seed ASC, updated_at ASC LIMIT ${limit}`,
    wkMine: async (userId, week) => { const r = await one(sql`SELECT xp FROM weekly WHERE user_id = ${userId} AND week = ${week}`); return r ? r.xp : 0; },

    deleteUser: async (id) => {
      await sql`UPDATE presence SET user_id = NULL WHERE user_id = ${id}`;
      await sql`UPDATE daily_visitors SET user_id = NULL WHERE user_id = ${id}`;
      await sql`DELETE FROM users WHERE id = ${id}`; // sessions, progress, payments, boards and the hall go with it
    },
    recordDeletion: (reason) => sql`INSERT INTO deleted_accounts (reason) VALUES (${reason})`,
    recentDeletions: async (limit = 30) => (await sql`SELECT reason, created_at FROM deleted_accounts ORDER BY created_at DESC LIMIT ${limit}`).map((r) => ({ reason: r.reason, at: new Date(r.created_at).toISOString() })),
    deletionCount: async () => (await sql`SELECT count(*)::int AS n FROM deleted_accounts`)[0].n,
    lbDelete: (userId) => sql`DELETE FROM leaderboard WHERE user_id = ${userId}`,
    wkDelete: (userId) => sql`DELETE FROM weekly WHERE user_id = ${userId}`,
    hallUpsert: (userId, username, xp) => sql`INSERT INTO hall (user_id, username, xp) VALUES (${userId}, ${username}, ${xp})
      ON CONFLICT (user_id) DO UPDATE SET username = EXCLUDED.username, xp = EXCLUDED.xp`,
    hallList: async (limit) => (await sql`SELECT user_id, username, xp, certified_at FROM hall ORDER BY certified_at ASC LIMIT ${limit}`).map((r) => ({ ...r, certified_at: new Date(r.certified_at).toISOString() })),
    hallCount: async () => (await sql`SELECT count(*)::int AS n FROM hall`)[0].n,
    hallRename: (userId, name) => sql`UPDATE hall SET username = ${name} WHERE user_id = ${userId}`,
    lbRename: (userId, name) => sql`UPDATE leaderboard SET username = ${name} WHERE user_id = ${userId}`,
    wkRename: (userId, name) => sql`UPDATE weekly SET username = ${name} WHERE user_id = ${userId}`,
    getProgress: async (userId) => { const r = await one(sql`SELECT data FROM progress WHERE user_id = ${userId}`); return r ? r.data : null; },
    putProgress: (userId, json) => sql`
      INSERT INTO progress (user_id, data, updated_at) VALUES (${userId}, ${json}::jsonb, now())
      ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()`,

    // ---------- analytics ----------
    track: async ({ vid, userId, path, day }) => {
      await sql`INSERT INTO presence (vid, user_id, seen_at) VALUES (${vid}, ${userId}, now())
        ON CONFLICT (vid) DO UPDATE SET seen_at = now(), user_id = COALESCE(EXCLUDED.user_id, presence.user_id)`;
      if (path !== null) {
        await sql`INSERT INTO daily_views (day, path, n) VALUES (${day}, ${path}, 1) ON CONFLICT (day, path) DO UPDATE SET n = daily_views.n + 1`;
        await sql`INSERT INTO daily_visitors (day, vid, user_id) VALUES (${day}, ${vid}, ${userId})
          ON CONFLICT (day, vid) DO UPDATE SET user_id = COALESCE(EXCLUDED.user_id, daily_visitors.user_id)`;
      }
      if (Math.random() < 0.02) {
        await sql`DELETE FROM presence WHERE seen_at < now() - interval '2 days'`;
        await sql`DELETE FROM daily_views WHERE day < (now() - interval '120 days')::date`;
        await sql`DELETE FROM daily_visitors WHERE day < (now() - interval '120 days')::date`;
      }
    },
    analytics: async ({ from, from7 }) => {
      const u = await one(sql`SELECT count(*)::int AS total, (count(*) FILTER (WHERE email_verified))::int AS verified FROM users`);
      const signups = await sql`SELECT (created_at AT TIME ZONE 'Africa/Lagos')::date::text AS day, count(*)::int AS n FROM users WHERE created_at > now() - interval '40 days' GROUP BY 1`;
      const on = await one(sql`SELECT count(*)::int AS total, count(user_id)::int AS signed FROM presence WHERE seen_at > now() - interval '5 minutes'`);
      const views = await sql`SELECT day::text AS day, sum(n)::int AS n FROM daily_views WHERE day >= ${from} GROUP BY day`;
      const vis = await sql`SELECT day::text AS day, count(*)::int AS n FROM daily_visitors WHERE day >= ${from} GROUP BY day`;
      const wk = await one(sql`SELECT count(DISTINCT vid)::int AS visitors, count(DISTINCT user_id)::int AS students FROM daily_visitors WHERE day >= ${from7}`);
      const top = await sql`SELECT path, sum(n)::int AS n FROM daily_views WHERE day >= ${from7} GROUP BY path ORDER BY n DESC LIMIT 10`;
      const paid = await one(sql`SELECT count(DISTINCT user_id)::int AS n FROM payments WHERE status = 'paid'`);
      const pend = await one(sql`SELECT count(*)::int AS n FROM payment_claims c JOIN payments p ON p.tx_ref = c.tx_ref WHERE p.status = 'pending'`);
      return { users: u, signups, online: on, views, visitors: vis, week: wk, top, paid: paid.n, pending: pend.n };
    },
    certifiedProgress: async (limit = 2000) => (await sql`SELECT p.user_id AS id, u.username, p.data FROM progress p JOIN users u ON u.id = p.user_id WHERE p.data::jsonb ? 'cert' LIMIT ${limit}`)
      .map((r) => ({ user: { id: r.id, username: r.username }, data: typeof r.data === 'string' ? JSON.parse(r.data) : r.data })),
    allProgress: async (limit = 5000) => (await sql`SELECT data FROM progress LIMIT ${limit}`).map((r) => (typeof r.data === 'string' ? JSON.parse(r.data) : r.data)),
  };
}
