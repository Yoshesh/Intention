import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { Portrait } from '../../../components/Portrait';
import { Button, Screen } from '../../../components/ui';
import { VerifiedBadge } from '../../../components/VerifiedBadge';
import { apiEnabled } from '../../../lib/api';
import { ageOn } from '../../../lib/matching';
import { traitWords } from '../../../lib/personality';
import { seekingLabel } from '../../../lib/types';
import { cmToFeetInches, KIDS_ON_PROFILE } from '../../../lib/options';
import { useAppState } from '../../../state/AppState';
import { type Step } from '../../../state/Draft';
import { useEditStep } from '../../../state/useEditStep';
import { colors, radius, shadow, space, type } from '../../../theme';

export default function ProfileScreen() {
  const { profile, account, signOut, deleteAccount } = useAppState();
  const edit = useEditStep();
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  if (!profile) return null;

  const p = profile.preferences;

  const rows: { step: Step; title: string; summary: string }[] = [
    { step: 'about', title: 'About you', summary: `${profile.firstName}, ${ageOn(profile.birthdate)} · seeking ${seekingLabel(p.seeking)}` },
    { step: 'photos', title: 'Photos', summary: profile.photos?.length ? `${profile.photos.length} photo${profile.photos.length > 1 ? 's' : ''}` : 'No photos yet' },
    { step: 'verify', title: 'Selfie check', summary: profile.verified ? 'Verified ✓' : 'Not verified yet: takes a few seconds' },
    { step: 'location', title: 'Where you are', summary: `${profile.location.city} · within ${p.maxDistanceKm} km · from your phone's location` },
    { step: 'age', title: 'Ages you like', summary: `${p.minAge} – ${p.maxAge}` },
    { step: 'interests', title: 'What you love', summary: profile.interests.join(', ') },
    {
      step: 'lifestyle',
      title: 'How you live',
      summary: [KIDS_ON_PROFILE[profile.lifestyle.kids], profile.lifestyle.religion, `drinks ${profile.lifestyle.drinking}`].join(' · '),
    },
    {
      step: 'personality',
      title: 'Your personality',
      summary: profile.personality ? traitWords(profile.personality).join(' · ') || 'Balanced across the Big Five' : 'Take the short Big Five test',
    },
    {
      step: 'looks',
      title: 'Height & build',
      summary: `${cmToFeetInches(profile.looks.heightCm)} · ${profile.looks.bodyType}`,
    },
  ];

  return (
    <Screen>
      <View style={{ alignItems: 'center', marginBottom: space.xl }}>
        <Portrait id={profile.id} gender={profile.gender} photo={profile.photos?.[0]} size={104} shape="square" />
        <Text style={[type.title, { marginTop: space.md }]}>{profile.firstName}</Text>
        {profile.verified ? <View style={{ marginBottom: space.xs }}><VerifiedBadge /></View> : null}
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

      <Text style={[type.small, { marginTop: space.xxl, marginBottom: space.md, textAlign: 'center' }]}>
        Signed in{account?.email || account?.phone ? ` as ${account.email ?? account.phone}` : ''}
        {account?.via === 'google' ? ' with Google' : account?.via === 'apple' ? ' with Apple' : ''}
      </Text>
      {/* With a server, signing out keeps the account; on the demo, everything lives on this device. */}
      <Button title={apiEnabled ? 'Sign out' : 'Start over'} variant="secondary" onPress={() => setConfirmReset(true)} />
      <Button title="Delete my account" variant="ghost" onPress={() => setConfirmDelete(true)} style={{ marginTop: space.xs }} />
      {deleteError ? <Text style={[type.small, { color: colors.danger, textAlign: 'center' }]}>{deleteError}</Text> : null}
      <View style={s.legal}>
        <Link href="/legal/terms" style={s.legalLink}>
          Terms of Use
        </Link>
        <Text style={type.small}>·</Text>
        <Link href="/legal/privacy" style={s.legalLink}>
          Privacy Policy
        </Link>
      </View>
      <ConfirmDialog
        visible={confirmReset}
        title={apiEnabled ? 'Sign out?' : 'Start over?'}
        message={
          apiEnabled
            ? 'Your profile, match and chats stay safe. Sign back in any time to pick up where you left off.'
            : "This signs you out and clears everything on this device: your profile, today's match and your chats. You'll begin again from the sign-in screen."
        }
        confirmLabel={apiEnabled ? 'Sign out' : 'Clear and start over'}
        cancelLabel="Never mind"
        onCancel={() => setConfirmReset(false)}
        onConfirm={async () => {
          setConfirmReset(false);
          await signOut();
          router.replace('/sign-in');
        }}
      />
      <ConfirmDialog
        visible={confirmDelete}
        title="Delete your account?"
        message="This permanently deletes your profile, photos, matches and messages. It can't be undone. Your current match will simply see that you've moved on."
        confirmLabel="Delete everything"
        cancelLabel="Keep my account"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false);
          setDeleteError(null);
          const failed = await deleteAccount();
          if (failed) return setDeleteError(failed);
          router.replace('/sign-in');
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  list: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', ...shadow, borderColor: colors.goldLine },
  row: { flexDirection: 'row', alignItems: 'center', padding: space.lg, gap: space.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  legal: { flexDirection: 'row', justifyContent: 'center', gap: space.sm, marginTop: space.xl },
  legalLink: { ...type.small, color: colors.muted, textDecorationLine: 'underline' },
  chevron: { fontSize: 26, color: colors.goldDeep },
});
