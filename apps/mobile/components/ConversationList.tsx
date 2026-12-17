import React from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { CircleDot, IndianRupee, MessageCircle, Search, Share2 } from 'lucide-react-native';
import type { ConversationDto } from '@help/types';
import { api } from '@/lib/api';
import { colors } from '@/lib/theme';
import { relativeTime } from '@/lib/format';
import { Avatar, Card, EmptyState, ErrorState, ListSkeleton, PresencePill, T } from './ui';

function Row({ c, onPress }: { c: ConversationDto; onPress: () => void }) {
  const name = c.counterpart.name;
  return (
    <Card onPress={onPress} accessibilityLabel={`${name}${c.unread ? `, ${c.unread} unread` : ''}`} style={{ gap: 10, padding: 14 }}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Avatar name={name} url={c.counterpart.avatarUrl} size={52} rounded />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <T v="heading" color={colors.text} numberOfLines={1} style={{ flex: 1 }} weight={c.unread ? 700 : 600}>{name}</T>
            {c.lastMessage ? <T v="caption" style={{ fontSize: 12 }}>{relativeTime(c.lastMessage.createdAt)}</T> : null}
          </View>
          <T v="caption" numberOfLines={1} color={c.unread ? colors.text : colors.textMuted}>{c.lastMessage ? (c.lastMessage.auto ? `Auto-reply: ${c.lastMessage.body}` : c.lastMessage.body) : 'No messages yet'}</T>
        </View>
        {c.unread ? <View accessibilityLabel={`${c.unread} unread`} style={{ minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}><T v="micro" weight={800} color="#fff">{c.unread > 9 ? '9+' : c.unread}</T></View> : null}
      </View>
      {c.role === 'customer' ? <PresencePill status={c.provider.status} label={c.provider.statusLabel} /> : null}
    </Card>
  );
}

export function ConversationList({ role, emptyAction, onEmptyAction }: { role: 'customer' | 'provider'; emptyAction?: string; onEmptyAction?: () => void }) {
  const router = useRouter();
  const q = useInfiniteQuery({
    queryKey: ['conversations', role], initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => api.conversations.list({ role, cursor: pageParam }),
    getNextPageParam: (l) => l.meta.nextCursor ?? undefined,
  });
  if (!q.data) return q.isError ? <ErrorState what="conversations" error={q.error} onRetry={() => q.refetch()} /> : <ListSkeleton />;
  return (
    <FlatList
      data={q.data.pages.flatMap((p) => p.items)} keyExtractor={(c) => c.id}
      renderItem={({ item }) => <Row c={item} onPress={() => router.push(`/chat/${item.id}`)} />}
      contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 10, flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center' }}
      refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={async () => { await q.refetch(); }} tintColor={colors.teal700} />}
      onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); }} onEndReachedThreshold={0.5}
      ListEmptyComponent={role === 'customer' ? (
        <EmptyState icon={<MessageCircle size={30} color={colors.ink} />} title="No chats yet"
          body="When you message someone from their page, your chat and their replies show here."
          actionLabel={emptyAction} onAction={onEmptyAction}
          stepsTitle="Finding someone"
          steps={[
            { icon: <Search size={18} color={colors.ink} />, title: 'Search by name, work or help ID', body: 'Or open "People near you" on Home.' },
            { icon: <MessageCircle size={18} color={colors.ink} />, title: 'Tap Chat on their page', body: 'Your number stays private.' },
          ]} />
      ) : (
        <EmptyState icon={<MessageCircle size={30} color={colors.ink} />} title="No messages yet"
          body="When people message you from your page, chats show up here, and we let you know."
          actionLabel={emptyAction} onAction={onEmptyAction}
          stepsTitle="Get your first message"
          steps={[
            { icon: <Share2 size={18} color={colors.ink} />, title: 'Share your work card', body: 'Send it on WhatsApp or put it on your Status.' },
            { icon: <CircleDot size={18} color={colors.live} />, title: 'Keep your status on Free now', body: 'People message those who can take work today.' },
            { icon: <IndianRupee size={18} color={colors.ink} />, title: 'Add your prices', body: 'People message more when they know what to expect.' },
          ]} />
      )}
    />
  );
}
