/**
 * Every read and write the server makes. Takes the database as an argument, so tests can use a
 * fresh in-memory one.
 */
import { createHash, randomBytes, randomUUID } from 'node:crypto';

import { ageOn } from '../../src/lib/matching';
import type { ChatMessage, Profile } from '../../src/lib/types';
import { transaction, type Db } from './db.js';

export interface UserRow {
  id: string;
  email: string | null;
  phone: string | null;
  password_hash: string | null;
  google_sub: string | null;
  apple_sub: string | null;
  via: string | null;
  tz_offset: number;
  resting_day: string | null;
  told_match: string | null;
  seen_end: string | null;
  rest_reason: string | null;
  review_match: string | null;
  review_since: string | null;
  face_consent_at: string | null;
  created_at: string;
}

export interface MatchRow {
  id: string;
  a: string;
  b: string;
  why_a: string | null;
  why_b: string | null;
  relaxed_a: number;
  relaxed_b: number;
  created_at: string;
  ended_at: string | null;
  ended_by: string | null;
  nudged: number;
}

const now = () => new Date().toISOString();
export const sha256 = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');

/** The member's local calendar day (yyyy-mm-dd), from the offset their phone reported. */
export function localDay(user: Pick<UserRow, 'tz_offset'>, at: Date = new Date()): string {
  return new Date(at.getTime() + user.tz_offset * 60_000).toISOString().slice(0, 10);
}

/** The member's local hour (0–23). */
export function localHour(user: Pick<UserRow, 'tz_offset'>, at: Date = new Date()): number {
  return new Date(at.getTime() + user.tz_offset * 60_000).getUTCHours();
}

// ── Users and sessions ──────────────────────────────────────────────────────

export function createUser(db: Db, fields: Partial<Pick<UserRow, 'email' | 'phone' | 'password_hash' | 'google_sub' | 'apple_sub' | 'via'>>): UserRow {
  const id = randomUUID();
  db.prepare(
    'INSERT INTO users (id, email, phone, password_hash, google_sub, apple_sub, via, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(id, fields.email ?? null, fields.phone ?? null, fields.password_hash ?? null, fields.google_sub ?? null, fields.apple_sub ?? null, fields.via ?? null, now());
  return getUser(db, id)!;
}

export function getUser(db: Db, id: string): UserRow | undefined {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as UserRow | undefined;
}

export function findUserBy(db: Db, field: 'email' | 'phone' | 'google_sub' | 'apple_sub', value: string): UserRow | undefined {
  return db.prepare(`SELECT * FROM users WHERE ${field} = ?`).get(value) as unknown as UserRow | undefined;
}

export function linkUser(db: Db, id: string, field: 'google_sub' | 'apple_sub', value: string) {
  db.prepare(`UPDATE users SET ${field} = ? WHERE id = ?`).run(value, id);
}

export function setTimezone(db: Db, id: string, offsetMinutes: number) {
  if (Number.isFinite(offsetMinutes) && Math.abs(offsetMinutes) <= 14 * 60) {
    db.prepare('UPDATE users SET tz_offset = ? WHERE id = ?').run(Math.round(offsetMinutes), id);
  }
}

const SESSION_DAYS = 90;

/** A new session. Only the token's hash is stored, so a leaked database can't sign anyone in. */
export function createSession(db: Db, userId: string): string {
  const token = randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString();
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(sha256(token), userId, expires);
  return token;
}

export function userForToken(db: Db, token: string): UserRow | undefined {
  const row = db.prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?').get(sha256(token)) as
    | { user_id: string; expires_at: string }
    | undefined;
  if (!row || row.expires_at < now()) return undefined;
  return getUser(db, row.user_id);
}

export function endSession(db: Db, token: string) {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token));
}

/**
 * Deletes the member and everything about them: profile, photos, matches, messages, sessions and
 * push tokens. Reports *about* them are kept (for safety review); reports they made lose their name.
 */
