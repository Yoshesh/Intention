import { Text } from 'react-native';

import { StepScaffold } from '../../components/StepScaffold';
import { Card, SliderRow } from '../../components/ui';
import { ageOn } from '../../lib/matching';
import { MAX_AGE, MIN_AGE } from '../../lib/options';
import { useDraft } from '../../state/Draft';
import { colors, space, type } from '../../theme';

export default function AgeStep() {
  const { draft, update } = useDraft();
  const { minAge, maxAge } = draft.preferences;
  const setPref = (patch: { minAge?: number; maxAge?: number }) =>
    update((d) => ({ preferences: { ...d.preferences, ...patch } }));
  const myAge = draft.birthdate ? ageOn(draft.birthdate) : null;

  return (
    <StepScaffold step="age" title="What ages feel right?" subtitle="We'll also check they'd be happy to meet someone your age.">
      <Card>
        <Text style={[type.title, { textAlign: 'center', marginBottom: space.sm, color: colors.primary }]}>
          {minAge} to {maxAge}
        </Text>
        <SliderRow label="From" value={minAge} min={MIN_AGE} max={MAX_AGE} onChange={(v) => setPref({ minAge: Math.min(v, maxAge) })} />
        <SliderRow label="To" value={maxAge} min={MIN_AGE} max={MAX_AGE} onChange={(v) => setPref({ maxAge: Math.max(v, minAge) })} />
      </Card>
      {myAge !== null ? (
        <Text style={[type.small, { marginTop: space.lg, textAlign: 'center' }]}>We started this around your age ({myAge}). Move it however you like.</Text>
      ) : null}
    </StepScaffold>
  );
}
