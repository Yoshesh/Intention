import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, type } from '../../../theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

function icon(on: IconName, off: IconName) {
  return ({ focused, color, size }: { focused: boolean; color: ColorValue; size: number }) => (
    <Ionicons name={focused ? on : off} color={color as string} size={size - 1} />
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        headerTitleStyle: { ...type.header },
        sceneStyle: { backgroundColor: colors.bg },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.faint,
        tabBarLabelStyle: { fontFamily: fonts.sansBold, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase' },
        tabBarStyle: { backgroundColor: '#000000', borderTopColor: colors.goldLine, borderTopWidth: 1, height: 70 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom + 6 },
      }}
    >
      <Tabs.Screen name="matches" options={{ title: 'Matches', tabBarIcon: icon('heart', 'heart-outline') }} />
      <Tabs.Screen name="chat" options={{ title: 'Chat', tabBarIcon: icon('chatbubbles', 'chatbubbles-outline') }} />
      <Tabs.Screen name="tips" options={{ title: 'Tips', tabBarIcon: icon('sparkles', 'sparkles-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('person-circle', 'person-circle-outline') }} />
    </Tabs>
  );
}
