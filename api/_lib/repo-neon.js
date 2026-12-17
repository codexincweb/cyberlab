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
  const iso = (v) => (v ? new Date(v).toISOString() : null);
  const btRow = (r) => ({ ...r, id: Number(r.id), created_at: iso(r.created_at), starts_at: iso(r.starts_at), ends_at: iso(r.ends_at) });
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
    /** Pushes a long-lived session's expiry forward. Short (12 hour) sessions are left alone. Returns true when renewed. */
    touchSession: async (tokenHash, expiresAt) => !!(await one(sql`UPDATE sessions SET expires_at = ${expiresAt} WHERE token_hash = ${tokenHash} AND expires_at > now() + interval '13 hours' AND expires_at < ${expiresAt}::timestamptz - interval '1 day' RETURNING 1 AS ok`)),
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
        // Each person counts once per page per day: only the first open of a page adds a view.
        const fresh = await sql`INSERT INTO daily_page_visitors (day, vid, path) VALUES (${day}, ${vid}, ${path}) ON CONFLICT DO NOTHING RETURNING 1 AS ok`;
        if (fresh.length) await sql`INSERT INTO daily_views (day, path, n) VALUES (${day}, ${path}, 1) ON CONFLICT (day, path) DO UPDATE SET n = daily_views.n + 1`;
        await sql`INSERT INTO daily_visitors (day, vid, user_id) VALUES (${day}, ${vid}, ${userId})
          ON CONFLICT (day, vid) DO UPDATE SET user_id = COALESCE(EXCLUDED.user_id, daily_visitors.user_id)`;
      }
      if (Math.random() < 0.02) {
        await sql`DELETE FROM presence WHERE seen_at < now() - interval '2 days'`;
        await sql`DELETE FROM daily_views WHERE day < (now() - interval '120 days')::date`;
        await sql`DELETE FROM daily_visitors WHERE day < (now() - interval '120 days')::date`;
        await sql`DELETE FROM daily_page_visitors WHERE day < (now() - interval '3 days')::date`;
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

    // ---------- community ----------
    profileUpsert: async (userId, name, xp) => one(sql`
      INSERT INTO profiles (user_id, name, xp) VALUES (${userId}, ${name}, ${xp})
      ON CONFLICT (user_id) DO UPDATE SET name = EXCLUDED.name, xp = EXCLUDED.xp, updated_at = now()
      RETURNING visible`),
    profileGet: (userId) => one(sql`SELECT p.user_id, p.name, p.xp, p.visible, u.created_at FROM profiles p JOIN users u ON u.id = p.user_id WHERE p.user_id = ${userId}`),
    profileSetVisible: (userId, visible) => sql`UPDATE profiles SET visible = ${visible} WHERE user_id = ${userId}`,
    /** Of these user ids, the ones whose profile is switched off. */
    hiddenAmong: async (ids) => (ids.length ? new Set((await sql`SELECT user_id FROM profiles WHERE visible = false AND user_id = ANY(${ids}::uuid[])`).map((r) => r.user_id)) : new Set()),
    profilesMissing: async (limit = 200) => (await sql`SELECT p.user_id AS id, u.username, p.data FROM progress p JOIN users u ON u.id = p.user_id LEFT JOIN profiles f ON f.user_id = p.user_id WHERE f.user_id IS NULL LIMIT ${limit}`)
      .map((r) => ({ user: { id: r.id, username: r.username }, data: typeof r.data === 'string' ? JSON.parse(r.data) : r.data })),
    peopleRecent: (me, limit) => sql`SELECT user_id, name, xp FROM profiles WHERE visible AND user_id <> ${me} AND xp > 0 ORDER BY updated_at DESC LIMIT ${limit}`,
    peopleSearch: (me, q, limit) => sql`SELECT user_id, name, xp FROM profiles WHERE visible AND user_id <> ${me} AND position(${q} in lower(name)) > 0 ORDER BY xp DESC LIMIT ${limit}`,
    followingSet: async (me) => new Set((await sql`SELECT followee FROM follows WHERE follower = ${me} LIMIT 500`).map((r) => r.followee)),
    followingCount: async (me) => (await sql`SELECT count(*)::int AS n FROM follows WHERE follower = ${me}`)[0].n,
    isFollowing: async (a, b) => !!(await one(sql`SELECT 1 AS ok FROM follows WHERE follower = ${a} AND followee = ${b}`)),
    follow: async (a, b) => !!(await one(sql`INSERT INTO follows (follower, followee) VALUES (${a}, ${b}) ON CONFLICT DO NOTHING RETURNING 1 AS ok`)),
    unfollow: (a, b) => sql`DELETE FROM follows WHERE follower = ${a} AND followee = ${b}`,
    connections: (id, kind, limit) => (kind === 'followers'
      ? sql`SELECT p.user_id, p.name, p.xp FROM follows f JOIN profiles p ON p.user_id = f.follower WHERE f.followee = ${id} AND p.visible ORDER BY f.created_at DESC LIMIT ${limit}`
      : sql`SELECT p.user_id, p.name, p.xp FROM follows f JOIN profiles p ON p.user_id = f.followee WHERE f.follower = ${id} AND p.visible ORDER BY f.created_at DESC LIMIT ${limit}`),
    socialCounts: async (id) => (await sql`SELECT (SELECT count(*)::int FROM follows WHERE followee = ${id}) AS followers, (SELECT count(*)::int FROM follows WHERE follower = ${id}) AS following, (SELECT count(*)::int FROM cheers WHERE to_user = ${id}) AS cheers`)[0],
    cheer: async (from, to, day) => !!(await one(sql`INSERT INTO cheers (from_user, to_user, day) VALUES (${from}, ${to}, ${day}) ON CONFLICT DO NOTHING RETURNING 1 AS ok`)),
    cheeredToday: async (from, to, day) => !!(await one(sql`SELECT 1 AS ok FROM cheers WHERE from_user = ${from} AND to_user = ${to} AND day = ${day}`)),
    addActivity: async (userId, kind, label) => {
      await sql`INSERT INTO activity (user_id, kind, label) VALUES (${userId}, ${kind}, ${label})`;
      if (Math.random() < 0.03) await sql`DELETE FROM activity WHERE created_at < now() - interval '2 days'`;
    },
    feed: async (me, all, limit) => (await sql`
      SELECT a.id, a.user_id, a.kind, a.label, a.created_at, p.name, p.xp FROM activity a JOIN profiles p ON p.user_id = a.user_id
      WHERE a.created_at > now() - interval '24 hours' AND p.visible AND (${all}::boolean OR a.user_id IN (SELECT followee FROM follows WHERE follower = ${me}))
      ORDER BY a.created_at DESC LIMIT ${limit}`).map((r) => ({ ...r, created_at: new Date(r.created_at).toISOString() })),
    socialTotals: async () => (await sql`SELECT (SELECT count(*)::int FROM profiles WHERE visible) AS public_profiles, (SELECT count(*)::int FROM profiles WHERE NOT visible) AS hidden_profiles, (SELECT count(*)::int FROM follows) AS follows, (SELECT count(*)::int FROM cheers) AS cheers`)[0],

    // ---------- squads ----------
    sqCreate: async ({ name, motto, color, open, leader, code, crest }) => {
      const r = await one(sql`INSERT INTO squads (name, motto, color, open, leader, code, crest) VALUES (${name}, ${motto}, ${color}, ${open}, ${leader}, ${code}, ${crest || ''}) ON CONFLICT DO NOTHING RETURNING id`);
      if (!r) return null;
      const ok = await one(sql`INSERT INTO squad_members (user_id, squad_id, slot) VALUES (${leader}, ${r.id}, 0) ON CONFLICT DO NOTHING RETURNING 1 AS ok`);
      if (!ok) { await sql`DELETE FROM squads WHERE id = ${r.id}`; return null; }
      return r.id;
    },
    sqGet: (id) => one(sql`SELECT id, name, motto, color, open, leader, code, crest, created_at FROM squads WHERE id = ${id}`),
    sqByCode: (code) => one(sql`SELECT id, name, motto, color, open, leader, code, crest, created_at FROM squads WHERE code = ${code}`),
    sqNameTaken: async (name) => !!(await one(sql`SELECT 1 AS ok FROM squads WHERE lower(name) = ${name.toLowerCase()}`)),
    sqOf: (userId) => one(sql`SELECT squad_id, slot FROM squad_members WHERE user_id = ${userId}`),
    sqMembers: async (id, week) => (await sql`
      SELECT m.user_id, m.slot, m.joined_at, p.name, p.xp, p.visible, COALESCE(w.xp, 0)::int AS week_xp
      FROM squad_members m LEFT JOIN profiles p ON p.user_id = m.user_id LEFT JOIN weekly w ON w.user_id = m.user_id AND w.week = ${week}
      WHERE m.squad_id = ${id} ORDER BY m.joined_at ASC`).map((r) => ({ ...r, name: r.name || 'Student', xp: r.xp || 0, visible: r.visible !== false, joined_at: new Date(r.joined_at).toISOString() })),
    sqCount: async (id) => (await sql`SELECT count(*)::int AS n FROM squad_members WHERE squad_id = ${id}`)[0].n,
    sqJoin: async (id, userId, slot) => !!(await one(sql`INSERT INTO squad_members (user_id, squad_id, slot) VALUES (${userId}, ${id}, ${slot}) ON CONFLICT DO NOTHING RETURNING 1 AS ok`)),
    sqLeave: (userId) => sql`DELETE FROM squad_members WHERE user_id = ${userId}`,
    sqSetLeader: (id, userId) => sql`UPDATE squads SET leader = ${userId} WHERE id = ${id}`,
    sqUpdate: (id, motto, color, open, crest) => sql`UPDATE squads SET motto = ${motto}, color = ${color}, open = ${open}, crest = ${crest || ''} WHERE id = ${id}`,
    sqDelete: (id) => sql`DELETE FROM squads WHERE id = ${id}`,
    sqList: async (q, limit, week) => sql`
      SELECT s.id, s.name, s.motto, s.color, s.open, s.leader, s.crest,
        (SELECT count(*)::int FROM squad_members m WHERE m.squad_id = s.id) AS members,
        COALESCE((SELECT sum(w.xp)::int FROM squad_members m JOIN weekly w ON w.user_id = m.user_id AND w.week = ${week} WHERE m.squad_id = s.id), 0) AS week_xp
      FROM squads s WHERE ${q} = '' OR lower(s.name) LIKE ${'%' + q + '%'}
      ORDER BY week_xp DESC, members DESC, s.created_at ASC LIMIT ${limit}`,
    sqMsgAdd: async (squadId, userId, body) => {
      const r = await one(sql`INSERT INTO squad_messages (squad_id, user_id, body) VALUES (${squadId}, ${userId}, ${body}) RETURNING id`);
      if (Math.random() < 0.03) await sql`DELETE FROM squad_messages WHERE created_at < now() - interval '7 days'`;
      return r.id;
    },
    sqMsgs: async (squadId, limit) => (await sql`
      SELECT * FROM (SELECT g.id, g.user_id, g.body, g.created_at, p.name, p.xp, p.visible FROM squad_messages g LEFT JOIN profiles p ON p.user_id = g.user_id
        WHERE g.squad_id = ${squadId} ORDER BY g.id DESC LIMIT ${limit}) t ORDER BY id ASC`).map((r) => ({ ...r, id: Number(r.id), created_at: new Date(r.created_at).toISOString() })),
    sqMsgGet: async (id) => { const r = await one(sql`SELECT id, squad_id, user_id FROM squad_messages WHERE id = ${id}`); return r ? { ...r, id: Number(r.id) } : null; },
    sqMsgDelete: (id) => sql`DELETE FROM squad_messages WHERE id = ${id}`,
    sqReactToggle: async (msgId, userId, kind) => {
      const gone = await one(sql`DELETE FROM squad_reacts WHERE msg_id = ${msgId} AND user_id = ${userId} AND kind = ${kind} RETURNING 1 AS ok`);
      if (!gone) await sql`INSERT INTO squad_reacts (msg_id, user_id, kind) VALUES (${msgId}, ${userId}, ${kind}) ON CONFLICT DO NOTHING`;
    },
    sqReacts: async (ids) => (ids.length ? (await sql`SELECT msg_id, user_id, kind FROM squad_reacts WHERE msg_id = ANY(${ids})`).map((r) => ({ ...r, msg_id: Number(r.msg_id) })) : []),
    btCreate: async (a, b) => Number((await one(sql`INSERT INTO battles (a_squad, b_squad) VALUES (${a}, ${b}) RETURNING id`)).id),
    btGet: async (id) => { const r = await one(sql`SELECT * FROM battles WHERE id = ${id}`); return r ? btRow(r) : null; },
    btFor: async (squadId, limit) => (await sql`SELECT * FROM battles WHERE a_squad = ${squadId} OR b_squad = ${squadId} ORDER BY id DESC LIMIT ${limit}`).map(btRow),
    btStart: async (id, challenge, startsAt, endsAt) => !!(await one(sql`UPDATE battles SET status = 'active', challenge = ${challenge}, starts_at = ${startsAt}, ends_at = ${endsAt} WHERE id = ${id} AND status = 'pending' RETURNING 1 AS ok`)),
    btClose: async (id, status) => !!(await one(sql`UPDATE battles SET status = ${status} WHERE id = ${id} AND status = 'pending' RETURNING 1 AS ok`)),
    btFinish: async (id, winner, a, b) => !!(await one(sql`UPDATE battles SET status = 'done', winner = ${winner}, a_score = ${a}, b_score = ${b} WHERE id = ${id} AND status = 'active' RETURNING 1 AS ok`)),
    btFindingAdd: async (battleId, squadId, userId, finding, points) => !!(await one(sql`INSERT INTO battle_findings (battle_id, squad_id, user_id, finding, points) VALUES (${battleId}, ${squadId}, ${userId}, ${finding}, ${points}) ON CONFLICT DO NOTHING RETURNING 1 AS ok`)),
    btFindings: async (battleId) => (await sql`SELECT f.squad_id, f.user_id, f.finding, f.points, f.created_at, p.name FROM battle_findings f LEFT JOIN profiles p ON p.user_id = f.user_id WHERE f.battle_id = ${battleId} ORDER BY f.created_at ASC`).map((r) => ({ ...r, created_at: new Date(r.created_at).toISOString() })),
    btRecord: async (squadId) => (await sql`SELECT count(*) FILTER (WHERE winner = ${squadId})::int AS won, count(*) FILTER (WHERE winner IS NOT NULL AND winner <> ${squadId})::int AS lost, count(*) FILTER (WHERE winner IS NULL)::int AS drawn FROM battles WHERE status = 'done' AND (a_squad = ${squadId} OR b_squad = ${squadId})`)[0],

    // ---------- reminders and activity alerts ----------
    followerIds: async (id, limit) => (await sql`SELECT follower FROM follows WHERE followee = ${id} LIMIT ${limit}`).map((r) => r.follower),
    /** A notification from the app itself (no sender). Skipped if the same kind was sent to this student in the last `hours`. */
    notifySystem: async (to, kind, hours) => {
      if (await one(sql`SELECT 1 AS ok FROM notifications WHERE user_id = ${to} AND kind = ${kind} AND created_at > now() - make_interval(secs => ${hours * 3600})`)) return false;
      await sql`INSERT INTO notifications (user_id, kind) VALUES (${to}, ${kind})`; return true;
    },
    /** Like notifyOnce, but one per recipient and kind within `seconds`, whoever sent it (used for chat). */
    notifyThrottled: async (to, kind, from, seconds) => {
      if (await one(sql`SELECT 1 AS ok FROM notifications WHERE user_id = ${to} AND kind = ${kind} AND created_at > now() - make_interval(secs => ${seconds})`)) return false;
      await sql`INSERT INTO notifications (user_id, kind, from_user) VALUES (${to}, ${kind}, ${from})`; return true;
    },
    // ---------- squad invitations ----------
    sqInviteAdd: async (squadId, userId, fromId) => { await sql`INSERT INTO squad_invites (squad_id, user_id, from_user) VALUES (${squadId}, ${userId}, ${fromId}) ON CONFLICT (squad_id, user_id) DO UPDATE SET from_user = EXCLUDED.from_user, created_at = now()`; },
    sqInvitesFor: async (userId) => (await sql`
      SELECT i.squad_id, i.created_at, s.name, s.color, s.crest, s.open, p.name AS from_name, p.visible AS from_visible,
        (SELECT count(*)::int FROM squad_members m WHERE m.squad_id = s.id) AS members
      FROM squad_invites i JOIN squads s ON s.id = i.squad_id LEFT JOIN profiles p ON p.user_id = i.from_user
      WHERE i.user_id = ${userId} AND i.created_at > now() - interval '7 days' ORDER BY i.created_at DESC LIMIT 20`).map((r) => ({ ...r, created_at: new Date(r.created_at).toISOString() })),
    sqInviteGet: async (squadId, userId) => one(sql`SELECT squad_id, user_id, from_user, created_at FROM squad_invites WHERE squad_id = ${squadId} AND user_id = ${userId} AND created_at > now() - interval '7 days'`),
    sqInviteDelete: (squadId, userId) => sql`DELETE FROM squad_invites WHERE squad_id = ${squadId} AND user_id = ${userId}`,
    sqInviteClear: (userId) => sql`DELETE FROM squad_invites WHERE user_id = ${userId}`,
    sqInvitePending: async (squadId) => (await sql`SELECT count(*)::int AS n FROM squad_invites WHERE squad_id = ${squadId} AND created_at > now() - interval '7 days'`)[0].n,
    sqInvited: async (squadId, ids) => (ids.length ? (await sql`SELECT user_id FROM squad_invites WHERE squad_id = ${squadId} AND user_id = ANY(${ids}) AND created_at > now() - interval '7 days'`).map((r) => r.user_id) : []),
    pushUserIds: async (limit) => (await sql`SELECT DISTINCT user_id FROM push_subs LIMIT ${limit}`).map((r) => r.user_id),
    activitySince: async (hours) => (await sql`SELECT count(*)::int AS n FROM activity a JOIN profiles p ON p.user_id = a.user_id WHERE p.visible AND a.created_at > now() - make_interval(hours => ${hours})`)[0].n,
    // ---------- notifications ----------
    /** Adds a notification unless the same person already sent the same kind in the last 24 hours. Returns true when added. */
    notifyOnce: async (to, kind, from) => {
      if (await one(sql`SELECT 1 AS ok FROM notifications WHERE user_id = ${to} AND kind = ${kind} AND from_user = ${from} AND created_at > now() - interval '1 day'`)) return false;
      await sql`INSERT INTO notifications (user_id, kind, from_user) VALUES (${to}, ${kind}, ${from})`;
      if (Math.random() < 0.03) await sql`DELETE FROM notifications WHERE created_at < now() - interval '60 days'`;
      return true;
    },
    notifications: async (userId, limit) => (await sql`
      SELECT n.id, n.kind, n.from_user, n.created_at, n.read_at, p.name, p.xp, p.visible
      FROM notifications n LEFT JOIN profiles p ON p.user_id = n.from_user
      WHERE n.user_id = ${userId} ORDER BY n.created_at DESC LIMIT ${limit}`).map((r) => ({ ...r, created_at: new Date(r.created_at).toISOString(), read: !!r.read_at })),
    unreadCount: async (userId) => (await sql`SELECT count(*)::int AS n FROM notifications WHERE user_id = ${userId} AND read_at IS NULL`)[0].n,
    markRead: (userId) => sql`UPDATE notifications SET read_at = now() WHERE user_id = ${userId} AND read_at IS NULL`,
    latestUnread: async (userId) => one(sql`
      SELECT n.kind, p.name, p.visible FROM notifications n LEFT JOIN profiles p ON p.user_id = n.from_user
      WHERE n.user_id = ${userId} AND n.read_at IS NULL ORDER BY n.created_at DESC LIMIT 1`),
    pushAdd: async (userId, endpoint) => {
      await sql`INSERT INTO push_subs (endpoint, user_id) VALUES (${endpoint}, ${userId}) ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id`;
      await sql`DELETE FROM push_subs WHERE user_id = ${userId} AND endpoint NOT IN (SELECT endpoint FROM push_subs WHERE user_id = ${userId} ORDER BY created_at DESC LIMIT 5)`;
    },
    pushRemove: (endpoint) => sql`DELETE FROM push_subs WHERE endpoint = ${endpoint}`,
    pushList: async (userId) => (await sql`SELECT endpoint FROM push_subs WHERE user_id = ${userId}`).map((r) => r.endpoint),
    pushCount: async () => (await sql`SELECT count(*)::int AS n FROM push_subs`)[0].n,
    certifiedProgress: async (limit = 2000) => (await sql`SELECT p.user_id AS id, u.username, p.data FROM progress p JOIN users u ON u.id = p.user_id WHERE p.data::jsonb ? 'cert' LIMIT ${limit}`)
      .map((r) => ({ user: { id: r.id, username: r.username }, data: typeof r.data === 'string' ? JSON.parse(r.data) : r.data })),
    allProgress: async (limit = 5000) => (await sql`SELECT data FROM progress LIMIT ${limit}`).map((r) => (typeof r.data === 'string' ? JSON.parse(r.data) : r.data)),
  };
}