export function deleteUser(db: Db, id: string) {
  transaction(db, () => {
    db.prepare('UPDATE reports SET reporter = NULL WHERE reporter = ?').run(id);
    db.prepare('DELETE FROM blocks WHERE blocked = ?').run(id);
    db.prepare('DELETE FROM users WHERE id = ?').run(id); // cascades to the rest
  });
}

// ── Profiles and photos ─────────────────────────────────────────────────────

export function getProfile(db: Db, userId: string): Profile | null {
  const row = db.prepare('SELECT data, verified FROM profiles WHERE user_id = ?').get(userId) as { data: string; verified: number } | undefined;
  if (!row) return null;
  return { ...(JSON.parse(row.data) as Profile), id: userId, verified: row.verified === 1 };
}

/** Hash of a set of photos, order included (the main photo matters). */
export const photosHash = (photos: string[]) => sha256(photos.map((p) => sha256(p)).join(','));

/**
 * Saves the profile. `verified` is never taken from the app: it's true only while the photos are
 * exactly the ones the last passed selfie check compared against.
 */
export function saveProfile(db: Db, userId: string, profile: Profile): Profile {
  const photos = profile.photos ?? [];
  const v = db.prepare('SELECT photos_hash FROM verifications WHERE user_id = ?').get(userId) as { photos_hash: string } | undefined;
  const verified = !!v && photos.length > 0 && v.photos_hash === photosHash(photos);
  const { verified: _ignored, id: _id, ...data } = profile;
  db.prepare(
    `INSERT INTO profiles (user_id, data, verified, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, verified = excluded.verified, updated_at = excluded.updated_at`,
  ).run(userId, JSON.stringify(data), verified ? 1 : 0, now());
  return getProfile(db, userId)!;
}

export function approvePhoto(db: Db, userId: string, photoDataUri: string) {
  db.prepare('INSERT OR IGNORE INTO photo_approvals (user_id, hash) VALUES (?, ?)').run(userId, sha256(photoDataUri));
}

export function unapprovedPhotos(db: Db, userId: string, photos: string[]): string[] {
  const q = db.prepare('SELECT 1 FROM photo_approvals WHERE user_id = ? AND hash = ?');
  return photos.filter((p) => !q.get(userId, sha256(p)));
}

export function recordVerification(db: Db, userId: string, photos: string[]) {
  db.prepare(
    `INSERT INTO verifications (user_id, photos_hash, verified_at) VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET photos_hash = excluded.photos_hash, verified_at = excluded.verified_at`,
  ).run(userId, photosHash(photos), now());
  // If the saved profile already has exactly these photos, it's verified now.
  const p = getProfile(db, userId);
  if (p) saveProfile(db, userId, p);
}

/**
 * What another member may see: no exact birthday (an age-correct stand-in), location rounded to
 * about 5 km, and none of their preferences beyond who they'd like to meet.
 */
export function publicProfile(p: Profile, today: Date = new Date()): Profile {
  const age = ageOn(p.birthdate, today);
  const round = (x: number) => Math.round(x * 20) / 20;
  return {
    id: p.id,
    firstName: p.firstName,
    birthdate: `${today.getUTCFullYear() - age}-01-01`,
    gender: p.gender,
    bio: p.bio,
    photos: p.photos ?? [],
    location: { city: p.location.city, latitude: round(p.location.latitude), longitude: round(p.location.longitude) },
    interests: p.interests,
    lifestyle: p.lifestyle,
    looks: p.looks,
    preferences: { seeking: p.preferences.seeking, minAge: 18, maxAge: 99, maxDistanceKm: 0 },
    seriousCommitment: true,
    verified: !!p.verified,
    // Personality is only used for matching: no scores, answers or trait words go to other members.
  };
}

// ── Matches ─────────────────────────────────────────────────────────────────

export function activeMatch(db: Db, userId: string): MatchRow | undefined {
  return db.prepare('SELECT * FROM matches WHERE ended_at IS NULL AND (a = ? OR b = ?)').get(userId, userId) as unknown as MatchRow | undefined;
}

