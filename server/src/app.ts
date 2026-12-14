/**
 * Every API route. `createApp(db)` returns a request handler, so tests can run it on an in-memory
 * database. See index.ts for the list of routes and how to run the server.
 */
import http from 'node:http';

import Anthropic from '@anthropic-ai/sdk';

import { normalizeEmail, normalizePhone } from '../../src/lib/contact';
import { analyzePhoto } from './analyzePhoto.js';
import { AuthError, checkPassword, hashPassword, verifyAppleIdentityToken, verifyGoogleAccessToken, verifyGoogleIdToken, type VerifiedIdentity } from './auth.js';
import { ALLOWED_TYPES, type AllowedType, type ImageInput } from './claude.js';
import type { Db } from './db.js';
import { aiPicker, today, type Picker } from './matchmaker.js';
import { pickMatch, type PersonCard } from './pickMatch.js';
import { profileTips } from './profileTips.js';
import { reviewEnding, type Judge } from './endings.js';
import { notify } from './push.js';
import * as store from './store.js';
import type { ProfileForTips } from './tips.js';
import { BadInput, cleanProfile, REPORT_REASONS } from './validate.js';
import { isChallengeId } from './verification.js';
import { verifySelfie } from './verifySelfie.js';

const MAX_BODY_BYTES = 24 * 1024 * 1024; // a profile with four photos, or a selfie plus four photos
const MAX_PHOTOS = 4;
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
class Unavailable extends Error {}

export interface Deps {
  picker?: Picker;
  /** Photo and selfie checks; tests replace these. */
  analyzePhoto?: typeof analyzePhoto;
  verifySelfie?: typeof verifySelfie;
  /** The provocation check when a match ends (endings.ts); tests replace it. */
  judgeEnding?: Judge;
  verifyIdentity?: { google?: (t: { idToken?: string; accessToken?: string }) => Promise<VerifiedIdentity>; apple?: (t: string) => Promise<VerifiedIdentity> };
}

interface Ctx {
  db: Db;
  deps: Required<Pick<Deps, 'picker' | 'analyzePhoto' | 'verifySelfie'>> & Deps;
  user: store.UserRow | null;
  token: string | null;
  body: Record<string, unknown>;
  query: URLSearchParams;
  ip: string;
}

type Handler = (c: Ctx) => Promise<unknown>;

// ── small helpers ───────────────────────────────────────────────────────────

