import React, { useEffect } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '@/components/Screen';
import { EmptyState } from '@/components/ui';
import { colors } from '@/lib/theme';

/** In-app viewer for external verification links (certificates). Only https links are opened. */
export default function LinkScreen() {
  const { url, title } = useLocalSearchParams<{ url?: string; title?: string }>();
  const router = useRouter();
  const safe = typeof url === 'string' && /^https:\/\//i.test(url) ? url : null;
  const host = safe ? new URL(safe).host : '';

  useEffect(() => {
    if (Platform.OS === 'web' && safe) { window.open(safe, '_blank', 'noopener,noreferrer'); router.back(); }
  }, [safe, router]);

  if (!safe) return <Screen title="Link"><EmptyState title="This link can't be opened" body="Only secure (https) links are supported." /></Screen>;
  if (Platform.OS === 'web') return null;
  return (
    <Screen title={title || host} subtitle={host} scroll={false}>
      <WebView
        source={{ uri: safe }} style={{ flex: 1 }} startInLoadingState
        renderLoading={() => <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.teal700} /></View>}
        // Stay on web pages: block tel:, mailto:, intent: and other app schemes.
        onShouldStartLoadWithRequest={(r) => /^https?:\/\//i.test(r.url)}
        setSupportMultipleWindows={false}
      />
    </Screen>
  );
}
