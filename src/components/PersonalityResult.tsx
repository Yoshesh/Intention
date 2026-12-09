import { StyleSheet, Text, View } from 'react-native';

import { shownScore, TRAIT_INFO, TRAITS, type Personality } from '../lib/personality';
import { colors, fonts, radius, space, type } from '../theme';

/** The five OCEAN traits as gold bars, each with the words for its two ends. */
export function PersonalityResult({ personality }: { personality: Personality }) {
  return (
    <View style={{ gap: space.lg }}>
      {TRAITS.map((t) => {
        const info = TRAIT_INFO[t];
        const score = shownScore(personality, t);
        // For steadiness the ends swap: low neuroticism (high steadiness) is "Calm".
        const [low, high] = t === 'neuroticism' ? [info.high, info.low] : [info.low, info.high];
        return (
          <View key={t} accessibilityLabel={`${info.name}: ${score} out of 100`}>
            <View style={s.row}>
              <Text style={s.name}>{info.name}</Text>
              <Text style={s.score}>{score}</Text>
            </View>
            <View style={s.track}>
              <View style={[s.fill, { width: `${Math.max(3, score)}%` }]} />
            </View>
            <View style={s.row}>
              <Text style={s.end}>{low}</Text>
              <Text style={s.end}>{high}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  name: { ...type.heading },
  score: { fontFamily: fonts.sansBold, fontSize: 14, color: colors.gold },
  track: { height: 4, borderRadius: radius.pill, backgroundColor: colors.border, marginVertical: 6, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.gold },
  end: { ...type.small, fontSize: 12, color: colors.faint },
});
