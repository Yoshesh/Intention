import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { SelfieCamera } from '../../components/SelfieCamera';
import { StepScaffold } from '../../components/StepScaffold';
import { DEMO_MODE } from '../../data/demoPool';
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
  const [cameraOpen, setCameraOpen] = useState(false);
  const [noCamera, setNoCamera] = useState(false);

  const onSelfie = async (base64: string, mediaType: string) => {
    setCameraOpen(false);
    setResult(null);
    setBusy(true);
    try {
      const r = await verifySelfie(base64, mediaType, challenge, draft.photos);
      setResult(r);
      if (r.status === 'verified') update({ verified: true, verifyLater: false });
      else if (r.status === 'unavailable') update({ verifyLater: true });
      else setChallenge((c) => randomChallenge(c.id)); // a fresh gesture for the next try
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
    <SelfieCamera
      visible={cameraOpen}
      challenge={challenge}
      onCapture={onSelfie}
      onClose={() => setCameraOpen(false)}
      onUnavailable={() => {
        setCameraOpen(false);
        setNoCamera(true);
      }}
    />
    <StepScaffold step="verify" title="Is it really you?" subtitle="A quick selfie keeps Intention honest. We compare it with your photos once, then throw it away.">
      {draft.verified ? (
        <View style={[s.card, { borderColor: colors.sage }]} accessibilityRole="summary">
          <View style={s.tick}>
            <Text style={s.tickText}>✓</Text>
          </View>
          <Text style={[type.title, { fontSize: 24, textAlign: 'center' }]}>You're verified</Text>
          <Text style={[type.small, { textAlign: 'center', marginTop: space.xs }]}>Your match will see a verified badge next to your name.</Text>
          {result?.demo ? (
            <Text style={[type.small, s.note]}>Preview: your selfie was taken with the camera but not compared, because the AI check isn't connected here.</Text>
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
              <Button
                title="Open camera"
                variant="soft"
                onPress={() => {
                  setResult(null);
                  setNoCamera(false);
                  setCameraOpen(true);
                }}
              />
              <Pressable onPress={() => setChallenge((c) => randomChallenge(c.id))} style={{ alignSelf: 'center', padding: space.md }} accessibilityRole="button">
                <Text style={{ color: colors.muted, fontFamily: fonts.sansMedium }}>Try a different pose</Text>
              </Pressable>
            </>
          )}

          {noCamera ? (
            <Text style={[type.body, { color: colors.danger, textAlign: 'center' }]} accessibilityRole="alert">
              {Platform.OS === 'web'
                ? 'This page isn’t allowed to use your camera. Allow the camera in your browser’s site settings, or verify in the Intention app on your phone.'
                : 'We couldn’t start your camera. Close other apps using it and try again.'}
            </Text>
          ) : null}
          {noCamera && DEMO_MODE && Platform.OS === 'web' && !draft.verifyLater ? (
            <Pressable onPress={() => update({ verifyLater: true })} style={{ alignSelf: 'center', padding: space.md }} accessibilityRole="button">
              <Text style={{ color: colors.muted, fontFamily: fonts.sansMedium, textAlign: 'center' }}>Preview only: skip for now (you won't be verified)</Text>
            </Pressable>
          ) : null}
          {draft.verifyLater && !draft.verified ? (
            <Text style={[type.small, { textAlign: 'center' }]}>You can carry on and verify later from your profile.</Text>
          ) : null}

          {result && result.status !== 'verified' ? (
            <Text style={[type.body, { color: result.status === 'failed' ? colors.danger : colors.muted, textAlign: 'center' }]} accessibilityRole="alert">
              {result.reason}
            </Text>
          ) : null}
        </>
      )}
    </StepScaffold>
    </>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.goldLine, borderRadius: radius.lg, padding: space.xl, alignItems: 'center', marginBottom: space.lg },
  emoji: { fontSize: 56, marginBottom: space.md },
  busy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.lg },
  tick: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.sage, alignItems: 'center', justifyContent: 'center', marginBottom: space.md },
  tickText: { color: colors.primaryText, fontSize: 28, fontFamily: fonts.sansBold },
  note: { textAlign: 'center', marginTop: space.md },
});
