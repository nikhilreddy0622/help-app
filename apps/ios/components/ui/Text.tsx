import React from 'react';
import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { colors, font } from '@/lib/theme';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'label' | 'caption' | 'micro' | 'overline';
type Weight = 400 | 500 | 600 | 700 | 800;
/** Body: Figtree. Display (names, titles, numbers): Sora. Hierarchy from size and colour first, weight second. */
export const FIGTREE: Record<Weight, string> = { 400: 'Figtree_400Regular', 500: 'Figtree_500Medium', 600: 'Figtree_600SemiBold', 700: 'Figtree_700Bold', 800: 'Figtree_800ExtraBold' };
export const SORA: Record<Weight, string> = { 400: 'Sora_400Regular', 500: 'Sora_500Medium', 600: 'Sora_600SemiBold', 700: 'Sora_700Bold', 800: 'Sora_700Bold' };
const DISPLAY = new Set<Variant>(['display', 'title']);

const base: Record<Variant, TextStyle> = {
  display: { fontFamily: SORA[700], fontSize: font.display.size, lineHeight: font.display.lineHeight, letterSpacing: font.display.letterSpacing, color: colors.text },
  title: { fontFamily: SORA[600], fontSize: font.title.size, lineHeight: font.title.lineHeight, letterSpacing: font.title.letterSpacing, color: colors.text },
  heading: { fontFamily: FIGTREE[700], fontSize: font.heading.size, lineHeight: font.heading.lineHeight, color: colors.text },
  body: { fontFamily: FIGTREE[400], fontSize: font.body.size, lineHeight: font.body.lineHeight, color: colors.text },
  label: { fontFamily: FIGTREE[600], fontSize: font.label.size, lineHeight: font.label.lineHeight, color: colors.text },
  caption: { fontFamily: FIGTREE[500], fontSize: font.caption.size, lineHeight: font.caption.lineHeight, color: colors.textMuted },
  micro: { fontFamily: FIGTREE[600], fontSize: font.micro.size, lineHeight: font.micro.lineHeight, color: colors.text },
  overline: { fontFamily: FIGTREE[700], fontSize: 13, lineHeight: 18, color: colors.textMuted },
};

export interface TProps extends TextProps {
  v?: Variant;
  color?: string;
  weight?: Weight;
  align?: TextStyle['textAlign'];
  /** Use the display face (Sora) at any size: names, prices, ID numbers. */
  display?: boolean;
}
export function T({ v = 'body', color, weight, align, display, style, ...rest }: TProps) {
  const fam = display || DISPLAY.has(v) ? SORA : FIGTREE;
  return (
    <RNText
      maxFontSizeMultiplier={1.4}
      {...rest}
      style={[base[v], display ? { fontFamily: SORA[weight ?? 600] } : null, color ? { color } : null, weight ? { fontFamily: fam[weight] } : null, align ? { textAlign: align } : null, style]}
    />
  );
}
