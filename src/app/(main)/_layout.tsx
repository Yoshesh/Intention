import { Redirect, Stack } from 'expo-router';

import { MovedOnNotice } from '../../components/MovedOnNotice';
import { useLocationTracker } from '../../lib/useLocationTracker';
import { usePushNotifications } from '../../lib/usePushNotifications';
import { useAppState } from '../../state/AppState';
import { stackScreenOptions } from '../../theme/navigation';

export default function MainLayout() {
  const { ready, account, profile } = useAppState();
  useLocationTracker();
  usePushNotifications(ready && !!account && !!profile);
  if (ready && (!account || !profile)) return <Redirect href="/" />;

  return (
    <>
      <Stack screenOptions={stackScreenOptions}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
      <MovedOnNotice />
    </>
  );
}
