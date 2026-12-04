import { StepScaffold } from '../../components/StepScaffold';
import { Card, ChipGroup, MultiChipGroup, Section, SliderRow } from '../../components/ui';
import { BODY_TYPES, cmToFeetInches } from '../../lib/options';
import { useDraft } from '../../state/Draft';

const fmt = (cm: number) => `${cmToFeetInches(cm)} · ${cm} cm`;

export default function LooksStep() {
  const { draft, update } = useDraft();
  const p = draft.preferences;
  const setPref = (patch: Partial<typeof p>) => update((d) => ({ preferences: { ...d.preferences, ...patch } }));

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

      <Section label="Their height">
        <Card>
          <SliderRow label="From" value={p.minHeightCm} min={140} max={215} format={fmt} onChange={(v) => setPref({ minHeightCm: Math.min(v, p.maxHeightCm) })} />
          <SliderRow label="To" value={p.maxHeightCm} min={140} max={215} format={fmt} onChange={(v) => setPref({ maxHeightCm: Math.max(v, p.minHeightCm) })} />
        </Card>
      </Section>
      <Section label="Builds you're drawn to" hint="Optional. Leave these empty if it doesn't matter to you.">
        <MultiChipGroup options={BODY_TYPES} value={p.bodyTypes} onChange={(bodyTypes) => setPref({ bodyTypes })} />
      </Section>
    </StepScaffold>
  );
}
