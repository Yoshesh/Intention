import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { normalizeEmail } from '../lib/contact';
import type { GoogleUser } from '../lib/googleUser';
import { colors, radius, space, type } from '../theme';
import { Button, Field } from './ui';

/**
 * Preview only: stands in for Google's account picker when Google sign-in has no client IDs
 * (the web preview never does). It says plainly that it's a stand-in and asks for nothing secret,
 * so the rest of the "Continue with Google" flow can be tried end to end.
 */
export function GooglePreviewSheet({ visible, onDone, onCancel }: { visible: boolean; onDone: (u: GoogleUser) => void; onCancel: () => void }) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const done = () => {
    const e = normalizeEmail(email);
    if (!e) return setError("That email doesn't look quite right.");
    setError(null);
    onDone({ email: e, givenName: name.trim() || undefined });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={s.backdrop} onPress={onCancel} accessibilityLabel="Cancel">
        <Pressable style={s.sheet} onPress={() => {}}>
          <View style={s.head}>
            <Ionicons name="logo-google" size={20} color={colors.gold} />
            <Text style={[type.title, { fontSize: 24 }]}>Continue with Google</Text>
          </View>
          <Text style={[type.small, { marginBottom: space.lg }]}>
            Preview: in the real app, Google's own window opens here and you pick your account. Type the Google email you'd use to see how it continues.
          </Text>
          <Field label="Google email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@gmail.com" onSubmitEditing={done} />
          <Field label="First name (optional)" value={name} onChangeText={setName} placeholder="Google shares this with the app" onSubmitEditing={done} />
          {error ? (
            <Text style={[type.small, { color: colors.danger, marginTop: -space.sm, marginBottom: space.md }]} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <View style={{ gap: space.sm }}>
            <Button title="Continue" onPress={done} />
            <Button title="Cancel" variant="ghost" onPress={onCancel} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', padding: space.xl },
  sheet: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.goldLine, padding: space.xl, maxWidth: 420, width: '100%', alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.sm },
});