export const otherOf = (m: MatchRow, userId: string) => (m.a === userId ? m.b : m.a);

/** Everyone this member has ever been matched with: never matched again. */
export function everMatched(db: Db, userId: string): Set<string> {
  const rows = db.prepare('SELECT a, b FROM matches WHERE a = ? OR b = ?').all(userId, userId) as { a: string; b: string }[];
  return new Set(rows.map((r) => (r.a === userId ? r.b : r.a)));
}

/** People either side has blocked or reported. */
export function blockedEitherWay(db: Db, userId: string): Set<string> {
  const rows = db.prepare('SELECT blocker, blocked FROM blocks WHERE blocker = ? OR blocked = ?').all(userId, userId) as { blocker: string; blocked: string }[];
  return new Set(rows.map((r) => (r.blocker === userId ? r.blocked : r.blocker)));
}

/** Earlier matches the other person ended (the ones this member ended are "passed" and hidden). */
export function pastMatches(db: Db, userId: string): string[] {
  const rows = db
    .prepare('SELECT a, b FROM matches WHERE (a = ? OR b = ?) AND ended_at IS NOT NULL AND ended_by IS NOT ? ORDER BY created_at DESC')
    .all(userId, userId, userId) as { a: string; b: string }[];
  const blocked = blockedEitherWay(db, userId);
  return rows.map((r) => (r.a === userId ? r.b : r.a)).filter((id) => !blocked.has(id));
}

/**
 * Everyone who could be matched right now: a complete profile, no active match, not resting today.
 * (Who fits whom is decided by the shared matching rules.)
 */
export function availableProfiles(db: Db, at: Date = new Date()): Profile[] {
  const rows = db
    .prepare(
      `SELECT u.id, u.tz_offset, u.resting_day, u.review_since FROM users u JOIN profiles p ON p.user_id = u.id
       WHERE NOT EXISTS (SELECT 1 FROM matches m WHERE m.ended_at IS NULL AND (m.a = u.id OR m.b = u.id))`,
    )
    .all() as { id: string; tz_offset: number; resting_day: string | null; review_since: string | null }[];
  return rows
    .filter((r) => r.resting_day !== localDay(r, at) && !underReview(r, at))
    .map((r) => getProfile(db, r.id))
    .filter((p): p is Profile => !!p && p.seriousCommitment);
}

/** Pairs two members, unless either was paired meanwhile. Returns the match, or null. */
export function createMatch(db: Db, a: string, b: string, why: { a?: string; b?: string }, relaxed: { a: boolean; b: boolean }): MatchRow | null {
  return transaction(db, () => {
    if (activeMatch(db, a) || activeMatch(db, b)) return null;
    const id = randomUUID();
    db.prepare('INSERT INTO matches (id, a, b, why_a, why_b, relaxed_a, relaxed_b, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
      id,
      a,
      b,
      why.a ?? null,
      why.b ?? null,
      relaxed.a ? 1 : 0,
      relaxed.b ? 1 : 0,
      now(),
    );
    return db.prepare('SELECT * FROM matches WHERE id = ?').get(id) as unknown as MatchRow;
  });
}

/**
 * Ends a match. If `rest` is set, the member who ended it gets no new match until their next day
 * (the app's rule for "Not for me"); reporting or blocking someone doesn't cost a day.
 */
export function endMatch(db: Db, match: MatchRow, by: string, rest: boolean, review = true): { review: string | null } {
  return transaction(db, () => {
    db.prepare('UPDATE matches SET ended_at = ?, ended_by = ? WHERE id = ? AND ended_at IS NULL').run(now(), by, match.id);
    if (rest) {
      const user = getUser(db, by);
      if (user) db.prepare("UPDATE users SET resting_day = ?, rest_reason = 'own' WHERE id = ?").run(localDay(user), by);
    }
    // If the person let go had been talking, hold them back from a new match until the
    // provocation check (endings.ts) has looked at the conversation.
    const other = otherOf(match, by);
    const talked = db.prepare('SELECT 1 FROM messages WHERE match_id = ? AND sender = ? LIMIT 1').get(match.id, other);
    if (!review || !talked) return { review: null };
    db.prepare('UPDATE users SET review_match = ?, review_since = ? WHERE id = ?').run(match.id, now(), other);
    return { review: other };
  });
}

