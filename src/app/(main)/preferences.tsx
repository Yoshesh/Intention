import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Portrait } from '../../components/Portrait';
import { Button, Screen } from '../../components/ui';
import { ageOn } from '../../lib/matching';
import { cmToFeetInches, KIDS_ON_PROFILE } from '../../lib/options';
import { useAppState } from '../../state/AppState';
import { draftFromProfile, useDraft, type Step } from '../../state/Draft';
import { colors, radius, shadow, space, type } from '../../theme';

export default function Preferences() {
  const { profile, account, signOut } = useAppState();
  const { reset } = useDraft();
  const [confirmReset, setConfirmReset] = useState(false);
  if (!profile) return null;

  const p = profile.preferences;
  const edit = (step: Step) => {
    reset(draftFromProfile(profile));
    router.push({ pathname: `/onboarding/${step}`, params: { edit: '1' } });
  };

  const rows: { step: Step; title: string; summary: string }[] = [
    { step: 'about', title: 'About you', summary: `${profile.firstName}, ${ageOn(profile.birthdate)} · seeking ${p.seeking === 'man' ? 'men' : 'women'}` },
    { step: 'photos', title: 'Photos', summary: profile.photos?.length ? `${profile.photos.length} photo${profile.photos.length > 1 ? 's' : ''}` : 'No photos yet' },
    { step: 'location', title: 'Where you are', summary: `${profile.location.city} · within ${p.maxDistanceKm} km` },
    { step: 'age', title: 'Ages you like', summary: `${p.minAge} – ${p.maxAge}` },
    { step: 'interests', title: 'What you love', summary: profile.interests.join(', ') },
    {
      step: 'lifestyle',
      title: 'How you live',
      summary: [KIDS_ON_PROFILE[profile.lifestyle.kids], profile.lifestyle.religion, `drinks ${profile.lifestyle.drinking}`].join(' · '),
    },
    {
      step: 'looks',
      title: 'Your type',
      summary: `${cmToFeetInches(profile.looks.heightCm)} · looking for ${cmToFeetInches(p.minHeightCm)}–${cmToFeetInches(p.maxHeightCm)}${p.bodyTypes.length ? `, ${p.bodyTypes.join('/')}` : ''}`,
    },
  ];

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginBottom: space.xl }}>
        <Portrait id={profile.id} gender={profile.gender} photo={profile.photos?.[0]} size={104} shape="circle" />
        <Text style={[type.title, { marginTop: space.md }]}>{profile.firstName}</Text>
        <Text style={type.small}>Changes apply from your next match.</Text>
      </View>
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
      <Button title="Start over" variant="ghost" onPress={() => setConfirmReset(true)} />
      <ConfirmDialog
        visible={confirmReset}
        title="Start over?"
        message="This signs you out and clears everything on this device: your profile, today's match and your chats. You'll begin again from the sign-in screen."
        confirmLabel="Clear and start over"
        cancelLabel="Never mind"
        onCancel={() => setConfirmReset(false)}
        onConfirm={async () => {
          setConfirmReset(false);
          await signOut();
          router.replace('/sign-in');
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  list: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', ...shadow },
  row: { flexDirection: 'row', alignItems: 'center', padding: space.lg, gap: space.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  chevron: { fontSize: 26, color: colors.faint },
});
