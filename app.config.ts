import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Extends app.json. When an iOS Google client ID is set, adds Google's native sign-in plugin with
 * that ID's reversed URL scheme (com.googleusercontent.apps.<id>), which iOS needs to return to the app.
 * Android needs no config here: Google matches it by package name and signing certificate.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  const plugins = [...(config.plugins ?? [])];
  if (iosClientId) {
    plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme: iosClientId.split('.').reverse().join('.') }]);
  }
  return { ...(config as ExpoConfig), plugins };
};