/** How long a provocation check may hold someone back before they're matched anyway. */
export const REVIEW_TIMEOUT_MS = 10 * 60_000;

/** Waiting on the provocation check (which gives up after REVIEW_TIMEOUT_MS). */
export function underReview(user: { review_since: string | null }, at: Date = new Date()): boolean {
  return !!user.review_since && at.getTime() - Date.parse(user.review_since) < REVIEW_TIMEOUT_MS;
}

/** Records the check's verdict, lifts the hold, and if it was clearly on purpose, ends their day. */
export function finishReview(
  db: Db,
  matchId: string,
  userId: string,
  verdict: { provoked: boolean; confidence: string; reason: string } | null,
  penalise: boolean,
) {
  transaction(db, () => {
    const user = getUser(db, userId);
    if (!user) return;
    if (verdict) {
      db.prepare('INSERT INTO ending_reviews (match_id, user_id, provoked, confidence, reason, penalised, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        matchId,
        userId,
        verdict.provoked ? 1 : 0,
        verdict.confidence,
        verdict.reason.slice(0, 1000),
        penalise ? 1 : 0,
        now(),
      );
    }
    if (penalise) db.prepare("UPDATE users SET resting_day = ?, rest_reason = 'provoked' WHERE id = ?").run(localDay(user), userId);
    if (user.review_match === matchId) db.prepare('UPDATE users SET review_match = NULL, review_since = NULL WHERE id = ?').run(userId);
  });
}

/** The conversation of an ended match, oldest first, from the side of `letGo`. */
export function transcript(db: Db, matchId: string, letGo: string): { from: 'let-go' | 'ended'; text: string }[] {
  const rows = db.prepare('SELECT sender, text FROM messages WHERE match_id = ? ORDER BY id').all(matchId) as { sender: string; text: string }[];
  return rows.map((r) => ({ from: r.sender === letGo ? 'let-go' : 'ended', text: r.text }));
}

export function setNudged(db: Db, matchId: string) {
  db.prepare('UPDATE matches SET nudged = 1 WHERE id = ?').run(matchId);
}

/** Active matches older than `hours` where nobody has written yet and no nudge has gone out. */
export function quietMatches(db: Db, hours: number): MatchRow[] {
  const before = new Date(Date.now() - hours * 3_600_000).toISOString();
  return db
    .prepare(
      `SELECT * FROM matches m WHERE m.ended_at IS NULL AND m.nudged = 0 AND m.created_at < ?
       AND NOT EXISTS (SELECT 1 FROM messages x WHERE x.match_id = m.id)`,
    )
    .all(before) as unknown as MatchRow[];
}

// ── Messages ────────────────────────────────────────────────────────────────

export function addMessage(db: Db, matchId: string, sender: string, text: string): number {
  const r = db.prepare('INSERT INTO messages (match_id, sender, text, sent_at) VALUES (?, ?, ?, ?)').run(matchId, sender, text, now());
  return Number(r.lastInsertRowid);
}

export function messagesFor(db: Db, matchId: string, viewer: string, afterId = 0): (ChatMessage & { seq: number })[] {
  const rows = db
    .prepare('SELECT id, sender, text, sent_at FROM messages WHERE match_id = ? AND id > ? ORDER BY id LIMIT 500')
    .all(matchId, afterId) as { id: number; sender: string; text: string; sent_at: string }[];
  return rows.map((r) => ({ id: String(r.id), seq: r.id, fromMe: r.sender === viewer, text: r.text, sentAt: r.sent_at }));
}

// ── Safety ──────────────────────────────────────────────────────────────────

export function block(db: Db, blocker: string, blocked: string) {
  db.prepare('INSERT OR IGNORE INTO blocks (blocker, blocked, created_at) VALUES (?, ?, ?)').run(blocker, blocked, now());
}

