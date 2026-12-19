import React from 'react';
import { colors } from '@/lib/theme';
import { Press } from './Press';
import { T } from './Text';

export function Chip({ label, selected, onPress, icon, count }: { label: string; selected?: boolean; onPress?: () => void; icon?: React.ReactNode; count?: number }) {
  return (
    <Press
      onPress={onPress}
      feedback="select"
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      hitSlop={4}
      style={{
        height: 38, paddingHorizontal: 14, borderRadius: 19, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', gap: 6,
        borderColor: selected ? colors.ink : colors.border, backgroundColor: selected ? colors.ink : colors.white,
      }}
    >
      {icon}
      <T v="label" color={selected ? colors.white : colors.text}>{label}</T>
      {count ? <T v="micro" color={selected ? '#FFC56B' : colors.textMuted}>{count > 99 ? '99+' : count}</T> : null}
    </Press>
  );
}
