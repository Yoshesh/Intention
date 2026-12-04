import { Stack } from 'expo-router';

import { stackScreenOptions } from '../../theme/navigation';

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{ ...stackScreenOptions, title: '' }}
    />
  );
}
