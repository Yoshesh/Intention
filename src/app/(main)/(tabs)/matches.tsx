import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState as RNAppState, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { Portrait } from '../../../components/Portrait';
import { Button, Screen } from '../../../components/ui';
import { VerifiedBadge } from '../../../components/VerifiedBadge';
import { UNKNOWN_PLACE } from '../../../lib/locationTracker';
import { ageOn, distanceKm, isMutualFit } from '../../../lib/matching';
import { cmToFeetInches, KIDS_ON_PROFILE } from '../../../lib/options';
import { useCountdownToNextMatch } from '../../../lib/useCountdown';
import { whyYouClick } from '../../../lib/whyYouClick';
import { useAppState } from '../../../state/AppState';
import type { Profile } from '../../../lib/types';
import { colors, fonts, radius, shadow, space, type } from '../../../theme';

export default function MatchScreen() {
  const { profile, currentMatch, match, pool, refreshMatch, unmatch, choosing } = useAppState();
  const countdown = useCountdownToNextMatch();
  const [letGo, setLetGo] = useState(false);
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width, 430) - space.xl * 2;

  // Check for a new day whenever the screen is shown or the app returns to the foreground.
  useFocusEffect(
    useCallback(() => {
      refreshMatch();
    }, [refreshMatch]),
  );
  useEffect(() => {
    const sub = RNAppState.addEventListener('change', (s) => s === 'active' && refreshMatch());
    return () => sub.remove();
  }, [refreshMatch]);

  if (!profile) return null;

  // Earlier matches, newest first, leaving out anyone you turned down. Nobody is shown twice.
  // (Saves from before `passed` existed: every earlier match was one you ended.)
  const passed = new Set(match.passed ?? match.history);
  const past = match.history
    .filter((id) => id !== match.matchId && !passed.has(id))
    .reverse()
    .map((id) => pool.find((p) => p.id === id))
    .filter((p): p is Profile => !!p);
  const earlier = past.length ? <PastMatches people={past} /> : null;

  if (!currentMatch && choosing) {
    return (
      <Screen>
        <View style={s.empty}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[type.title, { textAlign: 'center' }]}>Finding someone for you…</Text>
          <Text style={[type.body, s.emptyText]}>Reading a few profiles to pick the one you'll most likely get along with.</Text>
        </View>
      </Screen>
    );
  }

  if (!currentMatch) {
    const resting = match.unmatchedToday;
    return (
      <Screen>
        <View style={s.empty}>
          <Text style={s.moon}>{resting ? '🌙' : '🌿'}</Text>
          <Text style={[type.title, { textAlign: 'center' }]}>{resting ? "That's all for today" : 'Still looking for you'}</Text>
          <Text style={[type.body, s.emptyText]}>
            {resting
              ? 'Take a breath. Someone new arrives at midnight, in about ' + countdown + '.'
              : "We couldn't find anyone just yet. Widening your preferences can help, or check back tomorrow."}
          </Text>
          {resting ? null : <Button title="Adjust my preferences" variant="soft" onPress={() => router.push('/profile')} />}
        </View>
        {earlier}
      </Screen>
    );
  }

  const first = currentMatch.firstName;
  const km = Math.round(distanceKm(profile.location, currentMatch.location));
  const relaxed = !isMutualFit(profile, currentMatch);
  const messages = match.conversations[currentMatch.id] ?? [];
  const facts = [
    KIDS_ON_PROFILE[currentMatch.lifestyle.kids],
    currentMatch.lifestyle.religion,
    cmToFeetInches(currentMatch.looks.heightCm),
    currentMatch.lifestyle.drinking === 'never' ? "Doesn't drink" : `Drinks ${currentMatch.lifestyle.drinking}`,
  ].filter(Boolean) as string[];

  return (
    <Screen
      footer={
        <>
          <Button title={messages.length ? `Back to your chat with ${first}` : `Say hi to ${first}`} onPress={() => router.push('/chat')} />
          <Button title="Not for me" variant="ghost" onPress={() => setLetGo(true)} />
        </>
      }
    >
      <ConfirmDialog
        visible={letGo}
        title={`Let ${first} go?`}
        message={`You won't see each other again, and your next person arrives tomorrow.`}
        confirmLabel={`Let ${first} go`}
        cancelLabel="Keep talking"
        onCancel={() => setLetGo(false)}
        onConfirm={() => {
          setLetGo(false);
          unmatch();
        }}
      />

      <Text style={[type.small, { marginBottom: space.md }]}>Today we'd like you to meet</Text>
      <View style={s.card}>
        <Portrait id={currentMatch.id} gender={currentMatch.gender} photo={currentMatch.photos?.[0] ?? currentMatch.photoUrl} size={cardWidth} aspect={1.05} style={{ borderRadius: 0 }} />
        <View style={s.cardBody}>
          <Text style={type.display}>
            {first}, <Text style={{ fontFamily: fonts.serifRegular }}>{ageOn(currentMatch.birthdate)}</Text>
          </Text>
          {currentMatch.verified ? <VerifiedBadge /> : null}
          <Text style={[type.small, { marginTop: space.sm }]}>
            {currentMatch.location.city === UNKNOWN_PLACE ? '' : `${currentMatch.location.city} · `}
            {km < 2 ? 'Just around the corner' : `${km} km away`}
          </Text>
          {currentMatch.bio ? <Text style={[type.quote, { marginTop: space.lg }]}>“{currentMatch.bio}”</Text> : null}
        </View>
      </View>

      <View style={s.why}>
        <Text style={[type.label, { color: colors.sage, marginBottom: space.xs }]}>
          {match.why?.[currentMatch.id] ? `Why we picked ${first}` : "Why we think you'll click"}
        </Text>
        <Text style={type.body}>{match.why?.[currentMatch.id] ?? whyYouClick(profile, currentMatch)}</Text>
        {relaxed ? (
          <Text style={[type.small, { marginTop: space.sm }]}>
            {(() => {
              const age = ageOn(currentMatch.birthdate);
              const { minAge, maxAge } = profile.preferences;
              const ages =
                age > maxAge
                  ? `${age - maxAge} ${age - maxAge === 1 ? 'year' : 'years'} older than you asked for, but `
                  : age < minAge
                    ? `${minAge - age} ${minAge - age === 1 ? 'year' : 'years'} younger than you asked for, but `
                    : 'Not a perfect fit on paper, but ';
              return `${ages}the closest person to you today. Your must-haves still apply.`;
            })()}
          </Text>
        ) : null}
      </View>

      <View style={s.facts}>
        {facts.map((f) => (
          <View key={f} style={s.fact}>
            <Text style={s.factText}>{f}</Text>
          </View>
        ))}
        {currentMatch.interests.map((i) => (
          <View key={i} style={[s.fact, profile.interests.includes(i) && s.factShared]}>
            <Text style={[s.factText, profile.interests.includes(i) && { color: colors.primary }]}>{i}</Text>
          </View>
        ))}
      </View>

      <Text style={[type.small, { marginTop: space.xl, textAlign: 'center' }]}>No rush. {first} stays until one of you moves on.</Text>
      {earlier}
    </Screen>
  );
}

