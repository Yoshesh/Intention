import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useAppState } from '../state/AppState';
import { colors } from '../theme';

/** Sends people to the right place: sign in → set up profile → today's match. */
export default function Index() {
  const { ready, account, profile } = useAppState();

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (!account) return <Redirect href="/sign-in" />;
  if (!profile) return <Redirect href="/onboarding/about" />;
  return <Redirect href="/matches" />;
}
