import Ionicons from '@expo/vector-icons/Ionicons';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Field } from './ui';
import { normalizeEmail } from '../lib/contact';
import { colors, fonts, radius, space, type } from '../theme';

/** What Apple gave us. The server checks the identity token; email and name come only on the first sign-in. */
export interface AppleCredential {
  identityToken: string | null;
  email: string | null;
  givenName: string | null;
}

/**
 * "Sign in with Apple": Apple's own button on iPhones that support it (Apple requires it when an app
 * offers Google sign-in). On the demo preview (web, no server) it shows a stand-in sheet so the flow
 * can be tried; elsewhere it renders nothing.
 */
export function AppleSignIn({ demo, onSignedIn, onError }: { demo: boolean; onSignedIn: (c: AppleCredential) => void; onError: (message: string) => void }) {
  const [available, setAvailable] = useState(false);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    AppleAuthentication.isAvailableAsync()
      .then(setAvailable)
      .catch(() => setAvailable(false));
  }, []);

  const signIn = async () => {
    try {
      const c = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      });
      onSignedIn({ identityToken: c.identityToken, email: c.email, givenName: c.fullName?.givenName ?? null });
    } catch (e) {
      if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return;
      onError("We couldn't sign you in with Apple. Please try again.");
    }
  };

  if (available) {
    return (
      <AppleAuthentication.AppleAuthenticationButton
        buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
        buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
        cornerRadius={radius.md}
        style={s.button}
        onPress={signIn}
      />
    );
  }
  if (!demo || Platform.OS !== 'web') return null;

  return (
    <>
      <Pressable
        onPress={() => setPreview(true)}
        style={({ pressed }) => [s.button, s.fallback, pressed && { opacity: 0.9 }]}
        accessibilityRole="button"
        accessibilityLabel="Continue with Apple"
      >
        <Ionicons name="logo-apple" size={19} color="#000" />
        <Text style={s.fallbackText}>Continue with Apple</Text>
      </Pressable>
      <ApplePreviewSheet
        visible={preview}
        onCancel={() => setPreview(false)}
        onDone={(c) => {
          setPreview(false);
          onSignedIn(c);
        }}
      />
    </>
  );
}

/** The preview's stand-in for Apple's sheet: Apple's real one only exists on Apple devices. */
function ApplePreviewSheet({ visible, onCancel, onDone }: { visible: boolean; onCancel: () => void; onDone: (c: AppleCredential) => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  const done = () => {
    const e = normalizeEmail(email);
    if (!name.trim()) return setError('Add your first name.');
    if (!e) return setError("That email doesn't look quite right.");
    onDone({ identityToken: null, email: e, givenName: name.trim() });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <Ionicons name="logo-apple" size={30} color={colors.ink} style={{ alignSelf: 'center' }} />
          <Text style={[type.title, { textAlign: 'center', marginTop: space.sm }]}>Sign in with Apple</Text>
          <Text style={[type.small, { textAlign: 'center', marginTop: space.xs, marginBottom: space.lg }]}>
            Preview only: on an iPhone this is Apple's own sheet.
          </Text>
          <Field label="First name" value={name} onChangeText={setName} placeholder="Sam" />
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@icloud.com" />
          {error ? <Text style={[type.small, { color: colors.danger, marginBottom: space.md }]}>{error}</Text> : null}
          <Button title="Continue" onPress={done} />
          <Button title="Cancel" variant="ghost" onPress={onCancel} style={{ marginTop: space.xs }} />
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  button: { height: 54, width: '100%', marginTop: space.sm },
  fallback: { borderRadius: radius.md, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md },
  fallbackText: { fontFamily: fonts.sansMedium, fontSize: 16, color: '#000' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', padding: space.lg },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.goldLine, padding: space.xl, maxWidth: 420, width: '100%', alignSelf: 'center' },
});
