import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '../../components/ui';
import { legalDocs, type LegalDocName } from '../../content/legal';
import { colors, space, type } from '../../theme';

/** The Terms of Use and Privacy Policy: /legal/terms and /legal/privacy. */
export default function LegalScreen() {
  const { doc: name } = useLocalSearchParams<{ doc: string }>();
  const doc = legalDocs[(name in legalDocs ? name : 'terms') as LegalDocName];

  return (
    <Screen>
      <Stack.Screen options={{ title: doc.title }} />
      <Text style={type.eyebrow}>Updated {doc.updated}</Text>
      <Text style={[type.body, { marginTop: space.sm, marginBottom: space.lg }]}>{doc.intro}</Text>
      {doc.sections.map((section) => (
        <View key={section.heading} style={s.section}>
          <Text style={s.heading}>{section.heading}</Text>
          {section.body.map((p) => (
            <Text key={p} style={[type.body, s.para]}>
              {p}
            </Text>
          ))}
        </View>
      ))}
    </Screen>
  );
}

const s = StyleSheet.create({
  section: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.goldLine, paddingTop: space.lg, marginBottom: space.lg },
  heading: { ...type.eyebrow, color: colors.gold, marginBottom: space.sm },
  para: { color: colors.muted, marginBottom: space.sm },
});
