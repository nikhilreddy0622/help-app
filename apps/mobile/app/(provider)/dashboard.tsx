import { Toggle } from '@/components/ui/Toggle';
import React, { useCallback, useEffect, useState } from 'react';
import { BackHandler, Dimensions, Platform, Share, View } from 'react-native';
import { Alert } from '@/lib/alert';
import { useFocusEffect, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, Check, ChevronRight, Eye, Share2 } from 'lucide-react-native';
import { STATUS_MESSAGE_MAX, formatHelpId, shortWork, updatedAgo, workSince } from '@help/domain';
import type { PresenceStatus, ProviderDashboard } from '@help/types';
import { DateTimeSheet } from '@/components/DateTimeSheet';
import { BellButton, QueryBoundary, Screen, TabHeader } from '@/components/Screen';
import { ModeSwitch } from '@/components/ModeSwitch';
import { SubscriptionBanner } from '@/components/SubscriptionBanner';
import { Button, Card, Chip, Input, ListSkeleton, Press, StatGrid, StatTile, T } from '@/components/ui';
import { IdCard, type IdCardData } from '@/components/identity/IdCard';
import { ShareKit } from '@/components/identity/ShareKit';
import { FlipCard } from '@/components/identity/FlipCard';
import type { CardBackData } from '@/components/identity/CardBack';
import { VoiceRecorder } from '@/components/identity/VoiceIntro';
import type { MyProvider } from '@help/api-client';
import { feel } from '@/lib/feel';
import { useCategories } from '@/lib/hooks';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime, priceLabel, hoursSummary } from '@/lib/format';
import { useSession } from '@/lib/session';
import { colors } from '@/lib/theme';

const SUGGESTIONS = ['On a job, back by 6 PM', 'Available from Monday', 'On leave this week'];
type Presence = ProviderDashboard['presence'];
type UntilKey = 'none' | 'later' | 'tomorrow' | 'pick';

function laterToday(): Date { const d = new Date(); d.setHours(21, 0, 0, 0); if (d.getTime() < Date.now() + 30 * 60_000) return new Date(Date.now() + 3 * 3_600_000); return d; }
function tomorrow9(): Date { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return d; }

const STATES: { key: PresenceStatus; label: string; hint: string; dot: string; bg: string; fg: string }[] = [
  { key: 'AVAILABLE', label: 'Free now', hint: 'Taking work', dot: colors.live, bg: colors.successBg, fg: colors.successFg },
  { key: 'BUSY', label: 'Busy', hint: 'On a job', dot: colors.warning, bg: colors.warningBg, fg: colors.warningFg },
  { key: 'AWAY', label: 'Away', hint: 'Not working', dot: colors.textMuted, bg: colors.surfaceMuted, fg: colors.textSubtle },
];

