/**
 * Intention API server: photo analysis.
 *
 *   ANTHROPIC_API_KEY=... npm start       (or `ant auth login` first)
 *
 * POST /photos/analyze  { image: <base64>, mediaType: "image/jpeg" }
 *   → { accepted: boolean, reason?: string, score: number | null }
 *
 * The phone app calls this so the API key never ships inside the app.
 */
import http from 'node:http';

import Anthropic from '@anthropic-ai/sdk';

import { ALLOWED_TYPES, analyzePhoto, type AllowedType } from './analyzePhoto.js';

const PORT = Number(process.env.PORT ?? 8787);
const MAX_BODY_BYTES = 8 * 1024 * 1024; // ~6 MB image after base64
// Comma-separated origins allowed to call from a browser (the web build). Phones don't need this.
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);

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
        reject(new Error('too large'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  }
  if (req.method === 'OPTIONS') return void res.writeHead(204).end();

  if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ok: true });
  if (req.method !== 'POST' || req.url !== '/photos/analyze') return send(res, 404, { error: 'not found' });

  // TODO(auth): require a signed-in member's session token here before spending API credits.
  let image: string, mediaType: string;
  try {
    ({ image, mediaType } = JSON.parse(await readBody(req)));
  } catch {
    return send(res, 400, { error: 'Send JSON: { image: <base64>, mediaType }' });
  }
  if (typeof image !== 'string' || !image || !ALLOWED_TYPES.includes(mediaType as AllowedType)) {
    return send(res, 400, { error: `image must be base64; mediaType one of ${ALLOWED_TYPES.join(', ')}` });
  }

  try {
    send(res, 200, await analyzePhoto(image, mediaType as AllowedType));
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return send(res, 429, { error: 'Busy, try again shortly.' });
    if (error instanceof Anthropic.BadRequestError) return send(res, 400, { error: 'That image could not be read.' });
    if (error instanceof Anthropic.AuthenticationError) {
      console.error('Anthropic credentials missing or invalid: set ANTHROPIC_API_KEY or run `ant auth login`.');
      return send(res, 503, { error: 'Photo checks are unavailable.' });
    }
    console.error('photo analysis failed:', error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error);
    send(res, 502, { error: 'Photo checks are unavailable.' });
  }
});

server.listen(PORT, () => console.log(`Intention server on http://localhost:${PORT}`));
