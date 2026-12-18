/**
 * Design tokens shared by mobile (RN) and web.
 * 2026-12-17 redesign (owner gave full ownership): help gives every working person a pehchaan (identity).
 * Recognition in India is the marigold garland, so marigold is the one loud colour; everything else is
 * warm chalk, white paper and ink. Display type Sora (names, titles, ID numbers), body Figtree.
 */
export const colors = {
  // Ink: text and dark buttons. Warm near-black, not navy.
  navy: '#17140F',
  ink: '#17140F',
  // Marigold: the one loud colour (primary buttons, active tab, the ID card). Ink text on it (8.9:1).
  marigold: '#FF9A1F',
  marigoldDeep: '#E67E00',
  marigoldTint: '#FFF1DD',
  // Links, icons and accents use ink: marigold stays on the work card and logo only.
  brand: '#17140F',
  brandDeep: '#000000',
  // Legacy names kept so every screen restyles without code changes.
  teal: '#17140F',
  teal700: '#17140F',
  teal800: '#000000',
  // Soft fills are warm neutrals, not peach: orange is kept for the work card and small highlights only.
  tealTint: '#F3EEE6',
  tealSoft: '#E8E0D3',
  accent: '#EDE6DB',
  accentSoft: '#F4EFE7',
  accentInk: '#3D3326',
  rating: '#17140F',
  // Surfaces: warm chalk screen, white paper cards, hairline borders.
  bg: '#F7F4EF',
  card: '#FFFFFF',
  paper: '#FFFFFF',
  text: '#17140F',
  textMuted: '#756C60',
  textSubtle: '#4F483E',
  border: '#E9E3D9',
  borderStrong: '#D8D0C3',
  divider: '#EFEAE2',
  surfaceMuted: '#F1ECE4',
  success: '#1E8E4E',
  successBg: '#E3F5EA',
  successFg: '#16673A',
  live: '#17140F', // owner 2026-12-18: status marks in ink, not green
  warning: '#C97A06',
  warningBg: '#FFF2D9',
  warningFg: '#7F4A00',
  danger: '#D2392E',
  dangerBg: '#FDE9E7',
  infoBg: '#FFF4E5',
  infoFg: '#7A3A00',
  white: '#FFFFFF',
} as const;

/** Earthy pairs for initials avatars and small markers: soft background + matching ink. */
export const tilePalette = [
  { bg: '#FFE9CC', fg: '#8A4A00' }, // marigold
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
export const radius = { sm: 10, md: 14, lg: 18, xl: 24, pill: 999 } as const;
export const font = {
  family: 'Figtree',
  displayFamily: 'Sora',
  display: { size: 28, weight: '700', lineHeight: 34, letterSpacing: -0.8 },
  title: { size: 21, weight: '700', lineHeight: 27, letterSpacing: -0.4 },
  heading: { size: 16.5, weight: '700', lineHeight: 22 },
  body: { size: 15.5, weight: '400', lineHeight: 23 },
  label: { size: 14.5, weight: '600', lineHeight: 20 },
  caption: { size: 13, weight: '500', lineHeight: 18 },
  micro: { size: 12, weight: '600', lineHeight: 16 },
} as const;
export const shadow = {
  sm: { color: '#3A2A12', opacity: 0.06, radius: 8, offsetY: 2 },
  md: { color: '#3A2A12', opacity: 0.1, radius: 20, offsetY: 8 },
} as const;
/** One easing family everywhere (strong ease-out), durations in ms. */
export const motion = { press: 120, small: 180, enter: 240, easeOut: [0.23, 1, 0.32, 1] as const } as const;
export const touchTarget = 44;

/** Provider presence → pill colours (dot + text). Labels come from the API (statusLabel). */
export const presenceStyle: Record<'AVAILABLE' | 'BUSY' | 'AWAY' | 'PAUSED', { bg: string; fg: string; dot: string; name: string }> = {
  AVAILABLE: { bg: colors.surfaceMuted, fg: colors.ink, dot: colors.ink, name: 'Available' },
  BUSY: { bg: colors.warningBg, fg: colors.warningFg, dot: colors.warning, name: 'Busy' },
  AWAY: { bg: colors.surfaceMuted, fg: colors.textSubtle, dot: colors.textMuted, name: 'Away' },
  PAUSED: { bg: colors.surfaceMuted, fg: colors.textSubtle, dot: colors.borderStrong, name: 'Hidden from customers' },
};

export const priceUnitLabel: Record<string, string> = {
  HOURLY: '/ hour', PER_VISIT: '/ visit', FIXED: 'fixed', STARTING_AT: 'onwards', PER_DAY: '/ day', PER_SESSION: '/ session',
};
export * from './brand';
