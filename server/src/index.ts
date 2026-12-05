/**
 * Intention API server.
 *
 *   ant auth login   # or set ANTHROPIC_API_KEY
 *   npm start
 *
 * POST /photos/analyze   { image, mediaType, others?: [{data, mediaType}], main?: boolean }
 *   → { accepted, reason?, score }            real personal photo of one person (not clearly a minor), face visible,
 *                                              not found around the web, same person as `others`; hidden looks score
 * POST /verify/selfie    { selfie: {data, mediaType}, challenge, photos: [{data, mediaType}] }
 *   → { status: 'verified' | 'failed' | 'unavailable', reason? }
 * POST /profile/tips     { profile: {...}, photos: [{data, mediaType}] }
 *   → { summary, strengths[], tips[] }
 * POST /match/pick       { me: PersonCard, candidates: PersonCard[] }   (2–8 candidates, words only)
 *   → { id, why }                              the one the AI thinks the member will get along with best
 *
 * The phone app calls this so the API key never ships inside the app.
 */
import http from 'node:http';

import Anthropic from '@anthropic-ai/sdk';

import { analyzePhoto } from './analyzePhoto.js';
import { ALLOWED_TYPES, type AllowedType, type ImageInput } from './claude.js';
import { pickMatch, type PersonCard } from './pickMatch.js';
import { profileTips } from './profileTips.js';
import type { ProfileForTips } from './tips.js';
import { isChallengeId } from './verification.js';
import { verifySelfie } from './verifySelfie.js';

const PORT = Number(process.env.PORT ?? 8787);
const MAX_BODY_BYTES = 16 * 1024 * 1024; // a selfie plus four profile photos
const MAX_PHOTOS = 4;
// Comma-separated origins allowed to call from a browser (the web build). Phones don't need this.
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);

class BadInput extends Error {}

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

async function readJson(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  try {
    const body = JSON.parse(await readBody(req));
    if (body && typeof body === 'object') return body;
  } catch (e) {
    if (e instanceof BadInput) throw e;
  }
  throw new BadInput('Send a JSON object.');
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

function strings(x: unknown, max: number): string[] {
  return Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string').map((s) => s.slice(0, 200)).slice(0, max) : [];
}

function personCard(x: unknown, what: string): PersonCard {
  const c = (x ?? {}) as Record<string, unknown>;
  if (typeof c.id !== 'string' || typeof c.firstName !== 'string' || typeof c.age !== 'number') {
    throw new BadInput(`${what} needs id, firstName and age.`);
  }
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

function profileInput(x: unknown): ProfileForTips {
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

const routes: Record<string, (body: Record<string, unknown>) => Promise<unknown>> = {
  '/photos/analyze': async (b) => {
    const photo = image({ data: b.image, mediaType: b.mediaType }, 'image');
    const others = b.others === undefined ? [] : images(b.others, 'others', 0).slice(0, 3);
    return analyzePhoto(photo, others, typeof b.main === 'boolean' ? b.main : others.length === 0);
  },
  '/verify/selfie': async (b) => {
    if (!isChallengeId(b.challenge)) throw new BadInput('Unknown challenge.');
    return verifySelfie(image(b.selfie, 'selfie'), b.challenge, images(b.photos, 'photos', 1));
  },
  '/match/pick': async (b) => {
    const me = personCard(b.me, 'me');
    if (!Array.isArray(b.candidates) || b.candidates.length < 1 || b.candidates.length > 8) throw new BadInput('candidates must hold 1–8 people.');
    const candidates = b.candidates.map((c, i) => personCard(c, `candidates[${i}]`));
    const pick = await pickMatch(me, candidates);
    if (!pick) throw new Unavailable();
    return pick;
  },
  '/profile/tips': async (b) => {
    const tips = await profileTips(profileInput(b.profile), b.photos === undefined ? [] : images(b.photos, 'photos', 0));
    if (!tips) throw new Unavailable();
    return tips;
  },
};

class Unavailable extends Error {}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  }
  if (req.method === 'OPTIONS') return void res.writeHead(204).end();
  if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ok: true });

  const route = req.method === 'POST' ? routes[req.url ?? ''] : undefined;
  if (!route) return send(res, 404, { error: 'not found' });

  // TODO(auth): require a signed-in member's session token here before spending API credits.
  try {
    send(res, 200, await route(await readJson(req)));
  } catch (error) {
    if (error instanceof BadInput) return send(res, 400, { error: error.message });
    if (error instanceof Unavailable) return send(res, 503, { error: 'Not available right now.' });
    if (error instanceof Anthropic.RateLimitError) return send(res, 429, { error: 'Busy, try again shortly.' });
    if (error instanceof Anthropic.BadRequestError) return send(res, 400, { error: 'That image could not be read.' });
    if (error instanceof Anthropic.AuthenticationError) {
      console.error('Anthropic credentials missing or invalid: run `ant auth login` or set ANTHROPIC_API_KEY.');
      return send(res, 503, { error: 'Not available right now.' });
    }
    if (error instanceof Anthropic.APIConnectionError) {
      console.error('Could not reach the Anthropic API:', error.message);
      return send(res, 503, { error: 'Not available right now.' });
    }
    console.error(`${req.url} failed:`, error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error);
    send(res, 502, { error: 'Not available right now.' });
  }
});

server.listen(PORT, () => console.log(`Intention server on http://localhost:${PORT}`));
