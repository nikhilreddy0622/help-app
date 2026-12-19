import React from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import type { ProviderCard as PC } from '@help/types';
import { ProviderTile, T } from '@/components/ui';
import { api } from '@/lib/api';
import { useLocation } from '@/lib/location';

/** A strip of real people near you. Fills pages that would otherwise be a lone sentence, and keeps the app about people. */
export function NearbyPeople({ title = 'People near you', note }: { title?: string; note?: string }) {
  const router = useRouter();
  const loc = useLocation();
  const q = useQuery({ queryKey: ['home', loc.coords.lat, loc.coords.lng], queryFn: () => api.discovery.home(loc.coords) });
  const seen = new Set<string>();
  const people: PC[] = [...(q.data?.recentlyActive ?? []), ...(q.data?.topRated ?? []), ...(q.data?.availableNow ?? [])].filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true))).slice(0, 10);
  if (!people.length) return null;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ paddingHorizontal: 20, gap: 2 }}>
        <T v="heading" style={{ fontSize: 19, lineHeight: 24 }}>{title}</T>
        {note ? <T v="caption">{note}</T> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingBottom: 4 }}>
        {people.map((p) => <ProviderTile key={p.id} p={p} onPress={() => router.push(`/provider/${p.slug}`)} />)}
      </ScrollView>
    </View>
  );
}
