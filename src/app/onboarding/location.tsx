import * as ExpoLocation from 'expo-location';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { StepScaffold } from '../../components/StepScaffold';
import { Button, ChipGroup, Section } from '../../components/ui';
import { CITIES, DISTANCES_KM } from '../../lib/options';
import { useDraft } from '../../state/Draft';
import { colors, space, type } from '../../theme';

export default function LocationStep() {
  const { draft, update } = useDraft();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const useGps = async () => {
    setBusy(true);
    setNote(null);
    try {
      const { status } = await ExpoLocation.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setNote('Location permission was not granted. Pick your city below instead.');
        return;
      }
      const pos = await ExpoLocation.getCurrentPositionAsync({ accuracy: ExpoLocation.Accuracy.Low });
      // Round to ~1 km so we never store a precise home address.
      const latitude = Math.round(pos.coords.latitude * 100) / 100;
      const longitude = Math.round(pos.coords.longitude * 100) / 100;
      let city = 'Current location';
      try {
        const [place] = await ExpoLocation.reverseGeocodeAsync({ latitude, longitude });
        city = place?.city ?? place?.subregion ?? place?.region ?? city;
      } catch {
        // Reverse geocoding is best-effort.
      }
      update({ location: { city, latitude, longitude } });
    } catch {
      setNote("We couldn't get your location. Pick your city below instead.");
    } finally {
      setBusy(false);
    }
  };

  const cityOptions = CITIES.map((c) => ({ value: c.city, label: c.city }));
  const selectedCity = draft.location?.city ?? null;

  return (
    <StepScaffold step="location" title="Where are you?" subtitle="We only match you with people close enough to actually meet.">
      <View style={{ marginBottom: space.xl }}>
      <Button title={busy ? 'Locating…' : 'Use my current location'} variant="secondary" onPress={useGps} disabled={busy} />
      {draft.location ? (
        <Text style={[type.body, { marginTop: space.md, color: colors.success }]}>📍 {draft.location.city}</Text>
      ) : null}
      {note ? <Text style={[type.small, { marginTop: space.md }]}>{note}</Text> : null}
      </View>

      <Section label="Or choose your city">
        <ChipGroup
          options={cityOptions}
          value={cityOptions.some((c) => c.value === selectedCity) ? selectedCity : null}
          onChange={(name) => update({ location: CITIES.find((c) => c.city === name)! })}
        />
      </Section>

      <Section label="How far would you go?" hint="Maximum distance to your match.">
        <ChipGroup
          options={DISTANCES_KM.map((km) => ({ value: km, label: `${km} km` }))}
          value={draft.preferences.maxDistanceKm}
          onChange={(maxDistanceKm) => update((d) => ({ preferences: { ...d.preferences, maxDistanceKm } }))}
        />
      </Section>
    </StepScaffold>
  );
}