function PastMatches({ people }: { people: Profile[] }) {
  return (
    <View style={{ marginTop: space.xxl }}>
      <Text style={[type.label, { marginBottom: space.xs }]}>Earlier matches</Text>
      <Text style={[type.small, { marginBottom: space.md }]}>People you've met here before. You've both moved on, so they won't come up again.</Text>
      <View style={s.pastList}>
        {people.map((p, i) => (
          <View key={p.id} style={[s.pastRow, i > 0 && s.pastDivider]}>
            <Portrait id={p.id} gender={p.gender} photo={p.photos?.[0] ?? p.photoUrl} size={44} shape="circle" />
            <View style={{ flex: 1 }}>
              <Text style={type.heading}>
                {p.firstName}, {ageOn(p.birthdate)}
              </Text>
              <Text style={type.small}>{p.location.city}</Text>
            </View>
            {p.verified ? <VerifiedBadge small /> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  empty: { alignItems: 'center', paddingTop: space.xxl * 1.5, gap: space.lg, paddingHorizontal: space.md },
  moon: { fontSize: 52 },
  emptyText: { textAlign: 'center', color: colors.muted },
  card: { backgroundColor: colors.card, borderRadius: radius.lg + 4, overflow: 'hidden', ...shadow },
  cardBody: { padding: space.xl },
  why: { backgroundColor: colors.sageSoft, borderRadius: radius.lg, padding: space.xl, marginTop: space.lg },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.lg },
  fact: { backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: space.md + 2, paddingVertical: 7, borderWidth: 1, borderColor: colors.border },
  factShared: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
  factText: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
  pastList: { backgroundColor: colors.card, borderRadius: radius.lg, ...shadow },
  pastRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  pastDivider: { borderTopWidth: 1, borderTopColor: colors.border },
});
