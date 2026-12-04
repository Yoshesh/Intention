import { Text } from 'react-native';

import { StepScaffold } from '../../components/StepScaffold';
import { Card, Stepper } from '../../components/ui';
import { ageOn } from '../../lib/matching';
import { MAX_AGE, MIN_AGE } from '../../lib/options';
import { useDraft } from '../../state/Draft';
import { space, type } from '../../theme';

export default function AgeStep() {
  const { draft, update } = useDraft();
  const { minAge, maxAge } = draft.preferences;
  const setPref = (patch: { minAge?: number; maxAge?: number }) =>
    update((d) => ({ preferences: { ...d.preferences, ...patch } }));
  const myAge = draft.birthdate ? ageOn(draft.birthdate) : null;

  return (
    <StepScaffold step="age" title="What age range?" subtitle="You'll only be matched with people in this range — and who'd want someone your age too.">
      <Card>
        <Text style={[type.title, { textAlign: 'center', marginBottom: space.lg }]}>
          {minAge} – {maxAge}
        </Text>
        <Stepper label="Youngest" value={minAge} min={MIN_AGE} max={maxAge} onChange={(v) => setPref({ minAge: v })} />
        <Stepper label="Oldest" value={maxAge} min={minAge} max={MAX_AGE} onChange={(v) => setPref({ maxAge: v })} />
      </Card>
      {myAge !== null ? <Text style={[type.small, { marginTop: space.lg, textAlign: 'center' }]}>You are {myAge}.</Text> : null}
    </StepScaffold>
  );
}
