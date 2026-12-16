import React from 'react';
import { BarChart3, Home, IdCard, MessageCircle, UserRound } from 'lucide-react-native';
import { ModeTabs } from '@/components/TabBar';
import { useRealtime } from '@/lib/realtime';

export default function ProviderTabs() {
  const { unread } = useRealtime();
  return (
    <ModeTabs
      mode="provider"
      redirect="/"
      tabs={[
        // Same shape as customer mode: Home first, Messages and Profile in the same places.
        { name: 'dashboard', title: 'Home', icon: (p) => <Home {...p} /> },
        { name: 'insights', title: 'Insights', icon: (p) => <BarChart3 {...p} /> },
        { name: 'p-profile', title: 'My page', icon: (p) => <IdCard {...p} /> },
        { name: 'p-messages', title: 'Messages', icon: (p) => <MessageCircle {...p} />, badge: unread.byCategory.MESSAGES },
        { name: 'p-settings', title: 'Profile', icon: (p) => <UserRound {...p} /> },
      ]}
    />
  );
}
