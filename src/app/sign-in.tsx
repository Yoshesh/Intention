import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Field, Screen } from '../components/ui';
import { DEMO_MODE } from '../data/demoPool';
import { useAppState } from '../state/AppState';
import { useDraft, blankDraft } from '../state/Draft';
import { colors, space, type } from '../theme';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignIn() {
  const { signIn, profile, signInAsSample } = useAppState();
  const { reset } = useDraft();
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-up');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!EMAIL.test(email.trim())) return setError('Please enter a valid email address.');
    if (password.length < 8) return setError('Your password must be at least 8 characters.');
    setError(null);
    await signIn(email);
    if (profile) {
      router.replace('/match');
    } else {
      reset(blankDraft());
      router.replace('/onboarding/about');
    }
  };

  return (
    <Screen>
      <View style={s.hero}>
        <Text style={s.wordmark}>Intention</Text>
        <Text style={s.tagline}>One match a day.{'\n'}One real conversation.</Text>
      </View>

      <View style={s.promises}>
        <Promise text="Matched for you on interests, lifestyle and what you're looking for" />
        <Promise text="No swiping. No endless feed. Just one person at a time" />
        <Promise text="Only for people ready for a serious relationship" />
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
      {error ? <Text style={s.error} accessibilityRole="alert">{error}</Text> : null}

      <Button title={mode === 'sign-up' ? 'Create account' : 'Sign in'} onPress={submit} />
      {DEMO_MODE ? (
        <Button
          title="Try with a sample profile"
          variant="secondary"
          style={{ marginTop: space.sm }}
          onPress={() => {
            signInAsSample();
            router.replace('/match');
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
          {mode === 'sign-up' ? 'Already a member? ' : 'New to Intention? '}
          <Text style={{ color: colors.primary, fontWeight: '600' }}>{mode === 'sign-up' ? 'Sign in' : 'Create an account'}</Text>
        </Text>
      </Pressable>

      <Text style={[type.small, { textAlign: 'center', fontSize: 12 }]}>
        By continuing you confirm you are 18 or older and agree to treat every match with honesty and respect.
      </Text>
    </Screen>
  );
}

function Promise({ text }: { text: string }) {
  return (
    <View style={s.promise}>
      <View style={s.dot} />
      <Text style={[type.body, { flex: 1 }]}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { marginTop: space.xxl * 1.5, marginBottom: space.xl },
  wordmark: { fontSize: 44, fontWeight: '700', color: colors.primary, letterSpacing: -1 },
  tagline: { ...type.title, fontWeight: '500', marginTop: space.sm, lineHeight: 32 },
  promises: { gap: space.md, marginBottom: space.xxl },
  promise: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 7 },
  error: { color: colors.danger, marginBottom: space.md, fontSize: 14 },
});
