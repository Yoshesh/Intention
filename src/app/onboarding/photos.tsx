import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Link } from 'expo-router';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { StepScaffold } from '../../components/StepScaffold';
import { Button, Card } from '../../components/ui';
import { apiEnabled, request } from '../../lib/api';
import { checkPhoto } from '../../lib/photoAnalysis';
import { MAX_PHOTOS, useDraft } from '../../state/Draft';
import { colors, fonts, radius, space, type } from '../../theme';

type Slot = 'main' | 'more';

/**
 * The main photo (photos[0]) is the one matches see first and must show the member's face.
 * "More photos" can be anything real of them: full-body, doing something, face optional.
 */
export default function PhotosStep() {
  const { draft, update } = useDraft();
  const [busy, setBusy] = useState<Slot | null>(null);
  const [notice, setNotice] = useState<{ slot: Slot; text: string } | null>(null);
  const main = draft.photos[0] ?? null;
  const more = draft.photos.slice(1);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [consenting, setConsenting] = useState(false);

  const agree = async () => {
    setConsentError(null);
    setConsenting(true);
    try {
      if (apiEnabled) await request('POST', '/me/face-consent');
      update({ faceConsent: true });
    } catch (e) {
      setConsentError((e as Error).message);
    } finally {
      setConsenting(false);
    }
  };

  if (!draft.faceConsent) {
    return (
      <StepScaffold step="photos" title="Before your photos" hideNext subtitle="Every member is checked to be a real person who matches their photos. Here's how.">
        <Card>
          <Text style={type.eyebrow}>Photo and selfie checks</Text>
          {[
            'Each photo you add is checked to make sure it shows one real adult, clearly.',
            'Then a quick live selfie is compared with your photos to confirm they\u2019re you.',
            'This uses facial analysis by an AI service working for us. Your selfie isn\u2019t kept, and no faceprint is stored: only the result.',
          ].map((t) => (
            <Text key={t} style={[type.body, { color: colors.muted, marginTop: space.sm }]}>
              {t}
            </Text>
          ))}
          <Text style={[type.small, { marginTop: space.md }]}>
            More in our{' '}
            <Link href="/legal/privacy" style={{ color: colors.gold, textDecorationLine: 'underline' }}>
              Privacy Policy
            </Link>
            .
          </Text>
        </Card>
        {consentError ? <Notice text={consentError} /> : null}
        <Button title="I agree to these checks" onPress={agree} disabled={consenting} style={{ marginTop: space.xl }} />
        <Text style={[type.small, { marginTop: space.md, textAlign: 'center' }]}>
          Checks are how Intention keeps fake profiles out, so they're needed to join.
        </Text>
      </StepScaffold>
    );
  }

  const add = async (slot: Slot) => {
    setNotice(null);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 5],
      quality: 0.5,
      base64: true,
    });
    if (result.canceled || !result.assets[0]?.base64) return;
    const asset = result.assets[0];
    const mediaType = asset.mimeType ?? 'image/jpeg';
    // A new main photo is compared with the other photos; an extra one with all of them.
    const replacingMain = slot === 'main' && !!main;
    const existing = replacingMain ? more : draft.photos;
    setBusy(slot);
    try {
      const check = await checkPhoto(asset.base64!, mediaType, existing, { main: slot === 'main' });
      if (!check.accepted) {
        setNotice({ slot, text: check.reason ?? "We couldn't use that photo. Try one where only you are in it." });
        return;
      }
      const uri = `data:${mediaType};base64,${asset.base64}`;
      update((d) =>
        replacingMain
          ? { photos: [uri, ...d.photos.slice(1)], verified: false }
          : { photos: [...d.photos, uri], verified: false },
      );
    } finally {
      setBusy(null);
    }
  };

  const remove = (i: number) =>
    update((d) => ({ photos: d.photos.filter((_, j) => j !== i), verified: false }));

  const moreSlots = Array.from({ length: MAX_PHOTOS - 1 }, (_, i) => more[i] ?? null);

  return (
    <StepScaffold step="photos" title="Let them see you" subtitle="Real, recent photos of you. Natural light and a real smile go a long way.">
      <Text style={type.label}>Main photo</Text>
      <Text style={[type.small, { marginTop: 2, marginBottom: space.md }]}>The first thing your match sees, so make sure your face is clear.</Text>
      {main ? (
        <View style={[s.mainSlot]}>
          <Image source={{ uri: main }} style={s.photo} accessibilityLabel="Main photo" />
          {more.length ? (
            // With other photos up, the main one is swapped rather than removed, so there's always a face first.
            <Pressable onPress={() => add('main')} disabled={!!busy} style={s.change} accessibilityRole="button" accessibilityLabel="Change main photo">
              {busy === 'main' ? <ActivityIndicator color={colors.primary} /> : <Text style={s.changeText}>Change</Text>}
            </Pressable>
          ) : (
            <Pressable onPress={() => remove(0)} style={s.remove} accessibilityRole="button" accessibilityLabel="Remove main photo" hitSlop={8}>
              <Text style={s.removeText}>×</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <Pressable onPress={() => add('main')} disabled={!!busy} style={[s.mainSlot, s.empty]} accessibilityRole="button" accessibilityLabel="Add your main photo">
          {busy === 'main' ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <>
              <Text style={s.plus}>+</Text>
              <Text style={[type.small, { color: colors.primary }]}>Add a photo of your face</Text>
            </>
          )}
        </Pressable>
      )}

      {notice?.slot === 'main' ? <Notice text={notice.text} /> : null}

      <Text style={[type.label, { marginTop: space.xl }]}>More photos</Text>
      <Text style={[type.small, { marginTop: 2, marginBottom: space.md }]}>Optional. Full-body, out doing something you love: your face doesn't need to show.</Text>
      <View style={s.row}>
        {moreSlots.map((uri, i) =>
          uri ? (
            <View key={i} style={s.slot}>
              <Image source={{ uri }} style={s.photo} accessibilityLabel={`Photo ${i + 2}`} />
              <Pressable onPress={() => remove(i + 1)} style={s.remove} accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 2}`} hitSlop={8}>
                <Text style={s.removeText}>×</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              key={i}
              onPress={() => add('more')}
              disabled={!!busy || !main || i !== more.length}
              style={[s.slot, s.empty, (!main || i !== more.length) && { opacity: 0.45 }]}
              accessibilityRole="button"
              accessibilityLabel="Add a photo"
            >
              {busy === 'more' && i === more.length ? <ActivityIndicator color={colors.primary} /> : <Text style={s.plus}>+</Text>}
            </Pressable>
          ),
        )}
      </View>
      {!main ? <Text style={[type.small, { marginTop: space.sm }]}>Add your main photo first.</Text> : null}
      {notice?.slot === 'more' ? <Notice text={notice.text} /> : null}

      <Text style={[type.small, { marginTop: space.xl }]}>
        Only real photos of just you. Pictures from the internet, drawings, AI images, group shots and photos of anyone else can't be used. Next, a quick selfie confirms they're you.
      </Text>
    </StepScaffold>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <Text style={[type.body, { color: colors.danger, marginTop: space.md, textAlign: 'center' }]} accessibilityRole="alert">
      {text}
    </Text>
  );
}

const s = StyleSheet.create({
  mainSlot: { width: '72%', alignSelf: 'center', aspectRatio: 4 / 5, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.goldLine },
  row: { flexDirection: 'row', gap: space.md },
  slot: { flex: 1, aspectRatio: 4 / 5, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.card },
  empty: { borderWidth: 1, borderColor: colors.goldLine, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', gap: space.xs },
  photo: { width: '100%', height: '100%' },
  plus: { fontSize: 32, color: colors.primary, fontFamily: fonts.sans, fontWeight: '200' },
  change: { position: 'absolute', right: 10, bottom: 10, minWidth: 84, height: 36, borderRadius: radius.sm, backgroundColor: 'rgba(12,11,9,0.75)', borderWidth: 1, borderColor: colors.gold, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.md },
  changeText: { color: colors.gold, fontFamily: fonts.sansMedium, fontSize: 14 },
  remove: { position: 'absolute', right: 6, top: 6, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(0,0,0,0.7)', alignItems: 'center', justifyContent: 'center' },
  removeText: { color: '#fff', fontSize: 20, lineHeight: 22, fontFamily: fonts.sansMedium },
});
