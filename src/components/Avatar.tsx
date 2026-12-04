import { Image, Text, View } from 'react-native';

import { colors } from '../theme';

export function Avatar({ name, photoUrl, size = 96 }: { name: string; photoUrl?: string; size?: number }) {
  if (photoUrl) {
    return <Image source={{ uri: photoUrl }} style={{ width: size, height: size, borderRadius: size / 2 }} accessibilityIgnoresInvertColors />;
  }
  return (
    <View
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}
      accessibilityElementsHidden
    >
      <Text style={{ fontSize: size * 0.4, fontWeight: '600', color: colors.primary }}>{name.charAt(0).toUpperCase()}</Text>
    </View>
  );
}
