import React from 'react';
import { Home, MessageCircle, UserPlus, UserRound, UsersRound } from 'lucide-react-native';
import { ModeTabs } from '@/components/TabBar';
import { useRealtime } from '@/lib/realtime';

export default function CustomerTabs() {
  const { unread } = useRealtime();
  return (
    <ModeTabs
      mode="customer"
      redirect="/dashboard"
      hidden={['category/[id]', 'services']}
      tabs={[
        { name: 'index', title: 'Home', icon: (p) => <Home {...p} /> },
        { name: 'explore', title: 'Discover', icon: (p) => <UsersRound {...p} /> },
        { name: 'register', title: 'Get listed', icon: (p) => <UserPlus {...p} />, raised: true },
        { name: 'inbox', title: 'Messages', icon: (p) => <MessageCircle {...p} />, badge: unread.byCategory.MESSAGES },
        { name: 'profile', title: 'Profile', icon: (p) => <UserRound {...p} /> },
      ]}
    />
  );
}