/** One tap sets your status; it saves straight away. "Until" and a note are optional extras. */
function StatusCard({ presence }: { presence: Presence }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<PresenceStatus>(presence.status);
  const [message, setMessage] = useState(presence.statusMessage ?? '');
  const [untilKey, setUntilKey] = useState<UntilKey>(presence.statusUntil ? 'pick' : 'none');
  const [picker, setPicker] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  useEffect(() => { setStatus(presence.status); setMessage(presence.statusMessage ?? ''); }, [presence.status, presence.statusMessage]);

  const apply = (p: Presence) => qc.setQueryData<ProviderDashboard>(['dashboard'], (d) => (d ? { ...d, presence: p } : d));
  const save = useMutation({
    mutationFn: (v: { status: PresenceStatus; until: Date | null; message: string }) => api.providers.setStatus({ status: v.status, message: v.message.trim() || null, until: v.status === 'AVAILABLE' ? null : v.until }),
    onSuccess: (p) => { apply(p); feel.success(); void qc.invalidateQueries({ queryKey: ['dashboard'] }); },
    onError: (e) => { setStatus(presence.status); Alert.alert('Could not update status', errorMessage(e)); },
  });
  const confirm = useMutation({ mutationFn: () => api.providers.confirmStatus(), onSuccess: (p) => { apply(p); feel.success(); }, onError: (e) => Alert.alert('Could not confirm', errorMessage(e)) });
  const visible = useMutation({
    mutationFn: (v: boolean) => api.providers.setVisibility(v),
    onSuccess: (p) => { apply(p); void qc.invalidateQueries({ queryKey: ['my-provider'] }); },
    onError: (e) => Alert.alert('Could not update visibility', errorMessage(e)),
  });

  const stale = !presence.statusUpdatedAt || Date.now() - new Date(presence.statusUpdatedAt).getTime() > 24 * 3_600_000;
  const ago = presence.statusUpdatedAt ? updatedAgo(new Date(presence.statusUpdatedAt), new Date()) : null;
  const choose = (k: PresenceStatus) => { if (k === status) return; setStatus(k); setUntilKey('none'); save.mutate({ status: k, until: null, message }); };
  const pickUntil = (k: UntilKey) => {
    setUntilKey(k);
    if (k === 'pick') { setPicker(true); return; }
    save.mutate({ status, until: k === 'later' ? laterToday() : k === 'tomorrow' ? tomorrow9() : null, message });
  };

  return (
    <Card style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <T v="heading">Right now you are</T>
        {ago ? <T v="caption" style={{ fontSize: 12 }}>{save.isPending ? 'Saving…' : ago}</T> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {STATES.map((st) => {
          const on = status === st.key;
          return (
            <Press key={st.key} onPress={() => choose(st.key)} feedback="select" accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={st.label}
              style={{ flex: 1, minHeight: 72, borderRadius: 16, padding: 12, gap: 6, backgroundColor: on ? st.bg : colors.white, borderWidth: 1.5, borderColor: on ? st.dot : colors.border }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: st.dot }} />
              <View>
                <T weight={700} color={on ? st.fg : colors.text}>{st.label}</T>
                <T v="caption" style={{ fontSize: 12 }} color={on ? st.fg : colors.textMuted}>{st.hint}</T>
              </View>
            </Press>
          );
        })}
      </View>

      {stale && status === 'AVAILABLE' ? (
        <Press onPress={() => confirm.mutate()} feedback="tap" accessibilityRole="button" style={{ backgroundColor: colors.warningBg, borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <T v="caption" color={colors.warningFg} style={{ flex: 1 }}>Customers see when you last updated. Still free? Tap to confirm.</T>
          <T weight={700} color={colors.warningFg} style={{ fontSize: 13 }}>{confirm.isPending ? '…' : 'Yes'}</T>
        </Press>
      ) : null}

      {status !== 'AVAILABLE' ? (
        <View style={{ gap: 8 }}>
          <T v="caption" weight={600}>Back to free</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label="Later today" selected={untilKey === 'later'} onPress={() => pickUntil('later')} />
            <Chip label="Tomorrow 9 AM" selected={untilKey === 'tomorrow'} onPress={() => pickUntil('tomorrow')} />
            <Chip label="Pick a time" selected={untilKey === 'pick'} onPress={() => pickUntil('pick')} />
            <Chip label="When I change it" selected={untilKey === 'none'} onPress={() => pickUntil('none')} />
          </View>
          {presence.statusUntil ? <T v="caption">Back to Free on {formatDateTime(presence.statusUntil)}</T> : null}
        </View>
      ) : null}

      {noteOpen ? (
        <View style={{ gap: 8 }}>
          <Input label="Note for customers" value={message} onChangeText={setMessage} maxLength={STATUS_MESSAGE_MAX} hint={`${message.length}/${STATUS_MESSAGE_MAX}`} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {SUGGESTIONS.map((x) => <Chip key={x} label={x} onPress={() => setMessage(x)} />)}
          </View>
          <Button size="sm" title="Save note" loading={save.isPending} style={{ alignSelf: 'flex-start' }} onPress={() => { save.mutate({ status, until: presence.statusUntil ? new Date(presence.statusUntil) : null, message }); setNoteOpen(false); }} />
        </View>
      ) : (
        <Press onPress={() => setNoteOpen(true)} feedback="tap" accessibilityRole="button" style={{ minHeight: 32, justifyContent: 'center' }}>
          <T weight={600} color={colors.brand} style={{ fontSize: 14 }}>{presence.statusMessage ? `Note: "${presence.statusMessage}" · Edit` : 'Add a note for customers'}</T>
        </Press>
      )}

      <View style={{ height: 1, backgroundColor: colors.divider }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T weight={600}>Show me in search</T>
          <T v="caption">{presence.isPaused ? 'Hidden. Your plan and reviews are safe.' : 'Turn off to take a break.'}</T>
        </View>
        <Toggle accessibilityLabel="Show me in search" value={!presence.isPaused} disabled={visible.isPending} onValueChange={(v) => { feel.select(); visible.mutate(v); }} trackColor={{ true: colors.live, false: colors.borderStrong }} thumbColor="#fff" />
      </View>
      <DateTimeSheet visible={picker} title="Back to free on" onClose={() => setPicker(false)} onPick={(d) => { setPicker(false); save.mutate({ status, until: d, message }); }} />
    </Card>
  );
}

/** Optional extras that make a page stronger. Each opens its own editor. */
function Stronger({ p }: { p: MyProvider }) {
  const router = useRouter();
  const items = [
    { key: 'services', done: p.services.length > 0, title: 'Add your prices', hint: 'People message more when they see a price' },
    { key: 'about', done: (p.bio ?? '').trim().length >= 20, title: 'Write a few lines about you', hint: 'Your story, in your words' },
    { key: 'portfolio', done: p.portfolio.length > 0, title: 'Add photos of your work', hint: 'Show, don\'t tell' },
    { key: 'hours', done: true, title: 'Check your working hours', hint: 'Mon–Sat, 9 AM–7 PM is set for you' },
  ];
  const left = items.filter((i) => !i.done);
  if (!left.length) return null;
  return (
    <Card style={{ gap: 4 }}>
      <T v="heading" style={{ marginBottom: 4 }}>Make your page stronger</T>
      {[...left, items[3]!].filter((v, i, a) => a.indexOf(v) === i).map((it, i) => (
        <Press key={it.key} onPress={() => router.push(`/onboarding?section=${it.key}&edit=1`)} feedback="tap" accessibilityRole="button" accessibilityLabel={it.title}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.divider }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: it.done ? colors.live : colors.borderStrong, backgroundColor: it.done ? colors.live : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
            {it.done ? <Check size={12} color="#fff" strokeWidth={3} /> : null}
          </View>
          <View style={{ flex: 1 }}>
            <T weight={600}>{it.title}</T>
            <T v="caption">{it.hint}</T>
          </View>
          <ChevronRight size={18} color={colors.textMuted} />
        </Press>
      ))}
    </Card>
  );
}

const WEB_BASE = process.env.EXPO_PUBLIC_WEB_URL ?? 'https://www.helpbharath.com';

export default function Dashboard() {
  const router = useRouter();
  const { me, switchMode } = useSession();
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => api.providers.dashboard() });
  const mine = useQuery({ queryKey: ['my-provider'], queryFn: () => api.providers.mine() });
  const qc = useQueryClient();
  const cats = useCategories();
  useFocusEffect(useCallback(() => {
    if (Platform.OS === 'web') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { void switchMode('customer'); return true; });
    return () => sub.remove();
  }, [switchMode]));
  const p = mine.data;
  const work = p ? (p.skills[0] ?? shortWork(cats.data?.find((c) => c.id === p.primaryCategoryId)?.name ?? p.headline ?? 'Your work')) : '';
  const cardW = Math.min(Dimensions.get('window').width - 32, 380);
  const [shareOpen, setShareOpen] = useState(false);
  const link = p ? `${WEB_BASE}/professionals/${p.slug}` : '';
  const card: IdCardData | null = p ? {
    name: p.displayName, work: workSince(work, p.experienceYears), area: [p.locality, p.city].filter(Boolean).join(', ') || null, photo: p.avatarUrl,
    idNumber: formatHelpId(p.helpId), since: new Date(p.memberSince).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }), link, recommends: p.recommendCount, live: p.isDiscoverable, hasVoice: !!p.voiceIntroUrl, presence: q.data?.presence.status ?? null,
  } : null;
  const back: CardBackData | null = p ? {
    idNumber: formatHelpId(p.helpId), services: p.services.map((s) => ({ title: s.title, price: priceLabel(s.pricePaise, s.priceUnit) })),
    hours: hoursSummary(p.workingRules), languages: p.languages, recommends: p.recommendCount,
  } : null;
  const header = <TabHeader title="Home" subtitle={me?.name ? `Namaste, ${me.name.split(' ')[0]}` : undefined} right={<View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><ModeSwitch /><BellButton /></View>} />;
  return (
    <Screen header={header} onRefresh={async () => { await Promise.all([q.refetch(), mine.refetch()]); }} contentStyle={{ padding: 16, gap: 16 }}>
      {p && card ? (
        <View style={{ alignItems: 'center', gap: 12 }}>
          <ShareKit visible={shareOpen} onClose={() => setShareOpen(false)} card={card} link={link} />
          <FlipCard width={cardW} front={card} back={back!} />
          <View style={{ flexDirection: 'row', gap: 10, width: cardW }}>
            <Button kind="secondary" title="Share card" icon={<Share2 size={16} color={colors.text} />} style={{ flex: 1 }} onPress={() => setShareOpen(true)} />
            <Button kind="secondary" title="My page" icon={<Eye size={16} color={colors.text} />} style={{ flex: 1 }} onPress={() => router.push(`/provider/${p.slug}`)} />
          </View>
        </View>
      ) : null}
      <QueryBoundary q={q} skeleton={<ListSkeleton count={3} />}>
        {(d) => (
          <>
            <SubscriptionBanner sub={d.subscription} onPress={() => router.push(d.subscription ? '/subscription' : '/onboarding?section=plan')} />
            <StatusCard presence={d.presence} />
            <Card style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <T v="heading">Last 30 days</T>
                <Press onPress={() => router.push('/insights')} feedback="tap" hitSlop={8} accessibilityRole="button"><T weight={600} color={colors.brand} style={{ fontSize: 14 }}>More</T></Press>
              </View>
              <StatGrid>
                <StatTile label="Page views" value={d.profileViews30d} />
                <StatTile label="Chats" value={d.chatsStarted30d} />
                <StatTile label="Calls" value={d.phoneReveals30d} />
                <StatTile label="Saves" value={d.saves30d} />
              </StatGrid>
            </Card>
            {p ? (
              <Card style={{ gap: 12 }}>
                <View style={{ gap: 2 }}>
                  <T v="heading">Your voice</T>
                  <T v="caption" color={colors.textSubtle}>People trust a voice. Say who you are and what you do.</T>
                </View>
                <VoiceRecorder current={p.voiceIntroUrl} firstName={p.displayName.split(' ')[0] ?? ''} onSaved={() => void qc.invalidateQueries({ queryKey: ['my-provider'] })} />
              </Card>
            ) : null}
            {d.missingForPublish.length ? (
              <Card style={{ gap: 8, backgroundColor: colors.white }}>
                <T v="heading">Finish your work card</T>
                <T v="caption" color={colors.textSubtle}>A few details are missing, so people can't find you yet.</T>
                <Button title="Finish now" onPress={() => router.push('/onboarding')} style={{ alignSelf: 'flex-start' }} />
              </Card>
            ) : p ? <Stronger p={p} /> : null}
            <Card onPress={() => router.push('/my-jobs')} accessibilityLabel="Manage your job postings">
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}><Briefcase size={19} color={colors.brand} /></View>
                <View style={{ flex: 1 }}><T v="heading">Need a helper?</T><T v="caption">Post a job for people nearby</T></View>
                <ChevronRight size={20} color={colors.textMuted} />
              </View>
            </Card>
          </>
        )}
      </QueryBoundary>
    </Screen>
  );
}
