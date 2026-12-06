import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { useAppState } from '../state/AppState';
import { apiEnabled } from './api';

// While the app is open, still show the banner (a new message, today's match).
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/**
 * Asks for notification permission once the member is set up, sends this phone's push token to the
 * server, and opens the right tab when a notification is tapped.
 *
 * The server sends: today's match, new messages, and a nudge when a conversation goes quiet.
 * Needs a development or store build with an EAS project ID (Expo Go on Android can't receive pushes).
 */
export function usePushNotifications(enabled: boolean): void {
  const { registerPushToken } = useAppState();
  // The app state's functions change on every update; only a change in `enabled` should re-run this.
  const register = useRef(registerPushToken);
  register.current = registerPushToken;
  const tapped = Notifications.useLastNotificationResponse();

  useEffect(() => {
    if (!enabled || !apiEnabled || !Device.isDevice) return;
    let cancelled = false;
    (async () => {
      try {
        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('default', { name: 'Matches and messages', importance: Notifications.AndroidImportance.HIGH });
        }
        let { status } = await Notifications.getPermissionsAsync();
        if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
        if (status !== 'granted' || cancelled) return;
        const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
        if (!projectId) return; // Not built with EAS yet: no way to get a token.
        const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
        if (!cancelled) await register.current(data);
      } catch {
        // Notifications are a nice-to-have: the app works without them.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  useEffect(() => {
    const screen = tapped?.notification.request.content.data?.screen;
    if (screen === 'matches' || screen === 'chat') router.navigate(`/${screen}`);
  }, [tapped]);
}
