import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { StepScaffold } from '../../components/StepScaffold';
import { ChipGroup, Field, Section, Toggle, styles as ui } from '../../components/ui';
import { useDraft } from '../../state/Draft';
import { colors, space, type } from '../../theme';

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
    <StepScaffold step="about" title="Let's start with you" subtitle="The basics your match will see first.">
      <Field
        label="First name"
        value={draft.firstName}
        onChangeText={(firstName) => update({ firstName })}
        autoComplete="given-name"
        textContentType="givenName"
        placeholder="Your first name"
      />

      <Section label="Birthday" hint="Only your age is shown.">
        <View style={s.dobRow}>
          <DobInput placeholder="MM" value={dob.m} max={2} onChange={(v) => setPart('m', v)} />
          <DobInput placeholder="DD" value={dob.d} max={2} onChange={(v) => setPart('d', v)} />
          <DobInput placeholder="YYYY" value={dob.y} max={4} onChange={(v) => setPart('y', v)} wide />
        </View>
      </Section>

      <Section label="I am a">
        <ChipGroup options={GENDERS} value={draft.gender} onChange={(gender) => update({ gender })} />
      </Section>

      <Section label="I want to meet">
        <ChipGroup
          options={SEEKING}
          value={draft.preferences.seeking}
          onChange={(seeking) => update((d) => ({ preferences: { ...d.preferences, seeking } }))}
        />
      </Section>

      <Field
        label="A line about you (optional)"
        value={draft.bio}
        onChangeText={(bio) => update({ bio })}
        placeholder="What does a good life together look like to you?"
        multiline
        maxLength={240}
        style={{ minHeight: 96, paddingTop: 14, textAlignVertical: 'top' }}
      />

      <View style={s.pledge}>
        <Text style={[type.heading, { marginBottom: space.xs }]}>Our one rule</Text>
        <Text style={[type.small, { marginBottom: space.sm }]}>
          Intention is strictly for people looking for a serious, committed relationship.
        </Text>
        <Toggle
          label="I'm here for a serious relationship"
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
      style={[ui.input, { width: wide ? 110 : 72, textAlign: 'center' }]}
    />
  );
}

const s = StyleSheet.create({
  dobRow: { flexDirection: 'row', gap: space.sm },
  pledge: { backgroundColor: colors.primarySoft, borderRadius: 16, padding: space.lg },
});
