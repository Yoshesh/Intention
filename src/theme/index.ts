export const colors = {
  bg: '#F6F1EA',
  card: '#FFFDF9',
  ink: '#1F1A24',
  muted: '#6E6470',
  border: '#E2D8CF',
  primary: '#7A1F3D',
  primaryText: '#FFFFFF',
  primarySoft: '#F1DDE2',
  danger: '#B3261E',
  success: '#2E6B4F',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const radius = { sm: 8, md: 14, lg: 22, pill: 999 };

export const type = {
  display: { fontSize: 34, fontWeight: '700' as const, color: colors.ink, letterSpacing: -0.5 },
  title: { fontSize: 26, fontWeight: '700' as const, color: colors.ink },
  heading: { fontSize: 17, fontWeight: '600' as const, color: colors.ink },
  body: { fontSize: 16, color: colors.ink, lineHeight: 22 },
  small: { fontSize: 14, color: colors.muted, lineHeight: 19 },
  label: { fontSize: 13, fontWeight: '600' as const, color: colors.muted, letterSpacing: 0.6, textTransform: 'uppercase' as const },
};
