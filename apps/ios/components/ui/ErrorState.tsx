import React from 'react';
import { CloudOff, WifiOff } from 'lucide-react-native';
import { colors } from '@/lib/theme';
import { errorMessage, isNetworkError } from '@/lib/api';
import { netStatus } from '@/lib/netStatus';
import { EmptyState } from './EmptyState';

/**
 * Shared "load failed" state for every data screen. Render it only when the load FAILED and there is
 * no saved data (saved data always wins). Offline gets its own wording.
 */
export function ErrorState({ error, onRetry, what = 'this' }: { error?: unknown; onRetry: () => void; what?: string }) {
  const offline = !netStatus.get().deviceOnline;
  const network = offline || isNetworkError(error);
  return (
    <EmptyState
      icon={network ? <WifiOff size={28} color={colors.textMuted} /> : <CloudOff size={28} color={colors.textMuted} />}
      title={offline ? "You're offline" : `Couldn't load ${what}`}
      body={offline ? 'Connect to the internet and try again. This page will reload by itself when you are back online.' : error ? errorMessage(error) : 'Please try again.'}
      actionLabel="Try again"
      onAction={onRetry}
    />
  );
}
