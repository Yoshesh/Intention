/**
 * Proving who someone is: passwords (scrypt), Google (ID token or, on the web, access token) and
 * Apple (identity token). The app never decides who is signed in; it only passes these along.
 */
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

import { createRemoteJWKSet, jwtVerify } from 'jose';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function checkPassword(password: string, stored: string | null): Promise<boolean> {
  const [kind, salt, key] = (stored ?? '').split('$');
  if (kind !== 'scrypt' || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64');
  const actual = await scrypt(password, Buffer.from(salt, 'base64'), expected.length);
  return timingSafeEqual(actual, expected);
}

export interface VerifiedIdentity {
  sub: string;
  email?: string;
  givenName?: string;
}

const list = (v: string | undefined) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);

/** Client IDs whose Google tokens we accept: the iOS and Web ones (Android signs in against the Web ID). */
export const GOOGLE_CLIENT_IDS = list(process.env.GOOGLE_CLIENT_IDS);
/** The app's bundle ID, which Apple puts in the token's audience. */
export const APPLE_AUDIENCES = list(process.env.APPLE_AUDIENCES ?? 'app.intention.dating');

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const appleKeys = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'));

export class AuthError extends Error {}

/** A Google ID token (from the phone's native sign-in): signature, issuer, audience and expiry checked. */
export async function verifyGoogleIdToken(idToken: string): Promise<VerifiedIdentity> {
  if (!GOOGLE_CLIENT_IDS.length) throw new AuthError('Google sign-in is not set up on the server (GOOGLE_CLIENT_IDS).');
  const { payload } = await jwtVerify(idToken, googleKeys, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: GOOGLE_CLIENT_IDS,
  }).catch(() => {
    throw new AuthError('That Google sign-in could not be verified.');
  });
  if (payload.email_verified !== true || typeof payload.email !== 'string') throw new AuthError('That Google account has no verified email.');
  return {
    sub: String(payload.sub),
    email: payload.email.toLowerCase(),
    givenName: typeof payload.given_name === 'string' ? payload.given_name : undefined,
  };
}

/** A Google access token (from the web popup): asked of Google itself, and its audience checked. */
export async function verifyGoogleAccessToken(accessToken: string): Promise<VerifiedIdentity> {
  if (!GOOGLE_CLIENT_IDS.length) throw new AuthError('Google sign-in is not set up on the server (GOOGLE_CLIENT_IDS).');
  const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`);
  const info = (await res.json().catch(() => ({}))) as Record<string, string>;
  if (!res.ok || !GOOGLE_CLIENT_IDS.includes(info.aud ?? info.azp ?? '')) throw new AuthError('That Google sign-in could not be verified.');
  if (info.email_verified !== 'true' || !info.email) throw new AuthError('That Google account has no verified email.');
  return { sub: info.sub, email: info.email.toLowerCase() };
}

/** An Apple identity token: signature, issuer, audience and expiry checked. Email can be missing after the first sign-in. */
export async function verifyAppleIdentityToken(identityToken: string): Promise<VerifiedIdentity> {
  const { payload } = await jwtVerify(identityToken, appleKeys, {
    issuer: 'https://appleid.apple.com',
    audience: APPLE_AUDIENCES,
  }).catch(() => {
    throw new AuthError('That Apple sign-in could not be verified.');
  });
  const verified = payload.email_verified === true || payload.email_verified === 'true';
  return { sub: String(payload.sub), email: typeof payload.email === 'string' && verified ? payload.email.toLowerCase() : undefined };
}
