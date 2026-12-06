/** What every Google sign-in path hands back, and the small helpers they share. */

export interface GoogleUser {
  email: string;
  givenName?: string;
}

/** What the server checks with Google: an ID token (phones) or an access token (web). */
export type GoogleProof = { idToken: string } | { accessToken: string };

export type GoogleSignInResult =
  | { ok: true; user: GoogleUser; proof: GoogleProof }
  | { ok: false; reason: 'cancelled' | 'failed' | 'not-configured' | 'needs-dev-build' | 'no-play-services' };

export interface GoogleSignInHook {
  /** Client IDs are set for this platform. */
  configured: boolean;
  busy: boolean;
  signIn: () => Promise<GoogleSignInResult>;
}

/** "123-abc.apps.googleusercontent.com" → "com.googleusercontent.apps.123-abc", the scheme Google redirects iOS apps to. */
export function reversedClientId(clientId: string): string {
  return clientId.split('.').reverse().join('.');
}

/** Picks what the app needs from Google's profile info. Null if there's no verified email. */
export function readGoogleUser(info: Record<string, unknown>): GoogleUser | null {
  const email = typeof info.email === 'string' ? info.email.trim().toLowerCase() : '';
  if (!email || info.email_verified === false) return null;
  const given = info.given_name ?? info.givenName;
  const givenName = typeof given === 'string' && given.trim() ? given.trim() : undefined;
  return { email, givenName };
}

export const env = {
  ios: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || undefined,
  android: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim() || undefined,
  web: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || undefined,
};
