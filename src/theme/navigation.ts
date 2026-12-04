import { colors, fonts } from './index';

/** Shared header look for every stack. */
export const stackScreenOptions = {
  headerStyle: { backgroundColor: colors.bg },
  headerShadowVisible: false,
  headerTintColor: colors.primary,
  headerTitleStyle: { color: colors.ink, fontFamily: fonts.serif, fontSize: 20 },
  contentStyle: { backgroundColor: colors.bg },
  headerBackButtonDisplayMode: 'minimal' as const,
};
