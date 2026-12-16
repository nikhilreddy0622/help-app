/**
 * Design tokens shared by mobile (RN) and web.
 * 2026-12 retheme (owner request): Indian market-street character. Brick red like hand-painted shop signboards,
 * warm paper neutrals, white surfaces with hairline borders. The `teal*` names are kept so screens restyle without
 * code changes; they now hold brick shades. brand (#B8432E) is 5.4:1 on white, safe for text and filled buttons.
 */
export const colors = {
  navy: '#1F1B16',
  teal: '#C9573F',
  teal700: '#B8432E',
  teal800: '#8F3322',
  tealTint: '#FBEFEA',
  tealSoft: '#F3D9CF',
  brand: '#B8432E',
  brandDeep: '#8F3322',
  accent: '#F3D9CF',
  accentSoft: '#FBEFEA',
  accentInk: '#6E2416',
  rating: '#1A8F47',
  bg: '#FFFFFF',
  card: '#FFFFFF',
  text: '#1F1B16',
  textMuted: '#7B7266',
  textSubtle: '#5E554A',
  border: '#EAE4DA',
  borderStrong: '#D9D1C4',
  divider: '#F0EBE3',
  surfaceMuted: '#F5F1EA',
  success: '#15803D',
  successBg: '#E2F6E9',
  successFg: '#14632F',
  live: '#16A34A',
  warning: '#D97706',
  warningBg: '#FDF1DC',
  warningFg: '#8A4B08',
  danger: '#C2261F',
  dangerBg: '#FDE8E7',
  infoBg: '#E7F0FB',
  infoFg: '#1D4E89',
  white: '#FFFFFF',
} as const;

/** Earthy pairs for initials avatars and small markers: soft background + matching ink. */
export const tilePalette = [
  { bg: '#F3E4D7', fg: '#7A3F1D' }, // clay
  { bg: '#F2E7CC', fg: '#6B5412' }, // turmeric
  { bg: '#E3E8DA', fg: '#3F5328' }, // neem
  { bg: '#E1E4EC', fg: '#38435E' }, // slate
  { bg: '#F1DEDA', fg: '#7E2F24' }, // brick
  { bg: '#EAE2D8', fg: '#57493A' }, // jute
] as const;
export const tileColor = (key: string) => {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return tilePalette[h % tilePalette.length]!;
};

export const space = { 0: 0, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48 } as const;
/** control 8-12 · card 16 · sheet 20. Pills only for chips and status. */
export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 } as const;
export const font = {
  family: 'Inter',
  display: { size: 26, weight: '800', lineHeight: 32, letterSpacing: -0.6 },
  title: { size: 20, weight: '800', lineHeight: 26, letterSpacing: -0.4 },
  heading: { size: 16, weight: '700', lineHeight: 22 },
  body: { size: 15, weight: '400', lineHeight: 22 },
  label: { size: 14, weight: '600', lineHeight: 20 },
  caption: { size: 13, weight: '500', lineHeight: 18 },
  micro: { size: 12, weight: '600', lineHeight: 16 },
} as const;
export const shadow = {
  sm: { color: '#0B1220', opacity: 0.06, radius: 6, offsetY: 2 },
  md: { color: '#0B1220', opacity: 0.1, radius: 18, offsetY: 8 },
} as const;
/** One easing family everywhere (strong ease-out), durations in ms. */
export const motion = { press: 120, small: 180, enter: 240, easeOut: [0.23, 1, 0.32, 1] as const } as const;
export const touchTarget = 44;

/** Provider presence → pill colours (dot + text). Labels come from the API (statusLabel). */
export const presenceStyle: Record<'AVAILABLE' | 'BUSY' | 'AWAY' | 'PAUSED', { bg: string; fg: string; dot: string; name: string }> = {
  AVAILABLE: { bg: colors.successBg, fg: colors.successFg, dot: colors.live, name: 'Available' },
  BUSY: { bg: colors.warningBg, fg: colors.warningFg, dot: colors.warning, name: 'Busy' },
  AWAY: { bg: colors.surfaceMuted, fg: colors.textSubtle, dot: colors.textMuted, name: 'Away' },
  PAUSED: { bg: colors.surfaceMuted, fg: colors.textSubtle, dot: colors.borderStrong, name: 'Hidden from customers' },
};

export const priceUnitLabel: Record<string, string> = {
  HOURLY: '/ hour', PER_VISIT: '/ visit', FIXED: 'fixed', STARTING_AT: 'onwards', PER_DAY: '/ day', PER_SESSION: '/ session',
};
export * from './brand';
