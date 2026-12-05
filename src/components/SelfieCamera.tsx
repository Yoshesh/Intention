import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Challenge } from '../lib/verification';
import { colors, fonts, radius, space, type } from '../theme';
import { Button } from './ui';

/**
 * A live front-camera view for the verification selfie. There is deliberately no way to pick a
 * file or a photo from the library: the selfie has to be taken here and now.
 */
export function SelfieCamera({
  visible,
  challenge,
  onCapture,
  onClose,
  onUnavailable,
}: {
  visible: boolean;
  challenge: Challenge;
  onCapture: (base64: string, mediaType: string) => void;
  onClose: () => void;
  /** The camera can't be used here at all (no camera, or the browser page isn't allowed to use one). */
  onUnavailable: () => void;
}) {
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  const shoot = async () => {
    if (!camera.current || busy) return;
    setBusy(true);
    try {
      const pic = await camera.current.takePictureAsync({ quality: 0.5, base64: true });
      const raw = pic?.base64;
      if (!raw) return;
      // On the web the camera returns a data: URL; on phones, bare base64.
      const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(raw);
      onCapture(m ? m[2] : raw, m ? m[1] : 'image/jpeg');
    } catch {
      // Try again: the button stays.
    } finally {
      setBusy(false);
    }
  };

  let body;
  if (!permission) {
    body = <ActivityIndicator color="#fff" />;
  } else if (!permission.granted) {
    const blocked = !permission.canAskAgain;
    body = (
      <View style={s.ask}>
        <Ionicons name="camera-outline" size={48} color="#fff" style={s.askEmoji} />
        <Text style={[type.title, s.light, { textAlign: 'center' }]}>Let Intention use your camera</Text>
        <Text style={[type.body, s.dim, { textAlign: 'center', marginTop: space.sm }]}>
          {blocked
            ? Platform.OS === 'web'
              ? 'Camera access is blocked for this page. Allow it in your browser’s site settings, then try again.'
              : 'Camera access is off for Intention. Turn it on in Settings to verify.'
            : 'We only use it for this one selfie, and we don’t keep it.'}
        </Text>
        <Button
          title={blocked && Platform.OS !== 'web' ? 'Open Settings' : 'Allow camera'}
          onPress={async () => {
            if (blocked && Platform.OS !== 'web') return Linking.openSettings();
            const res = await requestPermission();
            if (!res.granted && Platform.OS === 'web') onUnavailable();
          }}
          style={{ marginTop: space.xl, alignSelf: 'stretch' }}
        />
      </View>
    );
  } else {
    body = (
      <>
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing="front"
          mirror
          onCameraReady={() => setReady(true)}
          onMountError={onUnavailable}
        />
        <View style={s.oval} pointerEvents="none" />
        <View style={s.prompt} pointerEvents="none">
          <Text style={s.promptEmoji}>{challenge.emoji}</Text>
          <Text style={s.promptText}>Now {challenge.ask}</Text>
        </View>
        <View style={s.bottom}>
          <Pressable
            onPress={shoot}
            disabled={!ready || busy}
            accessibilityRole="button"
            accessibilityLabel="Take selfie"
            style={({ pressed }) => [s.shutter, (!ready || busy) && { opacity: 0.5 }, pressed && { transform: [{ scale: 0.94 }] }]}
          >
            {busy ? <ActivityIndicator color={colors.primary} /> : <View style={s.shutterInner} />}
          </Pressable>
        </View>
      </>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      <SafeAreaView style={s.screen}>
        <View style={s.stage}>{body}</View>
        <Pressable onPress={onClose} style={s.close} accessibilityRole="button" accessibilityLabel="Close camera" hitSlop={10}>
          <Text style={s.closeText}>×</Text>
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#1E1A1B' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: radius.lg, margin: space.sm },
  light: { color: '#fff' },
  dim: { color: 'rgba(255,255,255,0.75)' },
  ask: { padding: space.xl, alignItems: 'center', maxWidth: 420 },
  askEmoji: { marginBottom: space.md },
  oval: { position: 'absolute', width: '68%', aspectRatio: 0.78, borderRadius: 999, borderWidth: 3, borderColor: 'rgba(255,255,255,0.85)', top: '16%' },
  prompt: { position: 'absolute', top: 72, left: space.xl, right: space.xl, alignItems: 'center', backgroundColor: 'rgba(30,26,27,0.55)', borderRadius: radius.lg, paddingVertical: space.md, paddingHorizontal: space.lg },
  promptEmoji: { fontSize: 32 },
  promptText: { color: '#fff', fontFamily: fonts.serif, fontSize: 20, textAlign: 'center', marginTop: 2 },
  bottom: { position: 'absolute', bottom: space.xl, alignItems: 'center', left: 0, right: 0 },
  shutter: { width: 78, height: 78, borderRadius: 39, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: 'rgba(255,255,255,0.5)' },
  shutterInner: { width: 62, height: 62, borderRadius: 31, backgroundColor: colors.primary },
  close: { position: 'absolute', top: space.xl, right: space.xl, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  closeText: { color: '#fff', fontSize: 26, lineHeight: 28, fontFamily: fonts.sans },
});
