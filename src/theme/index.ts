/**
 * Intention's look: black and gold, like a private members' club.
 * Near-black for the room, one rich gold for accents and hairline trims, ivory for words.
 * Softly rounded corners and thin gold rules instead of heavy, filled shapes; engraved capitals
 * for titles, a classical serif for anything that speaks to you, a clean sans for the rest.
 */
export const colors = {
  bg: '#050504',
  card: '#0E0D0B',
  ink: '#F8F3E9',
  muted: '#B5AA94',
  faint: '#6F6754',
  border: '#2A2418',
  primary: '#E8B23A',
  primaryText: '#120D03',
  primarySoft: '#1E1709',
  sage: '#3FCB8B',
  sageSoft: '#0B1A14',
  danger: '#FF6A55',
  success: '#3FCB8B',
  shadow: 'rgba(0, 0, 0, 0.6)',
  gold: '#E8B23A',
  goldDeep: '#B9832A',
  goldLine: '#6B5120',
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

/** Softly rounded corners: tailored and clean, but never hard-edged or bubbly. */
export const radius = { sm: 8, md: 12, lg: 18, pill: 999 };

// Cormorant has a small x-height, so serif sizes run a little larger than a sans would.
export const type = {
  display: { fontFamily: fonts.serif, fontSize: 44, lineHeight: 50, color: colors.ink, letterSpacing: -0.2 },
  title: { fontFamily: fonts.serif, fontSize: 34, lineHeight: 40, color: colors.ink, letterSpacing: 0.2 },
  /** Screen headers: engraved, tracked-out capitals. */
  header: { fontFamily: fonts.display, fontSize: 15, letterSpacing: 3.5, color: colors.gold, textTransform: 'uppercase' as const },
  heading: { fontFamily: fonts.sansMedium, fontSize: 17, lineHeight: 23, color: colors.ink },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 23, color: colors.ink },
  small: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.muted },
  /** A question or label above a group of choices: sentence case, never shouty. */
  label: { fontFamily: fonts.sansMedium, fontSize: 16, lineHeight: 22, color: colors.ink },
  /** A small, tracked-out capital label above a section: crisp, editorial. */
  eyebrow: { fontFamily: fonts.sansBold, fontSize: 11, lineHeight: 16, letterSpacing: 2.4, color: colors.gold, textTransform: 'uppercase' as const },
  quote: { fontFamily: fonts.serifItalic, fontSize: 21, lineHeight: 28, color: colors.ink },
};

/** Raised surfaces get a thin gold-bronze edge rather than a soft drop shadow. */
export const shadow = {
  shadowColor: '#000000',
  shadowOpacity: 0,
  shadowRadius: 0,
  shadowOffset: { width: 0, height: 0 },
  elevation: 0,
  borderWidth: 1,
  borderColor: '#2E2717',
};
