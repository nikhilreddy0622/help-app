import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Rect } from 'react-native-svg';
import { useQuery } from '@tanstack/react-query';
import { QueryBoundary, TabHeader } from '@/components/Screen';
import { ModeSwitch } from '@/components/ModeSwitch';
import { Card, ListSkeleton, Segmented, StatGrid, StatTile, T } from '@/components/ui';
import { api } from '@/lib/api';
import { colors } from '@/lib/theme';

type Days = 7 | 30 | 90;

/** Daily bars: every day has a faint marker so quiet days still read as days; days with views are ink. */
function Bars({ values, labels }: { values: number[]; labels: string[] }) {
  const w = 300; const h = 96; const max = Math.max(1, ...values);
  const n = Math.max(1, values.length);
  const bw = w / n;
  const barW = Math.min(14, bw * 0.62);
  return (
    <View accessible accessibilityLabel={`Chart, total ${values.reduce((a, b) => a + b, 0)}`} style={{ gap: 8 }}>
      <Svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
        {[0.5, 1].map((g) => <Rect key={g} x={0} y={h - (h - 6) * g} width={w} height={0.6} fill={colors.border} />)}
        {values.map((v, i) => {
          const bh = v ? Math.max(6, (v / max) * (h - 8)) : 3;
          return <Rect key={i} x={i * bw + (bw - barW) / 2} y={h - bh} width={barW} height={bh} rx={Math.min(3, barW / 2)} fill={v ? colors.ink : colors.borderStrong} />;
        })}
      </Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T v="caption" color={colors.textMuted} style={{ fontSize: 11 }}>{labels[0]}</T>
        <T v="caption" color={colors.textMuted} style={{ fontSize: 11 }}>Today</T>
      </View>
    </View>
  );
}

export default function Insights() {
  const [days, setDays] = useState<Days>(30);
  const q = useQuery({ queryKey: ['insights', days], queryFn: () => api.providers.insights(days) });
  const fmt = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'left', 'right']}>
      <TabHeader title="Insights" subtitle="How people find you" right={<ModeSwitch />} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 32, gap: 16, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
        <Segmented value={days} onChange={setDays} options={[{ key: 7, label: '7 days' }, { key: 30, label: '30 days' }, { key: 90, label: '90 days' }]} />
        <QueryBoundary q={q} skeleton={<ListSkeleton count={3} />}>
          {(d) => {
            const labels = d.series.map((s) => fmt(s.day));
            const views = d.series.map((x) => x.views);
            const pct = d.responseRate != null ? `${Math.round(d.responseRate * (d.responseRate <= 1 ? 100 : 1))}%` : '—';
            return (
              <>
                <Card style={{ gap: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
                    <View style={{ gap: 2 }}>
                      <T v="caption" color={colors.textSubtle}>Page views</T>
                      <T weight={700} style={{ fontSize: 32, lineHeight: 38, fontVariant: ['tabular-nums'] }}>{d.totals.views}</T>
                    </View>
                    <T v="caption" color={colors.textMuted}>last {days} days</T>
                  </View>
                  {d.totals.views ? <Bars values={views} labels={labels} /> : (
                    <View style={{ height: 96, borderRadius: 12, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}>
                      <T v="caption" align="center" color={colors.textSubtle}>No views yet. Share your card and keep your status fresh to get your first visitors.</T>
                    </View>
                  )}
                </Card>
                <Card style={{ gap: 12 }}>
                  <T v="heading">Contacts</T>
                  <StatGrid>
                    <StatTile label="Chats started" value={d.totals.chats} />
                    <StatTile label="Number seen" value={d.totals.phoneReveals} />
                    <StatTile label="Saved you" value={d.totals.saves} />
                    <StatTile label="Replied in 24h" value={pct} />
                  </StatGrid>
                </Card>
                <Card style={{ gap: 10 }}>
                  <T v="heading">What people searched</T>
                  {d.topSearchTerms.length === 0 ? <T v="caption" color={colors.textSubtle}>The words people used to find you will show here.</T> : d.topSearchTerms.map((t) => (
                    <View key={t.term} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T>{t.term}</T><T color={colors.textMuted}>{t.count}</T></View>
                  ))}
                </Card>
              </>
            );
          }}
        </QueryBoundary>
      </ScrollView>
    </SafeAreaView>
  );
}
