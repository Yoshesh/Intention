import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState as RNAppState, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { HeartBreak } from '../../../components/HeartBreak';
import { SafetySheet } from '../../../components/SafetySheet';
import { Portrait } from '../../../components/Portrait';
import { Button, Screen } from '../../../components/ui';
import { VerifiedBadge } from '../../../components/VerifiedBadge';
import { UNKNOWN_PLACE } from '../../../lib/locationTracker';
import { ageOn, distanceKm } from '../../../lib/matching';
import { cmToFeetInches, KIDS_ON_PROFILE } from '../../../lib/options';
import { useCountdownToNextMatch } from '../../../lib/useCountdown';
import { whyYouClick } from '../../../lib/whyYouClick';
import { useAppState } from '../../../state/AppState';
import type { Profile } from '../../../lib/types';
import { colors, fonts, radius, shadow, space, type } from '../../../theme';

export default function MatchScreen() {
  const { profile, currentMatch, match, pastMatches, matchRelaxed, waiting, restReason, refreshMatch, unmatch, choosing } = useAppState();
  const countdown = useCountdownToNextMatch();
  const [letGo, setLetGo] = useState(false);
  // Kept apart from currentMatch: reporting ends the match, and the sheet still needs to say "done".
  const [safetyFor, setSafetyFor] = useState<{ id: string; firstName: string } | null>(null);
  // The name of the person you just let go, while the breaking heart plays.
  const [letGoOf, setLetGoOf] = useState<string | null>(null);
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

  const earlier = pastMatches.length ? <PastMatches people={pastMatches} /> : null;
  // Kept first in every layout below, so they stay open while the screen changes underneath.
  const safety = (
    <>
      {safetyFor ? <SafetySheet visible person={safetyFor} onClose={() => setSafetyFor(null)} /> : null}
      {letGoOf ? <HeartBreak visible variant="you" name={letGoOf} action="Okay" onDone={() => setLetGoOf(null)} /> : null}
    </>
  );

  if (!currentMatch && choosing) {
    return (
      <Screen>
        {safety}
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
    // Few members near them yet: say so plainly rather than "we couldn't find anyone".
    const growing = !resting && waiting !== undefined && waiting.nearby < 5;
    const city = profile.location.city === UNKNOWN_PLACE ? 'your area' : profile.location.city;
    return (
      <Screen>
        {safety}
        <View style={s.empty}>
          <Ionicons name={resting ? 'moon-outline' : 'compass-outline'} size={44} color={colors.gold} />
          <Text style={[type.title, { textAlign: 'center' }]}>
            {resting ? "That's all for today" : growing ? `Intention is still growing in ${city}` : 'Still looking for you'}
          </Text>
          <Text style={[type.body, s.emptyText]}>
            {resting && restReason === 'provoked'
              ? `Your last conversation looked like it was steered toward ending, so it counts as your own "Not for me". Someone new arrives at midnight, in about ${countdown}.`
              : resting
                ? 'Take a breath. Someone new arrives at midnight, in about ' + countdown + '.'
                : growing
                  ? "You're one of the first here, so there isn't anyone for you just yet. We'll send you a notification the moment there is. Widening your distance or age range can help in the meantime."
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
  const relaxed = matchRelaxed;
  const facts = [
    KIDS_ON_PROFILE[currentMatch.lifestyle.kids],
    currentMatch.lifestyle.religion,
    cmToFeetInches(currentMatch.looks.heightCm),
    currentMatch.lifestyle.drinking === 'never' ? "Doesn't drink" : `Drinks ${currentMatch.lifestyle.drinking}`,
  ].filter(Boolean) as string[];

  return (
    <Screen>
      {safety}
      <ConfirmDialog
        visible={letGo}
        title={`Let ${first} go?`}
        message={`You won't see each other again, and your next person arrives tomorrow.`}
        confirmLabel={`Let ${first} go`}
        cancelLabel="Keep talking"
        onCancel={() => setLetGo(false)}
        onConfirm={() => {
          setLetGo(false);
          setLetGoOf(first);
          unmatch();
        }}
      />

      <View style={s.topRow}>
        <Text style={type.eyebrow}>Today we'd like you to meet</Text>
        <Pressable onPress={() => setSafetyFor({ id: currentMatch.id, firstName: first })} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Report or block ${first}`}>
          <Ionicons name="shield-outline" size={19} color={colors.faint} />
        </Pressable>
      </View>
      <View style={s.card}>
        <Portrait
          id={currentMatch.id}
          gender={currentMatch.gender}
          photo={currentMatch.photos?.[0] ?? currentMatch.photoUrl}
          size={cardWidth}
          aspect={1.05}
          style={{ borderRadius: 0 }}
        />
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
        <Text style={[type.eyebrow, { marginBottom: space.sm }]}>{match.why?.[currentMatch.id] ? `Why we picked ${first}` : "Why we think you'll click"}</Text>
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
              return `${ages}the closest person to you today.`;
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

      <Text style={[type.small, { marginTop: space.xl, textAlign: 'center' }]}>No rush. {first} stays until one of you moves on. Your conversation is in the Chat tab.</Text>
      <Button title="Not for me" variant="ghost" onPress={() => setLetGo(true)} style={{ marginTop: space.sm }} />
      {earlier}
    </Screen>
  );
}

function PastMatches({ people }: { people: Profile[] }) {
  return (
    <View style={{ marginTop: space.xxl }}>
      <Text style={[type.eyebrow, { marginBottom: space.xs }]}>Earlier matches</Text>
      <Text style={[type.small, { marginBottom: space.md }]}>People you've met here before. They won't come up again.</Text>
      <View style={s.pastList}>
        {people.map((p, i) => (
          <View key={p.id} style={[s.pastRow, i > 0 && s.pastDivider]}>
            <Portrait id={p.id} gender={p.gender} photo={p.photos?.[0] ?? p.photoUrl} size={44} shape="square" />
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
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.md },
  empty: { alignItems: 'center', paddingTop: space.xxl * 1.5, gap: space.lg, paddingHorizontal: space.md },
  emptyText: { textAlign: 'center', color: colors.muted },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', ...shadow, borderColor: colors.goldLine },
  cardBody: { padding: space.xl },
  why: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.xl, marginTop: space.lg, borderWidth: 1, borderColor: colors.goldLine },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.lg },
  fact: { backgroundColor: colors.card, borderRadius: radius.sm, paddingHorizontal: space.md + 2, paddingVertical: 7, borderWidth: 1, borderColor: colors.border },
  factShared: { backgroundColor: colors.primarySoft, borderColor: colors.goldLine },
  factText: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
  pastList: { backgroundColor: colors.card, borderRadius: radius.lg, ...shadow },
  pastRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  pastDivider: { borderTopWidth: 1, borderTopColor: colors.border },
});
