import React from 'react';
import { Image, View } from 'react-native';
import { UserRound } from 'lucide-react-native';
import type { ProviderCard } from '@help/types';
import { shortWork, workSince } from '@help/domain';
import { colors } from '@/lib/theme';
import { Press } from '../ui/Press';
import { T } from '../ui/Text';

const km = (d: number | null) => (d == null ? null : d < 1 ? `${Math.max(100, Math.round(d * 10) * 100)} m` : `${d.toFixed(d < 10 ? 1 : 0)} km`);

/** Portrait card: the person first (photo, name), then their work and how far. */
export function PersonCard({ p, width = 148, onPress }: { p: ProviderCard; width?: number; onPress: () => void }) {
  const dist = km(p.distanceKm);
  return (
    <Press onPress={onPress} feedback="tap" scaleTo={0.96} accessibilityRole="button"
      accessibilityLabel={`${p.displayName}, ${p.categoryName}${dist ? `, ${dist} away` : ''}${p.availableNow ? ', available now' : ''}`}
      style={{ width, gap: 8 }}>
      <View style={{ width, height: Math.round(width * 1.12), borderRadius: 18, overflow: 'hidden', backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
        {p.avatarUrl ? <Image source={{ uri: p.avatarUrl }} style={{ width: '100%', height: '100%' }} /> : <UserRound size={44} color={colors.borderStrong} />}
        {false && p.availableNow ? (
          <View style={{ position: 'absolute', left: 8, top: 8, flexDirection: 'row', alignItems: 'center', gap: 5, height: 24, paddingHorizontal: 8, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.94)' }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.live }} />
            <T weight={600} style={{ fontSize: 11.5, lineHeight: 14 }}>Free now</T>
          </View>
        ) : null}
      </View>
      <View style={{ gap: 1, paddingHorizontal: 2 }}>
        <T display weight={600} numberOfLines={1} style={{ fontSize: 15, lineHeight: 20 }}>{p.displayName}</T>
        <T numberOfLines={1} color={colors.textSubtle} style={{ fontSize: 13.5, lineHeight: 18 }}>{workSince(shortWork(p.categoryName), p.experienceYears)}</T>
        {dist || p.locality ? <T v="caption" numberOfLines={1}>{[dist, p.locality].filter(Boolean).join(' · ')}</T> : null}
      </View>
    </Press>
  );
}
