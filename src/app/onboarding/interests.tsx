import { Text } from 'react-native';

import { StepScaffold } from '../../components/StepScaffold';
import { MultiChipGroup, Section } from '../../components/ui';
import { INTEREST_GROUPS, MAX_INTERESTS, MIN_INTERESTS } from '../../lib/options';
import { useDraft } from '../../state/Draft';
import { colors, space, type } from '../../theme';

export default function InterestsStep() {
  const { draft, update } = useDraft();
  const count = draft.interests.length;

  return (
    <StepScaffold
      step="interests"
      title="What lights you up?"
      subtitle={`Pick anywhere from ${MIN_INTERESTS} to ${MAX_INTERESTS}. Shared loves make the best first conversations.`}
    >
      <Text style={[type.small, { color: count >= MIN_INTERESTS ? colors.sage : colors.muted, marginBottom: space.lg }]}>
        {count === 0 ? 'Nothing picked yet' : count < MIN_INTERESTS ? `${count} picked, a couple more?` : `${count} picked, lovely`}
      </Text>
      {INTEREST_GROUPS.map((group) => (
        <Section key={group.title} label={group.title}>
          <MultiChipGroup
            options={group.items.map((i) => ({ value: i, label: i }))}
            // Each group edits only its own items, but the cap applies across all groups.
            value={draft.interests.filter((i) => group.items.includes(i))}
            max={MAX_INTERESTS - (count - draft.interests.filter((i) => group.items.includes(i)).length)}
            onChange={(sel) =>
              update((d) => ({ interests: [...d.interests.filter((i) => !group.items.includes(i)), ...sel] }))
            }
          />
        </Section>
      ))}
    </StepScaffold>
  );
}
