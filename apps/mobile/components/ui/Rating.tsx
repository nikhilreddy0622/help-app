import React from 'react';
import { Pressable, View } from 'react-native';
import { Star } from 'lucide-react-native';
import { colors } from '@/lib/theme';
import { T } from './Text';

const STAR = '#F5A623';

/** One quiet rating style everywhere: a dark star, the score and the count. "New" when there are no reviews yet. */
export function Rating({ avg, count, showCount = true }: { avg: number | null; count: number; showCount?: boolean }) {
  if (avg == null || count === 0) return <T v="caption" color={colors.textMuted}>New on help</T>;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} accessible accessibilityLabel={`Rated ${avg.toFixed(1)} from ${count} reviews`}>
      <Star size={13} color={colors.text} fill={colors.text} />
      <T v="caption" weight={600} color={colors.text} style={{ fontVariant: ['tabular-nums'] }}>{avg.toFixed(1)}</T>
      {showCount ? <T v="caption">({count})</T> : null}
    </View>
  );
}

export function StarInput({ value, onChange, size = 34, label }: { value: number; onChange: (n: number) => void; size?: number; label: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 4 }} accessibilityLabel={`${label}, ${value} of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} onPress={() => onChange(n)} accessibilityRole="button" accessibilityLabel={`${n} star${n > 1 ? 's' : ''}`} style={{ width: Math.max(size + 12, 34), height: Math.max(size + 12, 40), alignItems: 'center', justifyContent: 'center' }}>
          <Star size={size} color={n <= value ? STAR : colors.borderStrong} fill={n <= value ? STAR : 'transparent'} />
        </Pressable>
      ))}
    </View>
  );
}
