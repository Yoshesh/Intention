/**
 * Intention's look: warm, unhurried, a little handmade.
 * Oat paper background, clay for the one warm accent, sage for calm confirmations,
 * a soft serif for anything that speaks to you and a rounded sans for the rest.
 */
export const colors = {
  bg: '#FBF6F0',
  card: '#FFFFFF',
  ink: '#2E2A2B',
  muted: '#857B79',
  faint: '#B8ADA8',
  border: '#EEE4DA',
  primary: '#C4654F',
  primaryText: '#FFFFFF',
  primarySoft: '#F8E7DF',
  sage: '#6F8E75',
  sageSoft: '#E7EFE6',
  danger: '#B5483B',
  success: '#5E8065',
  shadow: 'rgba(92, 60, 45, 0.10)',
};

export const fonts = {
  serif: 'Fraunces_600SemiBold',
  serifRegular: 'Fraunces_400Regular',
  serifItalic: 'Fraunces_400Regular_Italic',
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
  sansBold: 'DMSans_700Bold',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 36 };

export const radius = { sm: 10, md: 18, lg: 28, pill: 999 };

export const type = {
  display: { fontFamily: fonts.serif, fontSize: 40, lineHeight: 46, color: colors.ink, letterSpacing: -0.5 },
  title: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 36, color: colors.ink, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.sansMedium, fontSize: 17, lineHeight: 23, color: colors.ink },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 23, color: colors.ink },
  small: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.muted },
  /** A question or label above a group of choices: sentence case, never shouty. */
  label: { fontFamily: fonts.sansMedium, fontSize: 16, lineHeight: 22, color: colors.ink },
  quote: { fontFamily: fonts.serifItalic, fontSize: 18, lineHeight: 26, color: colors.ink },
};

export const shadow = {
  shadowColor: '#5C3C2D',
  shadowOpacity: 0.08,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 3,
};
