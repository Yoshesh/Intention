import { Text, View } from 'react-native';

import { colors, fonts, radius, space } from '../theme';

/** Shown next to members who passed the live-selfie check. */
export function VerifiedBadge({ small }: { small?: boolean }) {
  return (
    <View
      accessibilityLabel="Verified with a selfie"
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: colors.sageSoft, borderRadius: radius.pill, paddingHorizontal: small ? space.sm : space.md, paddingVertical: small ? 2 : 4 }}
    >
      <Text style={{ color: colors.sage, fontFamily: fonts.sansBold, fontSize: small ? 11 : 13 }}>✓</Text>
      <Text style={{ color: colors.sage, fontFamily: fonts.sansMedium, fontSize: small ? 11 : 13 }}>Verified</Text>
    </View>
  );
}
