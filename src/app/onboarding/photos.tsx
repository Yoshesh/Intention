import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { StepScaffold } from '../../components/StepScaffold';
import { checkPhoto } from '../../lib/photoAnalysis';
import { MAX_PHOTOS, useDraft } from '../../state/Draft';
import { colors, fonts, radius, space, type } from '../../theme';

export default function PhotosStep() {
  const { draft, update } = useDraft();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const add = async () => {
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
    setBusy(true);
    try {
      const check = await checkPhoto(asset.base64!, mediaType, draft.photos);
      if (!check.accepted) {
        setNotice(check.reason ?? "We couldn't use that photo. Try one where only you are in it and your face is clear.");
        return;
      }
      const uri = `data:${mediaType};base64,${asset.base64}`;
      update((d) => ({ photos: [...d.photos, uri], photoScores: [...d.photoScores, check.score], verified: false }));
    } finally {
      setBusy(false);
    }
  };

  const remove = (i: number) =>
    update((d) => ({ photos: d.photos.filter((_, j) => j !== i), photoScores: d.photoScores.filter((_, j) => j !== i), verified: false }));

  const slots = Array.from({ length: MAX_PHOTOS }, (_, i) => draft.photos[i] ?? null);

  return (
    <StepScaffold
      step="photos"
      title="Let them see you"
      subtitle="A few recent photos where you look like you. Natural light and a real smile go a long way."
    >
      <View style={s.grid}>
        {slots.map((uri, i) =>
          uri ? (
            <View key={i} style={s.slot}>
              <Image source={{ uri }} style={s.photo} accessibilityLabel={i === 0 ? 'Main photo' : `Photo ${i + 1}`} />
              {i === 0 ? <Text style={s.mainTag}>First photo</Text> : null}
              <Pressable onPress={() => remove(i)} style={s.remove} accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`} hitSlop={8}>
                <Text style={s.removeText}>×</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              key={i}
              onPress={add}
              disabled={busy || i !== draft.photos.length}
              style={[s.slot, s.empty, i !== draft.photos.length && { opacity: 0.5 }]}
              accessibilityRole="button"
              accessibilityLabel="Add a photo"
            >
              {busy && i === draft.photos.length ? (
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Text style={s.plus}>+</Text>
              )}
            </Pressable>
          ),
        )}
      </View>
      {notice ? (
        <Text style={[type.body, { color: colors.danger, marginTop: space.lg }]} accessibilityRole="alert">
          {notice}
        </Text>
      ) : null}
      <Text style={[type.small, { marginTop: space.xl }]}>
        Real, recent photos of just you. Start with one that shows your face; after that, full-body and doing-something shots are great too. Drawings, AI images, group shots and photos of anyone else can't be used. Next, a quick selfie confirms they're you.
      </Text>
    </StepScaffold>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  slot: { width: '47%', aspectRatio: 4 / 5, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.card },
  empty: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.faint, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: '100%' },
  plus: { fontSize: 36, color: colors.primary, fontFamily: fonts.sans },
  mainTag: { position: 'absolute', left: 8, bottom: 8, backgroundColor: colors.card, color: colors.ink, fontSize: 12, fontFamily: fonts.sansMedium, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, overflow: 'hidden' },
  remove: { position: 'absolute', right: 6, top: 6, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(31,26,36,0.6)', alignItems: 'center', justifyContent: 'center' },
  removeText: { color: '#fff', fontSize: 20, lineHeight: 22, fontFamily: fonts.sansMedium },
});
