import React from 'react';
import { ActivityIndicator, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '@/lib/theme';
import { Press } from './Press';
import { T } from './Text';

type Kind = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark' | 'accent' | 'soft';
interface Props {
  title: string;
  onPress?: () => void;
  kind?: Kind;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  size?: 'md' | 'lg' | 'sm';
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const KIND: Record<Kind, { fg: string; bg: string; pressed: string; border: string }> = {
  // Ink with white text: strong but calm. Marigold is kept for small accents (ID card, centre tab, highlights).
  primary: { fg: '#fff', bg: colors.ink, pressed: '#000000', border: 'transparent' },
  dark: { fg: '#fff', bg: colors.ink, pressed: '#000000', border: 'transparent' },
  accent: { fg: colors.ink, bg: colors.accent, pressed: colors.tealSoft, border: 'transparent' },
  soft: { fg: colors.ink, bg: colors.tealTint, pressed: colors.tealSoft, border: 'transparent' },
  secondary: { fg: colors.text, bg: colors.white, pressed: colors.surfaceMuted, border: colors.border },
  ghost: { fg: colors.ink, bg: 'transparent', pressed: colors.surfaceMuted, border: 'transparent' },
  danger: { fg: colors.danger, bg: colors.white, pressed: colors.dangerBg, border: colors.border },
};

export function Button({ title, onPress, kind = 'primary', loading, disabled, icon, size = 'md', style, accessibilityLabel }: Props) {
  // One button shape app-wide: 16px corners (pill-ish, thumb friendly), hairline border on outlined kinds.
  const h = size === 'lg' ? 56 : size === 'sm' ? 40 : 50;
  const k = KIND[kind];
  const off = disabled || loading;
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      onPress={off ? undefined : onPress}
      feedback="tap"
      hitSlop={size === 'sm' ? 4 : 0}
      style={({ pressed }) => [
        {
          minHeight: h, borderRadius: size === 'sm' ? 12 : 16, backgroundColor: pressed && !off ? k.pressed : k.bg,
          borderWidth: k.border === 'transparent' ? 0 : 1, borderColor: k.border,
          paddingHorizontal: size === 'sm' ? 14 : 20, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8,
          opacity: off && !loading ? 0.45 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={k.fg} />
      ) : (
        <>
          {/* Icons always take the label colour, so a white icon never lands on marigold. */}
          {icon ? <View>{React.isValidElement<{ color?: string }>(icon) ? React.cloneElement(icon, { color: k.fg }) : icon}</View> : null}
          <T weight={700} color={k.fg} numberOfLines={1} style={{ fontSize: size === 'lg' ? 16.5 : size === 'sm' ? 14 : 15.5, letterSpacing: -0.1 }}>{title}</T>
        </>
      )}
    </Press>
  );
}
