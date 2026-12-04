import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { StepScaffold } from '../../components/StepScaffold';
import { Button } from '../../components/ui';
import { randomChallenge, verifySelfie, type VerificationResult } from '../../lib/verification';
import { useDraft } from '../../state/Draft';
import { colors, fonts, radius, space, type } from '../../theme';

/**
 * Live selfie check: the member takes a selfie with the front camera while doing a gesture we pick,
 * and the server confirms it's live, shows the gesture, and matches their profile photos.
 * The selfie itself is never saved or shown on the profile.
 */
export default function VerifyStep() {
  const { draft, update } = useDraft();
  const [challenge, setChallenge] = useState(() => randomChallenge());
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<VerificationResult | null>(null);

  const takeSelfie = async () => {
    setResult(null);
    // On the web the browser's own camera picker asks for access itself.
    const permission = Platform.OS === 'web' ? { granted: true } : await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setResult({ status: 'failed', reason: 'We need your camera for this. You can allow it in your phone’s settings.' });
      return;
    }
    const shot = await ImagePicker.launchCameraAsync({
      cameraType: ImagePicker.CameraType.front,
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 0.5,
      base64: true,
    });
    if (shot.canceled || !shot.assets[0]?.base64) return;
    const asset = shot.assets[0];
    setBusy(true);
    try {
      const r = await verifySelfie(asset.base64!, asset.mimeType ?? 'image/jpeg', challenge, draft.photos);
      setResult(r);
      if (r.status === 'verified') update({ verified: true, verifyLater: false });
      else if (r.status === 'unavailable') update({ verifyLater: true });
      else setChallenge((c) => randomChallenge(c.id)); // a fresh gesture for the next try
    } finally {
      setBusy(false);
    }
  };

  return (
    <StepScaffold step="verify" title="Is it really you?" subtitle="A quick selfie keeps Intention honest. We compare it with your photos once, then throw it away.">
      {draft.verified ? (
        <View style={[s.card, { backgroundColor: colors.sageSoft }]} accessibilityRole="summary">
          <View style={s.tick}>
            <Text style={s.tickText}>✓</Text>
          </View>
          <Text style={[type.title, { fontSize: 24, textAlign: 'center' }]}>You're verified</Text>
          <Text style={[type.small, { textAlign: 'center', marginTop: space.xs }]}>Your match will see a verified badge next to your name.</Text>
          {result?.demo ? (
            <Text style={[type.small, s.note]}>Preview: the selfie was taken but not compared, because the AI check isn't connected here.</Text>
          ) : null}
        </View>
      ) : (
        <>
          <View style={s.card}>
            <Text style={s.emoji}>{challenge.emoji}</Text>
            <Text style={[type.title, { fontSize: 24, textAlign: 'center' }]}>Take a selfie while you {challenge.ask}</Text>
            <Text style={[type.small, { textAlign: 'center', marginTop: space.sm }]}>Face the camera in good light. Just you, no sunglasses.</Text>
          </View>

          {busy ? (
            <View style={s.busy}>
              <ActivityIndicator color={colors.primary} />
              <Text style={type.small}>Checking it's you…</Text>
            </View>
          ) : (
            <>
              <Button title="📷  Open camera" variant="soft" onPress={takeSelfie} />
              <Pressable onPress={() => setChallenge((c) => randomChallenge(c.id))} style={{ alignSelf: 'center', padding: space.md }} accessibilityRole="button">
                <Text style={{ color: colors.muted, fontFamily: fonts.sansMedium }}>Try a different pose</Text>
              </Pressable>
            </>
          )}

          {result && result.status !== 'verified' ? (
            <Text style={[type.body, { color: result.status === 'failed' ? colors.danger : colors.muted, textAlign: 'center' }]} accessibilityRole="alert">
              {result.reason}
            </Text>
          ) : null}
        </>
      )}
    </StepScaffold>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.primarySoft, borderRadius: radius.lg, padding: space.xl, alignItems: 'center', marginBottom: space.lg },
  emoji: { fontSize: 56, marginBottom: space.md },
  busy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.lg },
  tick: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.sage, alignItems: 'center', justifyContent: 'center', marginBottom: space.md },
  tickText: { color: '#fff', fontSize: 28, fontFamily: fonts.sansBold },
  note: { textAlign: 'center', marginTop: space.md },
});
