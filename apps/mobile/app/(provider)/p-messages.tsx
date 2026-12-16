import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BellButton, TabHeader } from '@/components/Screen';
import { ConversationList } from '@/components/ConversationList';
import { colors } from '@/lib/theme';

export default function ProviderMessages() {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'left', 'right']}>
      <TabHeader title="Messages" subtitle="Customers who contacted you" right={<BellButton />} />
      <ConversationList role="provider" />
    </SafeAreaView>
  );
}
