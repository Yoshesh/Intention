import { StepScaffold } from '../../components/StepScaffold';
import { Card, ChipGroup, MultiChipGroup, Section, Stepper } from '../../components/ui';
import { BODY_TYPES, cmToFeetInches } from '../../lib/options';
import { useDraft } from '../../state/Draft';

const fmt = (cm: number) => `${cm} cm · ${cmToFeetInches(cm)}`;

export default function LooksStep() {
  const { draft, update } = useDraft();
  const p = draft.preferences;
  const setPref = (patch: Partial<typeof p>) => update((d) => ({ preferences: { ...d.preferences, ...patch } }));

  return (
    <StepScaffold step="looks" title="Looks & your type" subtitle="Attraction matters. Tell us about you, then who you're drawn to.">
      <Section label="About you">
        <Card>
          <Stepper
            label="Height"
            value={draft.looks.heightCm}
            min={140}
            max={215}
            format={fmt}
            onChange={(heightCm) => update((d) => ({ looks: { ...d.looks, heightCm } }))}
          />
        </Card>
      </Section>
      <Section label="Your build">
        <ChipGroup
          options={BODY_TYPES}
          value={draft.looks.bodyType}
          onChange={(bodyType) => update((d) => ({ looks: { ...d.looks, bodyType } }))}
        />
      </Section>

      <Section label="Their height">
        <Card>
          <Stepper label="Shortest" value={p.minHeightCm} min={140} max={p.maxHeightCm} format={fmt} onChange={(minHeightCm) => setPref({ minHeightCm })} />
          <Stepper label="Tallest" value={p.maxHeightCm} min={p.minHeightCm} max={215} format={fmt} onChange={(maxHeightCm) => setPref({ maxHeightCm })} />
        </Card>
      </Section>
      <Section label="Builds you're drawn to" hint="Leave empty if it doesn't matter to you.">
        <MultiChipGroup options={BODY_TYPES} value={p.bodyTypes} onChange={(bodyTypes) => setPref({ bodyTypes })} />
      </Section>
    </StepScaffold>
  );
}
