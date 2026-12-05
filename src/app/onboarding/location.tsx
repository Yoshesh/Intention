import { useState } from 'react';
import { Linking, Platform, Pressable, Text, View } from 'react-native';

import { StepScaffold } from '../../components/StepScaffold';
import { Button, ChipGroup, Section } from '../../components/ui';
import { DEMO_MODE } from '../../data/demoPool';
import { readCurrentLocation, UNKNOWN_PLACE } from '../../lib/locationTracker';
import { CITIES, DISTANCES_KM } from '../../lib/options';
import { useDraft } from '../../state/Draft';
import { colors, fonts, radius, space, type } from '../../theme';

/**
 * Location always comes from the phone's GPS: members can't type or pick a place, so everyone
 * is really where they say they are. It is rounded to about 1 km and refreshed each time the
 * app opens; matches only ever see the city and a rough distance.
 */
export default function LocationStep() {
  const { draft, update } = useDraft();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<'denied' | 'failed' | null>(null);

  const locate = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const location = await readCurrentLocation({ ask: true });
      if (location) update({ location });
      else setProblem('denied');
    } catch {
      setProblem('failed');
    } finally {
      setBusy(false);
    }
  };

  // The web preview may not be allowed to read location at all. Demo only: never in the phone app.
  const previewFallback = DEMO_MODE && Platform.OS === 'web' && problem;

  return (
    <StepScaffold step="location" title="Where are you?" subtitle="We use your phone's real location to find someone close enough to meet for coffee.">
      <View style={{ marginBottom: space.xl }}>
        {draft.location ? (
          <View style={{ backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, marginBottom: space.md, borderLeftWidth: 2, borderLeftColor: colors.gold }}>
            <Text style={[type.heading, { color: colors.sage, textAlign: 'center' }]}>{draft.location.city === UNKNOWN_PLACE ? 'Got your location' : `You're in ${draft.location.city}`}</Text>
            <Text style={[type.small, { textAlign: 'center', marginTop: 2 }]}>We'll keep this up to date each time you open Intention.</Text>
          </View>
        ) : null}
        <Button
          title={busy ? 'Finding you…' : draft.location ? 'Check again' : 'Share my location'}
          variant={draft.location ? 'ghost' : 'soft'}
          onPress={locate}
          disabled={busy}
        />

        {problem ? (
          <Text style={[type.body, { marginTop: space.md, color: colors.danger, textAlign: 'center' }]} accessibilityRole="alert">
            {problem === 'denied'
              ? Platform.OS === 'web'
                ? 'Intention needs your real location. Allow location for this site in your browser, then try again.'
                : 'Intention needs your real location to find people near you. Allow location for Intention in Settings, then try again.'
              : "We couldn't find you just now. Check that location is on, then try again."}
          </Text>
        ) : null}
        {problem === 'denied' && Platform.OS !== 'web' ? (
          <Button title="Open Settings" variant="soft" onPress={() => Linking.openSettings()} style={{ marginTop: space.md }} />
        ) : null}

        {previewFallback ? (
          <Pressable
            onPress={() => update({ location: CITIES[0] })}
            style={{ alignSelf: 'center', padding: space.md, marginTop: space.sm }}
            accessibilityRole="button"
          >
            <Text style={{ color: colors.muted, fontFamily: fonts.sansMedium, textAlign: 'center' }}>
              Preview only: use a sample location ({CITIES[0].city})
            </Text>
          </Pressable>
        ) : null}

        <Text style={[type.small, { marginTop: space.md, textAlign: 'center' }]}>
          Only while the app is open, rounded to about 1 km. Matches only see your city and how far away you are.
        </Text>
      </View>

      <Section label="How far would you travel for a first date?">
        <ChipGroup
          options={DISTANCES_KM.map((km) => ({ value: km, label: km <= 10 ? 'Just nearby' : km >= 250 ? 'Anywhere, really' : `Up to ${km} km` }))}
          value={draft.preferences.maxDistanceKm}
          onChange={(maxDistanceKm) => update((d) => ({ preferences: { ...d.preferences, maxDistanceKm } }))}
        />
      </Section>
    </StepScaffold>
  );
}
