import { router, Stack } from 'expo-router';
import { Pressable, Text } from 'react-native';

import { useAppState } from '../../state/AppState';
import { colors, fonts, space } from '../../theme';
import { stackScreenOptions } from '../../theme/navigation';

export default function OnboardingLayout() {
  const { signOut } = useAppState();
  return (
    <Stack
      screenOptions={{
        ...stackScreenOptions,
        title: '',
        headerRight: () => (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            style={{ paddingHorizontal: space.lg }}
            onPress={async () => {
              await signOut();
              router.replace('/sign-in');
            }}
          >
            <Text style={{ color: colors.muted, fontFamily: fonts.sansMedium, fontSize: 15 }}>Start over</Text>
          </Pressable>
        ),
      }}
    />
  );
}
