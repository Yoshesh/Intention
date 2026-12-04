import { Redirect, Stack } from 'expo-router';

import { useLocationTracker } from '../../lib/useLocationTracker';
import { useAppState } from '../../state/AppState';
import { stackScreenOptions } from '../../theme/navigation';

export default function MainLayout() {
  const { ready, account, profile } = useAppState();
  useLocationTracker();
  if (ready && (!account || !profile)) return <Redirect href="/" />;

  return (
    <Stack screenOptions={stackScreenOptions}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="chat" options={{ title: '' }} />
    </Stack>
  );
}
