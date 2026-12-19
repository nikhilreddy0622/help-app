import React from 'react';
import { Pressable } from 'react-native';
import { ArrowLeftRight } from 'lucide-react-native';
import { T } from '@/components/ui';
import { useSession } from '@/lib/session';
import { colors } from '@/lib/theme';

/** One quiet pill to move between customer and professional mode; same place and look in both. */
export function ModeSwitch() {
  const { me, mode, switchMode } = useSession();
  if (!me?.hasProviderProfile) return null;
  const to = mode === 'provider' ? 'customer' : 'provider';
  return (
    <Pressable onPress={() => void switchMode(to)} accessibilityRole="button" accessibilityLabel={to === 'customer' ? 'Switch to customer mode' : 'Switch to professional mode'} hitSlop={6}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: pressed ? colors.surfaceMuted : colors.white })}>
      <ArrowLeftRight size={16} color={colors.text} />
      <T v="label" weight={500} color={colors.text}>{to === 'customer' ? 'Customer' : 'Professional'}</T>
    </Pressable>
  );
}
