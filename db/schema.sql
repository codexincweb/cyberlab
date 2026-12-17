-- Run this once in the Neon SQL Editor (Neon console > your project > SQL Editor).
-- It is safe to run again: every statement uses IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email          text NOT NULL UNIQUE,          -- always stored lower-case
  username       text NOT NULL,
  pw_hash        text,                          -- scrypt hash; NULL for Google-only accounts
  google_sub     text UNIQUE,                   -- Google's stable account id
  email_verified boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now()
);

-- Only a SHA-256 of the session token is stored, never the token itself.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

-- One-time links for verifying an email address or resetting a password (also hashed).
CREATE TABLE IF NOT EXISTS email_tokens (
  token_hash text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       text NOT NULL CHECK (kind IN ('verify', 'reset')),
  expires_at timestamptz NOT NULL,
  used       boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS progress (
  user_id    uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data       jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Server-side throttling for login, sign-up and email requests.
CREATE TABLE IF NOT EXISTS rate_hits (
  key      text PRIMARY KEY,
  count    integer NOT NULL,
  reset_at timestamptz NOT NULL
);

-- One row per payment attempt. 'paid' only after the server has verified it with Flutterwave.
CREATE TABLE IF NOT EXISTS payments (
  tx_ref     text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount     integer NOT NULL,
  currency   text NOT NULL,
  status     text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid')),
  flw_id     text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at    timestamptz
);
CREATE INDEX IF NOT EXISTS payments_user_idx ON payments(user_id);

-- Manual bank-transfer payments: a student says "I paid" and the admin approves it.
CREATE TABLE IF NOT EXISTS payment_claims (
  tx_ref      text PRIMARY KEY REFERENCES payments(tx_ref) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_name text NOT NULL,
  note        text NOT NULL DEFAULT '',
  claimed_at  timestamptz NOT NULL DEFAULT now()
);

-- Leaderboard: never more than 20 rows. Rows of people pushed out of the top 20 are deleted automatically.
CREATE TABLE IF NOT EXISTS leaderboard (
  id         text PRIMARY KEY,
  user_id    uuid UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  username   text NOT NULL,
  xp         integer NOT NULL,
  is_seed    boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS leaderboard_xp_idx ON leaderboard(xp DESC);

-- Weekly leaderboard: XP earned this week. Old weeks are deleted automatically every Monday (Lagos time).
CREATE TABLE IF NOT EXISTS weekly (
  id         text PRIMARY KEY,
  user_id    uuid UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  username   text NOT NULL,
  week       text NOT NULL,
  xp         integer NOT NULL,
  is_seed    boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS weekly_week_xp_idx ON weekly(week, xp DESC);

-- Analytics (anonymous). A random visitor id, no names or emails. Old rows are deleted automatically.
CREATE TABLE IF NOT EXISTS presence (
  vid     text PRIMARY KEY,
  user_id uuid,
  seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS presence_seen_idx ON presence(seen_at);
CREATE TABLE IF NOT EXISTS daily_views (
  day  date NOT NULL,
  path text NOT NULL,
  n    integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, path)
);
CREATE TABLE IF NOT EXISTS daily_page_visitors (
  day  date NOT NULL,
  vid  text NOT NULL,
  path text NOT NULL,
  PRIMARY KEY (day, vid, path)
);
CREATE TABLE IF NOT EXISTS daily_visitors (
  day     date NOT NULL,
  vid     text NOT NULL,
  user_id uuid,
  PRIMARY KEY (day, vid)
);

-- Hall of Fame: students who solved every challenge and made their certificate. They leave the leaderboards.
CREATE TABLE IF NOT EXISTS hall (
  user_id      uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  username     text NOT NULL,
  xp           integer NOT NULL DEFAULT 0,
  certified_at timestamptz NOT NULL DEFAULT now()
);

-- Why students deleted their accounts. Holds only the reason and the date, never a name or email.
CREATE TABLE IF NOT EXISTS deleted_accounts (
  id         bigserial PRIMARY KEY,
  reason     text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Community (v26): public profiles, follows, cheers and the activity feed. Safe to run again.
CREATE TABLE IF NOT EXISTS profiles (
  user_id    uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  name       text NOT NULL,
  xp         integer NOT NULL DEFAULT 0,
  visible    boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS profiles_updated_idx ON profiles(updated_at DESC);
CREATE TABLE IF NOT EXISTS follows (
  follower   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  followee   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower, followee)
);
CREATE INDEX IF NOT EXISTS follows_followee_idx ON follows(followee);
CREATE TABLE IF NOT EXISTS cheers (
  from_user uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day       date NOT NULL,
  PRIMARY KEY (from_user, to_user, day)
);
CREATE INDEX IF NOT EXISTS cheers_to_idx ON cheers(to_user);
CREATE TABLE IF NOT EXISTS activity (
  id         bigserial PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       text NOT NULL,
  label      text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS activity_time_idx ON activity(created_at DESC);

-- Notifications (v28): the inbox and the browser push addresses. Safe to run again.
CREATE TABLE IF NOT EXISTS notifications (
  id         bigserial PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       text NOT NULL,
  from_user  uuid REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at    timestamptz
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS push_subs (
  endpoint   text PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_subs_user_idx ON push_subs(user_id);

-- Squads (v33): teams, weekly race, squad chat and squad-vs-squad battles. Safe to run again.
CREATE TABLE IF NOT EXISTS squads (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  motto      text NOT NULL DEFAULT '',
  color      text NOT NULL DEFAULT '#38bdf8',
  open       boolean NOT NULL DEFAULT true,
  leader     uuid NOT NULL,
  code       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS squads_name_idx ON squads (lower(name));
CREATE UNIQUE INDEX IF NOT EXISTS squads_code_idx ON squads (code);
CREATE TABLE IF NOT EXISTS squad_members (
  user_id   uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  squad_id  uuid NOT NULL REFERENCES squads(id) ON DELETE CASCADE,
  slot      smallint NOT NULL DEFAULT 0,
  joined_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS squad_members_squad_idx ON squad_members (squad_id);
CREATE TABLE IF NOT EXISTS squad_messages (
  id         bigserial PRIMARY KEY,
  squad_id   uuid NOT NULL REFERENCES squads(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS squad_messages_idx ON squad_messages (squad_id, id DESC);
CREATE TABLE IF NOT EXISTS squad_reacts (
  msg_id  bigint NOT NULL REFERENCES squad_messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind    text NOT NULL,
  PRIMARY KEY (msg_id, user_id, kind)
);
CREATE TABLE IF NOT EXISTS battles (
  id         bigserial PRIMARY KEY,
  a_squad    uuid NOT NULL REFERENCES squads(id) ON DELETE CASCADE,
  b_squad    uuid NOT NULL REFERENCES squads(id) ON DELETE CASCADE,
  challenge  text NOT NULL DEFAULT '',
  status     text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  starts_at  timestamptz,
  ends_at    timestamptz,
  winner     uuid,
  a_score    integer NOT NULL DEFAULT 0,
  b_score    integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS battles_a_idx ON battles (a_squad);
CREATE INDEX IF NOT EXISTS battles_b_idx ON battles (b_squad);
CREATE TABLE IF NOT EXISTS battle_findings (
  battle_id  bigint NOT NULL REFERENCES battles(id) ON DELETE CASCADE,
  squad_id   uuid NOT NULL,
  user_id    uuid REFERENCES users(id) ON DELETE SET NULL,
  finding    text NOT NULL,
  points     integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (battle_id, squad_id, finding)
);

-- Squad crests and reminders (v34). Safe to run again.
ALTER TABLE squads ADD COLUMN IF NOT EXISTS crest text NOT NULL DEFAULT '';

-- Squad invitations (v36). Safe to run again.
CREATE TABLE IF NOT EXISTS squad_invites (
  squad_id   uuid NOT NULL REFERENCES squads(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_user  uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (squad_id, user_id)
);
CREATE INDEX IF NOT EXISTS squad_invites_user_idx ON squad_invites (user_id);
