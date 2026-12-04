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
      title="What do you love doing?"
      subtitle={`Pick ${MIN_INTERESTS} to ${MAX_INTERESTS}. Shared interests weigh heavily in your match.`}
    >
      <Text style={[type.heading, { color: count >= MIN_INTERESTS ? colors.success : colors.muted, marginBottom: space.lg }]}>
        {count} of {MAX_INTERESTS} selected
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
