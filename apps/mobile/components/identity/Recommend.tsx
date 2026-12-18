import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Heart } from 'lucide-react-native';
import { api, errorMessage } from '@/lib/api';
import { colors } from '@/lib/theme';
import { feel } from '@/lib/feel';
import { Press, T } from '../ui';
import { toast } from '../Toast';

/**
 * Like a profile with one tap. One like per person, can be taken back. Only the count is public; who liked is never shown.
 * (Stored as a recommendation on the server.)
 */
export function RecommendCard({ providerId, firstName, count, mine, isOwner, requireAuth }: {
  providerId: string; firstName: string; count: number; mine: boolean; isOwner: boolean; requireAuth: () => boolean;
}) {
  const qc = useQueryClient();
  const [on, setOn] = useState(mine);
  const [n, setN] = useState(count);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setOn(mine); setN(count); }, [mine, count]);

  const toggle = async () => {
    if (!requireAuth() || busy) return;
    const next = !on;
    setOn(next); setN((x) => x + (next ? 1 : -1)); setBusy(true);
    feel.select();
    try {
      const r = next ? await api.providers.recommend(providerId) : await api.providers.unrecommend(providerId);
      setN(r.count);
      if (next) toast.success(`You liked ${firstName}`);
      void qc.invalidateQueries({ queryKey: ['provider'] });
    } catch (e) {
      setOn(!next); setN((x) => x + (next ? -1 : 1));
      toast.error("Couldn't save that", errorMessage(e));
    } finally { setBusy(false); }
  };

  const likes = n === 1 ? '1 like' : `${n} likes`;
  return (
    <View style={{ backgroundColor: colors.white, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight={600} style={{ fontSize: 16 }}>{likes}</T>
        <T v="caption" color={colors.textSubtle}>{isOwner ? (n > 0 ? 'People who like your profile' : 'Share your card so people can like it.') : n > 0 ? `People who like ${firstName}` : `Be the first to like ${firstName}`}</T>
      </View>
      {isOwner ? (
        <View style={{ minWidth: 48, height: 40, borderRadius: 20, paddingHorizontal: 14, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
          <T display weight={700} style={{ fontSize: 17 }}>{n}</T>
        </View>
      ) : (
        <Press onPress={() => void toggle()} accessibilityRole="button" accessibilityState={{ selected: on }}
          accessibilityLabel={on ? `You like ${firstName}. Tap to unlike` : `Like ${firstName}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 16, borderRadius: 22,
            backgroundColor: on ? colors.ink : colors.white, borderWidth: 1.5, borderColor: colors.ink }}>
          <Heart size={18} color={colors.danger} fill={on ? colors.danger : 'transparent'} />
          <T weight={600} color={on ? '#fff' : colors.ink} style={{ fontSize: 15 }}>{on ? 'Liked' : 'Like'}</T>
        </Press>
      )}
    </View>
  );
}
