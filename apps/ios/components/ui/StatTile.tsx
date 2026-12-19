import React from 'react';
import { View } from 'react-native';
import { colors } from '@/lib/theme';
import { T } from './Text';

/** A number and its label on a soft tile. Use in 2×2 grids (StatGrid). */
export function StatTile({ label, value }: { label: string; value: number | string }) {
  return (
    <View style={{ flexBasis: '47%', flexGrow: 1, backgroundColor: colors.surfaceMuted, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, gap: 2 }}>
      <T weight={700} style={{ fontSize: 24, lineHeight: 30, fontVariant: ['tabular-nums'] }}>{value}</T>
      <T v="caption" color={colors.textSubtle}>{label}</T>
    </View>
  );
}
export function StatGrid({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{children}</View>;
}
