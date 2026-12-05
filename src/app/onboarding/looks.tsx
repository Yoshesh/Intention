import { StepScaffold } from '../../components/StepScaffold';
import { Card, ChipGroup, Section, SliderRow } from '../../components/ui';
import { BODY_TYPES, cmToFeetInches } from '../../lib/options';
import { useDraft } from '../../state/Draft';

const fmt = (cm: number) => `${cmToFeetInches(cm)} · ${cm} cm`;

/** A little about how the member looks. Shown to their match; never a filter on who they meet. */
export default function LooksStep() {
  const { draft, update } = useDraft();

  return (
    <StepScaffold step="looks" title="Last thing: you" subtitle="A couple of facts your match will see. We don't filter anyone by them.">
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
    </StepScaffold>
  );
}
