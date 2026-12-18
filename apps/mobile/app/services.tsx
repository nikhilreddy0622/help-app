import { HelpIdHit, useOpenHelpId } from '@/components/HelpIdHit';
import { parseHelpId } from '@help/domain';
import { CustomerTabBar } from '@/components/CustomerTabBar';
import React, { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronDown, ChevronRight, Search, X } from 'lucide-react-native';
import { matchCategories } from '@help/domain';
import { QueryBoundary, Screen } from '@/components/Screen';
import { EmptyState, ListSkeleton, T } from '@/components/ui';
import { useCategories } from '@/lib/hooks';
import { RequestSector } from '@/components/RequestSector';
import { colors } from '@/lib/theme';

/**
 * Every kind of work, A to Z, one short line each. Tap a line to open or close it; only one is open at a time,
 * so the list never grows out of hand. Typing filters and opens the matches.
 */
export default function AllWork() {
  const router = useRouter();
  const q = useCategories();
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const searching = term.trim().length >= 2;

  const groups = useMemo(() => {
    const all = q.data ?? [];
    const list = all.filter((c) => !c.parentId).map((g) => ({ g, subs: all.filter((c) => c.parentId === g.id) })).filter((x) => x.subs.length);
    if (!searching) return list; // catalogue order: the 20 main sectors first, then the rest
    const hits = new Set(matchCategories(all, term, 40).map((m) => m.item.id));
    return list
      .map(({ g, subs }) => ({ g, subs: hits.has(g.id) ? subs : subs.filter((s) => hits.has(s.id)) }))
      .filter((x) => x.subs.length);
  }, [q.data, term, searching]);

  const { open: openHelpId } = useOpenHelpId();
  const openWork = (id: string, name: string) => router.push({ pathname: '/results', params: { categoryId: id, categoryName: name } });

  return (
    <Screen title="All categories" footer={<CustomerTabBar />} contentStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32, gap: 16 }} onRefresh={async () => { await q.refetch(); }}>
      <View style={{ height: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.borderStrong, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16 }}>
        <Search size={18} color={colors.text} />
        <TextInput value={term} onChangeText={setTerm} placeholder="Search" placeholderTextColor={colors.textMuted} accessibilityLabel="Find a kind of work or a help ID" returnKeyType="search" onSubmitEditing={() => openHelpId(term)}
          style={{ flex: 1, height: 46, fontFamily: 'Figtree_400Regular', fontSize: 15, color: colors.text }} />
        {term ? <Pressable onPress={() => setTerm('')} accessibilityRole="button" accessibilityLabel="Clear" hitSlop={8}><X size={18} color={colors.textMuted} /></Pressable> : null}
      </View>
      <HelpIdHit text={term} />
      <QueryBoundary q={q} skeleton={<ListSkeleton count={6} />}>
        {() => groups.length === 0 ? (parseHelpId(term) ? null : <EmptyState title="Nothing matches" body="Try a different word, or search for a person by name from Home." />) : (
          <View>
            {groups.map(({ g, subs }, gi) => {
              const expanded = searching || open === g.id;
              return (
                <View key={g.id} style={{ borderBottomWidth: 1, borderBottomColor: colors.divider }}>
                  {!searching && (gi === 0 || gi === 20) ? <T weight={700} color={colors.textSubtle} style={{ fontSize: 13, paddingTop: gi ? 20 : 4, paddingBottom: 4 }}>{gi ? 'More categories' : 'Main categories'}</T> : null}
                  <Pressable onPress={() => !searching && setOpen(expanded ? null : g.id)} accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={g.name}
                    style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <T weight={600} style={{ flex: 1, fontSize: 16 }}>{g.name}</T>
                    {searching ? null : <ChevronDown size={18} color={colors.textMuted} style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }} />}
                  </Pressable>
                  {expanded ? (
                    <View style={{ paddingBottom: 8 }}>
                      {subs.map((s) => (
                        <Pressable key={s.id} onPress={() => openWork(s.id, s.name)} accessibilityRole="button" accessibilityLabel={s.name}
                          style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12, borderRadius: 8, backgroundColor: pressed ? colors.surfaceMuted : 'transparent' })}>
                          <T style={{ flex: 1 }} color={colors.textSubtle}>{s.name}</T>
                          {s.providerCount ? <T v="caption">{s.providerCount}</T> : null}
                          <ChevronRight size={16} color={colors.textMuted} />
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
      </QueryBoundary>
      <RequestSector initial={searching ? term.trim() : ''} />
    </Screen>
  );
}
