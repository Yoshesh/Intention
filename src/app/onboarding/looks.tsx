import { useEffect } from 'react';
import { Text } from 'react-native';

import { StepScaffold } from '../../components/StepScaffold';
import { Card, ChipGroup, MultiChipGroup, Section, SliderRow } from '../../components/ui';
import { suggestedHeightRange } from '../../lib/heights';
import { BODY_TYPES, cmToFeetInches } from '../../lib/options';
import { useDraft, withSuggestedHeightRange } from '../../state/Draft';
import { space, type } from '../../theme';

const fmt = (cm: number) => `${cmToFeetInches(cm)} · ${cm} cm`;

export default function LooksStep() {
  const { draft, update } = useDraft();
  const p = draft.preferences;
  // Moving a height slider means they've picked their own range: stop suggesting one.
  const setPref = (patch: Partial<typeof p>) =>
    update((d) => ({ preferences: { ...d.preferences, ...patch }, heightRangeChosen: true }));

  // Start "their height" around the local average instead of a vague 150–200 cm.
  useEffect(() => {
    update((d) => withSuggestedHeightRange(d));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.seeking, draft.location?.latitude, draft.location?.longitude, draft.location?.country]);

  const local = p.seeking ? suggestedHeightRange(p.seeking, draft.location) : null;
  const who = p.seeking === 'woman' ? 'woman' : 'man';

  return (
    <StepScaffold step="looks" title="And who catches your eye?" subtitle="Attraction matters too. A little about you, then your type.">
      <Section label="How tall are you?">
        <Card>
          <SliderRow
            label="Height"
            value={draft.looks.heightCm}
            min={140}
            max={215}
            format={fmt}
            onChange={(heightCm) => update((d) => ({ looks: { ...d.looks, heightCm } }))}
          />
        </Card>
      </Section>
      <Section label="How would you describe your build?">
        <ChipGroup
          options={BODY_TYPES}
          value={draft.looks.bodyType}
          onChange={(bodyType) => update((d) => ({ looks: { ...d.looks, bodyType } }))}
        />
      </Section>

      <Section
        label="Their height"
        hint={
          local
            ? `The average ${who}${local.where ? ` in ${local.where}` : ''} is ${cmToFeetInches(local.average)} (${local.average} cm). ${draft.heightRangeChosen ? '' : ' We started you around there. Move it however you like.'}`
            : undefined
        }
      >
        <Card>
          <SliderRow label="From" value={p.minHeightCm} min={140} max={215} format={fmt} onChange={(v) => setPref({ minHeightCm: Math.min(v, p.maxHeightCm) })} />
          <SliderRow label="To" value={p.maxHeightCm} min={140} max={215} format={fmt} onChange={(v) => setPref({ maxHeightCm: Math.max(v, p.minHeightCm) })} />
        </Card>
        {draft.heightRangeChosen && local && (p.minHeightCm !== local.minHeightCm || p.maxHeightCm !== local.maxHeightCm) ? (
          <Text
            style={[type.small, { marginTop: space.sm, textDecorationLine: 'underline' }]}
            accessibilityRole="button"
            onPress={() =>
              update((d) => ({ preferences: { ...d.preferences, minHeightCm: local.minHeightCm, maxHeightCm: local.maxHeightCm }, heightRangeChosen: false }))
            }
          >
            Reset to {cmToFeetInches(local.minHeightCm)} – {cmToFeetInches(local.maxHeightCm)}
          </Text>
        ) : null}
      </Section>
      <Section label="Builds you're drawn to" hint="Optional. Leave these empty if it doesn't matter to you.">
        <MultiChipGroup options={BODY_TYPES} value={p.bodyTypes} onChange={(bodyTypes) => update((d) => ({ preferences: { ...d.preferences, bodyTypes } }))} />
      </Section>
    </StepScaffold>
  );
}
