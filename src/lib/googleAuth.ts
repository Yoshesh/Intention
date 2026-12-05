import * as AuthSession from 'expo-auth-session';
import { useState } from 'react';
import { Platform } from 'react-native';

/**
 * "Continue with Google": Google's standard OAuth sign-in through the system browser, using
 * expo-auth-session. On iOS and Android it uses the authorization-code flow with PKCE, so no
 * client secret ever ships in the app; on the web it uses the token flow, since Google's web
 * clients can't exchange a code without a secret.
 *
 * Needs a Google Cloud OAuth client ID per platform, set as public env vars (they are not secret):
 *   EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID, EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID, EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
 * On iOS and Android the app must also answer to the client ID's reversed scheme
 * (com.googleusercontent.apps.<id>), which app.config.ts adds from these same variables.
 *
 * TODO(backend): send the access token to the server and verify it there before trusting the email.
 */

const discovery: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
  userInfoEndpoint: 'https://openidconnect.googleapis.com/v1/userinfo',
};

export interface GoogleUser {
  email: string;
  givenName?: string;
}

function clientIdForPlatform(): string | undefined {
  const id =
    Platform.OS === 'ios'
      ? process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID
      : Platform.OS === 'android'
        ? process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID
        : process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  return id?.trim() || undefined;
}

/** "123-abc.apps.googleusercontent.com" → "com.googleusercontent.apps.123-abc", the scheme Google redirects native apps to. */
export function reversedClientId(clientId: string): string {
  return clientId.split('.').reverse().join('.');
}

/** Picks what the app needs from Google's userinfo response. Null if there's no verified email. */
export function readGoogleUser(info: Record<string, unknown>): GoogleUser | null {
  const email = typeof info.email === 'string' ? info.email.trim().toLowerCase() : '';
  if (!email || info.email_verified === false) return null;
  const givenName = typeof info.given_name === 'string' && info.given_name.trim() ? info.given_name.trim() : undefined;
  return { email, givenName };
}

export type GoogleSignInResult = { ok: true; user: GoogleUser } | { ok: false; reason: 'cancelled' | 'failed' | 'not-configured' };

/** Returns whether Google sign-in is set up on this platform, and a function that runs it. */
export function useGoogleSignIn(): { configured: boolean; busy: boolean; signIn: () => Promise<GoogleSignInResult> } {
  const clientId = clientIdForPlatform();
  const web = Platform.OS === 'web';
  const redirectUri = AuthSession.makeRedirectUri(clientId && !web ? { native: `${reversedClientId(clientId)}:/oauthredirect` } : {});
  const [request] = AuthSession.useAuthRequest(
    {
      clientId: clientId ?? 'not-configured',
      redirectUri,
      scopes: ['openid', 'email', 'profile'],
      responseType: web ? AuthSession.ResponseType.Token : AuthSession.ResponseType.Code,
      usePKCE: !web,
      extraParams: { prompt: 'select_account' },
    },
    clientId ? discovery : null,
  );
  const [busy, setBusy] = useState(false);

  const signIn = async (): Promise<GoogleSignInResult> => {
    if (!clientId || !request) return { ok: false, reason: 'not-configured' };
    setBusy(true);
    try {
      const result = await request.promptAsync(discovery);
      if (result.type === 'cancel' || result.type === 'dismiss') return { ok: false, reason: 'cancelled' };
      if (result.type !== 'success') return { ok: false, reason: 'failed' };

      let accessToken = result.authentication?.accessToken ?? result.params.access_token;
      if (!accessToken && result.params.code) {
        const tokens = await AuthSession.exchangeCodeAsync(
          { clientId, code: result.params.code, redirectUri, extraParams: request.codeVerifier ? { code_verifier: request.codeVerifier } : undefined },
          discovery,
        );
        accessToken = tokens.accessToken;
      }
      if (!accessToken) return { ok: false, reason: 'failed' };

      const user = readGoogleUser(await AuthSession.fetchUserInfoAsync({ accessToken }, discovery));
      return user ? { ok: true, user } : { ok: false, reason: 'failed' };
    } catch {
      return { ok: false, reason: 'failed' };
    } finally {
      setBusy(false);
    }
  };

  return { configured: !!clientId, busy, signIn };
}
