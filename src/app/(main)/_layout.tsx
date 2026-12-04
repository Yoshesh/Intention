import { Redirect, Stack } from 'expo-router';

import { useAppState } from '../../state/AppState';
import { colors } from '../../theme';

export default function MainLayout() {
  const { ready, account, profile } = useAppState();
  if (ready && (!account || !profile)) return <Redirect href="/" />;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.ink },
        contentStyle: { backgroundColor: colors.bg },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen name="match" options={{ title: 'Today' }} />
      <Stack.Screen name="chat" options={{ title: 'Conversation' }} />
      <Stack.Screen name="preferences" options={{ title: 'Preferences' }} />
    </Stack>
  );
}