export function report(db: Db, reporter: string, reported: string, reason: string, details: string) {
  db.prepare('INSERT INTO reports (reporter, reported, reason, details, created_at) VALUES (?, ?, ?, ?, ?)').run(reporter, reported, reason, details, now());
}

// ── Push ────────────────────────────────────────────────────────────────────

export function savePushToken(db: Db, userId: string, token: string) {
  db.prepare('INSERT INTO push_tokens (token, user_id) VALUES (?, ?) ON CONFLICT(token) DO UPDATE SET user_id = excluded.user_id').run(token, userId);
}

export function pushTokens(db: Db, userId: string): string[] {
  return (db.prepare('SELECT token FROM push_tokens WHERE user_id = ?').all(userId) as { token: string }[]).map((r) => r.token);
}

export function removePushTokens(db: Db, tokens: string[]) {
  const q = db.prepare('DELETE FROM push_tokens WHERE token = ?');
  for (const t of tokens) q.run(t);
}

/** Members with a push token, for the daily reminder. */
export function usersWithPush(db: Db): UserRow[] {
  return db.prepare('SELECT DISTINCT u.* FROM users u JOIN push_tokens t ON t.user_id = u.id').all() as unknown as UserRow[];
}

/**
 * The latest match the *other* person ended (said "Not for me", reported or blocked), if the member
 * hasn't been shown it yet. The app shows a breaking heart and a kind note, without saying why.
 */
export function unseenEndByOther(db: Db, userId: string): { matchId: string; otherId: string } | null {
  const user = getUser(db, userId);
  const m = db
    .prepare('SELECT * FROM matches WHERE (a = ? OR b = ?) AND ended_at IS NOT NULL AND ended_by IS NOT NULL AND ended_by != ? ORDER BY ended_at DESC LIMIT 1')
    .get(userId, userId, userId) as unknown as MatchRow | undefined;
  if (!user || !m || user.seen_end === m.id) return null;
  return { matchId: m.id, otherId: otherOf(m, userId) };
}

export function setSeenEnd(db: Db, userId: string, matchId: string) {
  db.prepare('UPDATE users SET seen_end = ? WHERE id = ?').run(matchId, userId);
}

/** Records that the member knows about this match (they saw it in the app, or were sent a notification). */
export function setToldMatch(db: Db, userId: string, matchId: string) {
  db.prepare('UPDATE users SET told_match = ? WHERE id = ?').run(matchId, userId);
}

/** Members with a profile and no current match: the ones the background job tries to match. */
export function unmatchedUsers(db: Db): UserRow[] {
  return db
    .prepare(
      `SELECT u.* FROM users u JOIN profiles p ON p.user_id = u.id
       WHERE NOT EXISTS (SELECT 1 FROM matches m WHERE m.ended_at IS NULL AND (m.a = u.id OR m.b = u.id))`,
    )
    .all() as unknown as UserRow[];
}

/** Current matches someone hasn't heard about yet: [match, the member to tell]. */
export function untoldMatches(db: Db): { match: MatchRow; userId: string }[] {
  const rows = db.prepare('SELECT * FROM matches WHERE ended_at IS NULL').all() as unknown as MatchRow[];
  const told = db.prepare('SELECT told_match FROM users WHERE id = ?');
  const out: { match: MatchRow; userId: string }[] = [];
  for (const m of rows) {
    for (const id of [m.a, m.b]) {
      const u = told.get(id) as { told_match: string | null } | undefined;
      if (u && u.told_match !== m.id) out.push({ match: m, userId: id });
    }
  }
  return out;
}

/** Records that the member agreed to the photo and selfie checks (they use facial analysis). */
export function recordFaceConsent(db: Db, userId: string, at: Date = new Date()): void {
  db.prepare('UPDATE users SET face_consent_at = COALESCE(face_consent_at, ?) WHERE id = ?').run(at.toISOString(), userId);
}
