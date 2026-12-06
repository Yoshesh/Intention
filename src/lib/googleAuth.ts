import * as AuthSession from 'expo-auth-session';
import { useState } from 'react';

import { env, readGoogleUser, type GoogleSignInHook, type GoogleSignInResult } from './googleUser';

export { readGoogleUser, reversedClientId, type GoogleUser } from './googleUser';

/**
 * "Continue with Google" on the web: Google's OAuth token flow in a popup, via expo-auth-session.
 * (iOS and Android use Google's native SDK instead: see googleAuth.native.ts.)
 *
 * Needs EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, a Google Cloud "Web application" OAuth client whose
 * Authorized JavaScript origins and redirect URIs include the site the app is served from.
 *
 * The access token goes to the server, which checks it with Google (server/src/auth.ts).
 */

const discovery: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
  userInfoEndpoint: 'https://openidconnect.googleapis.com/v1/userinfo',
};

/** Returns whether Google sign-in is set up on this platform, and a function that runs it. */
export function useGoogleSignIn(): GoogleSignInHook {
  const clientId = env.web;
  const redirectUri = AuthSession.makeRedirectUri();
  const [request] = AuthSession.useAuthRequest(
    {
      clientId: clientId ?? 'not-configured',
      redirectUri,
      scopes: ['openid', 'email', 'profile'],
      responseType: AuthSession.ResponseType.Token,
      usePKCE: false,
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

      const accessToken = result.authentication?.accessToken ?? result.params.access_token;
      if (!accessToken) return { ok: false, reason: 'failed' };

      const user = readGoogleUser(await AuthSession.fetchUserInfoAsync({ accessToken }, discovery));
      return user ? { ok: true, user, proof: { accessToken } } : { ok: false, reason: 'failed' };
    } catch {
      return { ok: false, reason: 'failed' };
    } finally {
      setBusy(false);
    }
  };

  return { configured: !!clientId, busy, signIn };
}
