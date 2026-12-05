import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Extends app.json. When Google client IDs are set, the app also answers to each one's reversed
 * scheme (com.googleusercontent.apps.<id>), which is where Google sends native sign-ins back to.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const googleSchemes = [process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID, process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID]
    .map((id) => id?.trim())
    .filter((id): id is string => !!id)
    .map((id) => id.split('.').reverse().join('.'));
  const base = Array.isArray(config.scheme) ? config.scheme : config.scheme ? [config.scheme] : [];
  return {
    ...(config as ExpoConfig),
    scheme: googleSchemes.length ? [...new Set([...base, ...googleSchemes])] : config.scheme,
  };
};
