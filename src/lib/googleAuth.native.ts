import { useState } from 'react';
import { Platform } from 'react-native';

import { env, readGoogleUser, type GoogleSignInHook, type GoogleSignInResult } from './googleUser';

export { readGoogleUser, reversedClientId, type GoogleUser } from './googleUser';

/**
 * "Continue with Google" on iOS and Android, through Google's own native sign-in
 * (@react-native-google-signin/google-signin): the system account picker on Android, Google's sheet on iOS.
 *
 * Needs, from Google Cloud Console (APIs & Services → Credentials):
 *   EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID      an iOS client for bundle ID app.intention.dating
 *   EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID      a Web client; Android signs in against this one
 * plus an Android client for package app.intention.dating with the app's signing SHA-1 (no env var:
 * Google matches it by package and certificate). app.config.ts adds the iOS URL scheme.
 *
 * This is native code, so it runs in a development or store build, not in Expo Go.
 *
 * The ID token goes to the server, which verifies it with Google (server/src/auth.ts).
 */

type GoogleSigninModule = typeof import('@react-native-google-signin/google-signin');

let module: GoogleSigninModule | null | undefined;
let configuredOnce = false;

/** Loaded on first use, so the app still opens in Expo Go, where the native module isn't there. */
function load(): GoogleSigninModule | null {
  if (module !== undefined) return module;
  try {
    module = require('@react-native-google-signin/google-signin') as GoogleSigninModule;
  } catch {
    module = null;
  }
  return module;
}

const configured = Platform.OS === 'ios' ? !!env.ios : !!env.web;

export function useGoogleSignIn(): GoogleSignInHook {
  const [busy, setBusy] = useState(false);

  const signIn = async (): Promise<GoogleSignInResult> => {
    if (!configured) return { ok: false, reason: 'not-configured' };
    const lib = load();
    if (!lib) return { ok: false, reason: 'needs-dev-build' };
    const { GoogleSignin, isSuccessResponse, isErrorWithCode, statusCodes } = lib;
    setBusy(true);
    try {
      if (!configuredOnce) {
        GoogleSignin.configure({ webClientId: env.web, iosClientId: env.ios });
        configuredOnce = true;
      }
      if (Platform.OS === 'android') await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const response = await GoogleSignin.signIn();
      if (!isSuccessResponse(response)) return { ok: false, reason: 'cancelled' };
      // The native SDK only returns verified Google accounts.
      const { email, givenName } = response.data.user;
      const user = readGoogleUser({ email, given_name: givenName ?? undefined });
      // The server verifies this ID token with Google before trusting the email.
      const idToken = response.data.idToken;
      return user && idToken ? { ok: true, user, proof: { idToken } } : { ok: false, reason: 'failed' };
    } catch (e) {
      if (isErrorWithCode(e)) {
        if (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS) return { ok: false, reason: 'cancelled' };
        if (e.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) return { ok: false, reason: 'no-play-services' };
      }
      // The JS is there but the native side isn't (e.g. Expo Go).
      if (String((e as Error)?.message ?? e).match(/TurboModuleRegistry|could not be found|RNGoogleSignin/)) return { ok: false, reason: 'needs-dev-build' };
      return { ok: false, reason: 'failed' };
    } finally {
      setBusy(false);
    }
  };

  return { configured, busy, signIn };
}
