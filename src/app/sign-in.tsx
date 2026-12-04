import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Portrait } from '../components/Portrait';
import { Button, Field, Screen } from '../components/ui';
import { DEMO_MODE } from '../data/demoPool';
import { useAppState } from '../state/AppState';
import { blankDraft, useDraft } from '../state/Draft';
import { colors, fonts, space, type } from '../theme';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignIn() {
  const { signIn, profile, signInAsSample } = useAppState();
  const { reset } = useDraft();
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-up');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!EMAIL.test(email.trim())) return setError("That email doesn't look quite right.");
    if (password.length < 8) return setError('Your password needs at least 8 characters.');
    setError(null);
    await signIn(email);
    if (profile) {
      router.replace('/matches');
    } else {
      reset(blankDraft());
      router.replace('/onboarding/about');
    }
  };

  return (
    <Screen>
      <View style={s.hero}>
        <View style={s.portraits}>
          <Portrait id="hero-a" gender="woman" size={92} shape="circle" style={s.p1} />
          <Portrait id="hero-c" gender="man" size={118} shape="circle" style={s.p2} />
          <Portrait id="hero-e" gender="woman" size={84} shape="circle" style={s.p3} />
        </View>
        <Text style={s.wordmark}>INTENTION</Text>
        <View style={s.rule} />
        <Text style={s.tagline}>One person a day.{'\n'}Time to actually get to know them.</Text>
        <Text style={[type.body, { color: colors.muted, marginTop: space.md }]}>
          No swiping, no endless feed. Just someone who wants the same things you do.
        </Text>
      </View>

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

      <Button title={mode === 'sign-up' ? 'Create my account' : 'Welcome back'} onPress={submit} />
      {DEMO_MODE ? (
        <Button
          title="Just looking? Try a sample profile"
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
        For adults 18+ looking for something lasting. Be kind, be honest.
      </Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  hero: { marginTop: space.xl, marginBottom: space.xxl },
  portraits: { height: 150, marginBottom: space.lg },
  p1: { position: 'absolute', left: 0, top: 30, borderWidth: 4, borderColor: colors.bg },
  p2: { position: 'absolute', left: 70, top: 0, borderWidth: 4, borderColor: colors.bg },
  p3: { position: 'absolute', left: 168, top: 44, borderWidth: 4, borderColor: colors.bg },
  wordmark: { fontFamily: fonts.display, fontSize: 40, lineHeight: 48, color: colors.gold, letterSpacing: 7 },
  rule: { width: 56, height: 1, backgroundColor: colors.goldDeep, marginTop: space.sm, marginBottom: space.xs },
  tagline: { ...type.title, fontSize: 26, lineHeight: 33, marginTop: space.sm },
  error: { ...type.small, color: colors.danger, marginTop: -space.sm, marginBottom: space.md },
});
