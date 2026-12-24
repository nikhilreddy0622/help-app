import type { Config } from 'tailwindcss';
import { colors } from '@help/ui-tokens';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: colors.navy,
        brand: { DEFAULT: colors.brand, deep: colors.brandDeep },
        accent: { DEFAULT: colors.accent, soft: colors.accentSoft, ink: colors.accentInk },
        card: colors.card,
        divider: colors.divider,
        teal: { DEFAULT: colors.teal, 700: colors.teal700, 800: colors.teal800, tint: colors.tealTint },
        bg: colors.bg,
        ink: colors.text,
        muted: colors.textMuted,
        subtle: colors.textSubtle,
        line: colors.border,
        strong: colors.borderStrong,
        fill: colors.surfaceMuted,
        marigold: colors.marigold,
        danger: { DEFAULT: colors.danger, soft: colors.dangerBg },
        success: { DEFAULT: colors.successFg, soft: colors.successBg },
        warning: { DEFAULT: colors.warningFg, soft: colors.warningBg },
      },
      fontFamily: { sans: ['Figtree', 'ui-sans-serif', 'system-ui', 'sans-serif'], display: ['Sora', 'Figtree', 'sans-serif'] },
      borderRadius: { DEFAULT: '8px', lg: '8px', xl: '14px', '2xl': '18px' },
    },
  },
  plugins: [],
} satisfies Config;
