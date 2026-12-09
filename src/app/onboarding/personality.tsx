import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PersonalityResult } from '../../components/PersonalityResult';
import { StepScaffold } from '../../components/StepScaffold';
import { Card } from '../../components/ui';
import { ANSWER_LABELS, isComplete, QUESTIONS, scorePersonality } from '../../lib/personality';
import { useDraft } from '../../state/Draft';
import { colors, fonts, radius, space, type } from '../../theme';

/** The OCEAN (Big Five) personality test: 20 short statements, each rated 1–5. */
export default function PersonalityStep() {
  const { draft, update } = useDraft();
  const answers = draft.personalityAnswers;
  const answered = QUESTIONS.filter((q) => answers[q.id]).length;
  const done = isComplete(answers);
  const set = (id: string, value: number) => update((d) => ({ personalityAnswers: { ...d.personalityAnswers, [id]: value } }));

  return (
    <StepScaffold
      step="personality"
      title="Your personality"
      subtitle="A short Big Five (OCEAN) test. Answer as you generally are now, not as you wish to be. There are no right answers."
    >
      <Text style={[type.eyebrow, { marginBottom: space.md }]}>
        {answered} of {QUESTIONS.length} answered
      </Text>
      <View style={{ gap: space.md }}>
        {QUESTIONS.map((q, i) => (
          <View key={q.id} style={s.question}>
            <Text style={s.statement}>
              <Text style={s.number}>{i + 1}. </Text>I {q.text.charAt(0).toLowerCase() + q.text.slice(1)}
            </Text>
            <View style={s.scale} accessibilityRole="radiogroup">
              {ANSWER_LABELS.map((label, k) => {
                const value = k + 1;
                const on = answers[q.id] === value;
                return (
                  <Pressable
                    key={label}
                    onPress={() => set(q.id, value)}
                    style={[s.option, on && s.optionOn]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={label}
                    hitSlop={4}
                  >
                    <View style={[s.dot, { width: 10 + Math.abs(k - 2) * 4, height: 10 + Math.abs(k - 2) * 4 }, on && s.dotOn]} />
                  </Pressable>
                );
              })}
            </View>
            <View style={s.ends}>
              <Text style={s.endText}>Not like me</Text>
              <Text style={s.endText}>Just like me</Text>
            </View>
          </View>
        ))}
      </View>

      {done ? (
        <Card style={{ marginTop: space.xl }}>
          <Text style={[type.eyebrow, { marginBottom: space.lg }]}>Your results</Text>
          <PersonalityResult personality={scorePersonality(answers)} />
          <Text style={[type.small, { marginTop: space.lg }]}>
            Your match sees a few words for your clearest traits, never the numbers or your answers. It also helps us pick who you'll get along with.
          </Text>
        </Card>
      ) : null}
    </StepScaffold>
  );
}

const s = StyleSheet.create({
  question: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: space.lg, backgroundColor: colors.card },
  statement: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 22, color: colors.ink, marginBottom: space.md },
  number: { color: colors.gold, fontFamily: fonts.sansBold },
  scale: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  option: { flex: 1, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  optionOn: { backgroundColor: colors.primarySoft },
  dot: { borderRadius: 999, borderWidth: 1.5, borderColor: colors.goldLine },
  dotOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  endText: { ...type.small, fontSize: 11, color: colors.faint },
});
