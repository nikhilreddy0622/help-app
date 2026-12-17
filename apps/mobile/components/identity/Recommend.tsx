import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { ThumbsUp } from 'lucide-react-native';
import { api, errorMessage } from '@/lib/api';
import { colors } from '@/lib/theme';
import { feel } from '@/lib/feel';
import { Press, T } from '../ui';
import { toast } from '../Toast';

/**
 * "Do you know them?" Neighbours vouch for a person with one tap. One per person, can be taken back.
 * Only the count is public; who recommended is never shown.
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
      if (next) toast.success(`You recommended ${firstName}`, 'Thank you. This helps people nearby trust good work.');
      void qc.invalidateQueries({ queryKey: ['provider'] });
    } catch (e) {
      setOn(!next); setN((x) => x + (next ? -1 : 1));
      toast.error("Couldn't save that", errorMessage(e));
    } finally { setBusy(false); }
  };

  const people = n === 1 ? '1 neighbour recommends' : `${n} neighbours recommend`;
  return (
    <View style={{ backgroundColor: colors.white, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight={600} style={{ fontSize: 16 }}>{isOwner ? 'Neighbours who vouch for you' : `Do you know ${firstName}?`}</T>
        <T v="caption" color={colors.textSubtle}>{n > 0 ? `${people} ${isOwner ? 'you' : firstName}` : isOwner ? 'Ask people you have worked for to recommend you.' : 'Be the first to recommend.'}</T>
      </View>
      {isOwner ? (
        <View style={{ minWidth: 48, height: 40, borderRadius: 20, paddingHorizontal: 14, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
          <T display weight={700} style={{ fontSize: 17 }}>{n}</T>
        </View>
      ) : (
        <Press onPress={() => void toggle()} accessibilityRole="button" accessibilityState={{ selected: on }}
          accessibilityLabel={on ? `You recommend ${firstName}. Tap to take it back` : `Recommend ${firstName}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 16, borderRadius: 22,
            backgroundColor: on ? colors.ink : colors.white, borderWidth: 1.5, borderColor: colors.ink }}>
          <ThumbsUp size={18} color={on ? colors.marigold : colors.ink} fill={on ? colors.marigold : 'transparent'} />
          <T weight={600} color={on ? '#fff' : colors.ink} style={{ fontSize: 15 }}>{on ? 'Recommended' : 'Recommend'}</T>
        </Press>
      )}
    </View>
  );
}
