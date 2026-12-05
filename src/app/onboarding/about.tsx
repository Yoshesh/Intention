import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { StepScaffold } from '../../components/StepScaffold';
import { ChipGroup, Field, MultiChipGroup, Section, Toggle, styles as ui } from '../../components/ui';
import { listToSeeking, seekingToList } from '../../lib/types';
import { useDraft } from '../../state/Draft';
import { colors, radius, space, type } from '../../theme';

const GENDERS = [
  { value: 'woman' as const, label: 'Woman' },
  { value: 'man' as const, label: 'Man' },
];
const SEEKING = [
  { value: 'man' as const, label: 'Men' },
  { value: 'woman' as const, label: 'Women' },
];

export default function About() {
  const { draft, update } = useDraft();
  const [y0, m0, d0] = draft.birthdate ? draft.birthdate.split('-') : ['', '', ''];
  const [dob, setDob] = useState({ y: y0, m: m0, d: d0 });

  const setPart = (part: 'y' | 'm' | 'd', raw: string) => {
    const next = { ...dob, [part]: raw.replace(/\D/g, '') };
    setDob(next);
    update({ birthdate: next.y.length === 4 && next.m && next.d ? `${next.y}-${next.m.padStart(2, '0')}-${next.d.padStart(2, '0')}` : '' });
  };

  return (
    <StepScaffold step="about" title="First, a little about you" subtitle="Just the basics. You can change these any time.">
      <Field
        label="What should we call you?"
        value={draft.firstName}
        onChangeText={(firstName) => update({ firstName })}
        autoComplete="given-name"
        textContentType="givenName"
        placeholder="First name"
      />

      <Section label="When's your birthday?" hint="Only your age shows on your profile.">
        <View style={s.dobRow}>
          <DobInput placeholder="MM" value={dob.m} max={2} onChange={(v) => setPart('m', v)} />
          <DobInput placeholder="DD" value={dob.d} max={2} onChange={(v) => setPart('d', v)} />
          <DobInput placeholder="YYYY" value={dob.y} max={4} onChange={(v) => setPart('y', v)} wide />
        </View>
      </Section>

      <Section label="I'm a">
        <ChipGroup options={GENDERS} value={draft.gender} onChange={(gender) => update({ gender })} />
      </Section>

      <Section label="I'd like to meet" hint="Pick one or both.">
        <MultiChipGroup
          options={SEEKING}
          value={seekingToList(draft.preferences.seeking)}
          onChange={(list) => update((d) => ({ preferences: { ...d.preferences, seeking: listToSeeking(list) } }))}
        />
      </Section>

      <Field
        label="Anything you'd like them to know?"
        value={draft.bio}
        onChangeText={(bio) => update({ bio })}
        placeholder="Optional. What does a good Sunday look like for you?"
        multiline
        maxLength={240}
        style={{ minHeight: 96, paddingTop: 14, textAlignVertical: 'top' }}
      />

      <View style={s.pledge}>
        <Text style={[type.quote, { marginBottom: space.xs }]}>Here for something real?</Text>
        <Text style={[type.small, { marginBottom: space.sm }]}>
          Everyone on Intention is looking for a lasting relationship, so you'll always know where you stand.
        </Text>
        <Toggle
          label="I'm here for real connections"
          value={draft.seriousCommitment}
          onChange={(seriousCommitment) => update({ seriousCommitment })}
        />
      </View>
    </StepScaffold>
  );
}

function DobInput({ value, onChange, placeholder, max, wide }: { value: string; onChange: (v: string) => void; placeholder: string; max: number; wide?: boolean }) {
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      keyboardType="number-pad"
      maxLength={max}
      accessibilityLabel={placeholder === 'YYYY' ? 'Birth year' : placeholder === 'MM' ? 'Birth month' : 'Birth day'}
      style={[ui.input, { width: wide ? 112 : 76, textAlign: 'center' }]}
    />
  );
}

const s = StyleSheet.create({
  dobRow: { flexDirection: 'row', gap: space.sm },
  pledge: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.xl, borderWidth: 1, borderColor: colors.goldLine },
});
