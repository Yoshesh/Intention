import { StepScaffold } from '../../components/StepScaffold';
import { ChipGroup, Section, Toggle } from '../../components/ui';
import { DIETS, EXERCISE, FREQUENCIES, IMPORTANCE, KIDS, RELIGIONS, SCHEDULES } from '../../lib/options';
import type { Lifestyle } from '../../lib/types';
import { useDraft } from '../../state/Draft';

export default function LifestyleStep() {
  const { draft, update } = useDraft();
  const l = draft.lifestyle;
  const set = <K extends keyof Lifestyle>(key: K) => (value: Lifestyle[K]) =>
    update((d) => ({ lifestyle: { ...d.lifestyle, [key]: value } }));
  const setDealBreaker = (key: 'smoking' | 'kidsMismatch' | 'religionMismatch') => (value: boolean) =>
    update((d) => ({ preferences: { ...d.preferences, dealBreakers: { ...d.preferences.dealBreakers, [key]: value } } }));
  const db = draft.preferences.dealBreakers;

  return (
    <StepScaffold step="lifestyle" title="How do you live?" subtitle="Building a life together starts with how you spend your days.">
      <Section label="Family plans">
        <ChipGroup options={KIDS} value={l.kids ?? null} onChange={set('kids')} />
      </Section>
      <Section label="Faith">
        <ChipGroup options={RELIGIONS.map((r) => ({ value: r, label: r }))} value={l.religion ?? null} onChange={set('religion')} />
      </Section>
      <Section label="How important is faith in a partner?">
        <ChipGroup options={IMPORTANCE} value={l.religionImportance ?? null} onChange={set('religionImportance')} />
      </Section>
      <Section label="Drinking">
        <ChipGroup options={FREQUENCIES} value={l.drinking ?? null} onChange={set('drinking')} />
      </Section>
      <Section label="Smoking">
        <ChipGroup options={FREQUENCIES} value={l.smoking ?? null} onChange={set('smoking')} />
      </Section>
      <Section label="Exercise">
        <ChipGroup options={EXERCISE} value={l.exercise ?? null} onChange={set('exercise')} />
      </Section>
      <Section label="Diet">
        <ChipGroup options={DIETS} value={l.diet ?? null} onChange={set('diet')} />
      </Section>
      <Section label="Daily rhythm">
        <ChipGroup options={SCHEDULES} value={l.schedule ?? null} onChange={set('schedule')} />
      </Section>

      <Section label="Deal-breakers" hint="People who don't fit these will never be matched with you.">
        <Toggle label="They must not smoke" value={db.smoking} onChange={setDealBreaker('smoking')} />
        <Toggle label="We must agree on having kids" value={db.kidsMismatch} onChange={setDealBreaker('kidsMismatch')} />
        <Toggle label="We must share the same faith" value={db.religionMismatch} onChange={setDealBreaker('religionMismatch')} />
      </Section>
    </StepScaffold>
  );
}
