import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BellButton, TabHeader } from '@/components/Screen';
import { useRouter } from 'expo-router';
import { ConversationList } from '@/components/ConversationList';
import { colors } from '@/lib/theme';

export default function ProviderMessages() {
  const router = useRouter();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'left', 'right']}>
      <TabHeader title="Messages" subtitle="Customers who contacted you" right={<BellButton />} />
      <ConversationList role="provider" emptyAction="Share my card" onEmptyAction={() => router.push('/dashboard')} />
    </SafeAreaView>
  );
}
