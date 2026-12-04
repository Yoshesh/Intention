import { Redirect, Stack } from 'expo-router';

import { useAppState } from '../../state/AppState';
import { stackScreenOptions } from '../../theme/navigation';

export default function MainLayout() {
  const { ready, account, profile } = useAppState();
  if (ready && (!account || !profile)) return <Redirect href="/" />;

  return (
    <Stack
      screenOptions={stackScreenOptions}
    >
      <Stack.Screen name="match" options={{ title: 'Today' }} />
      <Stack.Screen name="chat" options={{ title: '' }} />
      <Stack.Screen name="preferences" options={{ title: 'Your profile' }} />
    </Stack>
  );
}
