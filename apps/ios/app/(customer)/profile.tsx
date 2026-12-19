import React from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Bell, Briefcase, BriefcaseBusiness, ChevronRight, FileText, Bookmark, Link2, LifeBuoy, LogOut, Monitor, Trash2, PencilLine, ShieldCheck } from 'lucide-react-native';
import { Group, Row, TabHeader } from '@/components/Screen';
import { FeelToggle } from '@/components/FeelToggle';
import { Avatar, Button, Card, T } from '@/components/ui';
import { useSession } from '@/lib/session';
import { ModeSwitch } from '@/components/ModeSwitch';
import { localPhone } from '@/lib/format';
import { colors } from '@/lib/theme';

const chev = <ChevronRight size={18} color={colors.textMuted} />;
const ic = (I: typeof Bell) => <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}><I size={18} color={colors.text} /></View>;

export function AccountRows() {
  const router = useRouter();
  return (
    <>
      <Group>
        <Row icon={ic(PencilLine)} label="Edit profile" right={chev} onPress={() => router.push('/account/edit')} />
        <Row icon={ic(Link2)} label="Linked accounts" right={chev} onPress={() => router.push('/account/linked')} />
        <Row icon={ic(Monitor)} label="Devices and sessions" right={chev} onPress={() => router.push('/account/sessions')} />
        <Row icon={ic(Bell)} label="Notification settings" right={chev} onPress={() => router.push('/notifications/settings')} />
      </Group>
      <Group>
        <Row icon={ic(ShieldCheck)} label="Privacy and data" right={chev} onPress={() => router.push('/account/privacy')} />
        <Row icon={ic(LifeBuoy)} label="Help and safety" right={chev} onPress={() => router.push('/account/help')} />
        <Row icon={ic(FileText)} label="Legal" right={chev} onPress={() => router.push('/account/legal')} />
      </Group>
    </>
  );
}

export default function Profile() {
  const router = useRouter();
  const { me, signedIn, mode, switchMode, signOut } = useSession();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'left', 'right']}>
      {!signedIn ? (
        <ScrollView contentContainerStyle={{ paddingBottom: 32, gap: 28, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
          <TabHeader title="Profile" />
          <View style={{ marginHorizontal: 20, padding: 20, gap: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.border, marginTop: -8 }}>
            <T v="heading">Your place on help</T>
            <T color={colors.textSubtle}>Sign in to save people you trust, message them and leave reviews. If you do a kind of work yourself, you can show it here too.</T>
            <Button title="Sign in or create account" onPress={() => router.push('/auth/welcome')} />
          </View>
          <View style={{ paddingHorizontal: 20 }}><Group><Row icon={ic(LifeBuoy)} label="Help and safety" right={chev} onPress={() => router.push('/account/help')} /><Row icon={ic(FileText)} label="Legal" right={chev} onPress={() => router.push('/account/legal')} /></Group></View>
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0, gap: 16, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
          <TabHeader title="Profile" right={<ModeSwitch />} />
          <View style={{ backgroundColor: colors.white, borderRadius: 24, padding: 18, flexDirection: 'row', gap: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.border }}>
            <Avatar name={me?.name} url={me?.avatarUrl} size={60} />
            <View style={{ flex: 1 }}>
              <T v="title" numberOfLines={1}>{me?.name ?? 'Add your name'}</T>
              <T color={colors.textSubtle} numberOfLines={1} style={{ fontSize: 14, marginTop: 2 }}>{me?.phone ? `+91 ${localPhone(me.phone)}` : me?.email}</T>
            </View>
            <Button kind="secondary" size="sm" title="Edit" onPress={() => router.push('/account/edit')} />
          </View>
          <Card style={{ gap: 12, backgroundColor: colors.accentSoft }}>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}><BriefcaseBusiness size={22} color={colors.accentInk} /></View>
              <View style={{ flex: 1 }}>
                <T v="heading" color={colors.accentInk}>{me?.hasProviderProfile ? 'Your professional profile' : 'Offer your services'}</T>
                <T v="caption" color={colors.textSubtle}>{me?.hasProviderProfile ? 'Manage your status, chats and plan.' : 'Create a profile and get found by customers nearby.'}</T>
              </View>
            </View>
            {me?.hasProviderProfile
              ? <Button kind="dark" title={mode === 'customer' ? 'Switch to professional mode' : 'Switch to customer mode'} onPress={() => switchMode(mode === 'customer' ? 'provider' : 'customer')} />
              : <Button kind="dark" title="Become a professional" onPress={() => router.push('/onboarding')} />}
          </Card>
          <Group>
            <Row icon={ic(Bell)} label="Notifications" right={chev} onPress={() => router.push('/notifications')} />
            <FeelToggle />
            <Row icon={ic(Bookmark)} label="Saved professionals" right={chev} onPress={() => router.push('/saved')} />
          </Group>
          <AccountRows />
          <Button kind="secondary" title="Sign out" icon={<LogOut size={18} color={colors.text} />} onPress={signOut} />
          <View style={{ gap: 6, marginTop: 8 }}>
            <Button kind="danger" title="Delete my profile" icon={<Trash2 size={18} color={colors.danger} />} onPress={() => router.push('/account/delete')} />
            <T v="caption" align="center" color={colors.textSubtle}>Removes your profile, help card and account for good.</T>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
