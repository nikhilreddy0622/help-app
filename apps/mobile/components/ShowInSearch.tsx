import React from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ProviderDashboard } from '@help/types';
import { Alert } from '@/lib/alert';
import { api, errorMessage } from '@/lib/api';
import { feel } from '@/lib/feel';
import { colors } from '@/lib/theme';
import { Toggle } from './ui/Toggle';
import { T } from './ui';

/** Hide or show your profile in search. (Owner 2026-12-18: no Free/Busy/Away status; this switch is all that is left.) */
export function ShowInSearch() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => api.providers.dashboard() });
  const paused = q.data?.presence.isPaused ?? false;
  const visible = useMutation({
    mutationFn: (v: boolean) => api.providers.setVisibility(v),
    onSuccess: (p) => { qc.setQueryData<ProviderDashboard>(['dashboard'], (d) => (d ? { ...d, presence: p } : d)); void qc.invalidateQueries({ queryKey: ['my-provider'] }); },
    onError: (e) => Alert.alert('Could not update', errorMessage(e)),
  });
  if (!q.data) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: colors.border }}>
      <View style={{ flex: 1, gap: 2 }}>
        <T weight={600}>Show me in search</T>
        <T v="caption">{paused ? 'Hidden. Your card and plan are safe.' : 'Turn off to hide your profile for a while.'}</T>
      </View>
      <Toggle accessibilityLabel="Show me in search" value={!paused} disabled={visible.isPending} onValueChange={(v) => { feel.select(); visible.mutate(v); }} trackColor={{ true: colors.ink, false: colors.borderStrong }} thumbColor="#fff" />
    </View>
  );
}
