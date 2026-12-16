import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { BellButton, TabHeader } from '@/components/Screen';
import { ConversationList } from '@/components/ConversationList';
import { Button, T } from '@/components/ui';
import { NearbyPeople } from '@/components/NearbyPeople';
import { useSession } from '@/lib/session';
import { colors } from '@/lib/theme';

/** Messages tab (customer). The /messages screen stays for notification deep links. */
export default function InboxTab() {
  const router = useRouter();
  const { signedIn } = useSession();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'left', 'right']}>
      <TabHeader title="Messages" subtitle="Your chats with people near you" right={<BellButton />} />
      {signedIn ? <ConversationList role="customer" emptyAction="Find a professional" onEmptyAction={() => router.push('/explore')} />
        : (
          <ScrollView contentContainerStyle={{ paddingBottom: 32, gap: 32 }}>
            <View style={{ marginHorizontal: 20, padding: 20, gap: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.border }}>
              <T v="heading">Talk to people directly</T>
              <T color={colors.textSubtle}>Sign in to message anyone on help. Your number stays private until you choose to share it.</T>
              <Button title="Sign in" onPress={() => router.push('/auth/welcome')} />
            </View>
            <NearbyPeople title="Start with someone near you" />
          </ScrollView>
        )}
    </SafeAreaView>
  );
}
