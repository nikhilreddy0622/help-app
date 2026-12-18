import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Phone, Zap, Bell, ChevronRight, FileText, LifeBuoy, Link2, LogOut, Monitor, Trash2, Receipt, RefreshCw, ShieldCheck, PencilLine } from 'lucide-react-native';
import { Group, Row, TabHeader } from '@/components/Screen';
import { FeelToggle } from '@/components/FeelToggle';
import { ModeSwitch } from '@/components/ModeSwitch';
import { Button, T } from '@/components/ui';
import { ShowInSearch } from '@/components/ShowInSearch';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { useSession } from '@/lib/session';
import { colors } from '@/lib/theme';

const chev = <ChevronRight size={18} color={colors.textMuted} />;
const ic = (I: typeof Bell) => <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}><I size={18} color={colors.text} /></View>;

export default function ProviderSettings() {
  const router = useRouter();
  const { switchMode, signOut } = useSession();
  const sub = useQuery({ queryKey: ['subscription'], queryFn: () => api.subscriptions.mine() });
  const s = sub.data;
  const planValue = sub.data === undefined ? (sub.isError ? '' : '…') : !s ? 'No plan' : `${s.plan.name}${s.currentPeriodEnd ? ` · ${s.cancelAtPeriodEnd ? 'ends' : 'renews'} ${formatDate(s.currentPeriodEnd)}` : ''}`;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'left', 'right']}>
      <TabHeader title="Profile" subtitle="Plan, account and settings" right={<ModeSwitch />} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0, gap: 16, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
        <ShowInSearch />
        <Group>
          <Row icon={ic(RefreshCw)} label="Subscription and plan" value={planValue} right={chev} onPress={() => router.push('/subscription')} />
          <Row icon={ic(Receipt)} label="Payment history" right={chev} onPress={() => router.push('/payments')} />
          <Row icon={ic(Phone)} label="Contact settings" right={chev} onPress={() => router.push('/contact-settings')} />
          <Row icon={ic(Zap)} label="Quick replies" right={chev} onPress={() => router.push('/quick-replies')} />
          <Row icon={ic(Bell)} label="Notifications" right={chev} onPress={() => router.push('/notifications/settings')} />
          <FeelToggle />
        </Group>
        <Group>
          <Row icon={ic(PencilLine)} label="Account details" right={chev} onPress={() => router.push('/account/edit')} />
          <Row icon={ic(Link2)} label="Linked accounts" right={chev} onPress={() => router.push('/account/linked')} />
          <Row icon={ic(Monitor)} label="Devices and sessions" right={chev} onPress={() => router.push('/account/sessions')} />
          <Row icon={ic(ShieldCheck)} label="Privacy and data" right={chev} onPress={() => router.push('/account/privacy')} />
          <Row icon={ic(LifeBuoy)} label="Help and safety" right={chev} onPress={() => router.push('/account/help')} />
          <Row icon={ic(FileText)} label="Legal" right={chev} onPress={() => router.push('/account/legal')} />
        </Group>
        <Button title="Switch to customer mode" onPress={() => switchMode('customer')} />
        <Button kind="secondary" title="Sign out" icon={<LogOut size={18} color={colors.navy} />} onPress={signOut} />
        <View style={{ gap: 6, marginTop: 8 }}>
          <Button kind="danger" title="Delete my profile" icon={<Trash2 size={18} color={colors.danger} />} onPress={() => router.push('/account/delete')} />
          <T v="caption" align="center" color={colors.textSubtle}>Removes your profile, help card and account for good.</T>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
