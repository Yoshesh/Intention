import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Screen } from '../../components/ui';
import { ageOn } from '../../lib/matching';
import { cmToFeetInches, KIDS } from '../../lib/options';
import { useAppState } from '../../state/AppState';
import { draftFromProfile, useDraft, type Step } from '../../state/Draft';
import { colors, radius, space, type } from '../../theme';

export default function Preferences() {
  const { profile, account, signOut } = useAppState();
  const { reset } = useDraft();
  if (!profile) return null;

  const p = profile.preferences;
  const edit = (step: Step) => {
    reset(draftFromProfile(profile));
    router.push({ pathname: `/onboarding/${step}`, params: { edit: '1' } });
  };

  const rows: { step: Step; title: string; summary: string }[] = [
    { step: 'about', title: 'About me', summary: `${profile.firstName}, ${ageOn(profile.birthdate)} · seeking ${p.seeking === 'man' ? 'men' : 'women'}` },
    { step: 'photos', title: 'Photos', summary: profile.photos?.length ? `${profile.photos.length} photo${profile.photos.length > 1 ? 's' : ''}` : 'No photos yet' },
    { step: 'location', title: 'Location', summary: `${profile.location.city} · within ${p.maxDistanceKm} km` },
    { step: 'age', title: 'Age', summary: `${p.minAge} – ${p.maxAge}` },
    { step: 'interests', title: 'Interests', summary: profile.interests.join(', ') },
    {
      step: 'lifestyle',
      title: 'Lifestyle',
      summary: [KIDS.find((k) => k.value === profile.lifestyle.kids)?.label, profile.lifestyle.religion, `drinks ${profile.lifestyle.drinking}`].join(' · '),
    },
    {
      step: 'looks',
      title: 'Looks & type',
      summary: `${cmToFeetInches(profile.looks.heightCm)} · looking for ${cmToFeetInches(p.minHeightCm)}–${cmToFeetInches(p.maxHeightCm)}${p.bodyTypes.length ? `, ${p.bodyTypes.join('/')}` : ''}`,
    },
  ];

  return (
    <Screen>
      <Text style={[type.small, { marginBottom: space.lg }]}>
        Changes apply from your next match — they never hand out an extra one today.
      </Text>
      <View style={s.list}>
        {rows.map((r, i) => (
          <Pressable key={r.step} onPress={() => edit(r.step)} style={[s.row, i > 0 && s.divider]} accessibilityRole="button" accessibilityHint={`Edit ${r.title}`}>
            <View style={{ flex: 1 }}>
              <Text style={type.heading}>{r.title}</Text>
              <Text style={type.small} numberOfLines={2}>{r.summary}</Text>
            </View>
            <Text style={s.chevron}>›</Text>
          </Pressable>
        ))}
      </View>

      <Text style={[type.small, { marginTop: space.xxl, marginBottom: space.md, textAlign: 'center' }]}>Signed in as {account?.email}</Text>
      <Button
        title="Sign out"
        variant="danger"
        onPress={async () => {
          await signOut();
          router.replace('/sign-in');
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  list: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', padding: space.lg, gap: space.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  chevron: { fontSize: 28, color: colors.muted },
});
