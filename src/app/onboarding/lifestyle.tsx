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
    <StepScaffold step="lifestyle" title="How do you like to live?" subtitle="The everyday stuff that makes life together easy.">
      <Section label="Do you want kids someday?">
        <ChipGroup options={KIDS} value={l.kids ?? null} onChange={set('kids')} />
      </Section>
      <Section label="What's your faith?">
        <ChipGroup options={RELIGIONS.map((r) => ({ value: r, label: r }))} value={l.religion ?? null} onChange={set('religion')} />
      </Section>
      <Section label="How much does faith matter in a partner?">
        <ChipGroup options={IMPORTANCE} value={l.religionImportance ?? null} onChange={set('religionImportance')} />
      </Section>
      <Section label="Do you drink?">
        <ChipGroup options={FREQUENCIES} value={l.drinking ?? null} onChange={set('drinking')} />
      </Section>
      <Section label="Do you smoke?">
        <ChipGroup options={FREQUENCIES} value={l.smoking ?? null} onChange={set('smoking')} />
      </Section>
      <Section label="How often do you move your body?">
        <ChipGroup options={EXERCISE} value={l.exercise ?? null} onChange={set('exercise')} />
      </Section>
      <Section label="How do you eat?">
        <ChipGroup options={DIETS} value={l.diet ?? null} onChange={set('diet')} />
      </Section>
      <Section label="Morning person or night owl?">
        <ChipGroup options={SCHEDULES} value={l.schedule ?? null} onChange={set('schedule')} />
      </Section>

      <Section label="What really matters to you?" hint="We'll never match you with anyone who doesn't fit these.">
        <Toggle label="I'd rather they didn't smoke" value={db.smoking} onChange={setDealBreaker('smoking')} />
        <Toggle label="We should agree on kids" value={db.kidsMismatch} onChange={setDealBreaker('kidsMismatch')} />
        <Toggle label="We should share a faith" value={db.religionMismatch} onChange={setDealBreaker('religionMismatch')} />
      </Section>
    </StepScaffold>
  );
}