function send(res: http.ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        reject(new BadInput('Request too large.'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function image(x: unknown, what: string): ImageInput {
  const i = x as Partial<ImageInput> | null;
  if (!i || typeof i.data !== 'string' || !i.data || !ALLOWED_TYPES.includes(i.mediaType as AllowedType)) {
    throw new BadInput(`${what} must be { data: <base64>, mediaType: ${ALLOWED_TYPES.join(' | ')} }`);
  }
  return { data: i.data, mediaType: i.mediaType as AllowedType };
}

function images(x: unknown, what: string, min: number): ImageInput[] {
  if (!Array.isArray(x) || x.length < min || x.length > MAX_PHOTOS) throw new BadInput(`${what} must hold ${min}–${MAX_PHOTOS} images.`);
  return x.map((i, n) => image(i, `${what}[${n}]`));
}

const dataUri = (i: ImageInput) => `data:${i.mediaType};base64,${i.data}`;

function strings(x: unknown, max: number): string[] {
  return Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string').map((s) => s.slice(0, 200)).slice(0, max) : [];
}

function personCard(x: unknown, what: string): PersonCard {
  const c = (x ?? {}) as Record<string, unknown>;
  if (typeof c.id !== 'string' || typeof c.firstName !== 'string' || typeof c.age !== 'number') throw new BadInput(`${what} needs id, firstName and age.`);
  return {
    id: c.id.slice(0, 100),
    firstName: c.firstName.slice(0, 60),
    age: c.age,
    city: typeof c.city === 'string' ? c.city.slice(0, 80) : '',
    ...(typeof c.distanceKm === 'number' ? { distanceKm: Math.round(c.distanceKm) } : {}),
    bio: typeof c.bio === 'string' ? c.bio.slice(0, 600) : '',
    interests: strings(c.interests, 15),
    lifestyle: strings(c.lifestyle, 10),
  };
}

function profileForTips(x: unknown): ProfileForTips {
  const p = (x ?? {}) as Record<string, unknown>;
  if (typeof p.firstName !== 'string' || typeof p.age !== 'number') throw new BadInput('profile needs firstName and age.');
  return {
    firstName: p.firstName.slice(0, 60),
    age: p.age,
    bio: typeof p.bio === 'string' ? p.bio.slice(0, 1000) : '',
    interests: strings(p.interests, 20),
    lifestyle: strings(p.lifestyle, 12),
    photoCount: typeof p.photoCount === 'number' ? p.photoCount : 0,
    verified: p.verified === true,
  };
}

const me = (c: Ctx) => {
  if (!c.user) throw new HttpError(401, 'Please sign in again.');
  return c.user;
};

/** Ends a match and, if the person let go had been talking, checks in the background whether they pushed for it. */
function endAndReview(c: Ctx, m: store.MatchRow, by: string, rest: boolean) {
  const { review } = store.endMatch(c.db, m, by, rest);
  if (review) void reviewEnding(c.db, m.id, review, by, c.deps.judgeEnding);
}

/** The photo and selfie checks use facial analysis, so they only run once the member has agreed to them. */
const needsFaceConsent = (c: Ctx) => {
  const u = me(c);
  if (!u.face_consent_at) throw new HttpError(403, 'Please agree to the photo checks first.');
  return u;
};

function account(u: store.UserRow) {
  return { email: u.email ?? undefined, phone: u.phone ?? undefined, via: u.via === 'password' ? undefined : (u.via ?? undefined), createdAt: u.created_at };
}

function signedIn(c: Ctx, u: store.UserRow) {
  return { token: store.createSession(c.db, u.id), account: account(u), profile: store.getProfile(c.db, u.id) };
}

/** Email or phone from a sign-in form, normalized. */
function login(b: Record<string, unknown>): { field: 'email' | 'phone'; value: string } {
  if (typeof b.email === 'string') {
    const e = normalizeEmail(b.email);
    if (!e) throw new BadInput("That email doesn't look quite right.");
    return { field: 'email', value: e };
  }
  if (typeof b.phone === 'string') {
    const p = normalizePhone(b.phone);
    if (!p) throw new BadInput("That phone number doesn't look quite right.");
    return { field: 'phone', value: p };
  }
  throw new BadInput('Send an email or a phone number.');
}

// Sign-in attempts per IP per minute, so passwords can't be guessed quickly.
const attempts = new Map<string, { n: number; until: number }>();
function limit(ip: string, max = 20) {
  const now = Date.now();
  const a = attempts.get(ip);
  if (!a || a.until < now) return void attempts.set(ip, { n: 1, until: now + 60_000 });
  if (++a.n > max) throw new HttpError(429, 'Too many tries. Wait a minute and try again.');
}

/** Signs in (or up) someone Google or Apple vouched for: by their account id, else by verified email. */
function socialUser(c: Ctx, field: 'google_sub' | 'apple_sub', id: VerifiedIdentity, via: 'google' | 'apple'): store.UserRow {
  const bySub = store.findUserBy(c.db, field, id.sub);
  if (bySub) return bySub;
  const byEmail = id.email ? store.findUserBy(c.db, 'email', id.email) : undefined;
  if (byEmail) {
    store.linkUser(c.db, byEmail.id, field, id.sub);
    return store.getUser(c.db, byEmail.id)!;
  }
  return store.createUser(c.db, { email: id.email ?? null, [field]: id.sub, via });
}

// ── routes ──────────────────────────────────────────────────────────────────

const routes: Record<string, { auth: boolean; handler: Handler }> = {
  'POST /auth/signup': {
    auth: false,
    handler: async (c) => {
      limit(c.ip);
      const id = login(c.body);
      const password = typeof c.body.password === 'string' ? c.body.password : '';
      if (password.length < 8) throw new BadInput('Your password needs at least 8 characters.');
      if (store.findUserBy(c.db, id.field, id.value)) throw new HttpError(409, `There's already an account with that ${id.field}. Sign in instead.`);
      const u = store.createUser(c.db, { [id.field]: id.value, password_hash: await hashPassword(password), via: 'password' });
      return signedIn(c, u);
    },
  },
  'POST /auth/login': {
    auth: false,
    handler: async (c) => {
      limit(c.ip);
      const id = login(c.body);
      const u = store.findUserBy(c.db, id.field, id.value);
      const ok = !!u && (await checkPassword(typeof c.body.password === 'string' ? c.body.password : '', u.password_hash));
      if (!u || !ok) throw new HttpError(401, `That ${id.field === 'email' ? 'email' : 'phone number'} and password don't match.`);
      return signedIn(c, u);
    },
  },
  'POST /auth/google': {
    auth: false,
    handler: async (c) => {
      limit(c.ip);
      const t = { idToken: typeof c.body.idToken === 'string' ? c.body.idToken : undefined, accessToken: typeof c.body.accessToken === 'string' ? c.body.accessToken : undefined };
      if (!t.idToken && !t.accessToken) throw new BadInput('Send idToken or accessToken.');
      const verify = c.deps.verifyIdentity?.google ?? ((x) => (x.idToken ? verifyGoogleIdToken(x.idToken) : verifyGoogleAccessToken(x.accessToken!)));
      const id = await verify(t);
      return { ...signedIn(c, socialUser(c, 'google_sub', id, 'google')), givenName: id.givenName };
    },
  },
  'POST /auth/apple': {
    auth: false,
    handler: async (c) => {
      limit(c.ip);
      if (typeof c.body.identityToken !== 'string') throw new BadInput('Send identityToken.');
      const id = await (c.deps.verifyIdentity?.apple ?? verifyAppleIdentityToken)(c.body.identityToken);
      return signedIn(c, socialUser(c, 'apple_sub', id, 'apple'));
    },
  },
  'POST /auth/logout': {
    auth: true,
    handler: async (c) => {
      if (c.token) store.endSession(c.db, c.token);
      // Stop this phone getting their notifications once they've signed out of it.
      if (typeof c.body.pushToken === 'string') store.removePushTokens(c.db, [c.body.pushToken]);
      return { ok: true };
    },
  },

  'GET /me': { auth: true, handler: async (c) => ({ account: account(me(c)), profile: store.getProfile(c.db, me(c).id) }) },
  'PUT /me/profile': {
    auth: true,
    handler: async (c) => {
      const u = me(c);
      const profile = cleanProfile(c.body.profile);
      // Every photo must be one this server checked for this member.
      if (store.unapprovedPhotos(c.db, u.id, profile.photos ?? []).length) {
        throw new HttpError(422, 'One of your photos hasn’t been checked yet. Please add it again.');
      }
      return { profile: store.saveProfile(c.db, u.id, profile) };
    },
  },
  'DELETE /me': {
    auth: true,
    handler: async (c) => {
      const u = me(c);
      const m = store.activeMatch(c.db, u.id);
      if (m) store.endMatch(c.db, m, u.id, false, false); // they're leaving: nothing to check
      store.deleteUser(c.db, u.id);
      return { ok: true };
    },
  },
  'POST /me/face-consent': {
    auth: true,
    handler: async (c) => {
      store.recordFaceConsent(c.db, me(c).id);
      return { ok: true };
    },
  },
  'POST /me/push-token': {
    auth: true,
    handler: async (c) => {
      if (typeof c.body.token !== 'string' || !/^Expo(nent)?PushToken\[.+\]$/.test(c.body.token)) throw new BadInput('Send an Expo push token.');
      store.savePushToken(c.db, me(c).id, c.body.token);
      return { ok: true };
    },
  },

  'GET /match/today': {
    auth: true,
    handler: async (c) => {
      const t = await today(c.db, me(c).id, c.deps.picker);
      // They're looking at it, so there's no need to send a notification about it.
      if (t.match) store.setToldMatch(c.db, me(c).id, t.match.id);
      return t;
    },
  },
  'POST /match/moved-on/seen': {
    auth: true,
    handler: async (c) => {
      if (typeof c.body.matchId !== 'string') throw new BadInput('Send the matchId.');
      store.setSeenEnd(c.db, me(c).id, c.body.matchId);
      return { ok: true };
    },
  },
  'POST /match/unmatch': {
    auth: true,
    handler: async (c) => {
      const u = me(c);
      const m = store.activeMatch(c.db, u.id);
      if (m) endAndReview(c, m, u.id, true);
      return today(c.db, u.id, c.deps.picker);
    },
  },
  'GET /match/past': {
    auth: true,
    handler: async (c) => ({
      people: store
        .pastMatches(c.db, me(c).id)
        .map((id) => store.getProfile(c.db, id))
        .filter((p) => !!p)
        .map((p) => store.publicProfile(p!)),
    }),
  },

  'GET /messages': {
    auth: true,
    handler: async (c) => {
      const u = me(c);
      const m = store.activeMatch(c.db, u.id);
      if (!m) return { matchId: null, messages: [] };
      return { matchId: m.id, messages: store.messagesFor(c.db, m.id, u.id, Number(c.query.get('after') ?? 0) || 0) };
    },
  },
  'POST /messages': {
    auth: true,
    handler: async (c) => {
      const u = me(c);
      const text = typeof c.body.text === 'string' ? c.body.text.trim().slice(0, 2000) : '';
      if (!text) throw new BadInput('Write something first.');
      const m = store.activeMatch(c.db, u.id);
      if (!m) throw new HttpError(409, 'This conversation has ended.');
      store.addMessage(c.db, m.id, u.id, text);
      const mine = store.getProfile(c.db, u.id);
      // The push says who, not what: message text never shows on a lock screen.
      void notify(c.db, store.otherOf(m, u.id), { title: mine?.firstName ?? 'Intention', body: 'Sent you a message', data: { screen: 'chat' } });
      return { messages: store.messagesFor(c.db, m.id, u.id) };
    },
  },

  'POST /reports': {
    auth: true,
    handler: async (c) => {
      const u = me(c);
      const reported = typeof c.body.userId === 'string' ? c.body.userId : '';
      const reason = REPORT_REASONS.find((r) => r === c.body.reason);
      if (!reported || !reason) throw new BadInput(`Send userId and a reason (${REPORT_REASONS.join(', ')}).`);
      const details = typeof c.body.details === 'string' ? c.body.details.slice(0, 2000) : '';
      store.report(c.db, u.id, reported, reason, details);
      store.block(c.db, u.id, reported);
      const m = store.activeMatch(c.db, u.id);
      if (m && store.otherOf(m, u.id) === reported) endAndReview(c, m, u.id, false);
      console.warn(`REPORT ${reason}: ${u.id} reported ${reported}`);
      return { ok: true };
    },
  },
  'POST /blocks': {
    auth: true,
    handler: async (c) => {
      const u = me(c);
      const blocked = typeof c.body.userId === 'string' ? c.body.userId : '';
      if (!blocked) throw new BadInput('Send userId.');
      store.block(c.db, u.id, blocked);
      const m = store.activeMatch(c.db, u.id);
      if (m && store.otherOf(m, u.id) === blocked) endAndReview(c, m, u.id, false);
      return { ok: true };
    },
  },

  // The AI checks. Signed-in members only, so nobody else can spend the API credits.
  'POST /photos/analyze': {
    auth: true,
    handler: async (c) => {
      needsFaceConsent(c);
      const photo = image({ data: c.body.image, mediaType: c.body.mediaType }, 'image');
      const others = c.body.others === undefined ? [] : images(c.body.others, 'others', 0).slice(0, 3);
      const result = await c.deps.analyzePhoto(photo, others, typeof c.body.main === 'boolean' ? c.body.main : others.length === 0);
      if (result.accepted) store.approvePhoto(c.db, me(c).id, dataUri(photo));
      return result;
    },
  },
  'POST /verify/selfie': {
    auth: true,
    handler: async (c) => {
      const u = needsFaceConsent(c);
      if (!isChallengeId(c.body.challenge)) throw new BadInput('Unknown challenge.');
      const photos = images(c.body.photos, 'photos', 1);
      const uris = photos.map(dataUri);
      if (store.unapprovedPhotos(c.db, u.id, uris).length) throw new HttpError(422, 'Add your photos again so they can be checked first.');
      const result = await c.deps.verifySelfie(image(c.body.selfie, 'selfie'), c.body.challenge, photos);
      if (result.status === 'verified') store.recordVerification(c.db, u.id, uris);
      return result;
    },
  },
  'POST /match/pick': {
    auth: true,
    handler: async (c) => {
      const meCard = personCard(c.body.me, 'me');
      if (!Array.isArray(c.body.candidates) || c.body.candidates.length < 1 || c.body.candidates.length > 8) throw new BadInput('candidates must hold 1–8 people.');
      const pick = await pickMatch(meCard, c.body.candidates.map((x, i) => personCard(x, `candidates[${i}]`)));
      if (!pick) throw new Unavailable();
      return pick;
    },
  },
  'POST /profile/tips': {
    auth: true,
    handler: async (c) => {
      const tips = await profileTips(profileForTips(c.body.profile), c.body.photos === undefined ? [] : images(c.body.photos, 'photos', 0));
      if (!tips) throw new Unavailable();
      return tips;
    },
  },
};

export function createApp(db: Db, deps: Deps = {}): http.RequestListener {
  const full = { picker: aiPicker, analyzePhoto, verifySelfie, ...deps };
  return async (req, res) => {
    const origin = req.headers.origin;
    if (origin && ALLOWED_ORIGINS.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Timezone-Offset');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') return void res.writeHead(204).end();
    const url = new URL(req.url ?? '/', 'http://x');
    if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { ok: true });

    const route = routes[`${req.method} ${url.pathname}`];
    if (!route) return send(res, 404, { error: 'Not found.' });

    try {
      const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1] ?? null;
      const user = token ? (store.userForToken(db, token) ?? null) : null;
      if (route.auth && !user) return send(res, 401, { error: 'Please sign in again.' });
      // The phone says what time zone it's in, so "today" and "tomorrow" are the member's own.
      const tz = Number(req.headers['x-timezone-offset']);
      if (user && Number.isFinite(tz) && tz !== user.tz_offset) {
        store.setTimezone(db, user.id, tz);
        user.tz_offset = tz;
      }
      let body: Record<string, unknown> = {};
      if (req.method === 'POST' || req.method === 'PUT') {
        const raw = await readBody(req);
        try {
          body = raw ? JSON.parse(raw) : {};
        } catch {
          throw new BadInput('Send a JSON object.');
        }
        if (!body || typeof body !== 'object') throw new BadInput('Send a JSON object.');
      }
      const ip = (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() || req.socket.remoteAddress || '';
      send(res, 200, await route.handler({ db, deps: full, user, token, body, query: url.searchParams, ip }));
    } catch (error) {
      if (error instanceof HttpError) return send(res, error.status, { error: error.message });
      if (error instanceof BadInput) return send(res, 400, { error: error.message });
      if (error instanceof AuthError) return send(res, 401, { error: error.message });
      if (error instanceof Unavailable) return send(res, 503, { error: 'Not available right now.' });
      if (error instanceof Anthropic.RateLimitError) return send(res, 429, { error: 'Busy, try again shortly.' });
      if (error instanceof Anthropic.BadRequestError) return send(res, 400, { error: 'That image could not be read.' });
      if (error instanceof Anthropic.APIError || error instanceof Anthropic.APIConnectionError) {
        console.error(`${url.pathname} failed:`, error.message);
        return send(res, 503, { error: 'Not available right now.' });
      }
      console.error(`${url.pathname} failed:`, error);
      send(res, 500, { error: 'Something went wrong.' });
    }
  };
}
