import Ionicons from '@expo/vector-icons/Ionicons';
import { Link, router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppleSignIn, type AppleCredential } from '../components/AppleSignIn';
import { GooglePreviewSheet } from '../components/GooglePreviewSheet';
import { Portrait } from '../components/Portrait';
import { Button, Field, Screen } from '../components/ui';
import { DEMO_MODE } from '../data/demoPool';
import { normalizeEmail, normalizePhone } from '../lib/contact';
import { useGoogleSignIn } from '../lib/googleAuth';
import type { GoogleUser } from '../lib/googleUser';
import { useAppState, type SignInResult } from '../state/AppState';
import { blankDraft, useDraft } from '../state/Draft';
import { colors, fonts, radius, space, type } from '../theme';

// Closes the Google sign-in popup on the web once it redirects back here.
WebBrowser.maybeCompleteAuthSession();

export default function SignIn() {
  const { signInWithPassword, signInWithGoogle, signInWithApple, signInAsSample } = useAppState();
  const { reset } = useDraft();
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-up');
  const [method, setMethod] = useState<'email' | 'phone'>('email');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const google = useGoogleSignIn();
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [googlePreview, setGooglePreview] = useState(false);
  const [busy, setBusy] = useState(false);

  /** Where to go once signed in: straight to matches, or through onboarding (starting from what we already know). */
  const afterSignIn = (result: SignInResult, firstName?: string | null, show: (m: string) => void = setError) => {
    if (result.error !== null) return show(result.error);
    if (result.hasProfile) return router.replace('/matches');
    reset({ ...blankDraft(), firstName: firstName ?? '' });
    router.replace('/onboarding/about');
  };

  const continueWithGoogle = async () => {
    setError(null);
    setGoogleError(null);
    // The preview has no Google client IDs (and couldn't open Google's window anyway), so it uses a stand-in.
    if (!google.configured && DEMO_MODE) return setGooglePreview(true);
    const result = await google.signIn();
    if (!result.ok) {
      const message: Record<typeof result.reason, string | null> = {
        cancelled: null,
        'not-configured': "Google sign-in isn't set up in this version of the app yet. Use your email or phone for now.",
        'needs-dev-build': "Google sign-in needs the full app build; it isn't available in Expo Go. Use your email or phone for now.",
        'no-play-services': 'Google sign-in needs Google Play services on this phone. Use your email or phone instead.',
        failed: "We couldn't sign you in with Google. Please try again.",
      };
      setGoogleError(message[result.reason]);
      return;
    }
    await finishGoogle(result.user, result.proof);
  };

  const finishGoogle = async (user: GoogleUser, proof: { idToken?: string; accessToken?: string } = {}) => {
    setBusy(true);
    // Google tells us their first name, so that's one less thing to type.
    afterSignIn(await signInWithGoogle(proof, user.email), user.givenName, setGoogleError);
    setBusy(false);
  };

  const finishApple = async (c: AppleCredential) => {
    setError(null);
    setGoogleError(null);
    setBusy(true);
    afterSignIn(await signInWithApple(c.identityToken, c.email), c.givenName, setGoogleError);
    setBusy(false);
  };

  const submit = async () => {
    const login =
      method === 'email'
        ? (() => {
            const e = normalizeEmail(email);
            return e ? { email: e } : null;
          })()
        : (() => {
            const p = normalizePhone(phone);
            return p ? { phone: p } : null;
          })();
    if (!login) {
      return setError(method === 'email' ? "That email doesn't look quite right." : "That phone number doesn't look quite right. Include your country code, like +1.");
    }
    if (password.length < 8) return setError('Your password needs at least 8 characters.');
    setError(null);
    setBusy(true);
    afterSignIn(await signInWithPassword(login, password, mode));
    setBusy(false);
  };

  return (
    <Screen>
      <View style={s.hero}>
        <View style={s.portraits}>
          <Portrait id="hero-a" gender="woman" size={92} shape="square" style={s.p1} />
          <Portrait id="hero-c" gender="man" size={118} shape="square" style={s.p2} />
          <Portrait id="hero-e" gender="woman" size={84} shape="square" style={s.p3} />
        </View>
        <Text style={s.wordmark}>INTENTION</Text>
        <View style={s.rule} />
        <Text style={s.tagline}>One person a day.{'\n'}Time to actually get to know them.</Text>
        <Text style={[type.body, { color: colors.muted, marginTop: space.md }]}>
          No swiping, no endless feed. Just someone who wants the same things you do.
        </Text>
      </View>

      <Pressable
        onPress={continueWithGoogle}
        disabled={google.busy}
        style={({ pressed }) => [s.google, pressed && { opacity: 0.9 }, google.busy && { opacity: 0.6 }]}
        accessibilityRole="button"
        accessibilityLabel="Continue with Google"
      >
        <Ionicons name="logo-google" size={18} color="#1F1F1F" />
        <Text style={s.googleText}>Continue with Google</Text>
      </Pressable>
      <AppleSignIn demo={DEMO_MODE} onSignedIn={finishApple} onError={setGoogleError} />
      <GooglePreviewSheet
        visible={googlePreview}
        onCancel={() => setGooglePreview(false)}
        onDone={(user) => {
          setGooglePreview(false);
          finishGoogle(user);
        }}
      />
      {googleError ? (
        <Text style={[s.error, { marginTop: space.sm, marginBottom: 0 }]} accessibilityRole="alert">
          {googleError}
        </Text>
      ) : null}

      <View style={s.or}>
        <View style={s.orLine} />
        <Text style={s.orText}>or</Text>
        <View style={s.orLine} />
      </View>

      <View style={s.switch} accessibilityRole="tablist">
        {(['email', 'phone'] as const).map((m) => (
          <Pressable
            key={m}
            onPress={() => {
              setMethod(m);
              setError(null);
            }}
            style={[s.switchOption, method === m && s.switchOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: method === m }}
          >
            <Text style={[s.switchText, method === m && s.switchTextOn]}>{m === 'email' ? 'Email' : 'Phone'}</Text>
          </Pressable>
        ))}
      </View>

      {method === 'email' ? (
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          placeholder="you@example.com"
        />
      ) : (
        <Field
          label="Phone number"
          value={phone}
          onChangeText={setPhone}
          autoComplete="tel"
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          placeholder="+1 416 555 0123"
        />
      )}
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
        textContentType={mode === 'sign-up' ? 'newPassword' : 'password'}
        placeholder="At least 8 characters"
        onSubmitEditing={submit}
      />
      {error ? (
        <Text style={s.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}

      <Button title={mode === 'sign-up' ? 'Create my account' : 'Welcome back'} onPress={submit} disabled={busy} />
      {DEMO_MODE ? (
        <Button
          title="Try a sample profile"
          variant="soft"
          style={{ marginTop: space.sm }}
          onPress={() => {
            signInAsSample();
            router.replace('/matches');
          }}
        />
      ) : null}

      <Pressable
        onPress={() => {
          setMode(mode === 'sign-up' ? 'sign-in' : 'sign-up');
          setError(null);
        }}
        style={{ padding: space.lg, alignItems: 'center' }}
        accessibilityRole="button"
      >
        <Text style={type.small}>
          {mode === 'sign-up' ? 'Already have an account? ' : 'New here? '}
          <Text style={{ color: colors.primary, fontFamily: fonts.sansMedium }}>{mode === 'sign-up' ? 'Sign in' : 'Create one'}</Text>
        </Text>
      </Pressable>

      <Text style={[type.small, { textAlign: 'center', fontSize: 12, color: colors.faint }]}>
        For adults 18+ here for real connections. Be kind, be honest.
      </Text>
      <Text style={[type.small, { textAlign: 'center', fontSize: 12, color: colors.faint, marginTop: space.sm, marginBottom: space.lg }]}>
        By continuing you agree to our{' '}
        <Link href="/legal/terms" style={s.legalLink}>
          Terms
        </Link>{' '}
        and{' '}
        <Link href="/legal/privacy" style={s.legalLink}>
          Privacy Policy
        </Link>
        .
      </Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: { marginTop: space.xl, marginBottom: space.xxl },
  portraits: { height: 156, marginBottom: space.lg },
  p1: { position: 'absolute', left: 0, top: 34, borderWidth: 3, borderColor: colors.bg },
  p2: { position: 'absolute', left: 74, top: 0, borderWidth: 3, borderColor: colors.bg },
  p3: { position: 'absolute', left: 176, top: 48, borderWidth: 3, borderColor: colors.bg },
  wordmark: { fontFamily: fonts.display, fontSize: 40, lineHeight: 48, color: colors.gold, letterSpacing: 7 },
  rule: { width: 72, height: 1, backgroundColor: colors.gold, marginTop: space.sm, marginBottom: space.xs },
  tagline: { ...type.title, fontSize: 26, lineHeight: 33, marginTop: space.sm },
  // Google's own button style: white, dark text, their mark on the left.
  google: { minHeight: 54, borderRadius: radius.md, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md },
  googleText: { fontFamily: fonts.sansMedium, fontSize: 16, color: '#1F1F1F' },
  or: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginVertical: space.xl },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  orText: { ...type.small, color: colors.faint },
  switch: { flexDirection: 'row', padding: 3, gap: 3, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, marginBottom: space.xl },
  switchOption: { flex: 1, minHeight: 40, borderRadius: radius.md - 3, alignItems: 'center', justifyContent: 'center' },
  switchOn: { backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.goldLine },
  switchText: { fontFamily: fonts.sansBold, fontSize: 12, letterSpacing: 1.6, textTransform: 'uppercase', color: colors.faint },
  switchTextOn: { color: colors.gold },
  legalLink: { color: colors.gold, textDecorationLine: 'underline' },
  error: { ...type.small, color: colors.danger, marginTop: -space.sm, marginBottom: space.md },
});
