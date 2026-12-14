/**
 * The database: SQLite through Node's built-in `node:sqlite`, in one file (DATABASE_PATH,
 * default ./intention.db). Every query lives in store.ts.
 */
import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT UNIQUE,
  phone         TEXT UNIQUE,
  password_hash TEXT,
  google_sub    TEXT UNIQUE,
  apple_sub     TEXT UNIQUE,
  via           TEXT,                     -- 'password' | 'google' | 'apple'
  tz_offset     INTEGER NOT NULL DEFAULT 0, -- minutes east of UTC, from the phone
  resting_day   TEXT,                     -- local day they unmatched: no new match until the next one
  told_match    TEXT,
  seen_end      TEXT,
  rest_reason   TEXT,                     -- why they're resting today: 'own' ("Not for me") or 'provoked'
  review_match  TEXT,                     -- a match the other person ended, being checked for provocation
  review_since  TEXT,                     -- when that check started (a check older than 10 minutes is dropped)                     -- the last match someone else ended that they've been shown                     -- the match they last saw in the app or were notified about
  face_consent_at TEXT,                   -- when they agreed to the photo and selfie checks (facial analysis)
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

-- The member's profile as the app edits it (JSON), plus fields the server alone controls.
CREATE TABLE IF NOT EXISTS profiles (
  user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data       TEXT NOT NULL,
  verified   INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

-- Photos the server itself checked for this member (by hash). A profile can only use these.
CREATE TABLE IF NOT EXISTS photo_approvals (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hash    TEXT NOT NULL,
  PRIMARY KEY (user_id, hash)
);

-- A passed selfie check, tied to the exact set of photos it was compared with.
CREATE TABLE IF NOT EXISTS verifications (
  user_id     TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  photos_hash TEXT NOT NULL,
  verified_at TEXT NOT NULL
);

-- One row per pairing. Active while ended_at is null; each person has at most one active match.
CREATE TABLE IF NOT EXISTS matches (
  id         TEXT PRIMARY KEY,
  a          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  b          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  why_a      TEXT,             -- the AI's sentence to a
  why_b      TEXT,
  relaxed_a  INTEGER NOT NULL DEFAULT 0,
  relaxed_b  INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  ended_at   TEXT,
  ended_by   TEXT,
  nudged     INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS matches_a ON matches(a);
CREATE INDEX IF NOT EXISTS matches_b ON matches(b);

CREATE TABLE IF NOT EXISTS messages (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  sender   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text     TEXT NOT NULL,
  sent_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS messages_match ON messages(match_id, id);

CREATE TABLE IF NOT EXISTS blocks (
  blocker TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (blocker, blocked)
);

-- Kept after the reported member deletes their account, for safety review.
-- The AI's verdict each time someone was let go after talking: did they push for it on purpose?
CREATE TABLE IF NOT EXISTS ending_reviews (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id   TEXT NOT NULL,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provoked   INTEGER NOT NULL,
  confidence TEXT NOT NULL,
  reason     TEXT NOT NULL,
  penalised  INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter   TEXT,
  reported   TEXT NOT NULL,
  reason     TEXT NOT NULL,
  details    TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  reviewed   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS push_tokens (
  token   TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE
);
`;

export type Db = DatabaseSync;

export function openDb(path = process.env.DATABASE_PATH ?? 'intention.db'): Db {
  const db = new DatabaseSync(path);
  db.exec(SCHEMA);
  return db;
}

/** Runs `fn` in one transaction: all of it happens, or none of it. */
export function transaction<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
