import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { SelfieCamera } from '../../components/SelfieCamera';
import { StepScaffold } from '../../components/StepScaffold';
import { DEMO_MODE } from '../../data/demoPool';
import { Button } from '../../components/ui';
import { randomChallenge, verifySelfie, type VerificationResult } from '../../lib/verification';
import { canOpenCameraApp, pageCanUseLiveCamera } from '../../lib/webCamera';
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

  /**
   * When the browser page can't use a live camera (e.g. inside a frame that blocks it), the phone's
   * own camera app takes the selfie instead: a photo input set to the front camera, which frames
   * are allowed. The random gesture still has to be in it, so an old photo won't pass.
   */
  const takeWithCameraApp = async () => {
    setResult(null);
    setNoCamera(false);
    // On a computer this would only open a file picker, which isn't a live selfie.
    if (!canOpenCameraApp()) return setNoCamera(true);
    const shot = await ImagePicker.launchCameraAsync({ cameraType: ImagePicker.CameraType.front, quality: 0.5, base64: true });
    const asset = shot.canceled ? null : shot.assets[0];
    if (!asset) return;
    const fromUri = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(asset.uri);
    const base64 = asset.base64 ?? fromUri?.[2];
    if (!base64) return;
    onSelfie(base64.replace(/^data:[^,]+,/, ''), asset.mimeType ?? fromUri?.[1] ?? 'image/jpeg');
  };

  const openCamera = () => {
    if (!pageCanUseLiveCamera()) return takeWithCameraApp();
    setResult(null);
    setNoCamera(false);
    setCameraOpen(true);
  };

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
                onPress={openCamera}
              />
              {Platform.OS === 'web' && !pageCanUseLiveCamera() && canOpenCameraApp() ? (
                <Text style={[type.small, { textAlign: 'center', marginTop: space.sm }]}>Opens your camera app. If your files show instead, choose Camera or Take Photo.</Text>
              ) : null}
              <Pressable onPress={() => setChallenge((c) => randomChallenge(c.id))} style={{ alignSelf: 'center', padding: space.md }} accessibilityRole="button">
                <Text style={{ color: colors.muted, fontFamily: fonts.sansMedium }}>Try a different pose</Text>
              </Pressable>
            </>
          )}

          {noCamera ? (
            <>
              <Text style={[type.body, { color: colors.danger, textAlign: 'center' }]} accessibilityRole="alert">
                {Platform.OS !== 'web'
                  ? 'We couldn’t start your camera. Close other apps using it and try again.'
                  : canOpenCameraApp()
                    ? 'Your browser didn’t let this page start the live camera. You can take the selfie with your camera app instead.'
                    : 'This page can’t reach your computer’s camera. Open Intention on your phone to take the selfie.'}
              </Text>
              {Platform.OS === 'web' && canOpenCameraApp() ? <Button title="Take selfie with camera app" onPress={takeWithCameraApp} /> : null}
            </>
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
