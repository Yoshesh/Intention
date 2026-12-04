import { Link, router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState as RNAppState, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '../../components/Avatar';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Button, Card, Screen } from '../../components/ui';
import { ageOn, compatibility, distanceKm, isMutualFit, sharedInterests } from '../../lib/matching';
import { cmToFeetInches, KIDS } from '../../lib/options';
import { useCountdownToNextMatch } from '../../lib/useCountdown';
import { useAppState } from '../../state/AppState';
import { colors, radius, space, type } from '../../theme';

export default function MatchScreen() {
  const { profile, currentMatch, match, refreshMatch, unmatch } = useAppState();
  const countdown = useCountdownToNextMatch();

  // Check for a new day whenever the screen is shown or the app returns to the foreground.
  useFocusEffect(useCallback(() => refreshMatch(), [refreshMatch]));
  useEffect(() => {
    const sub = RNAppState.addEventListener('change', (s) => s === 'active' && refreshMatch());
    return () => sub.remove();
  }, [refreshMatch]);

  const [confirming, setConfirming] = useState(false);
  const confirmUnmatch = () => setConfirming(true);

  const header = (
    <Stack.Screen
      options={{
        headerRight: () => (
          <Link href="/preferences" style={{ color: colors.primary, fontSize: 16, fontWeight: '600' }}>
            Preferences
          </Link>
        ),
      }}
    />
  );

  if (!profile) return null;

  if (!currentMatch) {
    const unmatched = match.unmatchedToday;
    return (
      <Screen>
        {header}
        <View style={s.empty}>
          <Text style={s.emptyIcon}>{unmatched ? '🌙' : '⏳'}</Text>
          <Text style={[type.title, { textAlign: 'center' }]}>{unmatched ? "That's it for today" : 'No match yet'}</Text>
          <Text style={[type.body, s.emptyText]}>
            {unmatched
              ? 'Intention gives you one person a day so each one gets your full attention. Your next match arrives at midnight.'
              : "Nobody fits everything you're looking for right now. We'll look again tomorrow — or you can widen your preferences."}
          </Text>
          <View style={s.countdown}>
            <Text style={type.label}>Next match in</Text>
            <Text style={[type.display, { color: colors.primary }]}>{countdown}</Text>
          </View>
          {unmatched ? null : <Button title="Adjust preferences" variant="secondary" onPress={() => router.push('/preferences')} />}
        </View>
      </Screen>
    );
  }

  const score = compatibility(profile, currentMatch);
  const relaxed = !isMutualFit(profile, currentMatch);
  const shared = sharedInterests(profile.interests, currentMatch.interests);
  const km = Math.round(distanceKm(profile.location, currentMatch.location));
  const kidsLabel = KIDS.find((k) => k.value === currentMatch.lifestyle.kids)?.label;
  const messages = match.conversations[currentMatch.id] ?? [];

  return (
    <Screen
      footer={
        <>
          <Button title={messages.length ? 'Continue conversation' : `Start talking to ${currentMatch.firstName}`} onPress={() => router.push('/chat')} />
          <Button title="Unmatch" variant="ghost" onPress={confirmUnmatch} />
        </>
      }
    >
      {header}
      <ConfirmDialog
        visible={confirming}
        title={`Unmatch ${currentMatch.firstName}?`}
        message="You won't see each other again, and you won't get another match until tomorrow."
        confirmLabel="Unmatch"
        cancelLabel="Keep talking"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          unmatch();
        }}
      />
      <Text style={[type.label, { marginBottom: space.md }]}>Your match for today</Text>
      <Card style={{ alignItems: 'center' }}>
        <Avatar name={currentMatch.firstName} photoUrl={currentMatch.photos?.[0] ?? currentMatch.photoUrl} size={112} />
        <Text style={[type.title, { marginTop: space.lg }]}>
          {currentMatch.firstName}, {ageOn(currentMatch.birthdate)}
        </Text>
        <Text style={[type.small, { marginTop: space.xs }]}>
          {currentMatch.location.city} · {km < 1 ? 'under 1' : km} km away
        </Text>
        <View style={s.score}>
          <Text style={s.scoreText}>{score}% compatible</Text>
        </View>
        {currentMatch.bio ? <Text style={[type.body, { textAlign: 'center', fontStyle: 'italic' }]}>“{currentMatch.bio}”</Text> : null}
        {relaxed ? (
          <Text style={[type.small, s.relaxed]}>
            Nobody fit every one of your preferences today, so this is your closest match. It still respects your deal-breakers.
          </Text>
        ) : null}
      </Card>

      <Card style={{ marginTop: space.lg }}>
        <Text style={[type.heading, { marginBottom: space.md }]}>
          {shared.length ? `You both love` : 'Their interests'}
        </Text>
        <View style={s.tags}>
          {(shared.length ? shared : currentMatch.interests).map((i) => (
            <View key={i} style={[s.tag, shared.length > 0 && s.tagShared]}>
              <Text style={[s.tagText, shared.length > 0 && { color: colors.primary }]}>{i}</Text>
            </View>
          ))}
        </View>

        <View style={s.facts}>
          <Fact label="Family" value={kidsLabel} />
          <Fact label="Faith" value={currentMatch.lifestyle.religion} />
          <Fact label="Height" value={cmToFeetInches(currentMatch.looks.heightCm)} />
          <Fact label="Drinks" value={cap(currentMatch.lifestyle.drinking)} />
          <Fact label="Exercise" value={cap(currentMatch.lifestyle.exercise)} />
        </View>
      </Card>

      <Text style={[type.small, { marginTop: space.lg, textAlign: 'center' }]}>
        Take your time. This match stays until one of you unmatches.
      </Text>
    </Screen>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, ' ');

function Fact({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <View style={s.fact}>
      <Text style={type.small}>{label}</Text>
      <Text style={type.body}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  empty: { alignItems: 'center', paddingTop: space.xxl, gap: space.lg },
  emptyIcon: { fontSize: 56 },
  emptyText: { textAlign: 'center', color: colors.muted },
  countdown: { alignItems: 'center', marginVertical: space.lg },
  relaxed: { textAlign: 'center', marginTop: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, alignSelf: 'stretch' },
  score: { backgroundColor: colors.primarySoft, borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: 6, marginVertical: space.lg },
  scoreText: { color: colors.primary, fontWeight: '700', fontSize: 15 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tag: { borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, paddingHorizontal: space.md, paddingVertical: 6 },
  tagShared: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  tagText: { fontSize: 14, color: colors.ink },
  facts: { flexDirection: 'row', flexWrap: 'wrap', marginTop: space.xl, rowGap: space.md },
  fact: { width: '50%' },
});
