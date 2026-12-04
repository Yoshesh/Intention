/**
 * Intention's look: black and gold, like a night out somewhere nice.
 * Warm near-black for the room, antique gold for the one accent, ivory for words.
 * A sharp classical serif for anything that speaks to you, a friendly sans for the rest,
 * so it feels special without feeling formal.
 */
export const colors = {
  bg: '#0C0B09',
  card: '#17140F',
  ink: '#F2EBDD',
  muted: '#A99F8C',
  faint: '#6F675A',
  border: '#2E281D',
  primary: '#D4AF6A',
  primaryText: '#16120A',
  primarySoft: '#2A2316',
  sage: '#A8BC93',
  sageSoft: '#1B2118',
  danger: '#E79482',
  success: '#A8BC93',
  shadow: 'rgba(0, 0, 0, 0.5)',
  gold: '#D4AF6A',
  goldDeep: '#A9863F',
  goldLine: '#4A3D24',
};

export const fonts = {
  /** The INTENTION wordmark only: engraved capitals, used sparingly. */
  display: 'Cinzel_600SemiBold',
  serif: 'CormorantGaramond_600SemiBold',
  serifRegular: 'CormorantGaramond_500Medium',
  serifItalic: 'CormorantGaramond_500Medium_Italic',
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
  sansBold: 'DMSans_700Bold',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 36 };

export const radius = { sm: 8, md: 14, lg: 20, pill: 999 };

// Cormorant has a small x-height, so serif sizes run a little larger than a sans would.
export const type = {
  display: { fontFamily: fonts.serif, fontSize: 44, lineHeight: 50, color: colors.ink, letterSpacing: -0.2 },
  title: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 40, color: colors.ink, letterSpacing: 0 },
  heading: { fontFamily: fonts.sansMedium, fontSize: 17, lineHeight: 23, color: colors.ink },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 23, color: colors.ink },
  small: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.muted },
  /** A question or label above a group of choices: sentence case, never shouty. */
  label: { fontFamily: fonts.sansMedium, fontSize: 16, lineHeight: 22, color: colors.ink },
  quote: { fontFamily: fonts.serifItalic, fontSize: 21, lineHeight: 28, color: colors.ink },
};

export const shadow = {
  shadowColor: '#000000',
  shadowOpacity: 0.45,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 3,
  borderWidth: 1,
  borderColor: '#2A2419',
};
